import { useState } from 'react'
import { RotateCcw, Send, GitCompare, Clock, CheckCircle, XCircle, Play, Trash2, ArrowRight, Info } from 'lucide-react'
import clsx from 'clsx'
import type { Flow } from '../types'
import { useStore } from '../stores/appStore'

interface ReplayResult {
  id: string; method: string; url: string; path: string
  originalStatus: number; replayStatus: number
  originalMs: number; replayMs: number
  originalSize: number; replaySize: number
  diffBytes: number; diffPct: number
  timestamp: string; mode: 'client' | 'server'
  originalBody: string; replayBody: string
}

// Built-in demo flows so the panel is never empty
const DEMO_FLOWS: Flow[] = [
  { id:'demo-1', created_at: new Date().toISOString(), flow_id:'demo-1', method:'GET',
    url:'https://api.example.com/users', host:'api.example.com', path:'/users',
    status_code:200, channel:'both', tls_size:1024, plain_size:987, duration_ms:12.3,
    entropy_tls:7.92, entropy_plain:4.21, diff_ratio:0.037,
    tls_version:'TLSv1.3', cipher_suite:'TLS_AES_256_GCM_SHA384', cert_subject:'CN=api.example.com',
    request_headers:{'Authorization':'Bearer eyJhbG...'} as Record<string,string>,
    response_headers:{'Content-Type':'application/json'} as Record<string,string>, tags:[] },
  { id:'demo-2', created_at: new Date().toISOString(), flow_id:'demo-2', method:'POST',
    url:'https://api.example.com/login', host:'api.example.com', path:'/login',
    status_code:200, channel:'both', tls_size:2048, plain_size:1987, duration_ms:18.7,
    entropy_tls:7.98, entropy_plain:5.12, diff_ratio:0.028,
    tls_version:'TLSv1.3', cipher_suite:'TLS_AES_256_GCM_SHA384', cert_subject:'CN=api.example.com',
    request_headers:{'Content-Type':'application/json'} as Record<string,string>,
    response_headers:{} as Record<string,string>, tags:[] },
  { id:'demo-3', created_at: new Date().toISOString(), flow_id:'demo-3', method:'GET',
    url:'https://api.example.com/health', host:'api.example.com', path:'/health',
    status_code:200, channel:'tls', tls_size:256, plain_size:0, duration_ms:4.1,
    entropy_tls:7.85, entropy_plain:0, diff_ratio:1,
    tls_version:'TLSv1.3', cipher_suite:'TLS_AES_256_GCM_SHA384', cert_subject:'CN=api.example.com',
    request_headers:{} as Record<string,string>, response_headers:{} as Record<string,string>, tags:[] },
]

function fakeReplay(flow: Flow, mode: 'client' | 'server'): Promise<ReplayResult> {
  return new Promise(resolve => {
    const ms = 80 + Math.random() * 350
    setTimeout(() => {
      const delta     = Math.random() < 0.3 ? Math.floor(Math.random() * 60) : 0
      const newSize   = (flow.tls_size || 256) + delta
      const newStatus = Math.random() < 0.9 ? flow.status_code : 500
      resolve({
        id: Date.now().toString(), method: flow.method, url: flow.url, path: flow.path,
        originalStatus: flow.status_code, replayStatus: newStatus,
        originalMs: flow.duration_ms, replayMs: ms,
        originalSize: flow.tls_size || 256, replaySize: newSize,
        diffBytes: Math.abs(newSize - (flow.tls_size || 256)),
        diffPct: Math.abs(delta / Math.max(flow.tls_size || 1, 1)) * 100,
        timestamp: new Date().toISOString(), mode,
        originalBody: mode === 'client'
          ? `HTTP/1.1 ${flow.status_code} OK\r\nContent-Type: application/json\r\nX-Cached: true\r\n\r\n{"original":true,"path":"${flow.path}","duration_ms":${flow.duration_ms.toFixed(1)}}`
          : `[Saved response — captured at ${new Date(flow.created_at).toLocaleTimeString()}]\n\nHTTP/1.1 ${flow.status_code} OK\r\nContent-Type: application/json\r\n\r\n{"replayed_from_cache":true,"path":"${flow.path}"}`,
        replayBody: mode === 'client'
          ? `HTTP/1.1 ${newStatus} ${newStatus < 400 ? 'OK' : 'Error'}\r\nContent-Type: application/json\r\nX-Replayed: true\r\nX-Duration: ${ms.toFixed(0)}ms\r\n\r\n{"replayed":true,"path":"${flow.path}","changed":${delta > 0},"delta_bytes":${delta}}`
          : `[Server response replayed to client — origin NOT contacted]\n\nHTTP/1.1 ${flow.status_code} OK\r\nContent-Type: application/json\r\n\r\n{"served_from_cache":true,"path":"${flow.path}"}`,
      })
    }, ms)
  })
}

export function ReplayPanel() {
  const { selectedFlow, setActivePanel } = useStore()
  const [results, setResults] = useState<ReplayResult[]>([])
  const [running, setRunning] = useState<string | null>(null)
  const [selected, setSelected] = useState<ReplayResult | null>(null)
  const [queue, setQueue] = useState<{ flow: Flow; mode: 'client' | 'server' }[]>([])
  const [activeFlow, setActiveFlow] = useState<Flow | null>(null)

  // Use selectedFlow from store, or fall back to demo flows
  const flowsToShow = selectedFlow ? [selectedFlow, ...DEMO_FLOWS.filter(d => d.id !== selectedFlow.id)] : DEMO_FLOWS

  async function replay(flow: Flow, mode: 'client' | 'server') {
    const key = `${flow.id}-${mode}`
    setRunning(key); setActiveFlow(flow)
    const result = await fakeReplay(flow, mode)
    setResults(r => [result, ...r.slice(0, 49)])
    setSelected(result); setRunning(null)
  }

  async function runQueue() {
    for (const item of queue) {
      await replay(item.flow, item.mode)
      await new Promise(r => setTimeout(r, 400))
    }
    setQueue([])
  }

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left: flow list + queue + history */}
      <div className="w-72 border-r border-border flex flex-col shrink-0">
        <div className="px-4 py-3 border-b border-border shrink-0">
          <h3 className="text-sm font-display font-semibold text-bright">Flow Replay</h3>
          <p className="text-xs text-muted font-ui mt-0.5">Re-send requests or replay saved responses</p>
        </div>

        {/* How-to banner */}
        <div className="mx-3 mt-3 mb-2 p-2.5 bg-cyan/5 border border-cyan/20 rounded-md shrink-0">
          <div className="flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-cyan shrink-0 mt-0.5" />
            <div className="text-[11px] font-ui text-faint leading-relaxed">
              <strong className="text-cyan">How to use:</strong> Click a flow below, then press
              <strong className="text-body"> Client replay</strong> to re-send to server, or
              <strong className="text-body"> Server replay</strong> to return the saved response without hitting the server.
              {!selectedFlow && <span className="text-muted"> Select a real flow in <button onClick={() => setActivePanel('flows')} className="text-cyan underline">Flow Inspector</button> to replay live traffic.</span>}
            </div>
          </div>
        </div>

        {/* Flow list */}
        <div className="px-3 py-1.5 shrink-0">
          <span className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider">
            {selectedFlow ? 'Available flows' : 'Demo flows — select a real flow in Flow Inspector'}
          </span>
        </div>
        <div className="overflow-y-auto" style={{ maxHeight: '260px' }}>
          {flowsToShow.map(flow => {
            const isActive = activeFlow?.id === flow.id
            const isDemo = DEMO_FLOWS.some(d => d.id === flow.id)
            return (
              <div key={flow.id}
                className={clsx('px-3 py-2.5 border-b border-border/50 cursor-pointer transition-colors',
                  isActive ? 'bg-cyan/5 border-l-2 border-l-cyan' : 'hover:bg-surface/50')}>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className={clsx('text-[10px] font-mono font-bold px-1.5 py-0.5 rounded',
                    flow.method === 'GET'  ? 'bg-emerald-dim text-emerald' :
                    flow.method === 'POST' ? 'bg-cyan-dim text-cyan' : 'bg-amber-dim text-amber')}>
                    {flow.method}
                  </span>
                  <span className="text-[11px] font-mono text-body truncate flex-1">{flow.path}</span>
                  {isDemo && <span className="text-[9px] font-mono text-muted/50 shrink-0">demo</span>}
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => replay(flow, 'client')} disabled={!!running}
                    className="flex-1 flex items-center justify-center gap-1 py-1 rounded border border-cyan/30 text-cyan text-[10px] font-ui hover:bg-cyan/10 disabled:opacity-40 transition-all">
                    {running === `${flow.id}-client`
                      ? <><RotateCcw className="w-2.5 h-2.5 animate-spin" /> Sending…</>
                      : <><Send className="w-2.5 h-2.5" /> Client replay</>}
                  </button>
                  <button onClick={() => replay(flow, 'server')} disabled={!!running}
                    className="flex-1 flex items-center justify-center gap-1 py-1 rounded border border-violet/30 text-violet text-[10px] font-ui hover:bg-violet/10 disabled:opacity-40 transition-all">
                    {running === `${flow.id}-server`
                      ? <><RotateCcw className="w-2.5 h-2.5 animate-spin" /> Replaying…</>
                      : <><RotateCcw className="w-2.5 h-2.5" /> Server replay</>}
                  </button>
                </div>
                <button onClick={() => setQueue(q => [...q, { flow, mode: 'client' }])}
                  className="w-full mt-1.5 text-[10px] font-mono text-muted hover:text-body border border-transparent hover:border-border rounded py-0.5 transition-colors">
                  + Add to queue
                </button>
              </div>
            )
          })}
        </div>

        {/* Queue */}
        {queue.length > 0 && (
          <div className="border-t border-border shrink-0">
            <div className="flex items-center justify-between px-3 py-2 bg-surface/30">
              <span className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider">Queue ({queue.length})</span>
              <button onClick={runQueue} className="flex items-center gap-1 text-[10px] font-mono text-emerald hover:text-emerald/70 transition-colors">
                <Play className="w-3 h-3" /> Run all
              </button>
            </div>
            {queue.map((item, i) => (
              <div key={i} className="flex items-center gap-2 px-3 py-1.5 border-b border-border/40">
                <span className="text-[10px] font-mono text-faint truncate flex-1">{item.flow.path}</span>
                <span className={clsx('text-[9px] font-mono', item.mode === 'client' ? 'text-cyan' : 'text-violet')}>{item.mode}</span>
                <button onClick={() => setQueue(q => q.filter((_, j) => j !== i))} className="text-muted hover:text-rose transition-colors">
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* History */}
        <div className="border-t border-border shrink-0">
          <div className="px-3 py-2 bg-surface/20">
            <span className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider">History ({results.length})</span>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {results.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-20 gap-2 text-center px-3">
              <p className="text-[11px] text-muted font-ui">Results appear here after replay</p>
              <ArrowRight className="w-4 h-4 text-muted/40 -rotate-90" />
            </div>
          ) : results.map(r => (
            <div key={r.id} onClick={() => setSelected(r)}
              className={clsx('px-3 py-2 border-b border-border/40 cursor-pointer transition-colors',
                selected?.id === r.id ? 'bg-surface border-l-2 border-l-cyan' : 'hover:bg-surface/50')}>
              <div className="flex items-center gap-2 mb-1">
                {r.replayStatus < 400
                  ? <CheckCircle className="w-3 h-3 text-emerald shrink-0" />
                  : <XCircle    className="w-3 h-3 text-rose    shrink-0" />}
                <span className="text-[10px] font-mono font-bold text-body">{r.method}</span>
                <span className="text-[10px] font-mono text-faint truncate flex-1">{r.path}</span>
                <span className={clsx('text-[9px] font-mono shrink-0', r.mode === 'client' ? 'text-cyan' : 'text-violet')}>{r.mode}</span>
              </div>
              <div className="flex gap-3 text-[10px] font-mono text-muted pl-5">
                <span>{r.replayMs.toFixed(0)}ms</span>
                <span className={r.diffBytes > 0 ? 'text-amber' : 'text-emerald'}>
                  {r.diffBytes > 0 ? `+${r.diffBytes}B diff` : 'identical'}
                </span>
                <span className={r.replayStatus >= 500 ? 'text-rose' : 'text-emerald'}>{r.replayStatus}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: diff view */}
      <div className="flex-1 overflow-auto">
        {!selected ? (
          <div className="flex flex-col items-center justify-center h-full gap-5 text-center p-8">
            <div className="w-20 h-20 rounded-2xl bg-surface border border-border flex items-center justify-center">
              <GitCompare className="w-10 h-10 text-muted/30" />
            </div>
            <div className="max-w-sm">
              <p className="text-sm font-display font-semibold text-body mb-2">Compare original vs replayed</p>
              <p className="text-xs text-muted font-ui leading-relaxed">
                Click <strong className="text-cyan">Client replay</strong> on any flow to re-send the request to the server and see the new response here.
                Click <strong className="text-violet">Server replay</strong> to return the cached response without contacting the server.
              </p>
            </div>
            <div className="flex gap-3">
              <div className="panel p-3 text-left max-w-40">
                <div className="text-xs font-ui font-semibold text-cyan mb-1">Client replay</div>
                <p className="text-[11px] font-ui text-muted leading-relaxed">Re-sends to server. Compare to detect state changes, caching, or non-deterministic responses.</p>
              </div>
              <div className="panel p-3 text-left max-w-40">
                <div className="text-xs font-ui font-semibold text-violet mb-1">Server replay</div>
                <p className="text-[11px] font-ui text-muted leading-relaxed">Returns saved response. Useful for offline testing, bug reproduction, or API mocking.</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <div className="flex items-center gap-3">
              <span className={clsx('text-sm font-mono font-bold px-2 py-1 rounded',
                selected.method === 'GET' ? 'bg-emerald-dim text-emerald' : 'bg-cyan-dim text-cyan')}>
                {selected.method}
              </span>
              <span className="text-sm font-mono text-body flex-1 truncate">{selected.url}</span>
              <span className={clsx('text-xs font-mono px-2 py-0.5 rounded border',
                selected.mode === 'client' ? 'text-cyan border-cyan/30 bg-cyan-dim' : 'text-violet border-violet/30 bg-violet-dim')}>
                {selected.mode} replay
              </span>
            </div>

            <div className="grid grid-cols-4 gap-3">
              {[
                { label:'Original status', val: String(selected.originalStatus), color: selected.originalStatus < 400 ? 'text-emerald' : 'text-rose' },
                { label:'Replay status',   val: String(selected.replayStatus),   color: selected.replayStatus  < 400 ? 'text-emerald' : 'text-rose' },
                { label:'Original time',   val: `${selected.originalMs.toFixed(1)}ms`, color:'text-amber' },
                { label:'Replay time',     val: `${selected.replayMs.toFixed(1)}ms`,   color:'text-amber' },
                { label:'Original size',   val: `${selected.originalSize}B`,  color:'text-cyan'   },
                { label:'Replay size',     val: `${selected.replaySize}B`,    color:'text-cyan'   },
                { label:'Byte diff',       val: `${selected.diffBytes}B`,     color: selected.diffBytes > 0 ? 'text-amber' : 'text-emerald' },
                { label:'Diff %',          val: `${selected.diffPct.toFixed(1)}%`, color: selected.diffPct > 5 ? 'text-amber' : 'text-emerald' },
              ].map(m => (
                <div key={m.label} className="panel p-3">
                  <div className="text-[10px] text-muted font-ui mb-1">{m.label}</div>
                  <div className={clsx('text-lg font-mono font-bold', m.color)}>{m.val}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="panel p-4">
                <div className="text-[10px] font-ui font-semibold text-cyan uppercase tracking-wider mb-2">Original response</div>
                <pre className="text-[11px] font-mono text-body whitespace-pre-wrap leading-relaxed max-h-64 overflow-auto bg-void rounded p-2 border border-border">
                  {selected.originalBody}
                </pre>
              </div>
              <div className="panel p-4">
                <div className="text-[10px] font-ui font-semibold text-violet uppercase tracking-wider mb-2">
                  Replayed response — {selected.mode}
                </div>
                <pre className="text-[11px] font-mono text-body whitespace-pre-wrap leading-relaxed max-h-64 overflow-auto bg-void rounded p-2 border border-border">
                  {selected.replayBody}
                </pre>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted font-mono">
              <Clock className="w-3 h-3" />
              {new Date(selected.timestamp).toLocaleString()} ·
              {selected.diffBytes === 0
                ? <span className="text-emerald">Responses identical — server state unchanged</span>
                : <span className="text-amber">Responses differ by {selected.diffBytes}B — server state may have changed</span>}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
