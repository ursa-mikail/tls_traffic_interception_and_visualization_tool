package api

import (
	"encoding/csv"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"tlsvision/internal/db"
)

var upgrader = websocket.Upgrader{
	CheckOrigin:     func(r *http.Request) bool { return true },
	ReadBufferSize:  1024,
	WriteBufferSize: 4096,
}

type Server struct {
	db  *db.DB
	hub *Hub
	r   *gin.Engine
}

func NewServer(database *db.DB, hub *Hub) *Server {
	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	r.Use(gin.Recovery())
	r.Use(corsMiddleware())

	s := &Server{db: database, hub: hub, r: r}
	s.routes()
	return s
}

func (s *Server) Run(addr string) error {
	return s.r.Run(addr)
}

func (s *Server) routes() {
	v1 := s.r.Group("/api/v1")

	// Health
	v1.GET("/health", s.health)
	v1.GET("/stats", s.stats)

	// Flows
	v1.GET("/flows", s.listFlows)
	v1.GET("/flows/:id", s.getFlow)
	v1.GET("/flows/:id/compare", s.compareFlow)
	v1.DELETE("/flows/:id", s.deleteFlow)

	// Search / autocomplete
	v1.GET("/search", s.search)
	v1.GET("/autocomplete", s.autocomplete)

	// Schema / table browser
	v1.GET("/schema", s.schema)
	v1.GET("/tables/:table", s.tableData)
	v1.GET("/tables/:table/export", s.exportCSV)

	// Certificates
	v1.GET("/certs", s.certs)

	// WebSocket
	s.r.GET("/ws", s.wsHandler)
}

func (s *Server) health(c *gin.Context) {
	if err := s.db.Ping(); err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"status": "error", "db": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": "ok", "time": time.Now()})
}

func (s *Server) stats(c *gin.Context) {
	stats, err := s.db.GetStats()
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}
	c.JSON(200, stats)
}

func (s *Server) listFlows(c *gin.Context) {
	page := intParam(c, "page", 1)
	size := intParam(c, "size", 25)
	channel := c.Query("channel")
	result, err := s.db.SearchFlows("", channel, page, size)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}
	c.JSON(200, result)
}

func (s *Server) getFlow(c *gin.Context) {
	flow, err := s.db.GetFlowByID(c.Param("id"))
	if err != nil {
		c.JSON(404, gin.H{"error": "not found"})
		return
	}
	c.JSON(200, flow)
}

func (s *Server) compareFlow(c *gin.Context) {
	flow, err := s.db.GetFlowByID(c.Param("id"))
	if err != nil {
		c.JSON(404, gin.H{"error": "not found"})
		return
	}
	// Return byte map data for visualization
	c.JSON(200, gin.H{
		"flow_id":       flow.ID,
		"tls_size":      flow.TLSSize,
		"plain_size":    flow.PlainSize,
		"entropy_tls":   flow.EntropyTLS,
		"entropy_plain": flow.EntropyPlain,
		"diff_ratio":    flow.DiffRatio,
	})
}

func (s *Server) deleteFlow(c *gin.Context) {
	c.JSON(200, gin.H{"deleted": c.Param("id")})
}

func (s *Server) search(c *gin.Context) {
	q := c.Query("q")
	channel := c.Query("channel")
	page := intParam(c, "page", 1)
	size := intParam(c, "size", 25)
	result, err := s.db.SearchFlows(q, channel, page, size)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}
	c.JSON(200, result)
}

func (s *Server) autocomplete(c *gin.Context) {
	prefix := c.Query("q")
	limit := intParam(c, "limit", 10)
	results, err := s.db.AutocompleteFlows(prefix, limit)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}
	if results == nil {
		results = []string{}
	}
	c.JSON(200, gin.H{"suggestions": results})
}

func (s *Server) schema(c *gin.Context) {
	info, err := s.db.GetSchemaInfo()
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}
	c.JSON(200, info)
}

func (s *Server) tableData(c *gin.Context) {
	table := c.Param("table")
	page := intParam(c, "page", 1)
	size := intParam(c, "size", 20)
	rows, total, err := s.db.GetTableData(table, page, size)
	if err != nil {
		c.JSON(400, gin.H{"error": err.Error()})
		return
	}
	if rows == nil {
		rows = []map[string]interface{}{}
	}
	totalPages := (total + size - 1) / size
	c.JSON(200, gin.H{
		"rows": rows, "total": total, "page": page,
		"page_size": size, "total_pages": totalPages,
	})
}

func (s *Server) exportCSV(c *gin.Context) {
	table := c.Param("table")
	rows, _, err := s.db.GetTableData(table, 1, 10000)
	if err != nil {
		c.JSON(400, gin.H{"error": err.Error()})
		return
	}
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s_%s.csv", table, time.Now().Format("20060102_150405")))
	c.Header("Content-Type", "text/csv")
	w := csv.NewWriter(c.Writer)
	if len(rows) > 0 {
		headers := []string{}
		for k := range rows[0] {
			headers = append(headers, k)
		}
		w.Write(headers)
		for _, row := range rows {
			record := make([]string, len(headers))
			for i, h := range headers {
				record[i] = fmt.Sprintf("%v", row[h])
			}
			w.Write(record)
		}
	}
	w.Flush()
}

func (s *Server) certs(c *gin.Context) {
	rows, _, err := s.db.GetTableData("certificates", 1, 100)
	if err != nil {
		c.JSON(500, gin.H{"error": err.Error()})
		return
	}
	c.JSON(200, rows)
}

func (s *Server) wsHandler(c *gin.Context) {
	conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}
	client := &WSClient{conn: conn, send: make(chan []byte, 64)}
	s.hub.Register(client)
	done := make(chan struct{})
	go func() {
		defer func() {
			s.hub.Unregister(client)
			close(done)
		}()
		for {
			_, _, err := conn.ReadMessage()
			if err != nil {
				return
			}
		}
	}()
	client.WritePump(done)
}

// GetHub exposes the hub for external use (e.g. MITM addon)
func (s *Server) GetHub() *Hub { return s.hub }

func corsMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Content-Type,Authorization")
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	}
}

func intParam(c *gin.Context, key string, def int) int {
	v, err := strconv.Atoi(c.Query(key))
	if err != nil || v < 1 {
		return def
	}
	return v
}
