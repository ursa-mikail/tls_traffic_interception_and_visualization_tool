# 🔬 TLSVision — Live TLS 1.3 vs Plaintext MITM Inspector

A full-stack network analysis tool that intercepts TLS 1.3 and plaintext channels in real-time, compares payloads side-by-side, and visualizes everything in a stunning browser UI — inspired by mitmproxy's power with modern UX.

---

## 🏗️ Architecture

```
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   Server A      │         │   Go MITM Proxy   │         │   Server B      │
│  (TLS 1.3)      │────────▶│  (go-mitmproxy)  │────────▶│  (TLS 1.3)      │
└─────────────────┘         └──────────────────┘         └─────────────────┘
                                      │
                            ┌──────────────────┐
                            │ Comparison Engine│  ← Go Addon
                            └──────────────────┘
                                      │
                            ┌──────────────────┐
                            │   REST + WS API  │  ← Gin + Gorilla WS
                            └──────────────────┘
                                      │
┌─────────────────┐         ┌──────────────────┐
│  Plaintext Srv  │────────▶│  TypeScript UI   │
└─────────────────┘         │  (Vite + React)  │
                            └──────────────────┘
```

## ✨ Features

- **Dual-Channel Capture**: TLS 1.3 encrypted channel + Plaintext channel running simultaneously
- **MITM Interception**: Uses `go-mitmproxy` to intercept and decode TLS traffic
- **Real-Time Comparison**: Byte-level diff between TLS and plaintext payloads
- **Live Search + Autocomplete**: Debounced search with PostgreSQL full-text search
- **DB Schema Viewer**: Paginated table browser with CSV export
- **WebSocket Streaming**: Sub-100ms latency live updates to the UI
- **Entropy Analysis**: Visual entropy heatmaps per packet
- **Certificate Inspector**: Full TLS 1.3 handshake details
- **Flow Replay**: Replay captured flows through either channel

---

## 🚀 Quick Start

### Prerequisites
- Docker 24+
- Docker Compose v2
- Ports: 3000, 8080, 8443, 9080, 9443, 5432, 8081

### Start Everything

```bash
./scripts/up.sh
```

Open http://localhost:3000

### Stop

```bash
./scripts/down.sh
```

### Clean (removes volumes, images, certs)

```bash
./scripts/clean.sh
```

---

## 📁 Directory Structure

```
tlsvision/
├── backend/
│   ├── cmd/
│   │   ├── server/        # Main API server (Gin + WebSocket)
│   │   ├── proxy/         # MITM proxy runner
│   │   └── genmitm/       # TLS cert generator
│   ├── internal/
│   │   ├── api/           # REST handlers
│   │   ├── db/            # PostgreSQL + SQLC
│   │   ├── mitm/          # go-mitmproxy addon
│   │   ├── compare/       # Payload comparison engine
│   │   └── certs/         # TLS cert management
│   └── migrations/        # SQL migrations
├── frontend/
│   ├── src/
│   │   ├── components/    # UI components
│   │   ├── hooks/         # React hooks
│   │   ├── lib/           # API + WS clients
│   │   ├── pages/         # Route pages
│   │   ├── stores/        # Zustand stores
│   │   └── types/         # TypeScript types
│   └── public/
├── scripts/
│   ├── up.sh
│   ├── down.sh
│   └── clean.sh
├── certs/                 # Generated TLS certs (gitignored)
├── docker/
│   └── docker-compose.yml
└── README.md
```

---

## 🎮 UI Guide

| Panel | Description |
|-------|-------------|
| **Flow Inspector** | Click any captured flow to inspect headers, body, timing |
| **Dual Channel** | Side-by-side TLS vs Plaintext payload comparison |
| **Search** | Type to search flows — autocomplete from DB |
| **Schema Browser** | Browse PostgreSQL tables with pagination |
| **Entropy Map** | Visual randomness heatmap per byte sequence |
| **Certificate View** | Full TLS 1.3 handshake + cert chain |
| **Replay** | Re-send a captured flow through either channel |

---

## 🔐 TLS Details

- Protocol: TLS 1.3 only (TLS 1.2 disabled)
- Cipher: TLS_AES_256_GCM_SHA384
- Self-signed CA generated at startup
- MITM cert auto-generated per host

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Go 1.22, Gin, Gorilla WebSocket |
| MITM | go-mitmproxy |
| Database | PostgreSQL 16 |
| Frontend | React 18, TypeScript, Vite, Zustand |
| Styling | Tailwind CSS |
| Infra | Docker Compose |

---

## 💡 Impressive Extension Ideas

1. **AI Anomaly Detection** — Flag statistically unusual byte patterns
2. **Protocol Fingerprinting** — JA3/JA4 TLS fingerprinting
3. **Latency Attribution** — Measure TLS handshake overhead vs plaintext
4. **Export to Wireshark** — Generate .pcap from captured flows
5. **Scripted Interception** — Python/Lua scripts to mutate flows
6. **Multi-client Dashboard** — Multiple browser sessions see same live data
7. **Alert Rules** — Trigger alerts on payload patterns
8. **Historical Replay** — Time-travel through captured sessions
