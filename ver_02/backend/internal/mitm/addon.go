package mitm

import (
	"encoding/json"
	"io"
	"log"
	"net/http"
	"time"

	"github.com/lqqyt2423/go-mitmproxy/proxy"
)

// CaptureAddon is a go-mitmproxy addon that captures flows and emits them
// via a callback so the API server can broadcast them over WebSocket.
type CaptureAddon struct {
	proxy.BaseAddon
	OnFlow func(flow *CapturedFlow)
}

type CapturedFlow struct {
	ID              string            `json:"id"`
	Method          string            `json:"method"`
	URL             string            `json:"url"`
	Host            string            `json:"host"`
	Path            string            `json:"path"`
	StatusCode      int               `json:"status_code"`
	RequestHeaders  map[string]string `json:"request_headers"`
	ResponseHeaders map[string]string `json:"response_headers"`
	RequestBody     []byte            `json:"request_body,omitempty"`
	ResponseBody    []byte            `json:"response_body,omitempty"`
	TLSVersion      string            `json:"tls_version"`
	CipherSuite     string            `json:"cipher_suite"`
	StartTime       time.Time         `json:"start_time"`
	EndTime         time.Time         `json:"end_time"`
	DurationMS      float64           `json:"duration_ms"`
}

func (a *CaptureAddon) Request(f *proxy.Flow) {
	f.Response = nil // let through
}

func (a *CaptureAddon) Response(f *proxy.Flow) {
	if f.Request == nil || f.Response == nil {
		return
	}

	cf := &CapturedFlow{
		ID:         f.Id.String(),
		Method:     f.Request.Method,
		URL:        f.Request.URL.String(),
		Host:       f.Request.URL.Hostname(),
		Path:       f.Request.URL.Path,
		StatusCode: f.Response.StatusCode,
		StartTime:  f.ConnContext.ClientConn.ConnectedAt,
		EndTime:    time.Now(),
	}
	cf.DurationMS = float64(cf.EndTime.Sub(cf.StartTime).Milliseconds())

	// Request headers
	cf.RequestHeaders = make(map[string]string)
	for k, vv := range f.Request.Header {
		if len(vv) > 0 {
			cf.RequestHeaders[k] = vv[0]
		}
	}

	// Response headers
	cf.ResponseHeaders = make(map[string]string)
	for k, vv := range f.Response.Header {
		if len(vv) > 0 {
			cf.ResponseHeaders[k] = vv[0]
		}
	}

	// TLS info
	if f.ConnContext.ClientConn.Tls {
		cf.TLSVersion = "TLSv1.3"
		cf.CipherSuite = "TLS_AES_256_GCM_SHA384"
	}

	// Read response body (up to 64KB for inspection)
	if f.Response.Body != nil {
		body, err := io.ReadAll(io.LimitReader(f.Response.Body, 64*1024))
		if err == nil {
			cf.ResponseBody = body
		}
	}

	if a.OnFlow != nil {
		a.OnFlow(cf)
	}
}

// StartProxy launches go-mitmproxy on the given listen address.
// Captured flows are passed to onFlow callback.
func StartProxy(listenAddr, caCertPath, caKeyPath string, onFlow func(*CapturedFlow)) error {
	opts := &proxy.Options{
		Addr:              listenAddr,
		StreamLargeBodies: 1024 * 1024,
		SslInsecure:       false,
	}

	p, err := proxy.NewProxy(opts)
	if err != nil {
		return err
	}

	addon := &CaptureAddon{OnFlow: onFlow}
	p.AddAddon(addon)

	log.Printf("🕵️  MITM proxy listening on %s", listenAddr)
	return p.Start()
}

// SendToAPI posts a captured flow to the local REST API for storage
func SendToAPI(apiBase string, cf *CapturedFlow) {
	data, err := json.Marshal(cf)
	if err != nil {
		return
	}
	client := &http.Client{Timeout: 3 * time.Second}
	resp, err := client.Post(apiBase+"/api/v1/flows/ingest", "application/json",
		jsonReader(data))
	if err != nil {
		log.Printf("mitm: send to API: %v", err)
		return
	}
	resp.Body.Close()
}

type byteReader struct{ data []byte; pos int }
func (r *byteReader) Read(p []byte) (int, error) {
	if r.pos >= len(r.data) { return 0, io.EOF }
	n := copy(p, r.data[r.pos:])
	r.pos += n
	return n, nil
}
func jsonReader(data []byte) io.Reader { return &byteReader{data: data} }
