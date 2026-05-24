import { useState, useEffect, useRef } from 'react'
import { Pause, Play, Edit3, Send, Trash2, Plus, X, Info, Zap, Shield, Globe, Clock } from 'lucide-react'
import clsx from 'clsx'
import type { Flow } from '../types'

type InterceptedFlow = {
  id: string; flow: Flow; state: 'paused' | 'editing' | 'forwarded' | 'dropped'
  editedHeaders: Record<string,string>; editedBody: string; editedUrl: string
  editedMethod: string; pausedAt: number; channel: 'tls' | 'plaintext'
}

type BreakpointRule = { id: string; enabled: boolean; pattern: string; field: '~u'|'~m'|'~s'|'~h'|'~b'; action: 'pause'|'log'|'drop'; hits: number }

const PATHS   = ['/login','/api/users','/admin','/auth/token','/api/data','/checkout','/api/orders']
const METHODS = ['GET','POST','PUT','DELETE']

let counter = 0
function makeFlow(path: string, method: string): Flow {
  const id = `intercept-${++counter}`
  return {
    id, created_at: new Date().toISOString(), flow_id: id, method,
    url: `https://api.example.com${path}`, host: 'api.example.com', path,
    status_code: 0, channel: 'both',
    tls_size: 256 + Math.floor(Math.random() * 512), plain_size: 0, duration_ms: 0,
    entropy_tls: 7.8 + Math.random() * 0.19, entropy_plain: 0, diff_ratio: 0,
    tls_version: 'TLSv1.3', cipher_suite: 'TLS_AES_256_GCM_SHA384',
    cert_subject: 'CN=api.example.com',
    request_headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer eyJhbG...' } as Record<string,string>,
    response_headers: {} as Record<string,string>, tags: [],
  }
}

export function InterceptPanel() {
  const [intercepting, setIntercepting] = useState(false)
  const [selectedId, setSelectedId]     = useState<string|null>(null)
  const [queue, setQueue]               = useState<InterceptedFlow[]>([])
  const [rules, setRules]               = useState<BreakpointRule[]>([
    { id:'1', enabled:true,  pattern:'/login', field:'~u', action:'pause', hits:0 },
    { id:'2', enabled:false, pattern:'POST',   field:'~m', action:'pause', hits:0 },
    { id:'3', enabled:false, pattern:'/admin', field:'~u', action:'drop',  hits:0 },
  ])
  const [newPattern, setNewPattern] = useState('')
  const [newField,   setNewField]   = useState<BreakpointRule['field']>('~u')
  const [newAction,  setNewAction]  = useState<BreakpointRule['action']>('pause')
  const timerRef = useRef<ReturnType<typeof setInterval>|null>(null)

  useEffect(() => {
    if (!intercepting) { if (timerRef.current) clearInterval(timerRef.current); return }
    timerRef.current = setInterval(() => {
      const path   = PATHS[Math.floor(Math.random() * PATHS.length)]
      const method = METHODS[Math.floor(Math.random() * METHODS.length)]
      const active = rules.filter(r => r.enabled)
      if (!active.length) return
      const match = active.some(r => {
        const url = `https://api.example.com${path}`
        if (r.field === '~u') return url.toLowerCase().includes(r.pattern.toLowerCase())
        if (r.field === '~m') return method.toLowerCase() === r.pattern.toLowerCase()
        return true
      })
      if (!match) return
      const flow = makeFlow(path, method)
      const item: InterceptedFlow = {
        id: flow.id, flow, state: 'paused', channel: 'tls', pausedAt: Date.now(),
        editedHeaders: { 'Content-Type': 'application/json', 'Authorization': 'Bearer eyJhbG...' },
        editedBody: method === 'POST' || method === 'PUT'
          ? JSON.stringify({ username: 'user', password: 'secret123', remember: true }, null, 2)
          : '',
        editedUrl: flow.url, editedMethod: method,
      }
      setQueue(q => [item, ...q.slice(0, 19)])
      setRules(r => r.map(x => x.enabled ? { ...x, hits: x.hits + 1 } : x))
    }, 3000)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [intercepting, rules])

  const selected = queue.find(f => f.id === selectedId)
  const paused   = queue.filter(f => f.state === 'paused' || f.state === 'editing')
  const done     = queue.filter(f => f.state === 'forwarded' || f.state === 'dropped')

  function forward(id: string) { setQueue(q => q.map(f => f.id===id ? {...f,state:'forwarded'} : f)); if (selectedId===id) setSelectedId(null) }
  function drop(id: string)    { setQueue(q => q.map(f => f.id===id ? {...f,state:'dropped'}   : f)); if (selectedId===id) setSelectedId(null) }
  function edit(id: string)    { setQueue(q => q.map(f => f.id===id ? {...f,state:'editing'}   : f)); setSelectedId(id) }
  function upd(id: string, k: keyof InterceptedFlow, v: string) { setQueue(q => q.map(f => f.id===id ? {...f,[k]:v} : f)) }
  function addRule() {
    if (!newPattern.trim()) return
    setRules(r => [...r, { id: Date.now().toString(), enabled: true, pattern: newPattern, field: newField, action: newAction, hits: 0 }])
    setNewPattern('')
  }

  const FIELD_LABELS: Record<string,string> = { '~u':'URL', '~m':'Method', '~s':'Status', '~h':'Header', '~b':'Body' }

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left */}
      <div className="w-72 border-r border-border flex flex-col shrink-0">

        {/* Intercept toggle */}
        <div className="px-4 py-3 border-b border-border shrink-0">
          <button onClick={() => setIntercepting(v => !v)}
            className={clsx('w-full flex items-center justify-center gap-2 py-2.5 rounded-md text-sm font-ui font-semibold border transition-all',
              intercepting
                ? 'bg-rose/10 border-rose/30 text-rose hover:bg-rose/20'
                : 'bg-cyan/10 border-cyan/30 text-cyan hover:bg-cyan/20')}>
            {intercepting ? <><Pause className="w-4 h-4" /> Stop intercepting</> : <><Play className="w-4 h-4" /> Start intercepting</>}
          </button>
          {intercepting
            ? <div className="flex items-center gap-1.5 mt-2 text-xs text-rose font-mono"><div className="w-2 h-2 rounded-full bg-rose animate-pulse" /> Intercepting live traffic — flows matching rules will pause here</div>
            : <p className="text-[11px] text-muted font-ui mt-2 leading-relaxed">Click <strong className="text-cyan">Start intercepting</strong> to begin capturing flows matching the breakpoint rules below.</p>}
        </div>

        {/* How-to */}
        {!intercepting && (
          <div className="mx-3 mt-3 p-2.5 bg-surface/50 border border-border rounded-md shrink-0">
            <div className="flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-amber shrink-0 mt-0.5" />
              <ol className="text-[11px] font-ui text-muted leading-relaxed space-y-0.5 list-none">
                <li><span className="text-body font-medium">1.</span> Add breakpoint rules below</li>
                <li><span className="text-body font-medium">2.</span> Click <strong className="text-cyan">Start intercepting</strong></li>
                <li><span className="text-body font-medium">3.</span> Matching flows appear as paused</li>
                <li><span className="text-body font-medium">4.</span> Click a flow → Edit headers/body</li>
                <li><span className="text-body font-medium">5.</span> <strong className="text-emerald">Forward</strong> or <strong className="text-rose">Drop</strong> it</li>
              </ol>
            </div>
          </div>
        )}

        {/* Paused queue */}
        <div className="px-3 py-2 border-b border-border bg-surface/30 shrink-0 mt-2">
          <span className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider">
            Paused flows ({paused.length})
          </span>
        </div>
        <div className="overflow-y-auto" style={{ maxHeight: '220px' }}>
          {paused.length === 0 && (
            <div className="py-4 px-3 text-center text-[11px] text-muted font-ui">
              {intercepting ? 'Waiting for flows matching rules…' : 'No flows paused yet'}
            </div>
          )}
          {paused.map(f => (
            <div key={f.id} onClick={() => setSelectedId(f.id)}
              className={clsx('px-3 py-2.5 border-b border-border/50 cursor-pointer transition-colors',
                selectedId===f.id ? 'bg-rose/5 border-l-2 border-l-rose' : 'hover:bg-surface/50')}>
              <div className="flex items-center gap-2 mb-1">
                <span className={clsx('text-[9px] font-mono font-bold px-1.5 py-0.5 rounded',
                  f.editedMethod==='GET' ? 'bg-emerald-dim text-emerald' : f.editedMethod==='POST' ? 'bg-cyan-dim text-cyan' : 'bg-amber-dim text-amber')}>
                  {f.editedMethod}
                </span>
                <span className={clsx('text-[9px] font-mono px-1.5 py-0.5 rounded border',
                  f.state==='editing' ? 'text-amber border-amber/30 bg-amber-dim' : 'text-rose border-rose/30 bg-rose/5')}>
                  {f.state.toUpperCase()}
                </span>
                <span className="text-[9px] font-mono text-muted ml-auto">{Math.round((Date.now()-f.pausedAt)/1000)}s ago</span>
              </div>
              <div className="text-[11px] font-mono text-faint truncate mb-1.5">{f.flow.path}</div>
              <div className="flex gap-1.5">
                <button onClick={e=>{e.stopPropagation();forward(f.id)}} className="flex-1 flex items-center justify-center gap-1 text-[10px] font-mono py-0.5 rounded border border-emerald/30 text-emerald hover:bg-emerald/10 transition-colors"><Send className="w-2.5 h-2.5"/>Forward</button>
                <button onClick={e=>{e.stopPropagation();edit(f.id)}}    className="flex-1 flex items-center justify-center gap-1 text-[10px] font-mono py-0.5 rounded border border-amber/30  text-amber  hover:bg-amber/10  transition-colors"><Edit3 className="w-2.5 h-2.5"/>Edit</button>
                <button onClick={e=>{e.stopPropagation();drop(f.id)}}    className="flex-1 flex items-center justify-center gap-1 text-[10px] font-mono py-0.5 rounded border border-rose/30   text-rose   hover:bg-rose/10   transition-colors"><Trash2 className="w-2.5 h-2.5"/>Drop</button>
              </div>
            </div>
          ))}
          {done.length > 0 && (
            <div className="px-3 py-1.5 border-t border-border/50 text-[10px] font-ui text-muted">
              {done.length} completed (forwarded/dropped)
            </div>
          )}
        </div>

        {/* Breakpoint rules */}
        <div className="border-t border-border shrink-0">
          <div className="px-3 py-2 bg-surface/30">
            <span className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider">
              Breakpoint rules — {rules.filter(r=>r.enabled).length} active
            </span>
          </div>
          <div className="overflow-y-auto" style={{ maxHeight: '160px' }}>
            {rules.map(r => (
              <div key={r.id} className="flex items-center gap-2 px-3 py-2 border-b border-border/50">
                <button onClick={() => setRules(rs => rs.map(x => x.id===r.id ? {...x,enabled:!x.enabled} : x))}
                  className={clsx('w-3.5 h-3.5 rounded border shrink-0 flex items-center justify-center transition-colors',
                    r.enabled ? 'bg-cyan border-cyan/50' : 'border-border')}>
                  {r.enabled && <span className="text-void text-[8px] font-bold leading-none">✓</span>}
                </button>
                <span className="text-[10px] font-mono text-amber shrink-0 w-7">{r.field}</span>
                <span className="text-[10px] font-mono text-body flex-1 truncate">{r.pattern}</span>
                <span className={clsx('text-[9px] font-mono px-1 rounded shrink-0', r.action==='drop' ? 'text-rose bg-rose/10' : 'text-emerald bg-emerald/10')}>{r.action}</span>
                <span className="text-[9px] font-mono text-muted shrink-0 w-5 text-right">{r.hits}</span>
                <button onClick={() => setRules(rs => rs.filter(x => x.id!==r.id))} className="text-muted hover:text-rose transition-colors shrink-0"><X className="w-3 h-3"/></button>
              </div>
            ))}
          </div>
          <div className="p-3 space-y-2">
            <div className="flex gap-1.5">
              <select value={newField} onChange={e=>setNewField(e.target.value as BreakpointRule['field'])}
                className="bg-surface border border-border rounded px-1.5 py-1 text-[10px] font-mono text-body outline-none">
                {Object.entries(FIELD_LABELS).map(([v,l]) => <option key={v} value={v}>{v} {l}</option>)}
              </select>
              <input value={newPattern} onChange={e=>setNewPattern(e.target.value)} placeholder="pattern…"
                className="flex-1 bg-surface border border-border rounded px-2 py-1 text-[10px] font-mono text-body outline-none focus:border-cyan/50" />
            </div>
            <div className="flex gap-1.5">
              <select value={newAction} onChange={e=>setNewAction(e.target.value as BreakpointRule['action'])}
                className="bg-surface border border-border rounded px-1.5 py-1 text-[10px] font-mono text-body outline-none">
                <option value="pause">pause</option><option value="log">log</option><option value="drop">drop</option>
              </select>
              <button onClick={addRule}
                className="flex-1 flex items-center justify-center gap-1 text-[10px] font-mono py-1 rounded border border-cyan/30 text-cyan hover:bg-cyan/10 transition-colors">
                <Plus className="w-3 h-3"/>Add rule
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right: editor */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {!selected ? (
          <div className="flex flex-col items-center justify-center h-full gap-5 text-center p-8">
            <div className="w-16 h-16 rounded-2xl bg-surface border border-border flex items-center justify-center">
              <Pause className="w-8 h-8 text-muted/40" />
            </div>
            <div className="max-w-sm">
              <p className="text-sm font-display font-semibold text-body mb-2">No flow selected</p>
              <p className="text-xs text-muted font-ui leading-relaxed">
                Start intercepting and click a paused flow to inspect and edit it.
                Flows matching your breakpoint rules will appear on the left.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 text-left max-w-lg">
              {[
                { icon:<Zap className="w-4 h-4 text-amber"/>,    title:'Rules',   desc:'Add ~u /login or ~m POST to match flows automatically' },
                { icon:<Edit3 className="w-4 h-4 text-cyan"/>,   title:'Edit',    desc:'Modify URL, method, headers, and body before forwarding' },
                { icon:<Shield className="w-4 h-4 text-violet"/>,title:'Control', desc:'Forward modified or drop entirely — client waits for your decision' },
              ].map(c => (
                <div key={c.title} className="panel p-3">
                  <div className="flex items-center gap-2 mb-1.5">{c.icon}<span className="text-xs font-ui font-semibold text-body">{c.title}</span></div>
                  <p className="text-[11px] font-ui text-muted leading-relaxed">{c.desc}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <FlowEditor item={selected} onForward={()=>forward(selected.id)} onDrop={()=>drop(selected.id)}
            onUpdate={(k,v)=>upd(selected.id, k as keyof InterceptedFlow, v)} />
        )}
      </div>
    </div>
  )
}

function FlowEditor({ item, onForward, onDrop, onUpdate }: {
  item: InterceptedFlow; onForward:()=>void; onDrop:()=>void; onUpdate:(k:string,v:string)=>void
}) {
  const [tab, setTab] = useState<'request'|'headers'|'body'>('request')
  const [newKey, setNewKey] = useState(''); const [newVal, setNewVal] = useState('')
  function addHeader() {
    if (!newKey.trim()) return
    onUpdate('editedHeaders', JSON.stringify({ ...item.editedHeaders, [newKey.trim()]: newVal }))
    setNewKey(''); setNewVal('')
  }
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0 bg-rose/5">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-rose animate-pulse"/>
          <span className="text-sm font-display font-semibold text-rose">Flow paused — client is waiting</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onForward} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald/10 border border-emerald/30 text-emerald text-xs font-ui hover:bg-emerald/20 transition-colors">
            <Send className="w-3.5 h-3.5"/>Forward
          </button>
          <button onClick={onDrop} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose/10 border border-rose/30 text-rose text-xs font-ui hover:bg-rose/20 transition-colors">
            <Trash2 className="w-3.5 h-3.5"/>Drop
          </button>
        </div>
      </div>
      <div className="flex border-b border-border shrink-0">
        {(['request','headers','body'] as const).map(t => (
          <button key={t} onClick={()=>setTab(t)}
            className={clsx('px-4 py-2 text-xs font-mono border-b-2 transition-colors capitalize',
              tab===t ? 'border-cyan text-cyan' : 'border-transparent text-muted hover:text-body')}>
            {t}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-auto p-4">
        {tab==='request' && (
          <div className="space-y-4">
            <div>
              <label className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider block mb-1.5">Method</label>
              <div className="flex gap-2 flex-wrap">
                {['GET','POST','PUT','DELETE','PATCH'].map(m => (
                  <button key={m} onClick={()=>onUpdate('editedMethod',m)}
                    className={clsx('px-3 py-1.5 text-xs font-mono rounded border transition-colors',
                      item.editedMethod===m ? 'bg-cyan/10 border-cyan/30 text-cyan' : 'border-border text-muted hover:text-body')}>
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider block mb-1.5">URL</label>
              <input value={item.editedUrl} onChange={e=>onUpdate('editedUrl',e.target.value)}
                className="w-full bg-surface border border-border rounded-md px-3 py-2 text-sm font-mono text-body outline-none focus:border-cyan/50 transition-colors"/>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="panel p-3 flex items-center gap-2">
                {item.channel==='tls' ? <Shield className="w-4 h-4 text-cyan"/> : <Globe className="w-4 h-4 text-emerald"/>}
                <div><div className="text-[10px] text-muted">Channel</div><div className="text-xs font-mono">{item.channel==='tls' ? 'TLS 1.3' : 'Plaintext'}</div></div>
              </div>
              <div className="panel p-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber"/>
                <div><div className="text-[10px] text-muted">Paused for</div><div className="text-xs font-mono text-amber">{Math.round((Date.now()-item.pausedAt)/1000)}s</div></div>
              </div>
            </div>
            <div className="p-3 bg-amber/5 border border-amber/20 rounded-md text-xs font-ui text-faint leading-relaxed">
              <span className="text-amber font-semibold">Tip:</span> Edit any field above then click <strong className="text-emerald">Forward</strong> to send your modified request to the server, or <strong className="text-rose">Drop</strong> to reject it and return an error to the client.
            </div>
          </div>
        )}
        {tab==='headers' && (
          <div className="space-y-2">
            {Object.entries(item.editedHeaders).map(([k,v]) => (
              <div key={k} className="flex items-center gap-2 group">
                <span className="text-xs font-mono text-cyan w-40 shrink-0 truncate">{k}:</span>
                <input defaultValue={v}
                  onBlur={e=>onUpdate('editedHeaders', JSON.stringify({...item.editedHeaders,[k]:e.target.value}))}
                  className="flex-1 bg-surface border border-transparent group-hover:border-border rounded px-2 py-1 text-xs font-mono text-body outline-none focus:border-cyan/50"/>
                <button onClick={()=>{const h={...item.editedHeaders};delete h[k];onUpdate('editedHeaders',JSON.stringify(h))}}
                  className="opacity-0 group-hover:opacity-100 text-muted hover:text-rose shrink-0 transition-all"><X className="w-3 h-3"/></button>
              </div>
            ))}
            <div className="flex gap-2 pt-2 border-t border-border">
              <input value={newKey} onChange={e=>setNewKey(e.target.value)} placeholder="Header-Name"
                className="w-40 bg-surface border border-border rounded px-2 py-1 text-xs font-mono text-body outline-none focus:border-cyan/50"/>
              <input value={newVal} onChange={e=>setNewVal(e.target.value)} placeholder="value"
                className="flex-1 bg-surface border border-border rounded px-2 py-1 text-xs font-mono text-body outline-none focus:border-cyan/50"/>
              <button onClick={addHeader} className="px-2 py-1 text-xs font-mono rounded border border-cyan/30 text-cyan hover:bg-cyan/10 transition-colors"><Plus className="w-3.5 h-3.5"/></button>
            </div>
          </div>
        )}
        {tab==='body' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-ui text-muted uppercase tracking-wider">Request body</span>
              <button onClick={()=>{try{onUpdate('editedBody',JSON.stringify(JSON.parse(item.editedBody),null,2))}catch{}}}
                className="text-[10px] font-mono text-cyan hover:text-cyan/70 transition-colors">Format JSON</button>
            </div>
            <textarea value={item.editedBody} onChange={e=>onUpdate('editedBody',e.target.value)} rows={16}
              className="w-full bg-void border border-border rounded-md px-3 py-2 text-xs font-mono text-body outline-none focus:border-cyan/50 resize-none"
              placeholder="Request body (JSON, form data, etc.)"/>
          </div>
        )}
      </div>
    </div>
  )
}
