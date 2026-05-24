import { useState } from 'react'
import { Settings, Globe, Lock, Map, Save, RotateCcw, CheckCircle, AlertTriangle, Plus, Trash2, Eye, EyeOff } from 'lucide-react'
import clsx from 'clsx'

interface Option { key: string; label: string; desc: string; type: 'text'|'toggle'|'select'|'number'|'password'; value: string|boolean|number; options?: string[] }

const DEFAULT_OPTS: Option[] = [
  { key:'upstream_proxy',    label:'Upstream Proxy',         desc:'Forward intercepted traffic through another proxy (e.g. corporate gateway, Tor, Burp Suite)',  type:'text',    value:''               },
  { key:'upstream_user',     label:'Upstream Auth User',     desc:'Username for upstream proxy authentication',                                                    type:'text',    value:''               },
  { key:'upstream_pass',     label:'Upstream Auth Password', desc:'Password for upstream proxy authentication',                                                    type:'password',value:''               },
  { key:'ssl_bypass',        label:'SSL Bypass Hosts',       desc:'Comma-separated hostnames to pass through without MITM (e.g. pinned apps, internal services)', type:'text',    value:''               },
  { key:'mitm_port',         label:'MITM Proxy Port',        desc:'Port the MITM proxy listens on for intercepted traffic',                                        type:'number',  value:8081             },
  { key:'max_body_size',     label:'Max Body Size (KB)',      desc:'Maximum request/response body size to capture and store in the database',                      type:'number',  value:64               },
  { key:'tls_min_version',   label:'Min TLS Version',        desc:'Minimum TLS version to accept on intercepted connections',                                      type:'select',  value:'TLS 1.3', options:['TLS 1.2','TLS 1.3'] },
  { key:'auto_intercept',    label:'Auto-Intercept',         desc:'Automatically pause all flows matching active breakpoint rules without manual enable',           type:'toggle',  value:false            },
  { key:'store_bodies',      label:'Store Request Bodies',   desc:'Persist full request/response bodies in PostgreSQL (increases storage usage significantly)',    type:'toggle',  value:true             },
  { key:'ws_capture',        label:'WebSocket Capture',      desc:'Capture and store individual WebSocket frames (experimental)',                                   type:'toggle',  value:false            },
  { key:'dns_spoof',         label:'DNS Spoofing',           desc:'Intercept DNS queries and redirect domain traffic through proxy automatically',                 type:'toggle',  value:false            },
  { key:'transparent_proxy', label:'Transparent Proxy Mode', desc:'OS-level redirect (requires root/iptables) — clients need no proxy configuration',             type:'toggle',  value:false            },
]

interface MapRule { id: string; from: string; to: string; type: 'remote'|'local'; enabled: boolean }

export function OptionsPanel() {
  const [opts, setOpts] = useState<Option[]>(DEFAULT_OPTS)
  const [mapRules, setMapRules] = useState<MapRule[]>([
    { id:'1', from:'/api/v1/users', to:'http://localhost:9999/mock/users', type:'remote', enabled:false },
  ])
  const [newFrom, setNewFrom] = useState('')
  const [newTo,   setNewTo]   = useState('')
  const [newType, setNewType] = useState<'remote'|'local'>('remote')
  const [saved, setSaved]     = useState(false)
  const [showPw, setShowPw]   = useState<Record<string,boolean>>({})

  function setOpt(key: string, value: string|boolean|number) {
    setOpts(o => o.map(x => x.key === key ? { ...x, value } : x))
  }

  function save() {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  function reset() { setOpts(DEFAULT_OPTS) }

  function addMapRule() {
    if (!newFrom.trim() || !newTo.trim()) return
    setMapRules(r => [...r, { id: Date.now().toString(), from: newFrom, to: newTo, type: newType, enabled: true }])
    setNewFrom(''); setNewTo('')
  }

  const sections = [
    { id:'proxy',   label:'Proxy Configuration',   icon:<Globe className="w-4 h-4" />,   color:'text-cyan',   keys:['upstream_proxy','upstream_user','upstream_pass','mitm_port'] },
    { id:'tls',     label:'TLS & SSL Settings',     icon:<Lock className="w-4 h-4" />,    color:'text-violet', keys:['tls_min_version','ssl_bypass','transparent_proxy'] },
    { id:'capture', label:'Capture Behaviour',      icon:<Settings className="w-4 h-4" />, color:'text-amber',  keys:['auto_intercept','store_bodies','max_body_size','ws_capture','dns_spoof'] },
  ]

  return (
    <div className="flex flex-col h-full overflow-auto">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border shrink-0">
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-faint" />
          <h2 className="text-sm font-display font-semibold text-bright">Options & Settings</h2>
          <span className="text-xs font-mono text-muted">live — no restart needed</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={reset} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-muted text-xs font-ui hover:text-body hover:border-faint transition-colors">
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button onClick={save}
            className={clsx('flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-ui font-medium transition-all',
              saved ? 'border-emerald/30 bg-emerald/10 text-emerald' : 'border-cyan/30 bg-cyan/5 text-cyan hover:bg-cyan/10')}>
            {saved ? <><CheckCircle className="w-3.5 h-3.5" /> Saved!</> : <><Save className="w-3.5 h-3.5" /> Save changes</>}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-5 space-y-5">

        {sections.map(sec => (
          <div key={sec.id} className="panel p-4">
            <div className={clsx('flex items-center gap-2 mb-4', sec.color)}>
              {sec.icon}
              <h3 className="text-sm font-display font-semibold">{sec.label}</h3>
            </div>
            <div className="space-y-3">
              {sec.keys.map(key => {
                const opt = opts.find(o => o.key === key)!
                return (
                  <div key={key} className="flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-ui font-medium text-body mb-0.5">{opt.label}</div>
                      <div className="text-[11px] font-ui text-muted leading-relaxed">{opt.desc}</div>
                    </div>
                    <div className="shrink-0">
                      {opt.type === 'toggle' && (
                        <button onClick={() => setOpt(key, !opt.value)}
                          className={clsx('w-10 h-5 rounded-full border transition-all relative',
                            opt.value ? 'bg-cyan/20 border-cyan/40' : 'bg-surface border-border')}>
                          <div className={clsx('w-3.5 h-3.5 rounded-full absolute top-0.5 transition-all',
                            opt.value ? 'right-0.5 bg-cyan' : 'left-0.5 bg-muted')} />
                        </button>
                      )}
                      {opt.type === 'text' && (
                        <input value={String(opt.value)} onChange={e => setOpt(key, e.target.value)}
                          className="w-52 bg-surface border border-border rounded-md px-2.5 py-1.5 text-xs font-mono text-body outline-none focus:border-cyan/50 transition-colors" />
                      )}
                      {opt.type === 'password' && (
                        <div className="relative">
                          <input type={showPw[key] ? 'text' : 'password'} value={String(opt.value)} onChange={e => setOpt(key, e.target.value)}
                            className="w-52 bg-surface border border-border rounded-md px-2.5 py-1.5 pr-8 text-xs font-mono text-body outline-none focus:border-cyan/50 transition-colors" />
                          <button onClick={() => setShowPw(p => ({ ...p, [key]: !p[key] }))}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-body">
                            {showPw[key] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      )}
                      {opt.type === 'number' && (
                        <input type="number" value={Number(opt.value)} onChange={e => setOpt(key, Number(e.target.value))}
                          className="w-24 bg-surface border border-border rounded-md px-2.5 py-1.5 text-xs font-mono text-body outline-none focus:border-cyan/50 transition-colors" />
                      )}
                      {opt.type === 'select' && (
                        <select value={String(opt.value)} onChange={e => setOpt(key, e.target.value)}
                          className="bg-surface border border-border rounded-md px-2.5 py-1.5 text-xs font-mono text-body outline-none focus:border-cyan/50 transition-colors">
                          {opt.options!.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}

        {/* Map Remote / Local */}
        <div className="panel p-4">
          <div className="flex items-center gap-2 mb-4 text-rose">
            <Map className="w-4 h-4" />
            <h3 className="text-sm font-display font-semibold">Map Remote / Local</h3>
          </div>
          <p className="text-xs font-ui text-muted leading-relaxed mb-4">
            Redirect matched URLs to a different server or local file — without modifying the client.
            Useful for testing, mocking, or injecting modified responses.
          </p>

          {/* Existing rules */}
          <div className="space-y-2 mb-3">
            {mapRules.map(r => (
              <div key={r.id} className="flex items-center gap-3 px-3 py-2 rounded-md border border-border bg-surface group">
                <button onClick={() => setMapRules(rules => rules.map(x => x.id === r.id ? { ...x, enabled: !x.enabled } : x))}
                  className={clsx('w-3 h-3 rounded-sm border shrink-0 transition-colors',
                    r.enabled ? 'bg-rose border-rose/50' : 'border-border')}>
                  {r.enabled && <span className="block text-void text-[8px] text-center leading-none font-bold">✓</span>}
                </button>
                <span className="text-[10px] font-mono text-faint shrink-0">{r.type === 'remote' ? '→ remote' : '→ local'}</span>
                <span className="text-xs font-mono text-amber truncate flex-1">{r.from}</span>
                <span className="text-muted text-[10px] shrink-0">→</span>
                <span className="text-xs font-mono text-cyan truncate flex-1">{r.to}</span>
                <button onClick={() => setMapRules(rules => rules.filter(x => x.id !== r.id))}
                  className="opacity-0 group-hover:opacity-100 text-muted hover:text-rose shrink-0 transition-all">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Add rule */}
          <div className="flex gap-2 flex-wrap">
            <input value={newFrom} onChange={e => setNewFrom(e.target.value)} placeholder="From URL or pattern"
              className="flex-1 min-w-40 bg-surface border border-border rounded-md px-2.5 py-1.5 text-xs font-mono text-body placeholder:text-muted outline-none focus:border-cyan/50" />
            <input value={newTo} onChange={e => setNewTo(e.target.value)} placeholder="To URL or local path"
              className="flex-1 min-w-40 bg-surface border border-border rounded-md px-2.5 py-1.5 text-xs font-mono text-body placeholder:text-muted outline-none focus:border-cyan/50" />
            <select value={newType} onChange={e => setNewType(e.target.value as 'remote'|'local')}
              className="bg-surface border border-border rounded-md px-2 py-1.5 text-xs font-mono text-body outline-none">
              <option value="remote">Remote</option>
              <option value="local">Local file</option>
            </select>
            <button onClick={addMapRule}
              className="flex items-center gap-1 px-3 py-1.5 rounded-md border border-rose/30 text-rose text-xs font-ui hover:bg-rose/10 transition-colors">
              <Plus className="w-3.5 h-3.5" /> Add rule
            </button>
          </div>
        </div>

        {/* SSL pinning bypass */}
        <div className="panel p-4 bg-violet/5 border-violet/20">
          <div className="flex items-center gap-2 mb-3 text-violet">
            <Lock className="w-4 h-4" />
            <h3 className="text-sm font-display font-semibold">SSL Pinning Bypass</h3>
          </div>
          <p className="text-xs font-ui text-muted leading-relaxed mb-3">
            For mobile apps with certificate pinning, you need to install the TLSVision CA into the device trust store.
            On rooted/jailbroken devices, pinning can be bypassed with Frida or objection.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label:'CA Certificate', desc:'Download and install on device', href: '/api/v1/certs/ca.crt', color:'border-cyan/30 text-cyan' },
              { label:'Android (ADB)',  desc:'adb push ca.crt /system/etc/security/cacerts/', href:'#', color:'border-emerald/30 text-emerald' },
              { label:'iOS (Profile)', desc:'Install via Safari → Settings → Profile', href:'#', color:'border-violet/30 text-violet' },
              { label:'Frida bypass',  desc:'objection --gadget AppName explore --startup-command "android sslpinning disable"', href:'#', color:'border-amber/30 text-amber' },
            ].map(item => (
              <div key={item.label} className={clsx('rounded-md border px-3 py-2', item.color.split(' ')[0])}>
                <div className={clsx('text-xs font-ui font-semibold mb-0.5', item.color.split(' ')[1])}>{item.label}</div>
                <div className="text-[10px] font-mono text-muted leading-relaxed break-all">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
