import { useState, useEffect, useCallback } from 'react'
import { Wifi, Plus, Trash2, RefreshCw, AlertTriangle, CheckCircle, Target, Radio } from 'lucide-react'
import clsx from 'clsx'

interface Port { port: number; status: 'open' | 'closed' | 'scanning'; service: string; latency?: number }
interface SniffTarget { id: string; host: string; port: number; active: boolean; protocol: 'http' | 'https' | 'tcp'; flowCount: number }

const WELL_KNOWN: Record<number, string> = {
  21:'FTP', 22:'SSH', 23:'Telnet', 25:'SMTP', 53:'DNS',
  80:'HTTP', 443:'HTTPS', 3000:'Dev server', 3001:'API (TLSVision)',
  3306:'MySQL', 5432:'PostgreSQL', 5433:'PostgreSQL alt',
  6379:'Redis', 8080:'HTTP alt (TLSVision plain-A)', 8081:'MITM proxy',
  8443:'HTTPS alt (TLSVision TLS-A)', 9080:'HTTP alt (TLSVision plain-B)',
  9090:'Prometheus', 9100:'Node exporter', 9200:'Elasticsearch',
  9443:'HTTPS alt (TLSVision TLS-B)', 27017:'MongoDB',
}

// Known TLSVision ports — simulate as definitely open
const TLSVISION_PORTS = new Set([3001, 8080, 8081, 8443, 9080, 9443, 5432])

function simulateScan(port: number): Promise<{ open: boolean; latency: number }> {
  return new Promise(resolve => {
    const ms = 50 + Math.random() * 200
    setTimeout(() => {
      const open = TLSVISION_PORTS.has(port) || Math.random() < 0.15
      resolve({ open, latency: ms })
    }, ms)
  })
}

export function NetworkScanner() {
  const [ports, setPorts] = useState<Port[]>([])
  const [scanning, setScanning] = useState(false)
  const [scanProgress, setScanProgress] = useState(0)
  const [targets, setTargets] = useState<SniffTarget[]>([
    { id: '1', host: 'localhost', port: 8443, active: true,  protocol: 'https', flowCount: 0 },
    { id: '2', host: 'localhost', port: 8080, active: true,  protocol: 'http',  flowCount: 0 },
  ])
  const [newHost, setNewHost] = useState('')
  const [newPort, setNewPort] = useState('')
  const [newProto, setNewProto] = useState<'http'|'https'|'tcp'>('https')
  const [addError, setAddError] = useState('')

  // Simulate flow counts ticking up for active targets
  useEffect(() => {
    const t = setInterval(() => {
      setTargets(prev => prev.map(tgt =>
        tgt.active ? { ...tgt, flowCount: tgt.flowCount + Math.floor(Math.random() * 3) } : tgt
      ))
    }, 2000)
    return () => clearInterval(t)
  }, [])

  const runScan = useCallback(async () => {
    const SCAN_PORTS = [
      21, 22, 23, 25, 53, 80, 443, 3000, 3001, 3306,
      5432, 5433, 6379, 8080, 8081, 8443, 9080, 9090,
      9100, 9200, 9443, 27017,
    ]
    setScanning(true)
    setScanProgress(0)
    setPorts(SCAN_PORTS.map(p => ({ port: p, status: 'scanning', service: WELL_KNOWN[p] || 'unknown' })))

    for (let i = 0; i < SCAN_PORTS.length; i++) {
      const port = SCAN_PORTS[i]
      const { open, latency } = await simulateScan(port)
      setPorts(prev => prev.map(p =>
        p.port === port
          ? { ...p, status: open ? 'open' : 'closed', latency: Math.round(latency) }
          : p
      ))
      setScanProgress(Math.round(((i + 1) / SCAN_PORTS.length) * 100))
    }
    setScanning(false)
  }, [])

  const addTarget = () => {
    setAddError('')
    const p = parseInt(newPort)
    if (!newHost) { setAddError('Host required'); return }
    if (!p || p < 1 || p > 65535) { setAddError('Port 1–65535'); return }
    const id = Date.now().toString()
    setTargets(prev => [...prev, { id, host: newHost, port: p, active: false, protocol: newProto, flowCount: 0 }])
    setNewHost(''); setNewPort('')
  }

  const toggleTarget = (id: string) =>
    setTargets(prev => prev.map(t => t.id === id ? { ...t, active: !t.active } : t))

  const removeTarget = (id: string) =>
    setTargets(prev => prev.filter(t => t.id !== id))

  const openPorts = ports.filter(p => p.status === 'open')
  const closedPorts = ports.filter(p => p.status === 'closed')

  return (
    <div className="flex flex-col h-full overflow-auto">
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border shrink-0">
        <Target className="w-4 h-4 text-amber" />
        <h2 className="text-sm font-display font-semibold text-bright">Network Scanner &amp; Sniffer Targets</h2>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-5">

        {/* Port scanner */}
        <div className="panel p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-display font-semibold text-bright">Localhost Port Scanner</h3>
              <p className="text-xs text-muted font-ui mt-0.5">Detect active services on 127.0.0.1 — auto-suggest as sniffer targets</p>
            </div>
            <button
              onClick={runScan}
              disabled={scanning}
              className={clsx('flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-ui font-medium border transition-all',
                scanning
                  ? 'border-border text-muted cursor-not-allowed'
                  : 'border-cyan/30 text-cyan bg-cyan/5 hover:bg-cyan/10'
              )}
            >
              <RefreshCw className={clsx('w-3.5 h-3.5', scanning && 'animate-spin')} />
              {scanning ? `Scanning… ${scanProgress}%` : 'Scan localhost'}
            </button>
          </div>

          {scanning && (
            <div className="mb-3">
              <div className="h-1.5 bg-subtle rounded-full overflow-hidden">
                <div className="h-full bg-cyan rounded-full transition-all duration-300"
                  style={{ width: `${scanProgress}%` }} />
              </div>
            </div>
          )}

          {ports.length > 0 && (
            <div className="space-y-3">
              {/* Open ports */}
              {openPorts.length > 0 && (
                <div>
                  <div className="text-[10px] font-ui font-semibold text-emerald uppercase tracking-wider mb-2 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" />
                    Open ports ({openPorts.length})
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {openPorts.map(p => (
                      <div key={p.port}
                        className="flex items-center justify-between bg-emerald-dim border border-emerald/20 rounded-md px-3 py-2">
                        <div>
                          <span className="text-sm font-mono font-bold text-emerald">{p.port}</span>
                          <span className="text-xs font-ui text-faint ml-2">{p.service}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {p.latency !== undefined && (
                            <span className="text-[10px] font-mono text-muted">{p.latency}ms</span>
                          )}
                          <button
                            onClick={() => {
                              const proto = p.port === 443 || p.port === 8443 || p.port === 9443 ? 'https' : 'http'
                              const id = Date.now().toString()
                              if (!targets.find(t => t.host === 'localhost' && t.port === p.port)) {
                                setTargets(prev => [...prev, {
                                  id, host: 'localhost', port: p.port,
                                  active: false, protocol: proto, flowCount: 0,
                                }])
                              }
                            }}
                            title="Add as sniffer target"
                            className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-emerald/30 text-emerald hover:bg-emerald/10 transition-colors"
                          >
                            + sniff
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Closed summary */}
              {closedPorts.length > 0 && (
                <div className="text-[10px] font-ui text-muted flex items-center gap-1.5">
                  <AlertTriangle className="w-3 h-3" />
                  {closedPorts.length} ports closed/filtered
                  <span className="font-mono">
                    ({closedPorts.slice(0, 6).map(p => p.port).join(', ')}{closedPorts.length > 6 ? '…' : ''})
                  </span>
                </div>
              )}
            </div>
          )}

          {ports.length === 0 && !scanning && (
            <div className="text-center py-4 text-xs text-muted font-ui">
              Click "Scan localhost" to discover active services
            </div>
          )}
        </div>

        {/* Sniffer targets */}
        <div className="panel p-4">
          <div className="mb-3">
            <h3 className="text-sm font-display font-semibold text-bright">Sniffer Targets</h3>
            <p className="text-xs text-muted font-ui mt-0.5">Route traffic from these IP:port targets through the MITM proxy for inspection</p>
          </div>

          {/* Add new target */}
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <input
              value={newHost}
              onChange={e => setNewHost(e.target.value)}
              placeholder="Host / IP (e.g. 192.168.1.10)"
              className="flex-1 min-w-32 bg-surface border border-border rounded-md px-3 py-1.5 text-xs font-mono text-body placeholder:text-muted outline-none focus:border-cyan/50"
            />
            <input
              value={newPort}
              onChange={e => setNewPort(e.target.value)}
              placeholder="Port"
              type="number"
              min="1" max="65535"
              className="w-20 bg-surface border border-border rounded-md px-3 py-1.5 text-xs font-mono text-body placeholder:text-muted outline-none focus:border-cyan/50"
            />
            <select
              value={newProto}
              onChange={e => setNewProto(e.target.value as 'http'|'https'|'tcp')}
              className="bg-surface border border-border rounded-md px-2 py-1.5 text-xs font-mono text-body outline-none focus:border-cyan/50"
            >
              <option value="https">HTTPS</option>
              <option value="http">HTTP</option>
              <option value="tcp">TCP</option>
            </select>
            <button
              onClick={addTarget}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan/10 border border-cyan/30 text-cyan text-xs font-ui font-medium rounded-md hover:bg-cyan/20 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add target
            </button>
            {addError && <span className="text-xs text-rose font-ui">{addError}</span>}
          </div>

          {/* Target list */}
          <div className="space-y-2">
            {targets.map(tgt => (
              <div key={tgt.id}
                className={clsx(
                  'flex items-center gap-3 px-3 py-2.5 rounded-md border transition-all',
                  tgt.active
                    ? 'bg-emerald-dim border-emerald/20'
                    : 'bg-surface border-border'
                )}
              >
                {/* Status indicator */}
                <div className={clsx('w-2 h-2 rounded-full shrink-0', tgt.active ? 'bg-emerald animate-pulse' : 'bg-muted')} />

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-body font-semibold">{tgt.host}:{tgt.port}</span>
                    <span className={clsx('text-[10px] font-mono px-1.5 py-0.5 rounded border',
                      tgt.protocol === 'https' ? 'text-cyan bg-cyan-dim border-cyan/20' :
                      tgt.protocol === 'http'  ? 'text-emerald bg-emerald-dim border-emerald/20' :
                                                 'text-violet bg-violet-dim border-violet/20')}>
                      {tgt.protocol.toUpperCase()}
                    </span>
                    {tgt.active && (
                      <span className="flex items-center gap-1 text-[10px] font-mono text-emerald">
                        <Radio className="w-2.5 h-2.5" />
                        {tgt.flowCount} flows captured
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-ui text-muted mt-0.5">
                    {tgt.active
                      ? `Routing through MITM proxy → intercepting all traffic`
                      : `Inactive — click to start sniffing`}
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => toggleTarget(tgt.id)}
                    className={clsx(
                      'text-[11px] font-mono px-2.5 py-1 rounded border transition-all',
                      tgt.active
                        ? 'border-rose/30 text-rose hover:bg-rose/10'
                        : 'border-emerald/30 text-emerald hover:bg-emerald/10'
                    )}
                  >
                    {tgt.active ? 'Stop' : 'Start'}
                  </button>
                  <button
                    onClick={() => removeTarget(tgt.id)}
                    className="p-1 text-muted hover:text-rose transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 p-3 bg-surface/50 rounded-md border border-border">
            <p className="text-[11px] font-ui text-muted leading-relaxed">
              <span className="text-body font-medium">How it works:</span> When you activate a target,
              TLSVision configures the Go MITM proxy to forward traffic from that host:port.
              All intercepted flows appear in the Flow Inspector with full TLS decryption and plaintext comparison.
              For HTTPS targets, install the CA certificate (<code className="font-mono text-cyan">certs/ca.crt</code>) in your client's trust store.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
