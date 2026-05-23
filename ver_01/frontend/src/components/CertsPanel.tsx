import { useState, useEffect } from 'react'
import { Key, Shield, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react'
import { api } from '../lib/api'
import clsx from 'clsx'

export function CertsPanel() {
  const [certs, setCerts] = useState<Record<string, unknown>[]>([])
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null)
  const [loading, setLoading] = useState(false)

  const load = () => {
    setLoading(true)
    api.certs().then(data => {
      setCerts(Array.isArray(data) ? data : [])
    }).catch(() => setCerts([])).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const safeDate = (v: unknown): Date | null => {
    if (!v) return null
    try { const d = new Date(String(v)); return isNaN(d.getTime()) ? null : d }
    catch { return null }
  }

  const isExpired = (v: unknown) => { const d = safeDate(v); return d ? d < new Date() : false }
  const daysLeft  = (v: unknown): number | null => {
    const d = safeDate(v)
    if (!d) return null
    return Math.ceil((d.getTime() - Date.now()) / 86400000)
  }

  return (
    <div className="flex h-full">
      <div className="w-64 border-r border-border flex flex-col shrink-0">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-amber" />
            <h2 className="text-sm font-display font-semibold text-bright">Certificates</h2>
            <span className="text-xs font-mono text-muted">{certs.length}</span>
          </div>
          <button onClick={load} className="text-muted hover:text-body transition-colors" title="Refresh">
            <RefreshCw className={clsx('w-3.5 h-3.5', loading && 'animate-spin')} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {loading && (
            <div className="flex items-center justify-center h-20 text-muted text-xs font-ui">Loading…</div>
          )}
          {!loading && certs.length === 0 && (
            <div className="flex flex-col items-center justify-center h-40 gap-3 p-4 text-center">
              <Key className="w-8 h-8 text-muted/40" />
              <p className="text-xs text-muted font-ui leading-relaxed">
                No certificates yet.<br />
                TLS traffic auto-populates this list.<br />
                <span className="text-cyan/70">The simulator generates TLS flows every 2s.</span>
              </p>
            </div>
          )}
          {certs.map((cert, i) => {
            const expired = isExpired(cert.not_after)
            const days = daysLeft(cert.not_after)
            return (
              <button key={i} onClick={() => setSelected(cert)}
                className={clsx(
                  'w-full text-left px-3 py-3 border-b border-border/50 transition-colors',
                  selected === cert ? 'bg-amber/5 border-l-2 border-l-amber' : 'hover:bg-surface/50'
                )}
              >
                <div className="flex items-center gap-2 mb-1">
                  {expired
                    ? <AlertTriangle className="w-3 h-3 text-rose shrink-0" />
                    : <CheckCircle className="w-3 h-3 text-emerald shrink-0" />}
                  <span className="text-xs font-mono text-body truncate">
                    {String(cert.host || cert.subject || 'Unknown')}
                  </span>
                </div>
                <div className="pl-5 flex items-center gap-2">
                  <span className="text-[10px] font-mono text-muted">{String(cert.tls_version || 'TLS')}</span>
                  {days !== null && (
                    <span className={clsx('text-[10px] font-mono',
                      expired ? 'text-rose' : days < 30 ? 'text-amber' : 'text-emerald')}>
                      {expired ? 'EXPIRED' : `${days}d`}
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        {!selected ? (
          <EmptyDetail />
        ) : (
          <CertDetail cert={selected} safeDate={safeDate} />
        )}
      </div>
    </div>
  )
}

function EmptyDetail() {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
      <div className="w-20 h-20 rounded-2xl bg-surface border border-border flex items-center justify-center">
        <Shield className="w-10 h-10 text-muted/40" />
      </div>
      <div>
        <p className="text-sm font-display font-semibold text-body mb-1">Select a certificate</p>
        <p className="text-xs text-muted font-ui max-w-xs">
          Click a certificate on the left to inspect its TLS 1.3 handshake details, validity period, and PEM data.
        </p>
      </div>
    </div>
  )
}

function toStr(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null
  return String(v)
}

function CertDetail({ cert, safeDate }: {
  cert: Record<string, unknown>
  safeDate: (v: unknown) => Date | null
}) {
  const validFrom  = safeDate(cert.not_before)
  const validUntil = safeDate(cert.not_after)
  const expired    = validUntil ? validUntil < new Date() : false

  const fields: { label: string; value: string | null; color: string }[] = [
    { label: 'Subject',      value: toStr(cert.subject),      color: 'text-cyan'   },
    { label: 'Issuer',       value: toStr(cert.issuer),       color: 'text-amber'  },
    { label: 'Host',         value: toStr(cert.host),         color: 'text-body'   },
    { label: 'TLS Version',  value: toStr(cert.tls_version),  color: 'text-cyan'   },
    { label: 'Cipher Suite', value: toStr(cert.cipher_suite), color: 'text-violet' },
    { label: 'Fingerprint',  value: toStr(cert.fingerprint),  color: 'text-muted'  },
    { label: 'Valid From',   value: validFrom  ? validFrom.toLocaleString()  : null, color: 'text-emerald' },
    { label: 'Valid Until',  value: validUntil ? validUntil.toLocaleString() : null, color: expired ? 'text-rose' : 'text-emerald' },
  ]

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber/10 border border-amber/30 flex items-center justify-center">
          <Shield className="w-5 h-5 text-amber" />
        </div>
        <div>
          <h3 className="text-base font-display font-semibold text-bright">
            {String(cert.host || cert.subject || 'Certificate')}
          </h3>
          <p className="text-xs text-muted font-ui">TLS 1.3 Certificate Details</p>
        </div>
        {expired && (
          <span className="ml-auto text-xs font-mono px-2 py-1 rounded bg-rose/10 text-rose border border-rose/30">
            EXPIRED
          </span>
        )}
      </div>

      <div className="panel divide-y divide-border">
        {fields.map(({ label, value, color }) =>
          value ? (
            <div key={label} className="flex items-start gap-4 px-4 py-3">
              <span className="text-xs font-ui text-muted w-28 shrink-0 pt-0.5">{label}</span>
              <span className={clsx('text-xs font-mono break-all', color)}>{value}</span>
            </div>
          ) : null
        )}
      </div>

      {cert.raw_pem ? (
        <div className="panel p-4">
          <div className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider mb-2 flex items-center gap-1">
            <Key className="w-3 h-3" /> PEM Certificate
          </div>
          <pre className="text-[10px] font-mono text-muted overflow-auto max-h-48 leading-relaxed">
            {String(cert.raw_pem)}
          </pre>
        </div>
      ) : null}

      <div className="panel p-4 bg-cyan-dim/30 border-cyan/20">
        <div className="flex items-start gap-3">
          <Shield className="w-4 h-4 text-cyan shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-display font-semibold text-cyan mb-1">TLS 1.3 Handshake</p>
            <p className="text-[10px] font-ui text-faint leading-relaxed">
              TLS 1.3 eliminates RSA key exchange, requires forward secrecy via ECDHE, and reduces
              handshake to 1-RTT (0-RTT for resumption). Cipher suite{' '}
              <span className="text-cyan font-mono">
                {String(cert.cipher_suite || 'TLS_AES_256_GCM_SHA384')}
              </span>{' '}
              provides AEAD — authenticated encryption with associated data.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
