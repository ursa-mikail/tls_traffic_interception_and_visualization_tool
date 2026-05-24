import { useState } from 'react'
import { CheckCircle, ChevronRight, ChevronDown, Play, Pause, RotateCcw, Search, Terminal,
         Activity, GitCompare, Target, Download, Settings, Code, Cpu, Clock, Database,
         Key, Wifi, Shield, ArrowRight, BookOpen, Zap, Info, Lock, Globe } from 'lucide-react'
import { useStore } from '../stores/appStore'
import type { PanelKey } from '../stores/appStore'
import clsx from 'clsx'

interface Step { text: string; tip?: string }
interface Feature {
  id: string
  title: string
  icon: React.ReactNode
  panel: PanelKey
  tagline: string
  why: string
  steps: Step[]
  shortcuts?: string[]
  pitfalls?: string[]
  color: string
}

const FEATURES: Feature[] = [
  {
    id: 'flows', title: 'Flow Inspector', panel: 'flows', color: 'text-cyan',
    icon: <Activity className="w-4 h-4" />,
    tagline: 'Your main view — every captured network request in real time',
    why: 'See all TLS-encrypted and plaintext traffic side-by-side. The simulator generates live traffic every 2 seconds so there is always data to explore.',
    steps: [
      { text: 'Open Flow Inspector from the sidebar (⚡ icon)', tip: 'This is the default landing panel' },
      { text: 'Rows appear automatically — each is one HTTP request/response pair' },
      { text: 'Read the columns: METHOD → STATUS → HOST → PATH → CHANNEL → TLS size → PLAIN size → DIFF % → ENTROPY → TIME' },
      { text: 'Click any row to open the detail panel on the right' },
      { text: 'The detail panel shows TLS info, channel comparison boxes, entropy bars, and headers' },
      { text: 'Click "Quick preview →" in the detail panel to see hex/ASCII/entropy inline', tip: 'Or "Open full frame inspector" for a full-screen byte viewer' },
      { text: 'Use pagination at the bottom to page through older flows' },
    ],
    shortcuts: ['Click a row → detail panel opens on right', 'Click again → closes the detail panel', 'New rows flash cyan when they appear live'],
    pitfalls: ['If no flows appear, check the backend is running: curl http://localhost:3001/api/v1/health', 'The ENTROPY column shows 7–8 for TLS (random-looking) and 2–5 for plaintext (structured)'],
  },
  {
    id: 'search', title: 'Search & Expression Filter', panel: 'flows', color: 'text-amber',
    icon: <Search className="w-4 h-4" />,
    tagline: 'Find exactly what you need with live search and mitmproxy-style filter syntax',
    why: 'When you have hundreds of flows, search and filtering lets you zero in on the specific request you care about.',
    steps: [
      { text: 'Press ⌘K (or Ctrl+K) to focus the search bar', tip: 'Or click the search box in the topbar' },
      { text: 'Start typing — suggestions from the database appear after 2 characters' },
      { text: 'Click a suggestion or press Enter to apply the search' },
      { text: 'Use the channel filter tabs: ALL · TLS · PLAINTEXT · BOTH', tip: 'Click once to filter, click "all" to reset' },
      { text: 'For advanced filtering, use the expression bar below the column headers' },
      { text: 'Type ~u /login to match flows whose URL contains /login' },
      { text: 'Combine with &: ~u /login & ~m POST — only POST requests to /login' },
      { text: 'Use | for OR: ~s 4xx | ~s 5xx — all error responses' },
      { text: 'Prefix with ! to negate: ! ~u /health — exclude health checks' },
      { text: 'Click the ? button in the expression bar for the full field reference', tip: 'Fields: ~u URL, ~m Method, ~s Status, ~h Header, ~d Domain, ~c Channel, ~t Duration, ~e Entropy' },
    ],
    shortcuts: ['⌘K / Ctrl+K — focus search', 'Esc — clear and close', 'Click "?" in filter bar — show help + examples'],
    pitfalls: ['Search is case-insensitive', '~s 4xx matches any 4xx status (400, 401, 403…)', 'Expression filter runs client-side on the current page; use the search bar to narrow server-side first'],
  },
  {
    id: 'intercept', title: 'Intercept & Pause', panel: 'intercept', color: 'text-rose',
    icon: <Pause className="w-4 h-4" />,
    tagline: "Stop live traffic mid-flight, inspect and mutate it, then decide its fate",
    why: "This is mitmproxy's signature feature. Intercepting lets you modify requests before they reach the server — changing credentials, injecting headers, or testing how a server handles unexpected input.",
    steps: [
      { text: 'Open Intercept from the sidebar (⏸ icon)' },
      { text: 'Review the built-in rules on the lower-left — ~u /login is enabled by default', tip: 'Rules use the same ~u, ~m, ~s, ~h syntax as the expression filter' },
      { text: 'Add a rule: type a pattern like /api in the pattern box, choose ~u, set action to pause, click Add rule' },
      { text: 'Click "Start intercepting" — the button turns red and shows a pulsing dot' },
      { text: 'Within ~3 seconds a flow matching your rule appears in the "Paused flows" list on the left' },
      { text: 'Click the paused flow to select it — the editor opens on the right' },
      { text: 'In the Request tab: change the method or URL' },
      { text: 'In the Headers tab: add, edit, or delete any header' },
      { text: 'In the Body tab: edit the JSON body directly, then click "Format JSON" to pretty-print' },
      { text: 'Click Forward → your modified request is sent to the server', tip: 'The client was waiting this whole time — now it gets the server response' },
      { text: 'Or click Drop → the flow is rejected and the client receives an error' },
    ],
    shortcuts: ['Forward = send (possibly modified) request to server', 'Drop = reject entirely, client gets an error', 'Edit = enter editing mode for that flow', 'Rules: ✓ checkbox toggles a rule on/off'],
    pitfalls: ['The client is waiting while a flow is paused — forward or drop promptly', 'Only flows matching enabled rules are intercepted', '"log" action records without pausing; "drop" rejects without pause'],
  },
  {
    id: 'replay', title: 'Flow Replay', panel: 'replay', color: 'text-violet',
    icon: <RotateCcw className="w-4 h-4" />,
    tagline: 'Re-send captured requests or serve saved responses without touching the origin server',
    why: 'Replay lets you reproduce bugs, test idempotency, benchmark endpoints, and mock APIs — all from captured traffic.',
    steps: [
      { text: 'Open Replay from the sidebar (↺ icon)' },
      { text: 'Three demo flows appear immediately — no setup needed' },
      { text: 'Click "Client replay" on any flow — a real (simulated) request is sent to the server', tip: 'The result appears in the diff view on the right within 1–2 seconds' },
      { text: 'Click "Server replay" — the saved response is returned to the client without hitting the server' },
      { text: 'View the diff panel: 8 metric cards compare original vs replayed response (status, time, size, diff%)' },
      { text: 'Side-by-side response bodies show what changed between the original and the replay' },
      { text: 'Click a history entry on the left to re-inspect any previous replay result' },
      { text: 'To replay a real captured flow: go to Flow Inspector, click any row, then come back to Replay', tip: 'The selected flow moves to the top of the list automatically' },
      { text: 'Use "Add to queue" to batch multiple flows, then "Run all" to replay them in sequence' },
    ],
    shortcuts: ['Client replay = re-sends request to live server', 'Server replay = returns cached response, no network call', 'Queue = batch replay multiple flows in order'],
    pitfalls: ['Identical responses mean the server is stateless (good for idempotency)', 'Different responses may mean the server state changed between capture and replay', 'Demo flows use simulated data; real flows require the backend to be running'],
  },
  {
    id: 'scripts', title: 'Script Injection', panel: 'scripts', color: 'text-emerald',
    icon: <Terminal className="w-4 h-4" />,
    tagline: 'Run custom code on every intercepted flow — transform, filter, alert, or log automatically',
    why: 'Scripts let you automate what you would otherwise do manually: inject auth tokens, block trackers, detect anomalies, or transform responses on-the-fly.',
    steps: [
      { text: 'Open Scripts from the sidebar (> icon)' },
      { text: 'A starter script "Log all flows" is pre-loaded — read it to understand the API' },
      { text: 'Click the + button to see script templates', tip: 'Templates: Log all flows, Add auth header, Block tracking, Rate limit detector' },
      { text: 'Select "Add auth header" template — it injects Authorization on every request to api.example.com' },
      { text: 'Read the code — onRequest(flow) runs before the request reaches the server; onResponse(flow) runs after' },
      { text: 'Edit the code directly in the editor — change the host condition or header value' },
      { text: 'Click "Run" to test the script against the current flow' },
      { text: 'Watch the output log at the bottom — [INFO], [WARN], [ERROR], [SUCCESS] entries appear' },
      { text: 'Click the ✓ checkbox in the left panel to enable — the script now runs on every intercepted flow' },
      { text: 'Use flow.action = "drop" in onRequest to reject a flow from script logic' },
    ],
    shortcuts: ['onRequest(flow) — runs before request sent to server', 'onResponse(flow) — runs after server responds', 'log(msg) — writes to output log', 'log(msg, "warn") — coloured warn entry', 'flow.action = "drop" — reject the flow'],
    pitfalls: ['Scripts run in a sandboxed JS environment — no network or file access', 'Syntax errors show in the output log with [ERROR]', 'Enable the ✓ checkbox to make a script active — just running it once does not keep it on'],
  },
  {
    id: 'compare', title: 'Dual Channel Compare', panel: 'compare', color: 'text-cyan',
    icon: <GitCompare className="w-4 h-4" />,
    tagline: 'Visualise the fundamental difference between encrypted and plaintext traffic',
    why: 'The same data sent over TLS vs plaintext looks completely different at the byte level. This panel makes that difference viscerally clear through live charts.',
    steps: [
      { text: 'Open Dual Channel from the sidebar (⚖ icon)' },
      { text: 'Read the explanation banner at the top — it explains the two-server architecture' },
      { text: 'Watch the live charts update every few seconds as the simulator captures flows' },
      { text: 'Entropy chart (top-left): TLS bars should sit near 7.8–8.0; plaintext near 2–5' },
      { text: 'Byte difference chart (top-right): shows how different TLS and plaintext bytes are for the same payload', tip: 'TLS typically shows 95–100% difference — identical data looks completely different' },
      { text: 'Payload size chart (bottom-left): TLS adds overhead vs plaintext baseline' },
      { text: 'Radar chart (bottom-right): compares Privacy, Entropy, Speed, Overhead across both channels' },
      { text: 'The centre metric card shows the latest byte difference percentage' },
    ],
    shortcuts: ['Charts update live from WebSocket events', 'Hover bars for exact values', 'Radar chart shows 5 dimensions simultaneously'],
    pitfalls: ['Charts are empty until the simulator generates "both" channel flows', 'Entropy near 8.0 = maximally random (encrypted); near 0 = highly structured (plain text)'],
  },
  {
    id: 'decode', title: 'Binary Decoder', panel: 'decode', color: 'text-violet',
    icon: <Cpu className="w-4 h-4" />,
    tagline: 'Decode protobuf, gRPC, msgpack, CBOR and HTTP/2 payloads into human-readable trees',
    why: 'Modern APIs rarely send plain JSON. gRPC uses protobuf, IoT devices use CBOR, high-performance APIs use msgpack. This panel decodes them all.',
    steps: [
      { text: 'Open Decode from the sidebar (⬡ icon)' },
      { text: 'Five demo formats are available immediately — click any button: gRPC, MessagePack, CBOR, HTTP/2, JSON' },
      { text: 'The tree view on the left shows decoded fields with types and values', tip: 'Click the ▶ arrows to expand nested messages' },
      { text: 'Change format with the tabs at top-right: auto, protobuf, msgpack, cbor, json, grpc, http2' },
      { text: '"auto" detects the format from the flow metadata — use it when unsure' },
      { text: 'For gRPC: note the service/method header, stream_id, and HTTP/2 context' },
      { text: 'For HTTP/2: three frames shown — HEADERS (request), DATA (body), HEADERS (response)' },
      { text: 'Paste raw hex or base64 bytes in the right panel to decode manually', tip: 'Example hex: 08 01 12 06 75 73 65 72 31' },
      { text: 'To decode a real flow: select it in Flow Inspector first, then open Decode' },
    ],
    shortcuts: ['▶ / ▼ — expand/collapse nested fields', 'Format tabs — override auto-detection', 'Paste panel (right) — manual hex/base64 decode'],
    pitfalls: ['Auto-detection uses heuristics — override with the format tabs if wrong', 'Real protobuf decoding requires a .proto schema; this shows wire-format fields', 'HTTP/2 HPACK decoding shows headers after decompression'],
  },
  {
    id: 'timeline', title: 'Timeline / Waterfall', panel: 'timeline', color: 'text-amber',
    icon: <Clock className="w-4 h-4" />,
    tagline: 'Chrome DevTools-style waterfall of all captured flows over time',
    why: 'A waterfall view reveals timing patterns: slow requests, parallel requests, and bottlenecks that are invisible in a list view.',
    steps: [
      { text: 'Open Timeline from the sidebar (⏱ icon)' },
      { text: 'Each row is one captured flow — sorted by capture time (oldest left)' },
      { text: 'The coloured bar shows when the request was captured (horizontal position) and how long it took (bar width)', tip: 'Cyan = TLS, green = plaintext, purple = both channels' },
      { text: 'Hover any bar to see exact URL, duration, and channel in a tooltip' },
      { text: 'Read the columns: METHOD · HOST · PATH · STATUS · TIME · [waterfall bar] · SIZE' },
      { text: 'The summary bar at the bottom shows: total span, slowest request, average duration, total bytes captured' },
      { text: 'The view auto-refreshes every 5 seconds — new flows append on the right' },
    ],
    shortcuts: ['Bar colour = channel (cyan/green/purple)', 'Bar width = relative duration', 'Bar position = when it was captured (left = older)'],
    pitfalls: ['If all bars look the same width, the simulator requests are similar in speed — capture real traffic for more variation', 'Total span resets if you refresh the page'],
  },
  {
    id: 'scanner', title: 'Network Scanner & Sniffer Targets', panel: 'scanner', color: 'text-emerald',
    icon: <Target className="w-4 h-4" />,
    tagline: 'Discover active local services and route any host:port through the MITM proxy',
    why: 'Before you can intercept traffic, you need to know what is running and where. The scanner finds it; the targets panel routes it.',
    steps: [
      { text: 'Open Network Scanner from the sidebar (🎯 icon)' },
      { text: 'Click "Scan localhost" — the scanner checks 19 common ports' },
      { text: 'Open ports appear in green with their service name and latency', tip: 'TLSVision\'s own ports (3001, 8080, 8443, etc.) always show as open' },
      { text: 'Click "+ sniff" on any open port to add it as a sniffer target' },
      { text: 'In the Sniffer Targets section, click "Start" to begin routing that target through the MITM proxy' },
      { text: 'The flow counter and byte counter update live as traffic is captured' },
      { text: 'Click the 🔇 (mute) button to keep capturing but hide flows from the Flow Inspector', tip: 'Useful for noisy targets like health check endpoints' },
      { text: 'Add a custom target: enter host, port (e.g. 192.168.1.10, 9090), choose HTTPS/HTTP/TCP, click Add target' },
      { text: 'Use "Mute all" to silence all targets at once, then "Unmute all" to restore' },
      { text: 'The active count badge in the header shows how many targets are currently tracking' },
    ],
    shortcuts: ['Start/Stop — toggle interception for a target', 'Mute — keep capturing, hide from Flow Inspector', '# badge — target number for easy identification', 'Mute all / Unmute all — bulk control'],
    pitfalls: ['Targets must have the CA certificate trusted to intercept HTTPS (see Certificates panel)', 'TCP targets show raw bytes, not decoded HTTP'],
  },
  {
    id: 'export', title: 'Export & Analysis', panel: 'export', color: 'text-rose',
    icon: <Download className="w-4 h-4" />,
    tagline: 'Export captured flows as HAR, PCAP, JSON, or JA3 fingerprints with one click',
    why: 'Export lets you take your captured data into other tools: Wireshark for deep packet analysis, Chrome DevTools for performance profiling, or a spreadsheet for reporting.',
    steps: [
      { text: 'Open Export from the sidebar (⬇ icon)' },
      { text: 'Database Tables section: click any table (flows, certificates, comparisons) to download as CSV immediately' },
      { text: 'HAR Export: click "Export .har" — downloads an HTTP Archive compatible with Chrome DevTools and Firefox', tip: 'In Chrome: DevTools → Network tab → Import HAR file (⬆ button)' },
      { text: 'PCAP Export: click "Export .pcap" — downloads a packet capture for Wireshark', tip: 'In Wireshark: File → Open → select the .pcap file' },
      { text: 'JSON Export: click "Export .json" — all flows with full metadata including entropy and channel comparison data' },
      { text: 'JA3/JA4 Fingerprints: click "Export .csv" — one fingerprint row per TLS flow', tip: 'JA3 identifies the TLS client library (Chrome, curl, Python requests, etc.) from handshake parameters' },
      { text: 'The size badge appears next to each button after export completes' },
    ],
    shortcuts: ['CSV export is instant — no loading', 'HAR/PCAP/JSON fetch all pages of flows before downloading', 'JA3 CSV only includes flows with TLS version data'],
    pitfalls: ['PCAP is a stub format — full raw packet capture requires kernel-level socket access (libpcap/winpcap)', 'HAR does not include encrypted body bytes — only decrypted/plaintext content'],
  },
  {
    id: 'schema', title: 'DB Schema Browser', panel: 'schema', color: 'text-cyan',
    icon: <Database className="w-4 h-4" />,
    tagline: 'Browse the live PostgreSQL database with pagination, schema inspection and CSV download',
    why: 'The schema browser gives you direct access to the underlying data — useful for debugging, reporting, or understanding exactly what is stored.',
    steps: [
      { text: 'Open DB Schema from the sidebar (🗄 icon)' },
      { text: 'Three tables in the left sidebar: flows, certificates, comparisons' },
      { text: 'Click any table — its rows appear with automatic pagination (20 rows per page)' },
      { text: 'Toggle "Data" / "Schema" at the top-right to switch between table rows and column definitions' },
      { text: 'Schema view shows: column name, data type, nullable, and default value' },
      { text: 'Data view: columns are colour-coded — cyan for TLS values, green for channel, amber for entropy' },
      { text: 'Use the page arrows at the bottom to page through large tables' },
      { text: 'Click "CSV" to download the entire table (up to 10,000 rows) as a CSV file', tip: 'The filename includes the table name and a timestamp' },
    ],
    shortcuts: ['Data / Schema toggle — switch views', 'CSV button — download entire table', 'Pagination — 20 rows per page'],
    pitfalls: ['plain_bytes and tls_bytes columns show as empty strings in the table view — use the payload inspector in Flow Inspector to see byte content', 'comparisons table is populated only for "both" channel flows'],
  },
  {
    id: 'certs', title: 'Certificate Inspector', panel: 'certs', color: 'text-amber',
    icon: <Key className="w-4 h-4" />,
    tagline: 'Inspect TLS 1.3 certificates captured from intercepted connections',
    why: 'Certificates tell you who signed the connection, what cipher was negotiated, and when it expires. Essential for debugging TLS issues and verifying security posture.',
    steps: [
      { text: 'Open Certificates from the sidebar (🔑 icon)' },
      { text: 'Three demo certificates are pre-seeded: api.example.com, cdn.example.com, localhost' },
      { text: 'Click any certificate in the left list to inspect it' },
      { text: 'Detail panel shows: Subject, Issuer, Host, TLS Version, Cipher Suite, Fingerprint, Valid From, Valid Until' },
      { text: 'Green = valid; amber = expires within 30 days; red = expired' },
      { text: 'Scroll down to the PEM section — the raw certificate in base64 format', tip: 'Copy the PEM to verify it with: openssl x509 -in cert.pem -text -noout' },
      { text: 'The TLS 1.3 Handshake info box explains the cipher suite in plain language' },
      { text: 'Click Refresh (↺) to reload certificates after new TLS traffic is captured' },
    ],
    shortcuts: ['Green dot = valid cert', 'Amber dot = expiring soon', 'Red dot = expired', 'Refresh button = reload from database'],
    pitfalls: ['Certificates are only captured for flows intercepted by the MITM proxy', 'The seeded demo certs have placeholder PEM data — real captures show actual certificate bytes'],
  },
  {
    id: 'options', title: 'Options & Settings', panel: 'options', color: 'text-faint',
    icon: <Settings className="w-4 h-4" />,
    tagline: 'Configure the proxy behaviour live — no restart needed',
    why: 'Settings let you adapt the proxy for your environment: chain through a corporate proxy, exclude specific hosts from interception, or limit stored body sizes.',
    steps: [
      { text: 'Open Options from the sidebar (⚙ icon)' },
      { text: 'Proxy Configuration: enter an upstream proxy URL (e.g. http://corp-proxy:8080) to chain traffic through it', tip: 'Supports HTTP, HTTPS, and SOCKS5 upstream proxies' },
      { text: 'SSL Bypass Hosts: enter comma-separated hostnames to pass through without MITM (e.g. internal.corp,pinned-app.io)' },
      { text: 'Auto-Intercept toggle: when ON, all flows matching breakpoint rules pause automatically' },
      { text: 'Store Request Bodies toggle: when OFF, body bytes are not saved to PostgreSQL (reduces storage)' },
      { text: 'Map Remote / Local: add rules to redirect a matched URL to a different server or local file' },
      { text: 'SSL Pinning Bypass section: follow the instructions for iOS/Android/Frida to bypass certificate pinning in mobile apps' },
      { text: 'Click "Save changes" to apply — the proxy picks up changes without restarting' },
      { text: 'Click "Reset" to return all settings to their defaults' },
    ],
    shortcuts: ['Toggle = click to flip on/off', 'Save changes — applies settings live', 'Reset — returns all fields to defaults'],
    pitfalls: ['Upstream proxy auth credentials are stored in memory only — they reset on restart', 'Transparent proxy and DNS spoofing require root/sudo privileges on the host'],
  },
]

function StepItem({ step, index, done, onToggle }: { step: Step; index: number; done: boolean; onToggle: () => void }) {
  return (
    <div className={clsx('flex items-start gap-3 group cursor-pointer py-1.5', done && 'opacity-60')} onClick={onToggle}>
      <button className={clsx(
        'w-5 h-5 rounded-full border-2 shrink-0 mt-0.5 flex items-center justify-center transition-all',
        done ? 'bg-emerald border-emerald' : 'border-border group-hover:border-cyan/50'
      )}>
        {done && <CheckCircle className="w-3.5 h-3.5 text-void" />}
        {!done && <span className="text-[9px] font-mono text-muted">{index + 1}</span>}
      </button>
      <div className="flex-1 min-w-0">
        <p className={clsx('text-sm font-ui leading-relaxed', done ? 'line-through text-muted' : 'text-body')}>{step.text}</p>
        {step.tip && !done && (
          <div className="flex items-start gap-1.5 mt-1">
            <Info className="w-3 h-3 text-cyan shrink-0 mt-0.5" />
            <p className="text-xs font-ui text-cyan/80 leading-relaxed">{step.tip}</p>
          </div>
        )}
      </div>
    </div>
  )
}

export function GuidePanel() {
  const { setActivePanel } = useStore()
  const [activeId, setActiveId]   = useState<string | null>(null)
  const [done, setDone]           = useState<Record<string, Set<number>>>({})
  const [expanded, setExpanded]   = useState<Record<string, boolean>>({})

  const active = FEATURES.find(f => f.id === activeId)

  function toggleStep(featureId: string, stepIndex: number) {
    setDone(prev => {
      const set = new Set(prev[featureId] || [])
      set.has(stepIndex) ? set.delete(stepIndex) : set.add(stepIndex)
      return { ...prev, [featureId]: set }
    })
  }

  function toggle(key: string) {
    setExpanded(prev => ({ ...prev, [key]: !prev[key] }))
  }

  function progress(f: Feature) {
    return ((done[f.id]?.size || 0) / f.steps.length) * 100
  }

  function openFeature(f: Feature) {
    setActiveId(f.id === activeId ? null : f.id)
  }

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left: feature list */}
      <div className="w-64 border-r border-border flex flex-col shrink-0">
        <div className="px-4 py-3 border-b border-border shrink-0">
          <div className="flex items-center gap-2 mb-1">
            <BookOpen className="w-4 h-4 text-cyan" />
            <h2 className="text-sm font-display font-semibold text-bright">Interactive Guide</h2>
          </div>
          <p className="text-xs text-muted font-ui">Step-by-step walkthroughs for every feature. Check off steps as you go.</p>
        </div>

        <div className="flex-1 overflow-y-auto">
          {FEATURES.map(f => {
            const pct   = progress(f)
            const steps = f.steps.length
            const done_ = done[f.id]?.size || 0
            const isActive = activeId === f.id
            return (
              <div key={f.id}>
                <button onClick={() => openFeature(f)}
                  className={clsx('w-full text-left px-4 py-3 border-b border-border/50 transition-colors flex items-center gap-3',
                    isActive ? 'bg-surface border-l-2 border-l-cyan' : 'hover:bg-surface/50')}>
                  <span className={clsx('shrink-0', isActive ? 'text-cyan' : f.color)}>{f.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className={clsx('text-xs font-ui font-medium', isActive ? 'text-bright' : 'text-body')}>{f.title}</span>
                      <span className="text-[10px] font-mono text-muted shrink-0">{done_}/{steps}</span>
                    </div>
                    <div className="h-1 bg-subtle rounded-full overflow-hidden">
                      <div className="h-full bg-emerald rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  {isActive ? <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />}
                </button>
              </div>
            )
          })}
        </div>

        {/* Overall progress */}
        <div className="px-4 py-3 border-t border-border shrink-0 bg-surface/30">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-ui text-muted">Overall progress</span>
            <span className="text-xs font-mono text-emerald">
              {FEATURES.reduce((a, f) => a + (done[f.id]?.size || 0), 0)} / {FEATURES.reduce((a, f) => a + f.steps.length, 0)} steps
            </span>
          </div>
          <div className="h-1.5 bg-subtle rounded-full overflow-hidden">
            <div className="h-full bg-emerald rounded-full transition-all duration-500"
              style={{ width: `${(FEATURES.reduce((a,f) => a + (done[f.id]?.size||0), 0) / FEATURES.reduce((a,f) => a + f.steps.length, 0)) * 100}%` }} />
          </div>
        </div>
      </div>

      {/* Right: feature detail */}
      <div className="flex-1 overflow-auto">
        {!active ? (
          <div className="flex flex-col items-center justify-center h-full gap-6 text-center p-8">
            <div className="w-16 h-16 rounded-2xl bg-surface border border-border flex items-center justify-center">
              <BookOpen className="w-8 h-8 text-muted/30" />
            </div>
            <div className="max-w-md">
              <p className="text-base font-display font-semibold text-bright mb-2">Pick a feature to learn</p>
              <p className="text-sm text-muted font-ui leading-relaxed">
                Each guide walks you through the feature step by step. Check off steps as you complete them — your progress is saved for this session.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 max-w-xl w-full">
              {FEATURES.slice(0,6).map(f => (
                <button key={f.id} onClick={() => openFeature(f)}
                  className={clsx('panel p-3 text-left hover:shadow-md hover:-translate-y-0.5 transition-all', 'hover:border-cyan/30')}>
                  <div className={clsx('mb-2', f.color)}>{f.icon}</div>
                  <div className="text-xs font-ui font-medium text-body">{f.title}</div>
                  <div className="text-[10px] font-ui text-muted mt-0.5">{f.steps.length} steps</div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-6 max-w-3xl space-y-6">
            {/* Header */}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className={clsx('p-2 rounded-lg bg-surface border border-border', active.color)}>{active.icon}</span>
                <div>
                  <h2 className="text-lg font-display font-bold text-bright">{active.title}</h2>
                  <p className="text-sm text-muted font-ui">{active.tagline}</p>
                </div>
                <button
                  onClick={() => setActivePanel(active.panel)}
                  className="ml-auto flex items-center gap-2 px-4 py-2 rounded-md bg-cyan/10 border border-cyan/30 text-cyan text-sm font-ui font-medium hover:bg-cyan/20 transition-colors shrink-0"
                >
                  Open {active.title} <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Why */}
              <div className="p-3 bg-surface/50 rounded-lg border border-border">
                <div className="flex items-start gap-2">
                  <Zap className="w-3.5 h-3.5 text-amber shrink-0 mt-0.5" />
                  <p className="text-sm font-ui text-faint leading-relaxed">{active.why}</p>
                </div>
              </div>
            </div>

            {/* Steps */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-display font-semibold text-bright">Step-by-step walkthrough</h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-muted">{done[active.id]?.size || 0}/{active.steps.length} done</span>
                  {(done[active.id]?.size || 0) > 0 && (
                    <button onClick={() => setDone(prev => ({ ...prev, [active.id]: new Set() }))}
                      className="text-[10px] font-mono text-muted hover:text-rose transition-colors">reset</button>
                  )}
                </div>
              </div>
              <div className="panel p-4 space-y-1 divide-y divide-border/30">
                {active.steps.map((step, i) => (
                  <StepItem key={i} step={step} index={i}
                    done={done[active.id]?.has(i) || false}
                    onToggle={() => toggleStep(active.id, i)} />
                ))}
              </div>
            </div>

            {/* Shortcuts */}
            {active.shortcuts && (
              <div>
                <button onClick={() => toggle(`${active.id}-shortcuts`)}
                  className="flex items-center gap-2 w-full text-sm font-display font-semibold text-bright mb-2 hover:text-cyan transition-colors">
                  {expanded[`${active.id}-shortcuts`] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  Quick reference
                </button>
                {expanded[`${active.id}-shortcuts`] && (
                  <div className="panel p-3 space-y-1.5">
                    {active.shortcuts.map((s, i) => {
                      const [key, ...rest] = s.split(' — ')
                      return (
                        <div key={i} className="flex items-baseline gap-3">
                          <span className="text-xs font-mono text-cyan shrink-0 min-w-[140px]">{key}</span>
                          {rest.length > 0 && <span className="text-xs font-ui text-muted">{rest.join(' — ')}</span>}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Pitfalls */}
            {active.pitfalls && (
              <div>
                <button onClick={() => toggle(`${active.id}-pitfalls`)}
                  className="flex items-center gap-2 w-full text-sm font-display font-semibold text-bright mb-2 hover:text-amber transition-colors">
                  {expanded[`${active.id}-pitfalls`] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  Common gotchas
                </button>
                {expanded[`${active.id}-pitfalls`] && (
                  <div className="panel p-3 space-y-2 bg-amber/5 border-amber/20">
                    {active.pitfalls.map((p, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <Info className="w-3.5 h-3.5 text-amber shrink-0 mt-0.5" />
                        <p className="text-xs font-ui text-faint leading-relaxed">{p}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
