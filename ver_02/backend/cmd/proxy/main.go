package main

import (
	"log"
	"os"
	"path/filepath"

	"tlsvision/internal/mitm"
)

func main() {
	certsDir := getEnv("CERTS_DIR", "/app/certs")
	listenAddr := getEnv("MITM_ADDR", ":8081")
	apiBase := getEnv("API_BASE", "http://localhost:3001")

	caCert := filepath.Join(certsDir, "ca.crt")
	caKey := filepath.Join(certsDir, "ca.key")

	log.Printf("🕵️  Starting MITM proxy on %s", listenAddr)
	log.Printf("   CA cert: %s", caCert)
	log.Printf("   API:     %s", apiBase)

	err := mitm.StartProxy(listenAddr, caCert, caKey, func(cf *mitm.CapturedFlow) {
		log.Printf("🔍 Captured: %s %s → %d (%s)", cf.Method, cf.URL, cf.StatusCode, cf.TLSVersion)
		go mitm.SendToAPI(apiBase, cf)
	})
	if err != nil {
		log.Fatalf("MITM proxy error: %v", err)
	}
}

func getEnv(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}
