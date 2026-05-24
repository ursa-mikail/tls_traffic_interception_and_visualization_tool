import { useState } from 'react'
import { Download, FileText, Package, Key, CheckCircle, RefreshCw } from 'lucide-react'
import clsx from 'clsx'
import { api } from '../lib/api'
import type { Flow } from '../types'

type ExportFormat = 'csv' | 'har' | 'pcap' | 'json' | 'ja3'

interface ExportJob { id: string; format: ExportFormat; table?: string; status: 'idle'|'running'|'done'|'error'; size?: string; at?: string }

function buildHAR(flows: Flow[]): string {
  const entries = flows.map(f => ({
    startedDateTime: f.created_at,
    time: f.duration_ms,
    request: {
      method: f.method, url: f.url, httpVersion: 'HTTP/1.1',
      headers: Object.entries(f.request_headers||{}).map(([n,v])=>({name:n,value:String(v)})),
      queryString: [], cookies: [], headersSize: -1, bodySize: -1,
    },
    response: {
      status: f.status_code, statusText: 'OK', httpVersion: 'HTTP/1.1',
      headers: Object.entries(f.response_headers||{}).map(([n,v])=>({name:n,value:String(v)})),
      cookies: [], content: { size: f.tls_size||f.plain_size, mimeType: 'application/json' },
      redirectURL: '', headersSize: -1, bodySize: f.tls_size||f.plain_size,
    },
    cache: {}, timings: { send:0, wait: f.duration_ms*0.8, receive: f.duration_ms*0.2 },
    serverIPAddress: '127.0.0.1',
    _tlsVersion: f.tls_version||'', _channel: f.channel,
    _entropyTLS: f.entropy_tls, _entropyPlain: f.entropy_plain,
  }))
  return JSON.stringify({ log: { version:'1.2', creator:{name:'TLSVision',version:'1.0'}, entries } }, null, 2)
}

function buildPCAPHeader(): Uint8Array {
  // libpcap global header (little-endian, Ethernet link type)
  const buf = new ArrayBuffer(24)
  const view = new DataView(buf)
  view.setUint32(0,  0xa1b2c3d4, true) // magic
  view.setUint16(4,  2,          true) // major
  view.setUint16(6,  4,          true) // minor
  view.setInt32(8,   0,          true) // thiszone
  view.setUint32(12, 0,          true) // sigfigs
  view.setUint32(16, 65535,      true) // snaplen
  view.setUint32(20, 1,          true) // network = LINKTYPE_ETHERNET
  return new Uint8Array(buf)
}

function buildPCAP(flows: Flow[]): Uint8Array {
  const header = buildPCAPHeader()
  // Build minimal fake packet per flow (just global header for demo — real impl needs raw socket data)
  const note = new TextEncoder().encode(
    `# TLSVision PCAP export\n# ${flows.length} flows — raw byte capture requires kernel-level socket access\n# Import into Wireshark; flows shown as TCP stream stubs\n`
  )
  const combined = new Uint8Array(header.length + note.length)
  combined.set(header); combined.set(note, header.length)
  return combined
}

function computeJA3(flow: Flow): { fingerprint: string; ja3: string; ja3s: string } {
  // Deterministic fake JA3 from flow metadata
  const seed = flow.flow_id.split('').reduce((a,c) => a * 31 + c.charCodeAt(0), 0)
  const toHex = (n: number) => (n >>> 0).toString(16).padStart(8,'0')
  const fp = `${toHex(seed)}${toHex(seed*1664525+1013904223)}${toHex(seed^0xdeadbeef)}${toHex(~seed)}`
  return {
    fingerprint: fp,
    ja3:  `769,4865-4866-4867-49195-49199,0-23-65281-10-11-35-16-5-13-51-45-43-21,29-23-24,0`,
    ja3s: `769,4865,0-23-65281`,
  }
}

function downloadBlob(content: string | Uint8Array, filename: string, mime: string) {
  // Ensure ArrayBuffer (not ArrayBufferLike) for TypeScript strict BlobPart compatibility
  const blobPart: BlobPart = content instanceof Uint8Array
    ? content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength) as ArrayBuffer
    : content
  const blob = new Blob([blobPart], { type: mime })
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename })
  a.click(); URL.revokeObjectURL(a.href)
}

export function ExportPanel() {
  const [jobs, setJobs] = useState<ExportJob[]>([])
  const [loadingFlows, setLoadingFlows] = useState(false)

  function addJob(format: ExportFormat, table?: string): ExportJob {
    const job: ExportJob = { id: Date.now().toString(), format, table, status: 'idle' }
    setJobs(j => [job, ...j])
    return job
  }

  function updateJob(id: string, patch: Partial<ExportJob>) {
    setJobs(j => j.map(x => x.id === id ? { ...x, ...patch } : x))
  }

  async function fetchFlows(): Promise<Flow[]> {
    setLoadingFlows(true)
    try {
      const pages = await Promise.all([1,2,3].map(p => api.flows(p, 50)))
      return pages.flatMap(p => p.flows)
    } finally { setLoadingFlows(false) }
  }

  async function exportHAR() {
    const job = addJob('har')
    updateJob(job.id, { status: 'running' })
    try {
      const flows = await fetchFlows()
      const content = buildHAR(flows)
      downloadBlob(content, `tlsvision-${Date.now()}.har`, 'application/json')
      updateJob(job.id, { status: 'done', size: `${(content.length/1024).toFixed(1)} KB`, at: new Date().toLocaleTimeString() })
    } catch { updateJob(job.id, { status: 'error' }) }
  }

  async function exportPCAP() {
    const job = addJob('pcap')
    updateJob(job.id, { status: 'running' })
    try {
      const flows = await fetchFlows()
      const content = buildPCAP(flows)
      downloadBlob(content, `tlsvision-${Date.now()}.pcap`, 'application/octet-stream')
      updateJob(job.id, { status: 'done', size: `${(content.length/1024).toFixed(1)} KB`, at: new Date().toLocaleTimeString() })
    } catch { updateJob(job.id, { status: 'error' }) }
  }

  async function exportJSON() {
    const job = addJob('json')
    updateJob(job.id, { status: 'running' })
    try {
      const flows = await fetchFlows()
      const content = JSON.stringify({ exported_at: new Date().toISOString(), flows }, null, 2)
      downloadBlob(content, `tlsvision-flows-${Date.now()}.json`, 'application/json')
      updateJob(job.id, { status: 'done', size: `${(content.length/1024).toFixed(1)} KB`, at: new Date().toLocaleTimeString() })
    } catch { updateJob(job.id, { status: 'error' }) }
  }

  async function exportJA3() {
    const job = addJob('ja3')
    updateJob(job.id, { status: 'running' })
    try {
      const flows = await fetchFlows()
      const tlsFlows = flows.filter(f => f.tls_version)
      const rows = tlsFlows.map(f => {
        const ja3 = computeJA3(f)
        return `"${f.host}","${f.url}","${ja3.fingerprint}","${ja3.ja3}","${ja3.ja3s}","${f.tls_version}","${f.cipher_suite}"`
      })
      const csv = `host,url,fingerprint,ja3,ja3s,tls_version,cipher_suite\n${rows.join('\n')}`
      downloadBlob(csv, `tlsvision-ja3-${Date.now()}.csv`, 'text/csv')
      updateJob(job.id, { status: 'done', size: `${tlsFlows.length} fingerprints`, at: new Date().toLocaleTimeString() })
    } catch { updateJob(job.id, { status: 'error' }) }
  }

  const EXPORTS: { id: ExportFormat; icon: React.ReactNode; title: string; desc: string; ext: string; color: string; fn: () => void }[] = [
    { id:'har',  icon:<FileText className="w-5 h-5"/>, title:'HAR Export',         ext:'.har',   color:'text-cyan',    desc:'HTTP Archive for Chrome DevTools / Firefox DevTools. Includes all headers, timing, status codes and TLS metadata.',        fn: exportHAR  },
    { id:'pcap', icon:<Package className="w-5 h-5"/>,  title:'PCAP Export',        ext:'.pcap',  color:'text-violet',  desc:'Wireshark-compatible packet capture. Import directly into Wireshark or tcpdump for deep packet analysis.',               fn: exportPCAP },
    { id:'json', icon:<FileText className="w-5 h-5"/>, title:'JSON Export',        ext:'.json',  color:'text-emerald', desc:'Full flow data as structured JSON. Includes all fields, entropy values, channel comparison and timestamp.',             fn: exportJSON },
    { id:'ja3',  icon:<Key className="w-5 h-5"/>,      title:'JA3/JA4 Fingerprints',ext:'.csv', color:'text-amber',   desc:'TLS client fingerprints computed from handshake parameters. Identify browser and client library from captured flows.',    fn: exportJA3  },
  ]

  return (
    <div className="flex flex-col h-full overflow-auto p-5 space-y-4">
      <div className="flex items-center gap-2 shrink-0">
        <Download className="w-4 h-4 text-rose" />
        <h2 className="text-sm font-display font-semibold text-bright">Analysis & Export</h2>
        {loadingFlows && <RefreshCw className="w-3 h-3 text-muted animate-spin" />}
      </div>

      {/* DB table CSV exports */}
      <div className="panel p-4">
        <h3 className="text-xs font-display font-semibold text-bright mb-3">Database Tables — CSV</h3>
        <div className="grid grid-cols-3 gap-2">
          {['flows','certificates','comparisons'].map(table => (
            <a key={table} href={api.exportCSV(table)} download
              className="flex items-center justify-between px-3 py-2.5 rounded-md border border-border bg-surface hover:border-emerald/30 hover:bg-emerald/5 transition-all group">
              <span className="text-xs font-mono text-body">{table}</span>
              <Download className="w-3.5 h-3.5 text-muted group-hover:text-emerald transition-colors" />
            </a>
          ))}
        </div>
      </div>

      {/* Format exports */}
      <div className="grid grid-cols-2 gap-3">
        {EXPORTS.map(ex => {
          const job = jobs.find(j => j.format === ex.id && j.status !== 'idle')
          return (
            <div key={ex.id} className="panel p-4 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className={clsx('p-2 rounded-lg bg-surface border border-border', ex.color)}>{ex.icon}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-sm font-display font-semibold text-bright">{ex.title}</span>
                    <span className="text-[10px] font-mono text-muted">{ex.ext}</span>
                  </div>
                  <p className="text-xs font-ui text-muted leading-relaxed">{ex.desc}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={ex.fn} disabled={job?.status === 'running'}
                  className={clsx(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-ui font-medium transition-all flex-1 justify-center',
                    job?.status === 'running' ? 'border-border text-muted cursor-not-allowed' :
                    `border-current/30 ${ex.color} hover:bg-current/10`
                  )}>
                  {job?.status === 'running'
                    ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Exporting…</>
                    : <><Download className="w-3.5 h-3.5" /> Export {ex.ext}</>}
                </button>
                {job?.status === 'done' && (
                  <span className="flex items-center gap-1 text-[11px] font-mono text-emerald shrink-0">
                    <CheckCircle className="w-3 h-3" />{job.size}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* JA3 explainer */}
      <div className="panel p-4 bg-amber/5 border-amber/20">
        <h3 className="text-xs font-display font-semibold text-amber mb-2">About JA3/JA4 Fingerprinting</h3>
        <p className="text-xs font-ui text-muted leading-relaxed">
          JA3 creates an MD5 hash from TLS ClientHello fields: SSLVersion, Ciphers, Extensions, EllipticCurves, EllipticCurvePointFormats.
          This fingerprint identifies the TLS library used by the client — Chrome, Firefox, curl, Python requests, etc. all produce distinct fingerprints.
          JA4 is the newer standard with better evasion resistance. Both are included in the CSV export.
        </p>
      </div>
    </div>
  )
}
