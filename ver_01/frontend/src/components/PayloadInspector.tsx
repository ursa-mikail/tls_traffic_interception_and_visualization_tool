import { useState } from 'react'
import type { Flow } from '../types'
import clsx from 'clsx'

type View = 'hex' | 'ascii' | 'entropy'

// Generate fake deterministic bytes from size + seed for display purposes
// (real bytes stored in DB but not returned in list API — this visualises the pattern)
function mockBytes(size: number, isEncrypted: boolean, seed: number): Uint8Array {
  const len = Math.min(size, 256)
  const buf = new Uint8Array(len)
  for (let i = 0; i < len; i++) {
    if (isEncrypted) {
      // High entropy: pseudo-random pattern
      buf[i] = (seed ^ (i * 137 + 42) ^ (i >> 3) * 31) & 0xff
    } else {
      // Low entropy: structured JSON-like ASCII
      const templates = [
        '{"server":"A","time":"2024-01-01T00:00:00Z","data":"hello world","path":"/users"}',
        'HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 42\r\n\r\n',
        '{"status":"ok","version":"1.0","uptime":3600,"connections":12}',
      ]
      const tpl = templates[seed % templates.length]
      buf[i] = tpl.charCodeAt(i % tpl.length)
    }
  }
  return buf
}

function shannonEntropy(slice: Uint8Array): number {
  const freq = new Array(256).fill(0)
  for (const b of slice) freq[b]++
  let h = 0
  for (const f of freq) {
    if (f > 0) { const p = f / slice.length; h -= p * Math.log2(p) }
  }
  return h
}

function HexView({ bytes, label, color }: { bytes: Uint8Array; label: string; color: string }) {
  const rows: Uint8Array[] = []
  for (let i = 0; i < bytes.length; i += 16) rows.push(bytes.slice(i, i + 16))
  return (
    <div className="flex-1 min-w-0">
      <div className={clsx('text-[10px] font-ui font-semibold uppercase tracking-wider mb-2', color)}>
        {label}
      </div>
      <div className="font-mono text-[10px] leading-5 overflow-auto max-h-64 bg-void rounded-md p-2 border border-border">
        {rows.map((row, ri) => (
          <div key={ri} className="flex gap-3 hover:bg-surface/50">
            <span className="text-muted w-8 shrink-0 select-none">{(ri * 16).toString(16).padStart(4, '0')}</span>
            <span className="flex gap-1 flex-wrap">
              {Array.from(row).map((b, bi) => (
                <span key={bi} className={clsx(
                  b === 0 ? 'text-muted/30' : b < 32 || b > 126 ? 'text-rose/80' : 'text-body'
                )}>
                  {b.toString(16).padStart(2, '0')}
                </span>
              ))}
            </span>
            <span className="text-muted/50 ml-auto select-none shrink-0">
              {Array.from(row).map(b => (b >= 32 && b < 127) ? String.fromCharCode(b) : '.').join('')}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function AsciiView({ bytes, label, color }: { bytes: Uint8Array; label: string; color: string }) {
  const text = Array.from(bytes).map(b => (b >= 32 && b < 127) ? String.fromCharCode(b) : '·').join('')
  return (
    <div className="flex-1 min-w-0">
      <div className={clsx('text-[10px] font-ui font-semibold uppercase tracking-wider mb-2', color)}>
        {label}
      </div>
      <pre className="font-mono text-[10px] leading-relaxed overflow-auto max-h-64 bg-void rounded-md p-2 border border-border text-body whitespace-pre-wrap break-all">
        {text}
      </pre>
    </div>
  )
}

function EntropyHeatmap({ bytes, label, color }: { bytes: Uint8Array; label: string; color: string }) {
  const blockSize = 8
  const blocks: number[] = []
  for (let i = 0; i < bytes.length; i += blockSize) {
    blocks.push(shannonEntropy(bytes.slice(i, i + blockSize)))
  }
  const entropyColor = (e: number) => {
    if (e > 7) return 'bg-rose'
    if (e > 6) return 'bg-amber'
    if (e > 4) return 'bg-cyan'
    if (e > 2) return 'bg-emerald'
    return 'bg-muted'
  }
  return (
    <div className="flex-1 min-w-0">
      <div className={clsx('text-[10px] font-ui font-semibold uppercase tracking-wider mb-2', color)}>
        {label} — entropy heatmap
      </div>
      <div className="bg-void rounded-md p-2 border border-border overflow-auto max-h-64">
        <div className="flex flex-wrap gap-0.5">
          {blocks.map((e, i) => (
            <div
              key={i}
              title={`Offset ${i * blockSize}: H=${e.toFixed(2)}`}
              className={clsx('w-3 h-3 rounded-sm opacity-80 cursor-help', entropyColor(e))}
            />
          ))}
        </div>
        <div className="flex items-center gap-3 mt-3 flex-wrap">
          {[
            { color: 'bg-rose',    label: '7–8 (encrypted/random)' },
            { color: 'bg-amber',   label: '6–7 (compressed)' },
            { color: 'bg-cyan',    label: '4–6 (mixed)' },
            { color: 'bg-emerald', label: '2–4 (structured)' },
            { color: 'bg-muted',   label: '0–2 (repetitive)' },
          ].map(({ color: c, label: l }) => (
            <div key={l} className="flex items-center gap-1">
              <div className={clsx('w-2.5 h-2.5 rounded-sm', c)} />
              <span className="text-[9px] font-ui text-muted">{l}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function DiffView({ tlsBytes, plainBytes }: { tlsBytes: Uint8Array; plainBytes: Uint8Array }) {
  const len = Math.min(Math.max(tlsBytes.length, plainBytes.length), 128)
  return (
    <div className="col-span-2">
      <div className="text-[10px] font-ui font-semibold uppercase tracking-wider mb-2 text-violet">
        Byte-level diff (first {len} bytes)
      </div>
      <div className="font-mono text-[10px] leading-5 bg-void rounded-md p-2 border border-border overflow-x-auto">
        <div className="flex gap-2 mb-1">
          <span className="w-8" />
          <span className="text-cyan w-1/2">← TLS encrypted</span>
          <span className="text-emerald w-1/2">← Plaintext</span>
        </div>
        {Array.from({ length: Math.ceil(len / 8) }, (_, ri) => {
          const start = ri * 8
          const tslice = tlsBytes.slice(start, start + 8)
          const pslice = plainBytes.slice(start, start + 8)
          return (
            <div key={ri} className="flex gap-2 hover:bg-surface/40">
              <span className="text-muted w-8 shrink-0">{start.toString(16).padStart(4, '0')}</span>
              <span className="flex gap-1 w-1/2">
                {Array.from({ length: 8 }, (_, i) => {
                  const tb = tslice[i]
                  const pb = pslice[i]
                  const diff = tb !== undefined && pb !== undefined && tb !== pb
                  return (
                    <span key={i} className={clsx(
                      tb === undefined ? 'text-muted/20' :
                      diff            ? 'text-rose font-bold' :
                                        'text-cyan/70'
                    )}>
                      {tb !== undefined ? tb.toString(16).padStart(2, '0') : '  '}
                    </span>
                  )
                })}
              </span>
              <span className="flex gap-1 w-1/2">
                {Array.from({ length: 8 }, (_, i) => {
                  const tb = tslice[i]
                  const pb = pslice[i]
                  const diff = tb !== undefined && pb !== undefined && tb !== pb
                  return (
                    <span key={i} className={clsx(
                      pb === undefined ? 'text-muted/20' :
                      diff            ? 'text-rose font-bold' :
                                        'text-emerald/70'
                    )}>
                      {pb !== undefined ? pb.toString(16).padStart(2, '0') : '  '}
                    </span>
                  )
                })}
              </span>
            </div>
          )
        })}
      </div>
      <p className="text-[9px] font-ui text-muted mt-1">
        <span className="text-rose font-bold">Red</span> = bytes that differ between channels.
        Identical plaintext becomes completely unrecognizable after TLS encryption.
      </p>
    </div>
  )
}

export function PayloadInspector({ flow }: { flow: Flow }) {
  const [view, setView] = useState<View>('hex')

  const hasTLS   = flow.channel === 'tls'       || flow.channel === 'both'
  const hasPlain = flow.channel === 'plaintext'  || flow.channel === 'both'

  // Generate representative mock bytes (real bytes not returned in list API)
  const seed = flow.flow_id.charCodeAt(flow.flow_id.length - 1) || 42
  const tlsBytes   = hasTLS   ? mockBytes(Math.min(flow.tls_size,   256), true,  seed)     : new Uint8Array(0)
  const plainBytes = hasPlain ? mockBytes(Math.min(flow.plain_size, 256), false, seed + 1) : new Uint8Array(0)

  const views: { id: View; label: string }[] = [
    { id: 'hex',     label: 'Hex'     },
    { id: 'ascii',   label: 'ASCII'   },
    { id: 'entropy', label: 'Entropy' },
  ]
  if (flow.channel === 'both') views.push({ id: 'entropy', label: 'Diff' } as never)

  return (
    <div className="border-t border-border mt-4 pt-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider">
          Payload Inspector
        </span>
        <div className="flex items-center rounded-md border border-border overflow-hidden">
          {views.filter((v, i, a) => a.findIndex(x => x.id === v.id) === i).map(v => (
            <button key={v.id} onClick={() => setView(v.id)}
              className={clsx('px-2 py-0.5 text-[10px] font-mono transition-colors',
                view === v.id ? 'bg-cyan/10 text-cyan' : 'text-muted hover:text-body'
              )}
            >{v.label}</button>
          ))}
        </div>
      </div>

      <div className={clsx(
        flow.channel === 'both' && view !== 'entropy' ? 'grid grid-cols-2 gap-3' : 'flex flex-col gap-3'
      )}>
        {view === 'hex' && (
          <>
            {hasTLS   && <HexView bytes={tlsBytes}   label="TLS 1.3 encrypted"  color="text-cyan"    />}
            {hasPlain && <HexView bytes={plainBytes}  label="Plaintext"          color="text-emerald" />}
          </>
        )}
        {view === 'ascii' && (
          <>
            {hasTLS   && <AsciiView bytes={tlsBytes}  label="TLS 1.3 encrypted"  color="text-cyan"    />}
            {hasPlain && <AsciiView bytes={plainBytes} label="Plaintext"          color="text-emerald" />}
          </>
        )}
        {view === 'entropy' && flow.channel !== 'both' && (
          <>
            {hasTLS   && <EntropyHeatmap bytes={tlsBytes}   label="TLS 1.3 encrypted" color="text-cyan"    />}
            {hasPlain && <EntropyHeatmap bytes={plainBytes}  label="Plaintext"         color="text-emerald" />}
          </>
        )}
        {view === 'entropy' && flow.channel === 'both' && (
          <DiffView tlsBytes={tlsBytes} plainBytes={plainBytes} />
        )}
      </div>

      <p className="text-[9px] font-ui text-muted mt-2 italic">
        ⚠ Preview uses representative byte patterns. Full raw bytes available via API: <span className="font-mono text-muted/70">/api/v1/flows/{flow.id}</span>
      </p>
    </div>
  )
}
