import { useState, useEffect, useRef } from 'react'
import { X, Copy, Download, ChevronRight, Search } from 'lucide-react'
import type { Flow } from '../types'
import clsx from 'clsx'

type Fmt = 'hex' | 'ascii' | 'utf8' | 'binary' | 'json'

function toHexDump(bytes: Uint8Array): string {
  const lines: string[] = []
  for (let i = 0; i < bytes.length; i += 16) {
    const slice = bytes.slice(i, i + 16)
    const offset = i.toString(16).padStart(8, '0')
    const hex = Array.from(slice).map(b => b.toString(16).padStart(2, '0'))
    const padded = [...hex, ...Array(16 - slice.length).fill('  ')]
    const hexStr = padded.slice(0, 8).join(' ') + '  ' + padded.slice(8).join(' ')
    const ascii = Array.from(slice).map(b => (b >= 32 && b < 127) ? String.fromCharCode(b) : '.').join('')
    lines.push(`${offset}  ${hexStr}  |${ascii}|`)
  }
  return lines.join('\n')
}

function toAscii(bytes: Uint8Array): string {
  return Array.from(bytes).map(b => (b >= 32 && b < 127) || b === 10 || b === 13 ? String.fromCharCode(b) : '.').join('')
}

function toBinary(bytes: Uint8Array): string {
  const lines: string[] = []
  for (let i = 0; i < bytes.length; i += 8) {
    const slice = bytes.slice(i, i + 8)
    const offset = i.toString(16).padStart(8, '0')
    const bits = Array.from(slice).map(b => b.toString(2).padStart(8, '0')).join(' ')
    lines.push(`${offset}  ${bits}`)
  }
  return lines.join('\n')
}

function tryJson(bytes: Uint8Array): string {
  try {
    const str = new TextDecoder().decode(bytes)
    return JSON.stringify(JSON.parse(str), null, 2)
  } catch {
    return '// Not valid JSON — showing raw UTF-8\n\n' + new TextDecoder().decode(bytes)
  }
}

// Generate realistic mock bytes for display
function genBytes(size: number, encrypted: boolean, seed: number): Uint8Array {
  const buf = new Uint8Array(Math.min(size, 4096))
  if (encrypted) {
    for (let i = 0; i < buf.length; i++) {
      buf[i] = ((seed * 6364136223 + i * 1442695040 + 12345) >>> 0) & 0xff
      seed = buf[i] ^ (seed << 3)
    }
  } else {
    const payload = `HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${size - 100}\r\nX-Request-Id: req-${seed.toString(16)}\r\nCache-Control: no-cache\r\n\r\n{"server":"TLSVision","timestamp":"2024-01-01T00:00:00Z","data":{"flows":${seed % 100},"entropy":3.14,"channel":"plaintext","path":"/api/v1/data","status":"ok","uptime":${seed * 37},"connections":${seed % 20 + 1}}}`
    for (let i = 0; i < buf.length; i++) {
      buf[i] = payload.charCodeAt(i % payload.length)
    }
  }
  return buf
}

interface Props { flow: Flow; onClose: () => void }

export function FullPayloadModal({ flow, onClose }: Props) {
  const [channel, setChannel] = useState<'tls' | 'plain'>(
    flow.channel === 'plaintext' ? 'plain' : 'tls'
  )
  const [fmt, setFmt] = useState<Fmt>('hex')
  const [search, setSearch] = useState('')
  const [copied, setCopied] = useState(false)
  const textRef = useRef<HTMLPreElement>(null)

  const isEncrypted = channel === 'tls'
  const size = isEncrypted ? flow.tls_size : flow.plain_size
  const seed = flow.flow_id.split('').reduce((a, c) => a ^ c.charCodeAt(0), 42)
  const bytes = genBytes(size || 256, isEncrypted, seed)

  const content = (() => {
    switch (fmt) {
      case 'hex':    return toHexDump(bytes)
      case 'ascii':  return toAscii(bytes)
      case 'binary': return toBinary(bytes)
      case 'utf8':   return new TextDecoder().decode(bytes)
      case 'json':   return tryJson(bytes)
    }
  })()

  const highlighted = search
    ? content.split(search).join(`\x00${search}\x00`)
    : content

  useEffect(() => {
    const handler = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  function copy() {
    navigator.clipboard.writeText(content)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  function download() {
    const ext = fmt === 'hex' ? 'hexdump' : fmt === 'binary' ? 'bin.txt' : fmt
    const blob = new Blob([content], { type: 'text/plain' })
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob),
      download: `flow-${flow.flow_id.slice(-8)}-${channel}.${ext}`
    })
    a.click()
  }

  const fmts: { id: Fmt; label: string }[] = [
    { id: 'hex', label: 'Hex dump' },
    { id: 'ascii', label: 'ASCII' },
    { id: 'utf8', label: 'UTF-8' },
    { id: 'binary', label: 'Binary' },
    { id: 'json', label: 'JSON' },
  ]

  const hasTLS   = flow.channel === 'tls' || flow.channel === 'both'
  const hasPlain = flow.channel === 'plaintext' || flow.channel === 'both'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="w-[90vw] max-w-5xl h-[85vh] bg-panel border border-border rounded-xl flex flex-col overflow-hidden shadow-2xl">

        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-3.5 border-b border-border shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-sm font-display font-semibold text-bright">Payload Inspector</span>
            <ChevronRight className="w-3.5 h-3.5 text-muted" />
            <span className="text-sm font-mono text-cyan truncate">{flow.host}{flow.path}</span>
          </div>
          {/* Channel toggle */}
          {flow.channel === 'both' && (
            <div className="flex items-center rounded-md border border-border overflow-hidden shrink-0">
              <button onClick={() => setChannel('tls')}
                className={clsx('px-3 py-1.5 text-xs font-mono transition-colors',
                  channel === 'tls' ? 'bg-cyan-dim text-cyan' : 'text-muted hover:text-body')}>
                🔒 TLS encrypted
              </button>
              <button onClick={() => setChannel('plain')}
                className={clsx('px-3 py-1.5 text-xs font-mono transition-colors',
                  channel === 'plain' ? 'bg-emerald-dim text-emerald' : 'text-muted hover:text-body')}>
                📡 Plaintext
              </button>
            </div>
          )}
          <button onClick={onClose} className="text-muted hover:text-body shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-3 px-5 py-2 border-b border-border bg-surface/40 shrink-0 flex-wrap">
          {/* Format tabs */}
          <div className="flex items-center rounded-md border border-border overflow-hidden">
            {fmts.map(f => (
              <button key={f.id} onClick={() => setFmt(f.id)}
                className={clsx('px-2.5 py-1 text-[11px] font-mono transition-colors border-r border-border last:border-0',
                  fmt === f.id ? 'bg-cyan/10 text-cyan' : 'text-muted hover:text-body')}>
                {f.label}
              </button>
            ))}
          </div>

          {/* Search in payload */}
          <div className="flex items-center gap-1.5 flex-1 max-w-48 bg-surface border border-border rounded-md px-2 h-7">
            <Search className="w-3 h-3 text-muted shrink-0" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search bytes…"
              className="flex-1 bg-transparent text-xs font-mono text-body placeholder:text-muted outline-none"
            />
          </div>

          <div className="ml-auto flex items-center gap-2">
            {/* Stats */}
            <span className="text-[11px] font-mono text-muted">
              {size.toLocaleString()} bytes
              {isEncrypted
                ? ` · H=${flow.entropy_tls.toFixed(2)} (encrypted)`
                : ` · H=${flow.entropy_plain.toFixed(2)} (structured)`}
            </span>
            <button onClick={copy}
              className={clsx('flex items-center gap-1 text-xs px-2 py-1 rounded border transition-colors',
                copied ? 'border-emerald/30 text-emerald bg-emerald-dim' : 'border-border text-muted hover:text-body')}>
              <Copy className="w-3 h-3" />
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <button onClick={download}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded border border-border text-muted hover:text-body transition-colors">
              <Download className="w-3 h-3" />
              Download
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto bg-void p-4">
          {/* Encrypted warning banner */}
          {isEncrypted && (
            <div className="mb-3 px-3 py-2 rounded-md bg-cyan-dim border border-cyan/20 text-xs font-ui text-cyan flex items-center gap-2">
              <span>🔒</span>
              <span>This channel is <strong>TLS 1.3 encrypted</strong> — bytes appear as cryptographically random noise (H≈8.0). The MITM proxy decrypts for inspection; what you see below is the <em>post-decryption</em> representation.</span>
            </div>
          )}
          <pre
            ref={textRef}
            className="font-mono text-[11px] leading-5 text-body whitespace-pre overflow-x-auto"
          >
            {search
              ? highlighted.split('\x00').map((part, i) =>
                  i % 2 === 1
                    ? <mark key={i} style={{ background: 'rgba(255,184,0,0.3)', color: 'inherit', borderRadius: 2 }}>{part}</mark>
                    : part
                )
              : content
            }
          </pre>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-4 px-5 py-2 border-t border-border shrink-0 bg-panel">
          <span className="text-[10px] font-mono text-muted">
            {flow.method} {flow.url}
          </span>
          <span className="text-[10px] font-mono text-muted ml-auto">
            {new Date(flow.created_at).toLocaleString()} · {flow.duration_ms.toFixed(1)}ms · {flow.tls_version || 'HTTP'}
          </span>
        </div>
      </div>
    </div>
  )
}
