import { useState, useEffect } from 'react'
import { Clock, RefreshCw, BarChart2 } from 'lucide-react'
import clsx from 'clsx'
import type { Flow } from '../types'
import { api } from '../lib/api'

export function TimelinePanel() {
  const [flows, setFlows] = useState<Flow[]>([])
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try { const r = await api.flows(1, 50); setFlows(r.flows) } catch {}
    finally { setLoading(false) }
  }

  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t) }, [])

  if (flows.length === 0) return (
    <div className="flex flex-col items-center justify-center h-full gap-3">
      <Clock className="w-10 h-10 text-muted/30" />
      {loading
        ? <p className="text-sm text-muted font-ui">Loading flows…</p>
        : <p className="text-sm text-muted font-ui">No flows captured yet</p>}
    </div>
  )

  const maxMs = Math.max(...flows.map(f => f.duration_ms), 1)
  const sorted = [...flows].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  const start  = new Date(sorted[0].created_at).getTime()
  const end    = new Date(sorted[sorted.length - 1].created_at).getTime() || start + 1
  const span   = Math.max(end - start, 1)

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border shrink-0">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber" />
          <h2 className="text-sm font-display font-semibold text-bright">Timeline / Waterfall</h2>
          <span className="text-xs font-mono text-muted">{flows.length} flows</span>
          {loading && <RefreshCw className="w-3 h-3 text-muted animate-spin" />}
        </div>
        <div className="flex items-center gap-4 text-[10px] font-mono text-muted">
          {[['bg-cyan','TLS'],['bg-emerald','Plaintext'],['bg-violet','Both']].map(([c,l]) => (
            <span key={l} className="flex items-center gap-1"><span className={clsx('w-2 h-2 rounded-sm', c)} />{l}</span>
          ))}
        </div>
      </div>

      {/* Column headers */}
      <div className="flex items-center gap-2 px-4 py-1.5 border-b border-border bg-surface/30 shrink-0 text-[10px] font-ui font-semibold text-muted uppercase tracking-wider">
        <span className="w-12">Method</span>
        <span className="w-32">Host</span>
        <span className="w-24">Path</span>
        <span className="w-14 text-right">Status</span>
        <span className="w-16 text-right">Time</span>
        <span className="flex-1 pl-4">Waterfall</span>
        <span className="w-12 text-right">Size</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {sorted.map(flow => {
          const offsetPct = ((new Date(flow.created_at).getTime() - start) / span) * 100
          const widthPct  = Math.max((flow.duration_ms / maxMs) * 60, 0.5)
          const barColor  = flow.channel === 'tls' ? 'bg-cyan' : flow.channel === 'plaintext' ? 'bg-emerald' : 'bg-violet'
          const statusColor = flow.status_code >= 500 ? 'text-rose' : flow.status_code >= 400 ? 'text-amber' : 'text-emerald'
          const size = Math.max(flow.tls_size, flow.plain_size)

          return (
            <div key={flow.id}
              className="flex items-center gap-2 px-4 py-1.5 border-b border-border/40 hover:bg-surface/50 transition-colors text-xs font-mono">
              <span className={clsx('w-12 font-bold text-[10px] shrink-0',
                flow.method === 'GET' ? 'text-emerald' : flow.method === 'POST' ? 'text-cyan' : 'text-amber')}>
                {flow.method}
              </span>
              <span className="w-32 text-muted truncate shrink-0">{flow.host}</span>
              <span className="w-24 text-faint truncate shrink-0">{flow.path}</span>
              <span className={clsx('w-14 text-right font-bold shrink-0', statusColor)}>{flow.status_code}</span>
              <span className="w-16 text-right text-amber shrink-0">{flow.duration_ms.toFixed(1)}ms</span>

              {/* Waterfall bar */}
              <div className="flex-1 pl-4 relative h-5 flex items-center">
                <div className="absolute inset-y-0 left-4 right-0 flex items-center">
                  {/* Grid lines */}
                  {[25,50,75].map(p => (
                    <div key={p} className="absolute top-0 bottom-0 border-l border-border/30" style={{ left: `${p}%` }} />
                  ))}
                  {/* Bar */}
                  <div
                    className={clsx('absolute h-3 rounded-sm opacity-80', barColor)}
                    style={{ left: `${offsetPct}%`, width: `${widthPct}%`, minWidth: 2 }}
                    title={`${flow.duration_ms.toFixed(1)}ms — ${flow.channel}`}
                  />
                </div>
              </div>

              <span className="w-12 text-right text-muted shrink-0">
                {size > 1024 ? `${(size/1024).toFixed(1)}k` : size > 0 ? `${size}B` : '—'}
              </span>
            </div>
          )
        })}
      </div>

      {/* Summary bar */}
      <div className="flex items-center gap-6 px-4 py-2 border-t border-border bg-panel shrink-0 text-[11px] font-mono">
        <span className="text-muted">Total span: <span className="text-body">{((end-start)/1000).toFixed(1)}s</span></span>
        <span className="text-muted">Slowest: <span className="text-amber">{maxMs.toFixed(1)}ms</span></span>
        <span className="text-muted">Avg: <span className="text-body">{(flows.reduce((a,f)=>a+f.duration_ms,0)/flows.length).toFixed(1)}ms</span></span>
        <span className="text-muted">Total size: <span className="text-cyan">
          {((flows.reduce((a,f)=>a+Math.max(f.tls_size,f.plain_size),0))/1024).toFixed(1)}KB
        </span></span>
      </div>
    </div>
  )
}
