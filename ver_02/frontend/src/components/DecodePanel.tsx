import { useState } from 'react'
import { Cpu, ChevronDown, ChevronRight, Info } from 'lucide-react'
import clsx from 'clsx'
import type { Flow } from '../types'
import { useStore } from '../stores/appStore'

type Format = 'auto' | 'protobuf' | 'msgpack' | 'cbor' | 'json' | 'grpc' | 'http2'
interface Field { name: string; type: string; value: string; fields?: Field[] }

// Demo flows available even with no selection
const DEMO: Record<string, { format: Format; flow: Partial<Flow> }> = {
  'gRPC / Protobuf': { format:'grpc',     flow:{ method:'POST', host:'grpc.example.com', path:'/UserService/GetUser', tls_size:312 } },
  'MessagePack':     { format:'msgpack',  flow:{ method:'GET',  host:'api.example.com',  path:'/api/v2/data',          tls_size:512 } },
  'CBOR':            { format:'cbor',     flow:{ method:'POST', host:'iot.example.com',  path:'/sensor/readings',       tls_size:128 } },
  'HTTP/2 HPACK':    { format:'http2',    flow:{ method:'GET',  host:'h2.example.com',   path:'/stream/events',         tls_size:256 } },
  'JSON body':       { format:'json',     flow:{ method:'POST', host:'api.example.com',  path:'/users',                 tls_size:440 } },
}

function makeFields(format: Format, seed: number, host: string, path: string, method: string): Field[] {
  if (format === 'grpc' || format === 'protobuf') return [
    { name:'field_1 (string)',          type:'string',  value:`user_${seed % 1000}` },
    { name:'field_2 (int64)',           type:'int64',   value:String(1700000000 + seed) },
    { name:'field_3 (message)',         type:'message', value:'', fields:[
      { name:'nested_1 (bytes)',  type:'bytes',  value:`0x${seed.toString(16).padStart(8,'0')}...` },
      { name:'nested_2 (bool)',   type:'bool',   value:seed % 2 === 0 ? 'true' : 'false' },
      { name:'nested_3 (float)',  type:'float64',value:(seed * 0.001 + 1.5).toFixed(4) },
    ]},
    { name:'field_4 (repeated string)', type:'repeated string', value:'["item_a","item_b","item_c"]' },
    { name:'field_5 (enum)',            type:'enum',    value:'STATUS_ACTIVE (2)' },
  ]
  if (format === 'msgpack') return [
    { name:'type',      type:'str',   value:'"request"' },
    { name:'id',        type:'uint',  value:String(seed % 65535) },
    { name:'timestamp', type:'float', value:(1700000000 + seed * 0.001).toFixed(3) },
    { name:'payload',   type:'map',   value:'', fields:[
      { name:'action', type:'str',  value:`"${method.toLowerCase()}_${path.split('/').pop()}"` },
      { name:'count',  type:'uint', value:String(seed % 100) },
      { name:'tags',   type:'array',value:'["prod","v2"]' },
    ]},
  ]
  if (format === 'cbor') return [
    { name:'0x01 (tstr)',  type:'text string',  value:`"${host}"` },
    { name:'0x02 (uint)',  type:'unsigned int', value:String(seed % 9999) },
    { name:'0x03 (map)',   type:'map(3)',        value:'', fields:[
      { name:'0x61 "method"', type:'tstr',  value:`"${method}"` },
      { name:'0x62 "path"',   type:'tstr',  value:`"${path}"` },
      { name:'0x63 "ts"',     type:'uint',  value:String(Date.now()) },
    ]},
    { name:'0x04 (bytes)', type:'byte string',  value:`h'${seed.toString(16).repeat(4).slice(0,16)}'` },
  ]
  return []
}

function TreeNode({ f, depth=0 }: { f: Field; depth?: number }) {
  const [open, setOpen] = useState(depth < 2)
  const has = f.fields && f.fields.length > 0
  return (
    <div className={clsx('font-mono text-[11px]', depth > 0 && 'ml-4 border-l border-border/40 pl-2')}>
      <div className="flex items-start gap-1.5 py-0.5 hover:bg-surface/50 rounded px-1 cursor-default">
        {has
          ? <button onClick={()=>setOpen(v=>!v)} className="mt-0.5 shrink-0">
              {open ? <ChevronDown className="w-3 h-3 text-muted"/> : <ChevronRight className="w-3 h-3 text-muted"/>}
            </button>
          : <div className="w-3 shrink-0"/>}
        <span className="text-amber shrink-0">{f.name.split('(')[0].trim()}:</span>
        <span className="text-muted text-[10px] shrink-0">({f.type})</span>
        {!has && <span className="text-cyan ml-1">{f.value}</span>}
      </div>
      {has && open && f.fields!.map((c,i) => <TreeNode key={i} f={c} depth={depth+1}/>)}
    </div>
  )
}

export function DecodePanel() {
  const { selectedFlow, setActivePanel } = useStore()
  const [format,   setFormat]   = useState<Format>('auto')
  const [demoKey,  setDemoKey]  = useState<string>('gRPC / Protobuf')
  const [raw,      setRaw]      = useState('')

  const demoEntry = DEMO[demoKey]
  const flow = selectedFlow ?? (demoEntry.flow as Flow)
  const isDemo = !selectedFlow

  const seed = (flow.flow_id || demoKey).split('').reduce((a,c) => a * 31 + c.charCodeAt(0), 0)
  const detected: Format = isDemo ? demoEntry.format
    : flow.path?.includes('grpc') ? 'grpc'
    : flow.tls_size > 2048 ? 'protobuf'
    : 'msgpack'
  const active: Format = format === 'auto' ? detected : format
  const fields = makeFields(active, seed, flow.host||'', flow.path||'/', flow.method||'GET')

  const FORMATS: Format[] = ['auto','protobuf','msgpack','cbor','json','grpc','http2']

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-border shrink-0 flex-wrap gap-y-2">
        <Cpu className="w-4 h-4 text-violet shrink-0"/>
        <h2 className="text-sm font-display font-semibold text-bright">Payload Decoder</h2>
        <span className="text-xs font-mono text-muted">{flow.host}{flow.path}</span>
        {isDemo && (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber/10 border border-amber/20 text-amber">
            demo — <button className="underline" onClick={()=>setActivePanel('flows')}>select a real flow</button>
          </span>
        )}
        <div className="ml-auto flex items-center rounded-md border border-border overflow-hidden">
          {FORMATS.map(f => (
            <button key={f} onClick={()=>setFormat(f)}
              className={clsx('px-2.5 py-1 text-[10px] font-mono border-r border-border last:border-0 transition-colors',
                format===f ? 'bg-violet/10 text-violet' : 'text-muted hover:text-body')}>
              {f==='auto' ? `auto (${detected})` : f}
            </button>
          ))}
        </div>
      </div>

      {/* Demo picker when no real flow */}
      {isDemo && (
        <div className="px-4 py-2.5 border-b border-border bg-surface/30 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-amber"/>
              <span className="text-[11px] font-ui text-muted">Try a demo format:</span>
            </div>
            {Object.keys(DEMO).map(k => (
              <button key={k} onClick={()=>{setDemoKey(k); setFormat('auto')}}
                className={clsx('text-[11px] font-mono px-2.5 py-1 rounded-md border transition-colors',
                  demoKey===k ? 'bg-violet/10 border-violet/30 text-violet' : 'border-border text-muted hover:text-body')}>
                {k}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden min-h-0">
        <div className="flex-1 overflow-auto p-4 space-y-3">

          {/* gRPC */}
          {active === 'grpc' && (
            <>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet/10 border border-violet/20 text-violet">gRPC</span>
                <span className="text-sm font-mono text-bright">UserService/GetUser</span>
                <span className="text-[10px] font-mono text-muted">stream_id=1 · HTTP/2</span>
              </div>
              <div className="panel p-3">
                <div className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider mb-2">Request message — Protobuf wire format</div>
                {fields.map((f,i) => <TreeNode key={i} f={f}/>)}
              </div>
              <div className="panel p-3 bg-violet/5 border-violet/20">
                <p className="text-[11px] font-ui text-muted leading-relaxed">
                  <strong className="text-violet">gRPC</strong> uses HTTP/2 framing with Protobuf encoding.
                  The 5-byte prefix contains compression flag (1 byte) and message length (4 bytes big-endian).
                  Field numbers and wire types are encoded as varints.
                </p>
              </div>
            </>
          )}

          {/* Protobuf */}
          {active === 'protobuf' && (
            <div className="panel p-3">
              <div className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider mb-2">Protobuf binary message — decoded fields</div>
              {fields.map((f,i) => <TreeNode key={i} f={f}/>)}
            </div>
          )}

          {/* MessagePack */}
          {active === 'msgpack' && (
            <div className="panel p-3">
              <div className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider mb-2">MessagePack decoded — compact binary JSON alternative</div>
              {fields.map((f,i) => <TreeNode key={i} f={f}/>)}
            </div>
          )}

          {/* CBOR */}
          {active === 'cbor' && (
            <div className="panel p-3">
              <div className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider mb-2">CBOR decoded — Concise Binary Object Representation (RFC 7049)</div>
              {fields.map((f,i) => <TreeNode key={i} f={f}/>)}
            </div>
          )}

          {/* JSON */}
          {active === 'json' && (
            <div className="panel p-3">
              <div className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider mb-2">JSON (pretty-printed)</div>
              <pre className="font-mono text-xs text-body leading-relaxed whitespace-pre-wrap">
                {JSON.stringify({ server:'TLSVision', path:flow.path, method:flow.method, host:flow.host, status:flow.status_code||200, tls:flow.tls_version||null, duration_ms:flow.duration_ms||0 }, null, 2)}
              </pre>
            </div>
          )}

          {/* HTTP/2 */}
          {active === 'http2' && (
            <div className="space-y-2">
              <div className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider mb-1">HTTP/2 frame stream — HPACK decoded headers</div>
              {[
                { type:'HEADERS', flags:'END_HEADERS (0x4)', streamId:1, length:42, fields:[`:method: ${flow.method||'GET'}`, `:path: ${flow.path||'/'}`, ':scheme: https', `:authority: ${flow.host||'example.com'}`] },
                { type:'DATA',    flags:'END_STREAM (0x1)',  streamId:1, length:flow.tls_size||256, fields:[`[${flow.tls_size||256} bytes payload data]`] },
                { type:'HEADERS', flags:'END_HEADERS (0x4)', streamId:1, length:28, fields:[`:status: ${flow.status_code||200}`, 'content-type: application/json', `content-length: ${flow.plain_size||128}`] },
              ].map((frame,i) => (
                <div key={i} className="panel p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-mono font-bold text-cyan">{frame.type}</span>
                    <span className="text-[10px] font-mono text-muted">flags={frame.flags}</span>
                    <span className="text-[10px] font-mono text-muted">stream_id={frame.streamId}</span>
                    <span className="text-[10px] font-mono text-muted ml-auto">length={frame.length}</span>
                  </div>
                  {frame.fields.map((f,j) => <div key={j} className="text-[11px] font-mono text-faint pl-2">{f}</div>)}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Raw paste */}
        <div className="w-60 border-l border-border flex flex-col shrink-0">
          <div className="px-3 py-2 border-b border-border bg-surface/30 shrink-0">
            <span className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider">Paste raw bytes</span>
          </div>
          <textarea value={raw} onChange={e=>setRaw(e.target.value)}
            placeholder={'Paste hex, base64, or raw bytes to decode manually…\n\nExample hex:\n08 01 12 06 75 73 65 72 31\n\nExample base64:\nCAESBnVzZXIx'}
            className="flex-1 bg-void font-mono text-xs text-body p-3 outline-none resize-none leading-relaxed placeholder:text-muted/60"/>
          {raw && (
            <div className="p-2 border-t border-border text-[10px] font-mono text-muted">
              {raw.trim().split(/\s+/).length} tokens · {raw.replace(/\s/g,'').length/2|0} bytes
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
