package main

import (
	"crypto/rand"
	"crypto/tls"
	"fmt"
	"io"
	"log"
	"math/big"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"

	"tlsvision/internal/api"
	"tlsvision/internal/certs"
	"tlsvision/internal/compare"
	"tlsvision/internal/db"
)

const (
	tlsAddrA    = ":8443"
	tlsAddrB    = ":9443"
	plainAddrA  = ":8080"
	plainAddrB  = ":9080"
	apiAddr     = ":3001"
	certsDir    = "/app/certs"
)

func main() {
	log.SetFlags(log.LstdFlags | log.Lshortfile)
	log.Println("🚀 TLSVision server starting...")

	// Init certs
	if err := ensureCerts(); err != nil {
		log.Fatalf("certs: %v", err)
	}

	// Init DB
	database, err := db.New()
	if err != nil {
		log.Fatalf("db: %v", err)
	}
	defer database.Close()
	if err := database.RunMigrations("/app/migrations/001_init.sql"); err != nil {
		log.Printf("migration warning: %v", err)
	}
	log.Println("✅ Database connected")

	// WebSocket hub
	hub := api.NewHub()

	// API server
	srv := api.NewServer(database, hub)

	// Start dual-channel servers
	go startTLSServerA(hub)
	go startTLSServerB(hub)
	go startPlaintextServerA(hub)
	go startPlaintextServerB(hub)

	// Simulator: periodically generate traffic between the two channels
	go runTrafficSimulator(hub, database)

	log.Printf("🌐 API listening on %s", apiAddr)
	if err := srv.Run(apiAddr); err != nil {
		log.Fatalf("api: %v", err)
	}
}

// ── TLS Server A ─────────────────────────────────────────────────────────────

func startTLSServerA(hub *api.Hub) {
	certFile := filepath.Join(certsDir, "server-a.crt")
	keyFile := filepath.Join(certsDir, "server-a.key")
	tlsCfg, err := certs.TLS13Config(certFile, keyFile)
	if err != nil {
		log.Printf("TLS Server A config error: %v", err)
		return
	}
	ln, err := tls.Listen("tcp", tlsAddrA, tlsCfg)
	if err != nil {
		log.Printf("TLS Server A listen error: %v", err)
		return
	}
	log.Printf("🔒 TLS 1.3 Server A listening on %s", tlsAddrA)
	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		cs := r.TLS.CipherSuite
		w.Header().Set("X-TLS-Version", "TLS1.3")
		w.Header().Set("X-Cipher-Suite", tls.CipherSuiteName(cs))
		payload := make([]byte, 64+mathRandInt(192))
		rand.Read(payload)
		w.Header().Set("Content-Type", "application/octet-stream")
		w.WriteHeader(200)
		w.Write(payload)
		hub.Emit("tls_request", map[string]interface{}{
			"server": "A", "path": r.URL.Path, "bytes": len(payload),
			"cipher": tls.CipherSuiteName(cs), "version": "TLS1.3",
		})
	})
	http.Serve(ln, mux)
}

// ── TLS Server B ─────────────────────────────────────────────────────────────

func startTLSServerB(hub *api.Hub) {
	certFile := filepath.Join(certsDir, "server-b.crt")
	keyFile := filepath.Join(certsDir, "server-b.key")
	tlsCfg, err := certs.TLS13Config(certFile, keyFile)
	if err != nil {
		log.Printf("TLS Server B config error: %v", err)
		return
	}
	ln, err := tls.Listen("tcp", tlsAddrB, tlsCfg)
	if err != nil {
		log.Printf("TLS Server B listen error: %v", err)
		return
	}
	log.Printf("🔒 TLS 1.3 Server B listening on %s", tlsAddrB)
	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		payload := make([]byte, 64+mathRandInt(192))
		rand.Read(payload)
		w.Header().Set("Content-Type", "application/octet-stream")
		w.WriteHeader(200)
		w.Write(payload)
		hub.Emit("tls_request", map[string]interface{}{
			"server": "B", "path": r.URL.Path, "bytes": len(payload), "version": "TLS1.3",
		})
	})
	http.Serve(ln, mux)
}

// ── Plaintext Server A ────────────────────────────────────────────────────────

func startPlaintextServerA(hub *api.Hub) {
	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		payload := []byte(fmt.Sprintf(`{"server":"A","time":"%s","data":"hello plaintext world","path":"%s"}`,
			time.Now().Format(time.RFC3339), r.URL.Path))
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(200)
		w.Write(payload)
		hub.Emit("plain_request", map[string]interface{}{
			"server": "A", "path": r.URL.Path, "bytes": len(payload),
		})
	})
	log.Printf("📡 Plaintext Server A listening on %s", plainAddrA)
	http.ListenAndServe(plainAddrA, mux)
}

// ── Plaintext Server B ────────────────────────────────────────────────────────

func startPlaintextServerB(hub *api.Hub) {
	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		payload := []byte(fmt.Sprintf(`{"server":"B","time":"%s","data":"hello plaintext world","path":"%s"}`,
			time.Now().Format(time.RFC3339), r.URL.Path))
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(200)
		w.Write(payload)
		hub.Emit("plain_request", map[string]interface{}{
			"server": "B", "path": r.URL.Path, "bytes": len(payload),
		})
	})
	log.Printf("📡 Plaintext Server B listening on %s", plainAddrB)
	http.ListenAndServe(plainAddrB, mux)
}

// ── Traffic Simulator ─────────────────────────────────────────────────────────

// runTrafficSimulator generates synthetic traffic through both channels,
// captures responses, and stores comparisons in the DB
func runTrafficSimulator(hub *api.Hub, database *db.DB) {
	// Wait for servers to start
	time.Sleep(3 * time.Second)

	caCert := filepath.Join(certsDir, "ca.crt")
	tlsCfg, _ := certs.TLS13ClientConfig(caCert)
	tlsClient := &http.Client{
		Transport: &http.Transport{TLSClientConfig: tlsCfg},
		Timeout:   5 * time.Second,
	}
	plainClient := &http.Client{Timeout: 5 * time.Second}

	paths := []string{"/users", "/data", "/health", "/metrics", "/api/test", "/auth/token"}
	ticker := time.NewTicker(2 * time.Second)
	var mu sync.Mutex
	_ = mu

	for range ticker.C {
		path := paths[mathRandInt(len(paths))]
		go func(p string) {
			start := time.Now()

			// TLS request
			var tlsBody []byte
			tlsResp, err := tlsClient.Get("https://localhost:8443" + p)
			if err == nil {
				tlsBody, _ = io.ReadAll(tlsResp.Body)
				tlsResp.Body.Close()
			}

			// Plaintext request (same path, same "data" conceptually)
			var plainBody []byte
			plainResp, err := plainClient.Get("http://localhost:8080" + p)
			if err == nil {
				plainBody, _ = io.ReadAll(plainResp.Body)
				plainResp.Body.Close()
			}

			elapsed := time.Since(start).Seconds() * 1000
			result := compare.Compare(tlsBody, plainBody)

			flow := &db.Flow{
				FlowID:       fmt.Sprintf("sim-%d", time.Now().UnixNano()),
				Method:       "GET",
				URL:          "https://localhost:8443" + p,
				Host:         "localhost",
				Path:         p,
				StatusCode:   200,
				Channel:      "both",
				TLSBytes:     tlsBody,
				PlainBytes:   plainBody,
				TLSSize:      result.TLSSize,
				PlainSize:    result.PlainSize,
				DurationMS:   elapsed,
				EntropyTLS:   result.EntropyTLS,
				EntropyPlain: result.EntropyPlain,
				DiffRatio:    result.DiffPercent / 100,
				TLSVersion:   "TLSv1.3",
				CipherSuite:  "TLS_AES_256_GCM_SHA384",
				CertSubject:  "CN=localhost",
			}
			if err := database.InsertFlow(flow); err != nil {
				log.Printf("insert flow: %v", err)
			}

			hub.Emit("flow_captured", map[string]interface{}{
				"path":          p,
				"tls_size":      result.TLSSize,
				"plain_size":    result.PlainSize,
				"diff_percent":  result.DiffPercent,
				"entropy_tls":   result.EntropyTLS,
				"entropy_plain": result.EntropyPlain,
				"duration_ms":   elapsed,
				"identical":     result.Identical,
			})
		}(path)
	}
}

func ensureCerts() error {
	os.MkdirAll(certsDir, 0755)
	caCert := filepath.Join(certsDir, "ca.crt")
	caKey := filepath.Join(certsDir, "ca.key")
	if _, err := os.Stat(caCert); os.IsNotExist(err) {
		log.Println("🔑 Generating CA certificate...")
		if err := certs.GenerateCA(caCert, caKey); err != nil {
			return fmt.Errorf("generate CA: %w", err)
		}
	}
	for _, host := range []string{"server-a", "server-b"} {
		certPath := filepath.Join(certsDir, host+".crt")
		keyPath := filepath.Join(certsDir, host+".key")
		if _, err := os.Stat(certPath); os.IsNotExist(err) {
			log.Printf("🔑 Generating cert for %s...", host)
			if err := certs.GenerateServerCert("localhost", certPath, keyPath, caCert, caKey); err != nil {
				return fmt.Errorf("generate cert %s: %w", host, err)
			}
		}
	}
	return nil
}

func mathRandInt(n int) int {
	if n <= 0 {
		return 0
	}
	v, _ := rand.Int(rand.Reader, big.NewInt(int64(n)))
	return int(v.Int64())
}
