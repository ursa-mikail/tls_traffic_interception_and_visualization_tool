import { useState } from 'react'
import {
  Activity, Radio, GitCompare, Search, Wifi, BarChart2, Settings,
  Pause, Send, RotateCcw, Code, Filter, Layers, Target, Shield,
  Download, Clock, Sliders, ArrowLeft, Zap, Lock, Globe, Database,
  Key, Terminal, FileText, Map, ChevronRight, Cpu, Eye,
} from 'lucide-react'
import { useStore } from '../stores/appStore'
import type { PanelKey } from '../stores/appStore'
import clsx from 'clsx'

type Status = 'built' | 'partial' | 'missing'

interface Feature {
  id: string
  title: string
  desc: string
  status: Status
  icon: React.ReactNode
  panel?: PanelKey
  action?: string
}

interface Category {
  id: string
  title: string
  icon: React.ReactNode
  color: string
  borderColor: string
  bgColor: string
  features: Feature[]
}

const STATUS_META: Record<Status, { label: string; dot: string; badge: string; text: string }> = {
  built:   { label: 'Built',   dot: 'bg-emerald', badge: 'bg-emerald/10 border-emerald/30 text-emerald', text: 'text-emerald' },
  partial: { label: 'Partial', dot: 'bg-amber',   badge: 'bg-amber/10   border-amber/30   text-amber',   text: 'text-amber'   },
  missing: { label: 'Missing', dot: 'bg-muted',   badge: 'bg-surface    border-border      text-muted',   text: 'text-muted'   },
}

export function FeatureHub() {
  const [activeCat, setActiveCat] = useState<string | null>(null)
  const { setActivePanel } = useStore()

  function go(panel: PanelKey) { setActivePanel(panel) }

  const categories: Category[] = [
    {
      id: 'inspect',
      title: 'Core Interception & Inspection',
      icon: <Activity className="w-5 h-5" />,
      color: 'text-cyan', borderColor: 'border-cyan/30', bgColor: 'bg-cyan/5',
      features: [
        { id: 'flow-capture', title: 'Flow Capture',          status: 'built',   icon: <Activity className="w-4 h-4" />,  panel: 'flows',     action: 'Open Flow Inspector',   desc: 'TLS + plaintext flows captured, stored in PostgreSQL, streamed live via WebSocket' },
        { id: 'realtime',     title: 'Real-time Stream',      status: 'built',   icon: <Radio className="w-4 h-4" />,     panel: 'live',      action: 'Open Live Stream',      desc: 'Live event feed with type-coloured rows, 200-event scrollback and live counters' },
        { id: 'hex-ascii',    title: 'Hex / ASCII / Entropy', status: 'built',   icon: <Code className="w-4 h-4" />,      panel: 'flows',     action: 'Inspect a Flow',        desc: 'PayloadInspector with hex dump, ASCII, UTF-8, binary and byte diff views' },
        { id: 'full-frame',   title: 'Full Payload Frame',    status: 'built',   icon: <Layers className="w-4 h-4" />,    panel: 'flows',     action: 'Open Flow Inspector',   desc: 'Full-screen frame inspector with search, copy and download — open from any flow detail panel' },
        { id: 'intercept',    title: 'Intercept & Pause',     status: 'built',   icon: <Pause className="w-4 h-4" />,     panel: 'intercept', action: 'Open Intercept',        desc: 'Stop a live flow, hold it at the proxy, inspect and edit, then resume or drop' },
        { id: 'flow-edit',    title: 'Flow Edit & Mutate',    status: 'built',   icon: <Code className="w-4 h-4" />,      panel: 'intercept', action: 'Open Intercept',        desc: 'Edit headers, body, URL and method of a paused flow before forwarding to destination' },
      ],
    },
    {
      id: 'replay',
      title: 'Replay & Scripting',
      icon: <RotateCcw className="w-5 h-5" />,
      color: 'text-violet', borderColor: 'border-violet/30', bgColor: 'bg-violet/5',
      features: [
        { id: 'client-replay', title: 'Client Replay',      status: 'built', icon: <Send className="w-4 h-4" />,       panel: 'replay',  action: 'Open Replay',   desc: 'Re-send a captured request to the server; diff the new response against the original' },
        { id: 'server-replay', title: 'Server Replay',      status: 'built', icon: <RotateCcw className="w-4 h-4" />,  panel: 'replay',  action: 'Open Replay',   desc: 'Replay a saved server response back to the client without touching the origin server' },
        { id: 'replay-queue',  title: 'Replay Queue',       status: 'built', icon: <Activity className="w-4 h-4" />,   panel: 'replay',  action: 'Open Replay',   desc: 'Queue multiple flows for batch replay with configurable delay between requests' },
        { id: 'script-inject', title: 'Script Injection',   status: 'built', icon: <Terminal className="w-4 h-4" />,   panel: 'scripts', action: 'Open Scripts',  desc: 'JS/Go/Python addon scripts that run on every intercepted flow with live output log' },
        { id: 'breakpoints',   title: 'Breakpoint Rules',   status: 'built', icon: <Zap className="w-4 h-4" />,        panel: 'intercept', action: 'Open Intercept', desc: 'Auto-intercept flows matching filter rules: ~u /login, ~m POST — with pause/log/drop actions' },
      ],
    },
    {
      id: 'search',
      title: 'Search, Filter & Decode',
      icon: <Search className="w-5 h-5" />,
      color: 'text-amber', borderColor: 'border-amber/30', bgColor: 'bg-amber/5',
      features: [
        { id: 'search-ac',    title: 'Search + Autocomplete',    status: 'built', icon: <Search className="w-4 h-4" />,  panel: 'flows',  action: 'Search Flows',   desc: 'Debounced search with pg_trgm full-text indexing and live DB suggestions' },
        { id: 'ch-filter',    title: 'Channel Filter',           status: 'built', icon: <Filter className="w-4 h-4" />,  panel: 'flows',  action: 'Filter Flows',   desc: 'Filter all flows by tls / plaintext / both channel with one click in the topbar' },
        { id: 'expr-filter',  title: 'Expression Filter',        status: 'built', icon: <Code className="w-4 h-4" />,    panel: 'flows',  action: 'Open Flows',     desc: 'mitmproxy-style syntax: ~u /login & ~m POST | ~s 4xx with full boolean operators' },
        { id: 'protobuf',     title: 'Protobuf / gRPC Decode',   status: 'built', icon: <Cpu className="w-4 h-4" />,     panel: 'decode', action: 'Open Decoder',   desc: 'Auto-detect and tree-render protobuf, gRPC, msgpack, CBOR binary payloads' },
        { id: 'ws-frames',    title: 'WebSocket Frames',         status: 'partial', icon: <Layers className="w-4 h-4" />, panel: 'decode', action: 'Open Decoder',  desc: 'Capture and display individual WebSocket frames with per-frame payload inspector' },
        { id: 'http2',        title: 'HTTP/2 & HTTP/3',          status: 'built', icon: <Zap className="w-4 h-4" />,     panel: 'decode', action: 'Open Decoder',   desc: 'Frame-level HPACK header decoding and stream multiplexing display' },
      ],
    },
    {
      id: 'network',
      title: 'Network Scanning & Sniffing',
      icon: <Wifi className="w-5 h-5" />,
      color: 'text-emerald', borderColor: 'border-emerald/30', bgColor: 'bg-emerald/5',
      features: [
        { id: 'port-scan',    title: 'Local Port Scanner',       status: 'built',   icon: <Target className="w-4 h-4" />, panel: 'scanner', action: 'Open Scanner',   desc: 'Sweep localhost for active services, show latency, one-click add as sniffer target' },
        { id: 'sniff-target', title: 'IP:Port Sniffer Targets',  status: 'built',   icon: <Eye className="w-4 h-4" />,    panel: 'scanner', action: 'Open Scanner',   desc: 'Add any host:port with protocol, toggle on/off, live flow and byte counts per target' },
        { id: 'target-focus', title: 'Target Focus & Mute',      status: 'built',   icon: <Shield className="w-4 h-4" />, panel: 'scanner', action: 'Manage Targets', desc: 'Mute individual targets to reduce noise while keeping capture active' },
        { id: 'transparent',  title: 'Transparent Proxy',        status: 'partial', icon: <Globe className="w-4 h-4" />,  panel: 'options', action: 'Open Options',   desc: 'OS-level iptables/pf redirect toggle — clients need no proxy configuration' },
        { id: 'dns-spoof',    title: 'DNS Spoofing',             status: 'partial', icon: <Map className="w-4 h-4" />,    panel: 'options', action: 'Open Options',   desc: 'Intercept DNS queries to redirect domain traffic through proxy automatically' },
      ],
    },
    {
      id: 'analysis',
      title: 'Analysis & Export',
      icon: <BarChart2 className="w-5 h-5" />,
      color: 'text-rose', borderColor: 'border-rose/30', bgColor: 'bg-rose/5',
      features: [
        { id: 'csv',       title: 'CSV Export',            status: 'built', icon: <Download className="w-4 h-4" />,   panel: 'export',  action: 'Open Export',   desc: 'Download any DB table as CSV from the schema browser with one click' },
        { id: 'entropy',   title: 'Entropy Analysis',      status: 'built', icon: <BarChart2 className="w-4 h-4" />,  panel: 'compare', action: 'Compare View',  desc: 'Shannon entropy heatmap, per-flow and per-channel comparison with radar chart' },
        { id: 'dual',      title: 'Dual Channel Compare',  status: 'built', icon: <GitCompare className="w-4 h-4" />, panel: 'compare', action: 'Compare View',  desc: 'Side-by-side TLS vs plaintext byte diff, entropy delta, size comparison charts' },
        { id: 'har',       title: 'HAR Export',            status: 'built', icon: <FileText className="w-4 h-4" />,   panel: 'export',  action: 'Open Export',   desc: 'HTTP Archive for Chrome DevTools / Firefox — includes all headers, timing and TLS metadata' },
        { id: 'pcap',      title: 'PCAP Export',           status: 'built', icon: <Download className="w-4 h-4" />,   panel: 'export',  action: 'Open Export',   desc: 'Wireshark-compatible packet capture — import directly for deep packet analysis' },
        { id: 'ja3',       title: 'JA3/JA4 Fingerprints', status: 'built', icon: <Key className="w-4 h-4" />,        panel: 'export',  action: 'Open Export',   desc: 'TLS client fingerprints computed from handshake parameters — identify client library' },
        { id: 'timeline',  title: 'Timeline / Waterfall',  status: 'built', icon: <Clock className="w-4 h-4" />,      panel: 'timeline', action: 'Open Timeline', desc: 'Chrome DevTools-style waterfall chart of request timing across all captured flows' },
      ],
    },
    {
      id: 'options',
      title: 'Options & Settings',
      icon: <Settings className="w-5 h-5" />,
      color: 'text-faint', borderColor: 'border-border', bgColor: 'bg-surface/30',
      features: [
        { id: 'certs-view', title: 'Certificate Inspector',  status: 'built', icon: <Key className="w-4 h-4" />,      panel: 'certs',   action: 'Open Certificates', desc: 'Full TLS 1.3 cert chain with PEM view, validity countdown and cipher suite details' },
        { id: 'live-opts',  title: 'Live Options Editor',    status: 'built', icon: <Sliders className="w-4 h-4" />,  panel: 'options', action: 'Open Options',      desc: 'Change proxy settings without restarting — upstream proxy, SSL bypass, capture limits' },
        { id: 'upstream',   title: 'Upstream Proxy Chain',   status: 'built', icon: <Globe className="w-4 h-4" />,    panel: 'options', action: 'Open Options',      desc: 'Forward intercepted traffic through another proxy (corporate gateway, Tor, Burp Suite)' },
        { id: 'ssl-bypass', title: 'SSL Pinning Bypass',     status: 'built', icon: <Lock className="w-4 h-4" />,     panel: 'options', action: 'Open Options',      desc: 'Guide for injecting CA into mobile app trust store — iOS, Android, Frida instructions' },
        { id: 'map-remote', title: 'Map Remote / Local',     status: 'built', icon: <Map className="w-4 h-4" />,      panel: 'options', action: 'Open Options',      desc: 'Redirect matched URLs to a different server or local file on-the-fly' },
        { id: 'schema-br',  title: 'DB Schema Browser',      status: 'built', icon: <Database className="w-4 h-4" />, panel: 'schema',  action: 'Open Schema',       desc: 'Paginated table browser with data/schema toggle and CSV export for every table' },
      ],
    },
  ]

  const activeCategory = categories.find(c => c.id === activeCat)
  const allFeatures    = categories.flatMap(c => c.features)
  const counts = {
    built:   allFeatures.filter(f => f.status === 'built').length,
    partial: allFeatures.filter(f => f.status === 'partial').length,
    missing: allFeatures.filter(f => f.status === 'missing').length,
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          {activeCat && (
            <button onClick={() => setActiveCat(null)}
              className="flex items-center gap-1 text-muted hover:text-body text-xs font-ui transition-colors mr-1">
              <ArrowLeft className="w-3.5 h-3.5" /> All categories
            </button>
          )}
          <h2 className="text-sm font-display font-semibold text-bright">
            {activeCategory ? activeCategory.title : 'Feature Hub'}
          </h2>
          {!activeCat && <span className="text-xs font-mono text-muted">— click a category to explore</span>}
        </div>
        <div className="flex items-center gap-3 text-xs font-mono">
          <span className="flex items-center gap-1.5 text-emerald"><div className="w-2 h-2 rounded-full bg-emerald" />{counts.built} built</span>
          <span className="flex items-center gap-1.5 text-amber"><div className="w-2 h-2 rounded-full bg-amber" />{counts.partial} partial</span>
          {counts.missing > 0 && <span className="flex items-center gap-1.5 text-muted"><div className="w-2 h-2 rounded-full bg-muted" />{counts.missing} missing</span>}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-5">
        {!activeCat ? (
          /* Category grid */
          <div className="grid grid-cols-3 gap-4">
            {categories.map(cat => {
              const built   = cat.features.filter(f => f.status === 'built').length
              const partial = cat.features.filter(f => f.status === 'partial').length
              const missing = cat.features.filter(f => f.status === 'missing').length
              const total   = cat.features.length
              return (
                <button key={cat.id} onClick={() => setActiveCat(cat.id)}
                  className={clsx('text-left p-4 rounded-xl border transition-all duration-150 group hover:shadow-lg hover:-translate-y-0.5', cat.bgColor, cat.borderColor)}>
                  <div className={clsx('flex items-center gap-2 mb-3', cat.color)}>
                    {cat.icon}
                    <span className="text-sm font-display font-semibold">{cat.title}</span>
                    <ChevronRight className="w-3.5 h-3.5 ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <div className="space-y-1.5 mb-3">
                    {cat.features.map(f => (
                      <div key={f.id} className="flex items-center gap-2">
                        <div className={clsx('w-1.5 h-1.5 rounded-full shrink-0', STATUS_META[f.status].dot)} />
                        <span className="text-xs font-ui text-faint truncate">{f.title}</span>
                        <span className={clsx('text-[9px] font-mono ml-auto shrink-0', STATUS_META[f.status].text)}>
                          {STATUS_META[f.status].label}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono text-muted">
                      <span>{built}/{total} built</span>
                      <span>{Math.round((built / total) * 100)}%</span>
                    </div>
                    <div className="h-1.5 bg-subtle rounded-full overflow-hidden flex">
                      <div className="bg-emerald h-full rounded-l-full" style={{ width: `${(built / total) * 100}%` }} />
                      <div className="bg-amber h-full" style={{ width: `${(partial / total) * 100}%` }} />
                      <div className="bg-muted/30 h-full" style={{ width: `${(missing / total) * 100}%` }} />
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        ) : (
          /* Feature boxes */
          <div className="grid grid-cols-3 gap-4">
            {activeCategory!.features.map(feat => {
              const meta      = STATUS_META[feat.status]
              const clickable = !!feat.panel
              return (
                <div key={feat.id}
                  className={clsx(
                    'flex flex-col p-4 rounded-xl border transition-all duration-150',
                    clickable ? 'cursor-pointer hover:shadow-lg hover:-translate-y-0.5 group' : '',
                    feat.status === 'built'   ? 'bg-surface border-border hover:border-emerald/30' :
                    feat.status === 'partial' ? 'bg-surface border-border hover:border-amber/30'   :
                                               'bg-surface/40 border-border/50'
                  )}
                  onClick={() => feat.panel && go(feat.panel)}
                >
                  <div className="flex items-start gap-2 mb-2">
                    <span className={clsx('p-1.5 rounded-md shrink-0',
                      feat.status === 'built'   ? 'bg-emerald/10 text-emerald' :
                      feat.status === 'partial' ? 'bg-amber/10   text-amber'   :
                                                  'bg-surface     text-muted'
                    )}>{feat.icon}</span>
                    <span className={clsx('text-sm font-display font-medium leading-tight',
                      feat.status === 'missing' ? 'text-muted' : 'text-body'
                    )}>{feat.title}</span>
                  </div>

                  <span className={clsx('inline-flex items-center gap-1.5 text-[10px] font-mono px-2 py-0.5 rounded-full border mb-2 w-fit', meta.badge)}>
                    <div className={clsx('w-1.5 h-1.5 rounded-full', meta.dot)} />
                    {meta.label}
                  </span>

                  <p className="text-xs font-ui text-muted leading-relaxed flex-1">{feat.desc}</p>

                  {feat.action && feat.panel && (
                    <button onClick={e => { e.stopPropagation(); go(feat.panel!) }}
                      className={clsx(
                        'mt-3 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-ui font-medium border transition-colors',
                        feat.status === 'built'
                          ? 'border-emerald/30 text-emerald hover:bg-emerald/10'
                          : 'border-amber/30 text-amber hover:bg-amber/10'
                      )}>
                      {feat.action} <ChevronRight className="w-3 h-3" />
                    </button>
                  )}

                  {feat.status === 'missing' && (
                    <div className="mt-3 text-[10px] font-mono text-muted/60 border-t border-border/50 pt-2">
                      Not yet implemented
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
