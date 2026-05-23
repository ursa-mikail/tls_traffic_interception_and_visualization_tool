import type { Flow } from '../types'
import clsx from 'clsx'

const METHOD_COLORS: Record<string, string> = {
  GET:    'text-emerald bg-emerald-dim',
  POST:   'text-cyan bg-cyan-dim',
  PUT:    'text-amber bg-amber-dim',
  DELETE: 'text-rose bg-rose-dim',
  PATCH:  'text-violet bg-violet-dim',
}

function statusClass(code: number) {
  if (code >= 500) return 'status-5xx'
  if (code >= 400) return 'status-4xx'
  if (code >= 300) return 'status-3xx'
  return 'status-2xx'
}

function entropyBar(val: number) {
  const pct = Math.min(100, (val / 8) * 100)
  const color = val > 7 ? 'bg-rose' : val > 5 ? 'bg-amber' : val > 3 ? 'bg-cyan' : 'bg-emerald'
  return { pct, color }
}

export function FlowRow({ flow, active, onClick }: { flow: Flow; active: boolean; onClick: () => void }) {
  const { pct, color } = entropyBar(flow.entropy_tls)
  const diffPct = Math.round(flow.diff_ratio * 100)

  return (
    <div className={clsx('flow-row animate-in', active && 'active')} onClick={onClick}>
      {/* Method */}
      <span className={clsx('text-[10px] font-mono font-bold px-1.5 py-0.5 rounded w-14 text-center shrink-0',
        METHOD_COLORS[flow.method] || 'text-faint bg-surface')}>
        {flow.method || '?'}
      </span>

      {/* Status */}
      <span className={clsx('text-xs font-mono font-bold tabular-nums w-8 shrink-0', statusClass(flow.status_code))}>
        {flow.status_code || '—'}
      </span>

      {/* Host */}
      <span className="text-xs text-faint truncate flex-1 min-w-0">{flow.host}</span>

      {/* Path */}
      <span className="text-xs text-body truncate flex-1 min-w-0">{flow.path || '/'}</span>

      {/* Channel badge */}
      <span className={clsx('shrink-0',
        flow.channel === 'tls'       ? 'tag-tls'   :
        flow.channel === 'plaintext' ? 'tag-plain'  :
        'tag-both')}>
        {flow.channel}
      </span>

      {/* TLS size */}
      <span className="text-xs font-mono text-cyan tabular-nums flex-1 text-right">
        {flow.tls_size ? `${(flow.tls_size/1024).toFixed(1)}k` : '—'}
      </span>

      {/* Plain size */}
      <span className="text-xs font-mono text-emerald tabular-nums flex-1 text-right">
        {flow.plain_size ? `${(flow.plain_size/1024).toFixed(1)}k` : '—'}
      </span>

      {/* Diff % */}
      <span className={clsx('text-xs font-mono tabular-nums flex-1 text-right',
        diffPct > 50 ? 'text-rose' : diffPct > 20 ? 'text-amber' : 'text-emerald')}>
        {flow.channel === 'both' ? `${diffPct}%` : '—'}
      </span>

      {/* Entropy mini-bar */}
      <div className="flex items-center gap-1 flex-1">
        <div className="h-1.5 w-16 bg-subtle rounded-full overflow-hidden">
          <div className={clsx('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
        </div>
        <span className="text-[10px] font-mono text-muted">{flow.entropy_tls.toFixed(1)}</span>
      </div>

      {/* Duration */}
      <span className="text-xs font-mono text-muted tabular-nums w-16 text-right shrink-0">
        {flow.duration_ms.toFixed(1)}ms
      </span>
    </div>
  )
}
