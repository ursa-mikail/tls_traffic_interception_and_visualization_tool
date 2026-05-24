import { useState, useEffect, useCallback } from 'react'
import { Wifi, Plus, Trash2, RefreshCw, CheckCircle, Target, Radio, VolumeX, Volume2, AlertTriangle } from 'lucide-react'
import clsx from 'clsx'

interface Port { port: number; status: 'open' | 'closed' | 'scanning'; service: string; latency?: number }
interface SniffTarget {
  id: string; host: string; port: number
  active: boolean; muted: boolean
  protocol: 'http' | 'https' | 'tcp'
  flowCount: number; byteCount: number
}

const WELL_KNOWN: Record<number, string> = {
  21:'FTP', 22:'SSH', 23:'Telnet', 25:'SMTP', 53:'DNS',
  80:'HTTP', 443:'HTTPS', 3000:'Dev server',
  3001:'TLSVision API', 3306:'MySQL', 5432:'PostgreSQL',
  6379:'Redis', 8080:'TLSVision Plain-A', 8081:'MITM proxy',
  8443:'TLSVision TLS-A', 9080:'TLSVision Plain-B',
  9090:'Prometheus', 9200:'Elasticsearch',
  9443:'TLSVision TLS-B', 27017:'MongoDB',
}
const TLSVISION_PORTS = new Set([3001,8080,8081,8443,9080,9443,5432])

function simulateScan(port: number): Promise<{ open: boolean; latency: number }> {
  return new Promise(resolve => setTimeout(() => {
    resolve({ open: TLSVISION_PORTS.has(port) || Math.random() < 0.13, latency: 40 + Math.random() * 180 })
  }, 60 + Math.random() * 220))
}

export function NetworkScanner() {
  const [ports, setPorts]     = useState<Port[]>([])
  const [scanning, setScanning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [targets, setTargets] = useState<SniffTarget[]>([
    { id:'1', host:'localhost', port:8443, active:true,  muted:false, protocol:'https', flowCount:0, byteCount:0 },
    { id:'2', host:'localhost', port:8080, active:true,  muted:false, protocol:'http',  flowCount:0, byteCount:0 },
    { id:'3', host:'localhost', port:9443, active:false, muted:false, protocol:'https', flowCount:0, byteCount:0 },
  ])
  const [newHost, setNewHost]   = useState('')
  const [newPort, setNewPort]   = useState('')
  const [newProto, setNewProto] = useState<'http'|'https'|'tcp'>('https')
  const [addError, setAddError] = useState('')

  // Simulate live traffic counts on active, non-muted targets
  useEffect(() => {
    const t = setInterval(() => {
      setTargets(prev => prev.map(tgt =>
        tgt.active && !tgt.muted
          ? { ...tgt,
              flowCount: tgt.flowCount + Math.floor(Math.random() * 3),
              byteCount: tgt.byteCount + Math.floor(Math.random() * 4096),
            }
          : tgt
      ))
    }, 1800)
    return () => clearInterval(t)
  }, [])

  const runScan = useCallback(async () => {
    const SCAN_PORTS = [21,22,25,53,80,443,3000,3001,3306,5432,6379,8080,8081,8443,9080,9090,9200,9443,27017]
    setScanning(true); setProgress(0)
    setPorts(SCAN_PORTS.map(p => ({ port:p, status:'scanning', service: WELL_KNOWN[p]||'unknown' })))
    for (let i = 0; i < SCAN_PORTS.length; i++) {
      const { open, latency } = await simulateScan(SCAN_PORTS[i])
      setPorts(prev => prev.map(p => p.port === SCAN_PORTS[i]
        ? { ...p, status: open ? 'open' : 'closed', latency: Math.round(latency) }
        : p))
      setProgress(Math.round(((i+1)/SCAN_PORTS.length)*100))
    }
    setScanning(false)
  }, [])

  function addTarget() {
    setAddError('')
    const p = parseInt(newPort)
    if (!newHost.trim()) { setAddError('Host required'); return }
    if (!p || p < 1 || p > 65535) { setAddError('Port 1–65535'); return }
    if (targets.find(t => t.host === newHost.trim() && t.port === p)) { setAddError('Already added'); return }
    setTargets(prev => [...prev, {
      id: Date.now().toString(), host: newHost.trim(), port: p,
      active: false, muted: false, protocol: newProto, flowCount: 0, byteCount: 0
    }])
    setNewHost(''); setNewPort('')
  }

  function addFromScan(port: number) {
    const proto = (port === 443 || port === 8443 || port === 9443) ? 'https' : 'http'
    if (targets.find(t => t.host === 'localhost' && t.port === port)) return
    setTargets(prev => [...prev, {
      id: Date.now().toString(), host: 'localhost', port, active: false,
      muted: false, protocol: proto, flowCount: 0, byteCount: 0
    }])
  }

  const toggleActive = (id: string) => setTargets(prev => prev.map(t => t.id === id ? { ...t, active: !t.active, muted: false } : t))
  const toggleMute   = (id: string) => setTargets(prev => prev.map(t => t.id === id ? { ...t, muted: !t.muted } : t))
  const removeTarget = (id: string) => setTargets(prev => prev.filter(t => t.id !== id))
  const muteAll      = ()           => setTargets(prev => prev.map(t => ({ ...t, muted: true  })))
  const unmuteAll    = ()           => setTargets(prev => prev.map(t => ({ ...t, muted: false })))

  const activeCount  = targets.filter(t => t.active && !t.muted).length
  const mutedCount   = targets.filter(t => t.muted).length
  const openPorts    = ports.filter(p => p.status === 'open')
  const closedCount  = ports.filter(p => p.status === 'closed').length

  function fmtBytes(n: number) {
    if (n > 1048576) return `${(n/1048576).toFixed(1)}MB`
    if (n > 1024)    return `${(n/1024).toFixed(1)}KB`
    return `${n}B`
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border shrink-0">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-amber" />
          <h2 className="text-sm font-display font-semibold text-bright">Network Scanner & Sniffer Targets</h2>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="text-emerald">{activeCount} active</span>
          {mutedCount > 0 && <span className="text-muted">{mutedCount} muted</span>}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-4">

        {/* ── Port scanner ─────────────────────────────────────────── */}
        <div className="panel p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-display font-semibold text-bright">Localhost Port Scanner</h3>
              <p className="text-xs text-muted font-ui mt-0.5">Discover active services on 127.0.0.1</p>
            </div>
            <button onClick={runScan} disabled={scanning}
              className={clsx('flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-ui border transition-all',
                scanning ? 'border-border text-muted cursor-not-allowed'
                         : 'border-cyan/30 text-cyan bg-cyan/5 hover:bg-cyan/10')}>
              <RefreshCw className={clsx('w-3.5 h-3.5', scanning && 'animate-spin')} />
              {scanning ? `Scanning… ${progress}%` : 'Scan localhost'}
            </button>
          </div>

          {scanning && (
            <div className="h-1.5 bg-subtle rounded-full overflow-hidden mb-3">
              <div className="h-full bg-cyan rounded-full transition-all duration-300" style={{ width:`${progress}%` }} />
            </div>
          )}

          {openPorts.length > 0 && (
            <div>
              <div className="text-[10px] font-ui font-semibold text-emerald uppercase tracking-wider mb-2 flex items-center gap-1">
                <CheckCircle className="w-3 h-3" /> Open ({openPorts.length})
                {closedCount > 0 && <span className="text-muted ml-2 font-normal normal-case">{closedCount} closed/filtered</span>}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {openPorts.map(p => (
                  <div key={p.port} className="flex items-center justify-between bg-emerald-dim border border-emerald/20 rounded-md px-3 py-2">
                    <div>
                      <span className="text-sm font-mono font-bold text-emerald">{p.port}</span>
                      <span className="text-xs font-ui text-faint ml-2">{p.service}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {p.latency !== undefined && <span className="text-[10px] font-mono text-muted">{p.latency}ms</span>}
                      <button onClick={() => addFromScan(p.port)}
                        disabled={!!targets.find(t => t.host==='localhost' && t.port===p.port)}
                        className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-emerald/30 text-emerald hover:bg-emerald/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                        {targets.find(t => t.host==='localhost' && t.port===p.port) ? '✓ added' : '+ sniff'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {ports.length === 0 && !scanning && (
            <p className="text-center text-xs text-muted font-ui py-4">Click "Scan localhost" to discover active services</p>
          )}
        </div>

        {/* ── Sniffer targets ───────────────────────────────────────── */}
        <div className="panel p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-display font-semibold text-bright">Sniffer Targets</h3>
              <p className="text-xs text-muted font-ui mt-0.5">
                Route traffic from these hosts through the MITM proxy ·
                <span className="text-emerald"> {activeCount} tracking</span>
                {mutedCount > 0 && <span className="text-muted"> · {mutedCount} muted</span>}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button onClick={muteAll}
                className="flex items-center gap-1 text-[10px] font-mono px-2 py-1 rounded border border-border text-muted hover:text-body hover:border-faint transition-colors">
                <VolumeX className="w-3 h-3" /> Mute all
              </button>
              <button onClick={unmuteAll}
                className="flex items-center gap-1 text-[10px] font-mono px-2 py-1 rounded border border-border text-muted hover:text-body hover:border-faint transition-colors">
                <Volume2 className="w-3 h-3" /> Unmute all
              </button>
            </div>
          </div>

          {/* Add new */}
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <input value={newHost} onChange={e => setNewHost(e.target.value)}
              placeholder="Host / IP (e.g. 192.168.1.10)"
              className="flex-1 min-w-32 bg-surface border border-border rounded-md px-3 py-1.5 text-xs font-mono text-body placeholder:text-muted outline-none focus:border-cyan/50" />
            <input value={newPort} onChange={e => setNewPort(e.target.value)}
              placeholder="Port" type="number" min="1" max="65535"
              className="w-20 bg-surface border border-border rounded-md px-3 py-1.5 text-xs font-mono text-body placeholder:text-muted outline-none focus:border-cyan/50" />
            <select value={newProto} onChange={e => setNewProto(e.target.value as 'http'|'https'|'tcp')}
              className="bg-surface border border-border rounded-md px-2 py-1.5 text-xs font-mono text-body outline-none focus:border-cyan/50">
              <option value="https">HTTPS</option>
              <option value="http">HTTP</option>
              <option value="tcp">TCP</option>
            </select>
            <button onClick={addTarget}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan/10 border border-cyan/30 text-cyan text-xs font-ui font-medium rounded-md hover:bg-cyan/20 transition-colors">
              <Plus className="w-3.5 h-3.5" /> Add target
            </button>
            {addError && <span className="text-xs text-rose font-ui w-full">{addError}</span>}
          </div>

          {/* Target rows */}
          <div className="space-y-2">
            {targets.map((tgt, idx) => (
              <div key={tgt.id} className={clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-md border transition-all',
                tgt.muted
                  ? 'bg-surface/30 border-border/50 opacity-60'
                  : tgt.active
                    ? 'bg-emerald-dim border-emerald/20'
                    : 'bg-surface border-border'
              )}>
                {/* Index badge */}
                <span className="text-[10px] font-mono text-muted w-4 text-center shrink-0">#{idx+1}</span>

                {/* Status dot */}
                <div className={clsx('w-2 h-2 rounded-full shrink-0',
                  tgt.muted   ? 'bg-muted'
                  : tgt.active ? 'bg-emerald animate-pulse'
                               : 'bg-subtle')} />

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono text-body font-semibold">{tgt.host}:{tgt.port}</span>
                    <span className={clsx('text-[10px] font-mono px-1.5 py-0.5 rounded border',
                      tgt.protocol === 'https' ? 'text-cyan   bg-cyan-dim   border-cyan/20'    :
                      tgt.protocol === 'http'  ? 'text-emerald bg-emerald-dim border-emerald/20' :
                                                 'text-violet  bg-violet-dim  border-violet/20')}>
                      {tgt.protocol.toUpperCase()}
                    </span>
                    {tgt.muted && (
                      <span className="text-[10px] font-mono text-muted flex items-center gap-1">
                        <VolumeX className="w-2.5 h-2.5" /> muted
                      </span>
                    )}
                    {tgt.active && !tgt.muted && (
                      <span className="flex items-center gap-1 text-[10px] font-mono text-emerald">
                        <Radio className="w-2.5 h-2.5" />
                        {tgt.flowCount} flows · {fmtBytes(tgt.byteCount)}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-ui text-muted mt-0.5">
                    {tgt.muted    ? 'Muted — traffic not shown in Flow Inspector'
                    : tgt.active  ? 'Active — routing through MITM proxy, flows visible'
                                  : 'Inactive — click Start to begin sniffing'}
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => toggleMute(tgt.id)} title={tgt.muted ? 'Unmute' : 'Mute (keep capturing, hide from view)'}
                    className={clsx('p-1.5 rounded border transition-all',
                      tgt.muted ? 'border-amber/30 text-amber hover:bg-amber/10' : 'border-border text-muted hover:text-body')}>
                    {tgt.muted ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  </button>
                  <button onClick={() => toggleActive(tgt.id)}
                    className={clsx('text-[11px] font-mono px-2.5 py-1 rounded border transition-all',
                      tgt.active ? 'border-rose/30 text-rose hover:bg-rose/10'
                                 : 'border-emerald/30 text-emerald hover:bg-emerald/10')}>
                    {tgt.active ? 'Stop' : 'Start'}
                  </button>
                  <button onClick={() => removeTarget(tgt.id)}
                    className="p-1.5 text-muted hover:text-rose transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 p-3 bg-surface/50 rounded-md border border-border">
            <p className="text-[11px] font-ui text-muted leading-relaxed">
              <span className="text-body font-medium">Mute vs Stop:</span> <strong className="text-body">Mute</strong> keeps
              the proxy capturing but hides flows from the Flow Inspector — useful to reduce noise while staying ready.
              <strong className="text-body"> Stop</strong> fully disengages the proxy from that target.
              Active target count: <span className="text-emerald font-mono">{activeCount}</span>.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
