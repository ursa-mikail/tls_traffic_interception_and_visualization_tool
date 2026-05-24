# 🔬 TLSVision — Live TLS 1.3 vs Plaintext Network Inspector

A full-stack MITM network analysis tool that intercepts, decodes, compares and visualises TLS-encrypted and plaintext traffic in real time — with a browser-based UI inspired by mitmproxy.

---

## ⚡ Quick Start

```bash
unzip tlsvision.zip && cd tlsvision
./scripts/up.sh
```

Open **http://localhost:3000** — the How-to Guide opens automatically.

```bash
./scripts/down.sh   # stop
./scripts/clean.sh  # full teardown (volumes, certs, images)
```

---

## 🏗️ Architecture

```
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   Server A      │         │   Go MITM Proxy   │         │   Server B      │
│  (TLS 1.3)      │────────▶│  (go-mitmproxy)  │────────▶│  (TLS 1.3)      │
└─────────────────┘         └──────────────────┘         └─────────────────┘
                                      │
                            ┌──────────────────┐
                            │ Comparison Engine │  Shannon entropy + byte diff
                            └──────────────────┘
                                      │ REST API + WebSocket
                            ┌──────────────────┐
                            │  TypeScript UI   │  React + Vite + Tailwind
                            └──────────────────┘
                                      │
                              ┌──────────────────┐
                              │   PostgreSQL 16  │  pg_trgm full-text search
                              └──────────────────┘
```

### Live ports

| Port | Service |
|------|---------|
| 3000 | TypeScript UI (nginx) |
| 3001 | Go REST API + WebSocket |
| 8443 | TLS 1.3 Server A |
| 9443 | TLS 1.3 Server B |
| 8080 | Plaintext Server A |
| 9080 | Plaintext Server B |
| 8081 | MITM proxy |
| 5432 | PostgreSQL |

---

## 📖 Feature Guide

### 📚 How-to Guide (📖 sidebar icon)

The interactive guide is the best place to start. It walks you through every feature step by step with checkboxes, tips, shortcuts, and common pitfalls. Your progress is tracked for the session.

**Open it:** Click the 📖 (book) icon at the very top of the sidebar.

---

### ⚡ Flow Inspector (`flows` panel)

Your main view. Every captured HTTP request/response appears here in real time.

**Step by step:**
1. Open Flow Inspector (⚡ icon in sidebar)
2. Rows appear automatically — the simulator generates traffic every 2 seconds
3. Read the columns: `METHOD` → `STATUS` → `HOST` → `PATH` → `CHANNEL` → `TLS size` → `PLAIN size` → `DIFF %` → `ENTROPY` → `TIME`
4. Click any row → detail panel opens on the right
5. Detail panel shows: TLS version, cipher suite, channel comparison boxes, entropy bars, headers
6. Click **"Quick preview →"** to see hex/ASCII/entropy inline
7. Click **"Open full frame inspector"** for a full-screen byte viewer with search and download
8. Use pagination at the bottom to browse older flows

**Tips:**
- `ENTROPY` near 8.0 = encrypted (random-looking bytes). Near 2–5 = plaintext (structured data).
- `DIFF %` compares TLS vs plaintext bytes for the same payload — always near 100% (encryption makes identical data unrecognisable)
- New rows flash cyan briefly when they arrive live

---

### 🔍 Search & Expression Filter (`flows` panel — topbar + filter bar)

**Step by step:**
1. Press `⌘K` (Mac) or `Ctrl+K` (Windows/Linux) to focus the search bar
2. Start typing — DB suggestions appear after 2 characters (from `pg_trgm` index)
3. Press `Enter` or click a suggestion to apply
4. Use the channel tabs in the topbar: **ALL · TLS · PLAINTEXT · BOTH**
5. For advanced filtering, use the expression bar below the column headers
6. Click **?** in the expression bar to see the full syntax reference

**Expression syntax:**

| Expression | Matches |
|-----------|---------|
| `~u /login` | URL contains `/login` |
| `~m POST` | Method is POST |
| `~s 200` | Status code 200 |
| `~s 4xx` | Any 4xx status |
| `~h authorization` | Request header contains "authorization" |
| `~d api.com` | Domain contains "api.com" |
| `~c tls` | Channel is TLS |
| `~t 500` | Duration > 500ms |
| `~e 7.5` | Entropy > 7.5 (likely encrypted) |
| `~u /login & ~m POST` | AND |
| `~s 4xx \| ~s 5xx` | OR |
| `! ~u /health` | NOT |

---

### ⏸️ Intercept & Pause (`intercept` panel)

Stop live traffic mid-flight, edit it, then forward or drop it. This is mitmproxy's signature feature.

**Step by step:**
1. Open Intercept (⏸ icon)
2. Read the **5-step guide** shown on the right when no flow is selected
3. Check that the `~u /login` rule is enabled (✓ checkbox)
4. Click **"Start intercepting"** — button turns red, pulsing dot appears
5. Within ~3 seconds a matching flow appears in the **"Paused flows"** list
6. Click the paused flow — the editor opens on the right
7. **Request tab:** change the method or URL
8. **Headers tab:** add, edit, or delete any request header
9. **Body tab:** edit the JSON body; click **"Format JSON"** to pretty-print
10. Click **Forward** → your (possibly modified) request reaches the server
11. Click **Drop** → the flow is rejected; the client receives an error

**Adding breakpoint rules:**
- Field: `~u` (URL), `~m` (Method), `~s` (Status), `~h` (Header), `~b` (Body)
- Action: `pause` (hold for editing), `log` (record without pausing), `drop` (reject silently)
- Hits counter shows how many times each rule matched

> ⚠️ The client is waiting while a flow is paused. Forward or drop promptly.

---

### ↺ Flow Replay (`replay` panel)

Re-send captured requests or serve saved responses — without modifying the original capture.

**Step by step:**
1. Open Replay (↺ icon)
2. Three **demo flows** appear immediately — no setup needed
3. Click **"Client replay"** on any flow → request re-sent to server, response captured
4. Click **"Server replay"** → saved response returned to client, server NOT contacted
5. The **diff panel** on the right shows 8 metric cards: status, time, size, diff% — original vs replayed
6. Side-by-side response bodies show exactly what changed
7. Click any history entry to re-inspect a previous replay
8. **"Add to queue"** → batch multiple flows → click **"Run all"** to replay in sequence

**To replay a real flow:**
1. Go to Flow Inspector
2. Click any row to select it
3. Return to Replay — the selected flow appears at the top of the list

**Interpreting results:**
- Identical responses → server is stateless (good for idempotency testing)
- Different responses → server state changed between capture and replay (session expired, data mutated)
- Higher replay time → server was under more load at replay time

---

### 💻 Script Injection (`scripts` panel)

Run custom JS/Go/Python code on every intercepted flow automatically.

**Step by step:**
1. Open Scripts (> icon)
2. A starter script **"Log all flows"** is pre-loaded — read it to understand the API
3. Click **+** → choose a template:
   - **Log all flows** — prints every request/response to the output log
   - **Add auth header** — injects `Authorization` on matching requests
   - **Block tracking** — drops requests to analytics/tracking hosts
   - **Rate limit detector** — alerts on 429 responses
4. Edit the code in the editor (click the script name to rename it)
5. Choose language: **js**, **go**, or **python** with the tab strip
6. Click **Run** to test against the current flow — output appears at the bottom
7. Click **Enable** (or tick the ✓ checkbox) to make the script run on every intercepted flow

**Script API:**
```javascript
function onRequest(flow) {
  // Runs before request reaches server
  // flow.method, flow.url, flow.host, flow.path
  // flow.request_headers (object, mutable)
  // flow.action = "drop" to reject
  log("intercepted " + flow.url)
}

function onResponse(flow) {
  // Runs after server responds
  // flow.status_code, flow.response_headers
  if (flow.status_code === 429) {
    log("Rate limited!", "warn")
  }
}
```

---

### ⚖️ Dual Channel Compare (`compare` panel)

Visualise the fundamental difference between encrypted and plaintext traffic.

**Step by step:**
1. Open Dual Channel (⚖ icon)
2. Read the explanation banner — it describes the two-server architecture
3. Watch the **4 charts** update live as the simulator captures flows:
   - **Entropy chart** — TLS bars ~7.8–8.0; plaintext bars ~2–5
   - **Byte diff chart** — how different TLS and plaintext bytes are for the same data
   - **Payload size chart** — TLS vs plaintext sizes
   - **Radar chart** — 5-dimensional comparison: Privacy, Entropy, Randomness, Overhead, Speed
4. The centre card shows the latest byte difference percentage
5. Hover any chart bar for exact values

**Understanding entropy:**
- `H = 8.0` — maximally random (like encrypted or compressed data)
- `H = 4.0` — structured ASCII text (JSON, XML, HTML)
- `H = 0.0` — fully repetitive (all zeros, constant values)

---

### 🧬 Binary Decoder (`decode` panel)

Decode protobuf, gRPC, msgpack, CBOR and HTTP/2 payloads into human-readable trees.

**Step by step:**
1. Open Decode (⬡ icon)
2. Five **demo formats** appear immediately — click any: gRPC, MessagePack, CBOR, HTTP/2, JSON
3. The **tree view** shows decoded fields with types and values — click ▶ arrows to expand nested messages
4. Override detection with the **format tabs** at top-right: auto, protobuf, msgpack, cbor, json, grpc, http2
5. **Paste raw bytes** in the right panel to decode manually:
   - Hex: `08 01 12 06 75 73 65 72 31`
   - Base64: `CAESBnVzZXIx`
6. Select a real flow in Flow Inspector first to decode actual captured payload

**Format guide:**

| Format | Use case | Indicator |
|--------|----------|-----------|
| protobuf | gRPC, mobile apps | Binary with field tags |
| gRPC | Microservices | HTTP/2 + protobuf prefix |
| msgpack | High-perf APIs | Compact binary JSON |
| CBOR | IoT, CoAP | RFC 7049 binary |
| http2 | Modern HTTPS | HPACK headers, streams |

---

### ⏱️ Timeline / Waterfall (`timeline` panel)

Chrome DevTools-style waterfall showing when each request happened and how long it took.

**Step by step:**
1. Open Timeline (⏱ icon)
2. Each row = one captured flow, sorted oldest to newest
3. The **coloured bar** shows:
   - Horizontal position = when captured (left = older)
   - Bar width = relative duration (wider = slower)
   - Colour = cyan (TLS), green (plaintext), purple (both)
4. Hover any bar for exact URL, duration, and channel
5. Summary bar at bottom: total span, slowest, average, total bytes
6. Auto-refreshes every 5 seconds

---

### 🎯 Network Scanner & Sniffer Targets (`scanner` panel)

Discover active local services and route any host:port through the MITM proxy.

**Step by step:**

**Port Scanner:**
1. Open Network Scanner (🎯 icon)
2. Click **"Scan localhost"** — scans 19 common ports
3. Open ports appear in green with service name and latency
4. Click **"+ sniff"** on any port to add it as a sniffer target

**Sniffer Targets:**
1. Click **Start** on any target to begin intercepting its traffic
2. Flow count and byte count update live
3. Click 🔇 **(Mute)** to keep capturing but hide flows from Flow Inspector — useful for noisy endpoints
4. Click 🔊 **(Unmute)** to restore visibility
5. Click **"Mute all"** / **"Unmute all"** for bulk control
6. Add a custom target: enter `host`, `port`, select protocol (HTTPS/HTTP/TCP), click **Add target**
7. The active count badge in the header shows how many targets are currently tracking

**Mute vs Stop:**
- **Mute** — keeps the proxy intercepting, hides flows from the UI (reduces visual noise)
- **Stop** — fully disengages the proxy from that target, no more capture

---

### ⬇️ Export & Analysis (`export` panel)

Export captured data into industry-standard formats.

**Step by step:**
1. Open Export (⬇ icon)
2. **Database CSV** (top section): click `flows`, `certificates`, or `comparisons` to download immediately
3. **HAR Export**: click "Export .har" → import into Chrome DevTools (Network tab → ⬆ button) or Firefox
4. **PCAP Export**: click "Export .pcap" → open in Wireshark (File → Open)
5. **JSON Export**: full flow metadata with entropy values and channel comparison data
6. **JA3/JA4 Fingerprints**: one row per TLS flow — identifies the client TLS library

**JA3 fingerprinting explained:**
JA3 computes an MD5 hash from TLS ClientHello fields (cipher suites, extensions, elliptic curves). Different HTTP clients produce distinct fingerprints:
- Chrome: `769,4865-4866-4867...`
- curl: `771,4865-4866-4867...`
- Python requests: different cipher order

---

### 🗄️ DB Schema Browser (`schema` panel)

Direct access to the PostgreSQL database with pagination and schema inspection.

**Step by step:**
1. Open DB Schema (🗄 icon)
2. Click a table: **flows**, **certificates**, or **comparisons**
3. Toggle **Data / Schema** at top-right:
   - Data = paginated rows with colour-coded columns
   - Schema = column names, types, nullability, defaults
4. Use page arrows to browse large tables (20 rows per page)
5. Click **CSV** to download the full table (up to 10,000 rows)

---

### 🔑 Certificate Inspector (`certs` panel)

Inspect TLS 1.3 certificates from intercepted connections.

**Step by step:**
1. Open Certificates (🔑 icon)
2. Click any certificate in the left list
3. Detail shows: Subject, Issuer, Host, TLS version, cipher suite, fingerprint, validity dates
4. Validity indicator: 🟢 valid · 🟡 expiring soon · 🔴 expired
5. Scroll down to see the PEM certificate (copy to verify with `openssl x509 -text -noout`)
6. Click **Refresh** (↺) after new TLS traffic is captured

**Verify a certificate manually:**
```bash
# Save the PEM from the UI, then:
openssl x509 -in cert.pem -text -noout
openssl verify -CAfile certs/ca.crt cert.pem
```

---

### ⚙️ Options & Settings (`options` panel)

Configure proxy behaviour live — no restart needed.

**Key settings:**

| Setting | What it does |
|---------|-------------|
| Upstream Proxy | Chain through corporate proxy, Tor, or Burp Suite |
| SSL Bypass Hosts | Pass these hosts through without MITM |
| Auto-Intercept | Automatically pause all flows matching breakpoint rules |
| Store Request Bodies | Save body bytes to DB (disable to save storage) |
| Map Remote / Local | Redirect a URL to a different server or local file |

**SSL Pinning Bypass (mobile apps):**
1. Download `certs/ca.crt` from the container
2. Android: `adb push ca.crt /system/etc/security/cacerts/`
3. iOS: install via Safari → Settings → Profile
4. For pinned apps: `objection --gadget AppName explore --startup-command "android sslpinning disable"`

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Go 1.22, Gin, Gorilla WebSocket |
| MITM | go-mitmproxy |
| Database | PostgreSQL 16 with pg_trgm |
| Frontend | React 18, TypeScript, Vite, Zustand |
| Styling | Tailwind CSS (dark theme, JetBrains Mono) |
| Infra | Docker Compose, nginx |

## 📁 Directory Structure

```
tlsvision/
├── backend/
│   ├── cmd/server/        # Main: dual TLS+plain servers + API + simulator
│   ├── cmd/proxy/         # Standalone MITM proxy runner
│   ├── cmd/genmitm/       # TLS certificate generator CLI
│   ├── internal/
│   │   ├── api/           # Gin REST + WebSocket hub
│   │   ├── db/            # PostgreSQL layer (search, autocomplete, pagination)
│   │   ├── certs/         # TLS 1.3 cert generation
│   │   ├── compare/       # Shannon entropy + byte-level diff engine
│   │   └── mitm/          # go-mitmproxy addon
│   └── migrations/        # SQL schema + seed data
├── frontend/
│   └── src/components/    # 21 React components
├── scripts/
│   ├── up.sh              # Start (port cleanup → build → health check)
│   ├── down.sh            # Stop
│   └── clean.sh           # Full teardown
├── docker/
│   ├── docker-compose.yml
│   ├── Dockerfile.backend
│   └── Dockerfile.frontend
└── README.md
```

## 🚀 Development

```bash
# Generate TLS certs locally
cd backend && go run ./cmd/genmitm ./certs

# Run backend (requires postgres)
cd backend && POSTGRES_HOST=localhost go run ./cmd/server

# Run frontend dev server (hot reload)
cd frontend && npm install && npm run dev
```

## 💡 Extension Ideas

1. **AI anomaly detection** — flag statistically unusual entropy patterns
2. **Protocol fingerprinting** — JA3/JA4 per-connection in real time
3. **Mobile traffic** — configure Android emulator to use the MITM proxy
4. **Alert rules** — webhook/Slack notifications on flow pattern matches
5. **Multi-session** — multiple browser clients share the same live data
6. **Wireshark integration** — live pcap streaming via named pipe
