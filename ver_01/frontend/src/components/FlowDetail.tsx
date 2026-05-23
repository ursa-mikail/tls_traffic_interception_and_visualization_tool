import { useState } from 'react'
import { X, Lock, Globe, Clock, BarChart2, GitCompare, Tag, ChevronRight, Code, Maximize2 } from 'lucide-react'
import { useStore } from '../stores/appStore'
import { PayloadInspector } from './PayloadInspector'
import clsx from 'clsx'

export function FlowDetail() {
  const { selectedFlow, setSelectedFlow, setPayloadFlow } = useStore()
  const [showPayload, setShowPayload] = useState(false)

  if (!selectedFlow) return null
  const f = selectedFlow
  const diffPct = Math.round(f.diff_ratio * 100)

  return (
    <aside className="w-80 border-l border-border bg-panel flex flex-col overflow-hidden slide-in shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {f.tls_version
            ? <Lock className="w-3.5 h-3.5 text-cyan shrink-0" />
            : <Globe className="w-3.5 h-3.5 text-emerald shrink-0" />}
          <span className="text-sm font-display font-semibold text-bright truncate">{f.host}</span>
        </div>
        <button onClick={() => setSelectedFlow(null)} className="text-muted hover:text-body transition-colors shrink-0 ml-2">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">

        {/* Request URL */}
        <Section title="Request">
          <div className="font-mono text-xs text-body bg-surface rounded-md p-2 break-all border border-border">
            <span className={clsx('font-bold mr-2',
              f.method === 'GET'    ? 'text-emerald' :
              f.method === 'POST'   ? 'text-cyan'    :
              f.method === 'DELETE' ? 'text-rose'    : 'text-amber')}>
              {f.method}
            </span>
            {f.url}
          </div>
        </Section>

        {/* TLS Info */}
        {f.tls_version && (
          <Section title="TLS Details">
            <InfoRow label="Version"  value={f.tls_version}  accent="cyan" />
            <InfoRow label="Cipher"   value={f.cipher_suite} accent="cyan" mono />
            <InfoRow label="Subject"  value={f.cert_subject} />
          </Section>
        )}

        {/* Channel comparison */}
        <Section title={<span className="flex items-center gap-1"><GitCompare className="w-3 h-3" />Channel Comparison</span>}>
          <div className="grid grid-cols-2 gap-2 mb-3">
            <ChannelBox label="TLS Encrypted" size={f.tls_size}   entropy={f.entropy_tls}   color="cyan"    show={f.channel === 'tls'       || f.channel === 'both'} />
            <ChannelBox label="Plaintext"      size={f.plain_size} entropy={f.entropy_plain} color="emerald" show={f.channel === 'plaintext'  || f.channel === 'both'} />
          </div>
          {f.channel === 'both' && (
            <>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-muted font-ui">Byte difference</span>
                <span className={clsx('font-mono font-bold',
                  diffPct > 50 ? 'text-rose' : diffPct > 20 ? 'text-amber' : 'text-emerald')}>
                  {diffPct}%
                </span>
              </div>
              <div className="h-2 bg-subtle rounded-full overflow-hidden">
                <div className={clsx('h-full rounded-full transition-all',
                  diffPct > 50 ? 'bg-rose' : diffPct > 20 ? 'bg-amber' : 'bg-emerald')}
                  style={{ width: `${diffPct}%` }} />
              </div>
            </>
          )}
        </Section>

        {/* Entropy */}
        <Section title={<span className="flex items-center gap-1"><BarChart2 className="w-3 h-3" />Shannon Entropy</span>}>
          <EntropyViz tlsEntropy={f.entropy_tls} plainEntropy={f.entropy_plain} channel={f.channel} />
        </Section>

        {/* Payload inspector */}
        <Section title={<span className="flex items-center gap-1"><Code className="w-3 h-3" />Payload Inspector</span>}>
          <div className="space-y-2">
            <button
              onClick={() => setShowPayload(v => !v)}
              className={clsx(
                'w-full flex items-center justify-between px-3 py-2 rounded-md border text-xs font-ui transition-all',
                showPayload
                  ? 'bg-cyan/10 border-cyan/30 text-cyan'
                  : 'bg-surface border-border text-faint hover:text-body hover:border-faint'
              )}
            >
              <span>{showPayload ? 'Hide inline preview' : 'Quick preview →'}</span>
              <span className="text-[10px] font-mono">hex · ascii · entropy</span>
            </button>
            {showPayload && <PayloadInspector flow={f} />}
            <button
              onClick={() => setPayloadFlow(f)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-violet/30 bg-violet/5 text-violet text-xs font-ui hover:bg-violet/10 transition-all"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Open full frame inspector
            </button>
          </div>
        </Section>

        {/* Timing */}
        <Section title={<span className="flex items-center gap-1"><Clock className="w-3 h-3" />Timing</span>}>
          <InfoRow label="Duration"  value={`${f.duration_ms.toFixed(2)}ms`} accent="amber" mono />
          <InfoRow label="Captured"  value={new Date(f.created_at).toLocaleTimeString()} />
          <InfoRow label="Channel"   value={f.channel} />
          <InfoRow label="Status"    value={String(f.status_code)} />
        </Section>

        {/* Tags */}
        {f.tags && f.tags.length > 0 && (
          <Section title={<span className="flex items-center gap-1"><Tag className="w-3 h-3" />Tags</span>}>
            <div className="flex flex-wrap gap-1">
              {f.tags.map(t => (
                <span key={t} className="text-xs font-mono px-2 py-0.5 rounded-full bg-surface border border-border text-faint">{t}</span>
              ))}
            </div>
          </Section>
        )}

        {/* Headers */}
        <Section title="Headers">
          <HeadersPreview headers={f.request_headers}  label="Request"  />
          <HeadersPreview headers={f.response_headers} label="Response" />
        </Section>
      </div>
    </aside>
  )
}

function Section({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider mb-2 flex items-center gap-1">
        {title}
      </div>
      <div className="space-y-1.5">{children}</div>
    </div>
  )
}

function InfoRow({ label, value, accent, mono }: { label: string; value: string; accent?: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="text-xs text-muted font-ui shrink-0">{label}</span>
      <span className={clsx(
        'text-xs text-right truncate max-w-[160px]',
        mono ? 'font-mono' : 'font-ui',
        accent === 'cyan'  ? 'text-cyan'  :
        accent === 'amber' ? 'text-amber' : 'text-body'
      )}>
        {value || '—'}
      </span>
    </div>
  )
}

function ChannelBox({ label, size, entropy, color, show }: {
  label: string; size: number; entropy: number; color: 'cyan' | 'emerald'; show: boolean
}) {
  if (!show) return (
    <div className="rounded-md p-2.5 border border-dashed border-border bg-surface/30 flex flex-col items-center justify-center">
      <span className="text-[9px] text-muted/50 font-ui">not captured</span>
    </div>
  )
  return (
    <div className={clsx('rounded-md p-2.5 border',
      color === 'cyan' ? 'bg-cyan-dim border-cyan/20' : 'bg-emerald-dim border-emerald/20'
    )}>
      <div className={clsx('text-[10px] font-ui font-semibold uppercase tracking-wider mb-1',
        color === 'cyan' ? 'text-cyan' : 'text-emerald')}>
        {label}
      </div>
      <div className="text-sm font-mono font-bold text-bright">
        {size > 1024 ? `${(size / 1024).toFixed(1)}k` : size > 0 ? `${size}B` : '—'}
      </div>
      <div className="text-[10px] font-mono text-muted mt-0.5">H={entropy.toFixed(2)}</div>
    </div>
  )
}

function EntropyViz({ tlsEntropy, plainEntropy, channel }: {
  tlsEntropy: number; plainEntropy: number; channel: string
}) {
  const bars = [
    ...(channel === 'tls' || channel === 'both'       ? [{ label: 'TLS',   value: tlsEntropy,   color: 'bg-cyan'    }] : []),
    ...(channel === 'plaintext' || channel === 'both' ? [{ label: 'Plain', value: plainEntropy, color: 'bg-emerald' }] : []),
  ]
  return (
    <div className="space-y-2">
      {bars.map(b => (
        <div key={b.label} className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-muted w-8">{b.label}</span>
          <div className="flex-1 h-3 bg-subtle rounded-full overflow-hidden">
            <div className={clsx('h-full rounded-full transition-all', b.color)}
              style={{ width: `${(b.value / 8) * 100}%` }} />
          </div>
          <span className="text-[10px] font-mono text-muted w-8 text-right">{b.value.toFixed(2)}</span>
        </div>
      ))}
      <p className="text-[10px] font-ui text-muted">
        0 = fully predictable → 8 = maximally random (encrypted)
      </p>
    </div>
  )
}

function HeadersPreview({ headers, label }: { headers: Record<string, string> | null; label: string }) {
  const entries = headers ? Object.entries(headers).filter(([, v]) => v) : []
  if (entries.length === 0) return null
  return (
    <details className="group">
      <summary className="text-xs font-mono text-muted cursor-pointer flex items-center gap-1 hover:text-body list-none">
        <ChevronRight className="w-3 h-3 group-open:rotate-90 transition-transform" />
        {label} headers ({entries.length})
      </summary>
      <div className="mt-1 pl-4 space-y-0.5">
        {entries.slice(0, 10).map(([k, v]) => (
          <div key={k} className="flex gap-2 text-[10px] font-mono">
            <span className="text-cyan shrink-0">{k}:</span>
            <span className="text-faint truncate">{v}</span>
          </div>
        ))}
      </div>
    </details>
  )
}
