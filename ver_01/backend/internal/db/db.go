package db

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"time"

	_ "github.com/lib/pq"
)

type DB struct {
	conn *sql.DB
}

type Flow struct {
	ID              string          `json:"id"`
	CreatedAt       time.Time       `json:"created_at"`
	FlowID          string          `json:"flow_id"`
	Method          string          `json:"method"`
	URL             string          `json:"url"`
	Host            string          `json:"host"`
	Path            string          `json:"path"`
	StatusCode      int             `json:"status_code"`
	Channel         string          `json:"channel"`
	TLSBytes        []byte          `json:"-"`
	PlainBytes      []byte          `json:"-"`
	TLSSize         int             `json:"tls_size"`
	PlainSize       int             `json:"plain_size"`
	DurationMS      float64         `json:"duration_ms"`
	EntropyTLS      float64         `json:"entropy_tls"`
	EntropyPlain    float64         `json:"entropy_plain"`
	DiffRatio       float64         `json:"diff_ratio"`
	TLSVersion      string          `json:"tls_version"`
	CipherSuite     string          `json:"cipher_suite"`
	CertSubject     string          `json:"cert_subject"`
	RequestHeaders  json.RawMessage `json:"request_headers"`
	ResponseHeaders json.RawMessage `json:"response_headers"`
	Tags            []string        `json:"tags"`
}

type Certificate struct {
	ID          string    `json:"id"`
	CreatedAt   time.Time `json:"created_at"`
	Host        string    `json:"host"`
	Issuer      string    `json:"issuer"`
	Subject     string    `json:"subject"`
	NotBefore   time.Time `json:"not_before"`
	NotAfter    time.Time `json:"not_after"`
	Fingerprint string    `json:"fingerprint"`
	TLSVersion  string    `json:"tls_version"`
	CipherSuite string    `json:"cipher_suite"`
	RawPEM      string    `json:"raw_pem"`
}

type SearchResult struct {
	Flows      []Flow `json:"flows"`
	Total      int    `json:"total"`
	Page       int    `json:"page"`
	PageSize   int    `json:"page_size"`
	TotalPages int    `json:"total_pages"`
}

func New() (*DB, error) {
	dsn := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=disable",
		getEnv("POSTGRES_HOST", "localhost"),
		getEnv("POSTGRES_PORT", "5432"),
		getEnv("POSTGRES_USER", "tlsvision"),
		getEnv("POSTGRES_PASSWORD", "tlsvision"),
		getEnv("POSTGRES_DB", "tlsvision"),
	)
	conn, err := sql.Open("postgres", dsn)
	if err != nil {
		return nil, err
	}
	conn.SetMaxOpenConns(25)
	conn.SetMaxIdleConns(5)
	conn.SetConnMaxLifetime(5 * time.Minute)
	if err := conn.Ping(); err != nil {
		return nil, fmt.Errorf("ping failed: %w", err)
	}
	return &DB{conn: conn}, nil
}

func (d *DB) Ping() error { return d.conn.Ping() }
func (d *DB) Close()      { d.conn.Close() }

func (d *DB) RunMigrations(path string) error {
	data, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	_, err = d.conn.Exec(string(data))
	return err
}

func (d *DB) InsertFlow(f *Flow) error {
	reqH := json.RawMessage("{}")
	resH := json.RawMessage("{}")
	if f.RequestHeaders != nil {
		reqH = f.RequestHeaders
	}
	if f.ResponseHeaders != nil {
		resH = f.ResponseHeaders
	}
	tags := "{}"
	if len(f.Tags) > 0 {
		quoted := make([]string, len(f.Tags))
		for i, t := range f.Tags {
			quoted[i] = `"` + t + `"`
		}
		tags = "{" + strings.Join(quoted, ",") + "}"
	}
	_, err := d.conn.Exec(`
		INSERT INTO flows (flow_id,method,url,host,path,status_code,channel,
		  tls_bytes,plain_bytes,tls_size,plain_size,duration_ms,entropy_tls,entropy_plain,
		  diff_ratio,tls_version,cipher_suite,cert_subject,request_headers,response_headers,tags)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
		ON CONFLICT (flow_id) DO UPDATE SET
		  status_code=EXCLUDED.status_code, tls_size=EXCLUDED.tls_size,
		  plain_size=EXCLUDED.plain_size, duration_ms=EXCLUDED.duration_ms,
		  entropy_tls=EXCLUDED.entropy_tls, entropy_plain=EXCLUDED.entropy_plain,
		  diff_ratio=EXCLUDED.diff_ratio`,
		f.FlowID, f.Method, f.URL, f.Host, f.Path, f.StatusCode, f.Channel,
		f.TLSBytes, f.PlainBytes, f.TLSSize, f.PlainSize, f.DurationMS,
		f.EntropyTLS, f.EntropyPlain, f.DiffRatio, f.TLSVersion, f.CipherSuite,
		f.CertSubject, reqH, resH, tags,
	)
	return err
}

func (d *DB) SearchFlows(query, channel string, page, pageSize int) (*SearchResult, error) {
	offset := (page - 1) * pageSize
	args := []interface{}{}
	conditions := []string{"1=1"}
	i := 1

	if query != "" {
		conditions = append(conditions, fmt.Sprintf("(url ILIKE $%d OR host ILIKE $%d OR path ILIKE $%d)", i, i, i))
		args = append(args, "%"+query+"%")
		i++
	}
	if channel != "" && channel != "all" {
		conditions = append(conditions, fmt.Sprintf("channel = $%d", i))
		args = append(args, channel)
		i++
	}

	where := "WHERE " + strings.Join(conditions, " AND ")
	countArgs := make([]interface{}, len(args))
	copy(countArgs, args)

	var total int
	if err := d.conn.QueryRow("SELECT COUNT(*) FROM flows "+where, countArgs...).Scan(&total); err != nil {
		return nil, err
	}

	args = append(args, pageSize, offset)
	query2 := fmt.Sprintf(`
		SELECT id,created_at,flow_id,method,url,host,path,status_code,channel,
		  tls_size,plain_size,duration_ms,entropy_tls,entropy_plain,diff_ratio,
		  COALESCE(tls_version,''),COALESCE(cipher_suite,''),COALESCE(cert_subject,''),
		  COALESCE(request_headers,'{}'),COALESCE(response_headers,'{}'),
		  COALESCE(array_to_json(tags),'[]')::text
		FROM flows %s
		ORDER BY created_at DESC
		LIMIT $%d OFFSET $%d`, where, i, i+1)

	rows, err := d.conn.Query(query2, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	flows := []Flow{}
	for rows.Next() {
		var f Flow
		var tagsJSON string
		if err := rows.Scan(
			&f.ID, &f.CreatedAt, &f.FlowID, &f.Method, &f.URL, &f.Host, &f.Path,
			&f.StatusCode, &f.Channel, &f.TLSSize, &f.PlainSize, &f.DurationMS,
			&f.EntropyTLS, &f.EntropyPlain, &f.DiffRatio, &f.TLSVersion,
			&f.CipherSuite, &f.CertSubject, &f.RequestHeaders, &f.ResponseHeaders,
			&tagsJSON,
		); err != nil {
			continue
		}
		json.Unmarshal([]byte(tagsJSON), &f.Tags)
		if f.Tags == nil {
			f.Tags = []string{}
		}
		flows = append(flows, f)
	}

	totalPages := (total + pageSize - 1) / pageSize
	if totalPages == 0 {
		totalPages = 1
	}
	return &SearchResult{Flows: flows, Total: total, Page: page, PageSize: pageSize, TotalPages: totalPages}, nil
}

func (d *DB) AutocompleteFlows(prefix string, limit int) ([]string, error) {
	// Match on url, host, or path — return full URLs for easy selection
	rows, err := d.conn.Query(`
		SELECT DISTINCT url FROM flows
		WHERE url  ILIKE $1
		   OR host ILIKE $1
		   OR path ILIKE $1
		ORDER BY url LIMIT $2`,
		"%"+prefix+"%", limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var results []string
	for rows.Next() {
		var s string
		if err := rows.Scan(&s); err == nil {
			results = append(results, s)
		}
	}
	return results, nil
}

func (d *DB) GetFlowByID(id string) (*Flow, error) {
	var f Flow
	var tagsJSON string
	err := d.conn.QueryRow(`
		SELECT id,created_at,flow_id,method,url,host,path,status_code,channel,
		  tls_bytes,plain_bytes,tls_size,plain_size,duration_ms,entropy_tls,entropy_plain,
		  diff_ratio,COALESCE(tls_version,''),COALESCE(cipher_suite,''),COALESCE(cert_subject,''),
		  COALESCE(request_headers,'{}'),COALESCE(response_headers,'{}'),
		  COALESCE(array_to_json(tags),'[]')::text
		FROM flows WHERE id=$1`, id).Scan(
		&f.ID, &f.CreatedAt, &f.FlowID, &f.Method, &f.URL, &f.Host, &f.Path,
		&f.StatusCode, &f.Channel, &f.TLSBytes, &f.PlainBytes, &f.TLSSize, &f.PlainSize,
		&f.DurationMS, &f.EntropyTLS, &f.EntropyPlain, &f.DiffRatio, &f.TLSVersion,
		&f.CipherSuite, &f.CertSubject, &f.RequestHeaders, &f.ResponseHeaders,
		&tagsJSON,
	)
	if err != nil {
		return nil, err
	}
	json.Unmarshal([]byte(tagsJSON), &f.Tags)
	if f.Tags == nil {
		f.Tags = []string{}
	}
	return &f, nil
}

func (d *DB) GetSchemaInfo() ([]map[string]interface{}, error) {
	rows, err := d.conn.Query(`
		SELECT table_name, column_name, data_type, is_nullable,
		       COALESCE(column_default, '') as col_default
		FROM information_schema.columns
		WHERE table_schema = 'public'
		ORDER BY table_name, ordinal_position`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var result []map[string]interface{}
	for rows.Next() {
		var tbl, col, dtype, nullable, def string
		if err := rows.Scan(&tbl, &col, &dtype, &nullable, &def); err != nil {
			continue
		}
		result = append(result, map[string]interface{}{
			"table": tbl, "column": col, "type": dtype,
			"nullable": nullable, "default": def,
		})
	}
	return result, nil
}

func (d *DB) GetTableData(table string, page, pageSize int) ([]map[string]interface{}, int, error) {
	allowed := map[string]bool{"flows": true, "certificates": true, "comparisons": true}
	if !allowed[table] {
		return nil, 0, fmt.Errorf("table not allowed: %s", table)
	}
	var total int
	d.conn.QueryRow("SELECT COUNT(*) FROM " + table).Scan(&total)
	offset := (page - 1) * pageSize
	rows, err := d.conn.Query(fmt.Sprintf(
		"SELECT * FROM %s ORDER BY created_at DESC LIMIT %d OFFSET %d",
		table, pageSize, offset))
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	cols, _ := rows.Columns()
	var result []map[string]interface{}
	for rows.Next() {
		vals := make([]interface{}, len(cols))
		ptrs := make([]interface{}, len(cols))
		for i := range vals {
			ptrs[i] = &vals[i]
		}
		if err := rows.Scan(ptrs...); err != nil {
			continue
		}
		row := map[string]interface{}{}
		for i, c := range cols {
			switch v := vals[i].(type) {
			case []byte:
				row[c] = string(v)
			default:
				row[c] = v
			}
		}
		result = append(result, row)
	}
	return result, total, nil
}

func (d *DB) InsertCertificate(c *Certificate) error {
	_, err := d.conn.Exec(`
		INSERT INTO certificates (host,issuer,subject,not_before,not_after,fingerprint,tls_version,cipher_suite,raw_pem)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
		c.Host, c.Issuer, c.Subject, c.NotBefore, c.NotAfter,
		c.Fingerprint, c.TLSVersion, c.CipherSuite, c.RawPEM,
	)
	return err
}

func (d *DB) GetStats() (map[string]interface{}, error) {
	var totalFlows, tlsFlows, plainFlows, bothFlows, totalCerts int
	var avgDiff, avgEntropy float64

	d.conn.QueryRow("SELECT COUNT(*) FROM flows").Scan(&totalFlows)
	d.conn.QueryRow("SELECT COUNT(*) FROM flows WHERE channel='tls'").Scan(&tlsFlows)
	d.conn.QueryRow("SELECT COUNT(*) FROM flows WHERE channel='plaintext'").Scan(&plainFlows)
	d.conn.QueryRow("SELECT COUNT(*) FROM flows WHERE channel='both'").Scan(&bothFlows)
	d.conn.QueryRow("SELECT COALESCE(AVG(diff_ratio),0) FROM flows WHERE channel='both'").Scan(&avgDiff)
	d.conn.QueryRow("SELECT COALESCE(AVG(entropy_tls),0) FROM flows WHERE entropy_tls > 0").Scan(&avgEntropy)
	d.conn.QueryRow("SELECT COUNT(*) FROM certificates").Scan(&totalCerts)

	return map[string]interface{}{
		"total_flows":     totalFlows,
		"tls_flows":       tlsFlows,
		"plain_flows":     plainFlows,
		"both_flows":      bothFlows,
		"avg_diff_ratio":  avgDiff,
		"avg_entropy_tls": avgEntropy,
		"total_certs":     totalCerts,
	}, nil
}

func getEnv(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}
