import { Trash2, Radio } from 'lucide-react'
import { useStore } from '../stores/appStore'
import { formatDistanceToNow } from 'date-fns'
import clsx from 'clsx'

const EVENT_STYLES: Record<string, { dot: string; label: string; text: string }> = {
  flow_captured: { dot: 'bg-violet',  label: 'CAPTURE', text: 'text-violet' },
  tls_request:   { dot: 'bg-cyan',    label: 'TLS',     text: 'text-cyan'   },
  plain_request: { dot: 'bg-emerald', label: 'PLAIN',   text: 'text-emerald'},
  cert_seen:     { dot: 'bg-amber',   label: 'CERT',    text: 'text-amber'  },
  connected:     { dot: 'bg-emerald', label: 'CONN',    text: 'text-emerald'},
  disconnected:  { dot: 'bg-rose',    label: 'DISC',    text: 'text-rose'   },
}

export function LivePanel() {
  const { liveEvents, clearEvents, connected } = useStore()

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border shrink-0">
        <div className="flex items-center gap-2">
          <Radio className={clsx('w-4 h-4', connected ? 'text-emerald animate-pulse' : 'text-muted')} />
          <h2 className="text-sm font-display font-semibold text-bright">Live Event Stream</h2>
          <span className="text-xs font-mono text-muted">{liveEvents.length} events</span>
        </div>
        <button onClick={clearEvents} className="btn-ghost flex items-center gap-1.5 text-xs">
          <Trash2 className="w-3 h-3" /> Clear
        </button>
      </div>

      {/* Event grid header */}
      <div className="flex items-center gap-3 px-3 py-1.5 border-b border-border bg-surface/30 shrink-0 text-[10px] font-ui font-semibold text-muted uppercase tracking-wider">
        <span className="w-16">Type</span>
        <span className="w-12">Server</span>
        <span className="flex-1">Details</span>
        <span className="w-20 text-right">Time</span>
      </div>

      <div className="flex-1 overflow-y-auto font-mono">
        {liveEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center p-8">
            <Radio className="w-8 h-8 text-muted" />
            <p className="text-sm text-muted font-ui">Waiting for events…</p>
            <p className="text-xs text-muted/60 font-ui">Events appear as servers exchange data in real-time</p>
          </div>
        ) : (
          liveEvents.map(ev => {
            const style = EVENT_STYLES[ev.type] || { dot: 'bg-muted', label: ev.type.toUpperCase(), text: 'text-faint' }
            const p = ev.payload
            return (
              <div key={ev.id} className="flex items-center gap-3 px-3 py-1.5 border-b border-border/40 hover:bg-surface/50 animate-in text-xs">
                <div className="w-16 flex items-center gap-1.5 shrink-0">
                  <div className={clsx('w-1.5 h-1.5 rounded-full shrink-0', style.dot)} />
                  <span className={clsx('font-bold text-[10px]', style.text)}>{style.label}</span>
                </div>
                <span className="w-12 text-muted shrink-0">
                  {String(p.server || '—')}
                </span>
                <span className="flex-1 text-faint truncate">
                  {ev.type === 'flow_captured' && (
                    <span>
                      <span className="text-body">{String(p.path || '')}</span>
                      {' '}TLS:<span className="text-cyan">{String(p.tls_size || 0)}B</span>
                      {' '}Plain:<span className="text-emerald">{String(p.plain_size || 0)}B</span>
                      {' '}Diff:<span className={clsx(Number(p.diff_percent) > 50 ? 'text-rose' : 'text-amber')}>
                        {Number(p.diff_percent || 0).toFixed(1)}%
                      </span>
                    </span>
                  )}
                  {ev.type === 'tls_request' && (
                    <span>
                      <span className="text-body">{String(p.path || '')}</span>
                      {' '}<span className="text-cyan">{String(p.bytes || 0)}B</span>
                      {' '}<span className="text-muted">{String(p.cipher || '')}</span>
                    </span>
                  )}
                  {ev.type === 'plain_request' && (
                    <span>
                      <span className="text-body">{String(p.path || '')}</span>
                      {' '}<span className="text-emerald">{String(p.bytes || 0)}B</span>
                    </span>
                  )}
                  {!['flow_captured','tls_request','plain_request'].includes(ev.type) && (
                    <span>{JSON.stringify(p).slice(0, 80)}</span>
                  )}
                </span>
                <span className="w-20 text-right text-muted text-[10px] shrink-0">
                  {formatDistanceToNow(new Date(ev.at), { addSuffix: true })}
                </span>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
