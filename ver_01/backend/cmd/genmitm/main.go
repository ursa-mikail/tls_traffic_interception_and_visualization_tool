// genmitm generates all TLS certificates needed for TLSVision.
// Run once before starting servers: go run ./cmd/genmitm
package main

import (
	"fmt"
	"log"
	"os"
	"path/filepath"

	"tlsvision/internal/certs"
)

func main() {
	dir := "./certs"
	if len(os.Args) > 1 {
		dir = os.Args[1]
	}
	if err := os.MkdirAll(dir, 0755); err != nil {
		log.Fatalf("mkdir: %v", err)
	}

	caCert := filepath.Join(dir, "ca.crt")
	caKey := filepath.Join(dir, "ca.key")

	// CA
	if _, err := os.Stat(caCert); os.IsNotExist(err) {
		fmt.Println("🔑 Generating CA...")
		if err := certs.GenerateCA(caCert, caKey); err != nil {
			log.Fatalf("CA: %v", err)
		}
		fmt.Printf("   ✅ %s\n   ✅ %s\n", caCert, caKey)
	} else {
		fmt.Println("✅ CA already exists, skipping")
	}

	// Server A
	for _, name := range []string{"server-a", "server-b"} {
		certPath := filepath.Join(dir, name+".crt")
		keyPath := filepath.Join(dir, name+".key")
		if _, err := os.Stat(certPath); os.IsNotExist(err) {
			fmt.Printf("🔑 Generating cert for %s...\n", name)
			if err := certs.GenerateServerCert("localhost", certPath, keyPath, caCert, caKey); err != nil {
				log.Fatalf("%s: %v", name, err)
			}
			fmt.Printf("   ✅ %s\n   ✅ %s\n", certPath, keyPath)
		} else {
			fmt.Printf("✅ %s cert exists, skipping\n", name)
		}
	}

	fmt.Println("\n✨ All certificates ready in", dir)
	fmt.Println("   Trust the CA certificate to avoid browser warnings:")
	fmt.Printf("   macOS:  sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain %s\n", caCert)
	fmt.Printf("   Linux:  sudo cp %s /usr/local/share/ca-certificates/ && sudo update-ca-certificates\n", caCert)
}
