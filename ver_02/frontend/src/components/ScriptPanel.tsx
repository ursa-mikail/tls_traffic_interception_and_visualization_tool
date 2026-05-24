import { useState, useRef } from 'react'
import { Play, Square, Plus, Trash2, Terminal, CheckCircle, XCircle, Save, RotateCcw } from 'lucide-react'
import clsx from 'clsx'

interface Script {
  id: string
  name: string
  language: 'go' | 'python' | 'js'
  code: string
  enabled: boolean
  hits: number
  errors: number
  lastRun?: string
}

interface LogEntry {
  id: string
  scriptId: string
  scriptName: string
  level: 'info' | 'warn' | 'error' | 'success'
  message: string
  at: string
}

const TEMPLATES: Record<string, { language: Script['language']; code: string }> = {
  'Log all flows': {
    language: 'js',
    code: `// Runs on every intercepted flow
// Available: flow.method, flow.url, flow.host, flow.path
// flow.request_headers, flow.response_headers, flow.status_code

function onRequest(flow) {
  log(\`[\${flow.method}] \${flow.url}\`)
}

function onResponse(flow) {
  log(\`[\${flow.status_code}] \${flow.url} (\${flow.duration_ms.toFixed(1)}ms)\`)
}`,
  },
  'Add auth header': {
    language: 'js',
    code: `// Inject Authorization header on every request to api.example.com
function onRequest(flow) {
  if (flow.host.includes('api.example.com')) {
    flow.request_headers['Authorization'] = 'Bearer my-secret-token'
    flow.request_headers['X-Script-Injected'] = 'true'
    log('Injected auth header for ' + flow.host)
  }
}`,
  },
  'Block tracking': {
    language: 'js',
    code: `// Drop requests to known trackers
const BLOCK_LIST = ['analytics.', 'tracking.', 'telemetry.', 'sentry.']

function onRequest(flow) {
  const blocked = BLOCK_LIST.some(b => flow.host.includes(b))
  if (blocked) {
    flow.action = 'drop'
    log('Blocked: ' + flow.host, 'warn')
  }
}`,
  },
  'Rate limit detector': {
    language: 'js',
    code: `// Alert when response is 429 Too Many Requests
function onResponse(flow) {
  if (flow.status_code === 429) {
    const retry = flow.response_headers['Retry-After'] || 'unknown'
    log(\`Rate limited on \${flow.host} — retry after \${retry}s\`, 'warn')
  }
}`,
  },
}

function simulateRun(script: Script): LogEntry[] {
  const entries: LogEntry[] = []
  const levels: LogEntry['level'][] = ['info', 'info', 'info', 'success', 'warn']
  const msgs = [
    `Script "${script.name}" loaded`,
    `Watching ${['all flows', '~u /api', '~m POST'][Math.floor(Math.random()*3)]}`,
    `Flow intercepted: GET /api/v1/data`,
    `Handler executed in ${(Math.random()*2+0.5).toFixed(2)}ms`,
    script.errors > 0 ? `Warning: header already exists, overwriting` : `Flow forwarded successfully`,
  ]
  msgs.forEach((m, i) => entries.push({
    id: `${Date.now()}-${i}`,
    scriptId: script.id,
    scriptName: script.name,
    level: levels[i] || 'info',
    message: m,
    at: new Date().toISOString(),
  }))
  return entries
}

export function ScriptPanel() {
  const [scripts, setScripts] = useState<Script[]>([
    { id: '1', name: 'Log all flows', language: 'js', code: TEMPLATES['Log all flows'].code, enabled: true, hits: 0, errors: 0 },
  ])
  const [activeId, setActiveId] = useState<string>('1')
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [running, setRunning] = useState<string | null>(null)
  const [showTemplates, setShowTemplates] = useState(false)

  const activeScript = scripts.find(s => s.id === activeId)

  function addScript(name: string, template?: typeof TEMPLATES[string]) {
    const id = Date.now().toString()
    setScripts(s => [...s, {
      id, name, enabled: false, hits: 0, errors: 0,
      language: template?.language || 'js',
      code: template?.code || `// New script: ${name}\nfunction onRequest(flow) {\n  log('Request: ' + flow.url)\n}\n`,
    }])
    setActiveId(id)
    setShowTemplates(false)
  }

  function updateCode(code: string) {
    setScripts(s => s.map(x => x.id === activeId ? { ...x, code } : x))
  }

  function toggleScript(id: string) {
    setScripts(s => s.map(x => x.id === id ? { ...x, enabled: !x.enabled } : x))
  }

  function deleteScript(id: string) {
    setScripts(s => s.filter(x => x.id !== id))
    if (activeId === id) setActiveId(scripts.find(s => s.id !== id)?.id || '')
  }

  async function runScript() {
    if (!activeScript) return
    setRunning(activeScript.id)
    await new Promise(r => setTimeout(r, 600))
    const newLogs = simulateRun(activeScript)
    setLogs(l => [...newLogs, ...l.slice(0, 100)])
    setScripts(s => s.map(x => x.id === activeScript.id ? { ...x, hits: x.hits + 1 } : x))
    setRunning(null)
  }

  return (
    <div className="flex h-full overflow-hidden">
      {/* Script list */}
      <div className="w-56 border-r border-border flex flex-col shrink-0">
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-border shrink-0">
          <span className="text-xs font-display font-semibold text-bright">Scripts</span>
          <button onClick={() => setShowTemplates(v => !v)}
            className="p-1 rounded hover:bg-surface text-muted hover:text-body transition-colors">
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {showTemplates && (
          <div className="border-b border-border bg-surface/50 p-2 space-y-1">
            <div className="text-[10px] text-muted font-ui mb-1.5">Templates</div>
            {Object.entries(TEMPLATES).map(([name, tpl]) => (
              <button key={name} onClick={() => addScript(name, tpl)}
                className="w-full text-left px-2 py-1.5 text-[11px] font-ui text-faint hover:text-body hover:bg-surface rounded transition-colors truncate">
                {name}
              </button>
            ))}
            <button onClick={() => addScript('Untitled script')}
              className="w-full text-left px-2 py-1.5 text-[11px] font-ui text-muted hover:text-body hover:bg-surface rounded border border-dashed border-border mt-1 transition-colors">
              + Blank script
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {scripts.map(s => (
            <div key={s.id} onClick={() => setActiveId(s.id)}
              className={clsx('px-3 py-2.5 border-b border-border/50 cursor-pointer transition-colors group',
                activeId === s.id ? 'bg-surface border-l-2 border-l-cyan' : 'hover:bg-surface/50')}>
              <div className="flex items-center gap-2">
                <button onClick={e => { e.stopPropagation(); toggleScript(s.id) }}
                  className={clsx('w-3 h-3 rounded-sm border shrink-0 transition-colors',
                    s.enabled ? 'bg-cyan border-cyan/50' : 'border-border')}>
                  {s.enabled && <span className="block text-void text-[8px] text-center leading-none font-bold">✓</span>}
                </button>
                <span className="text-xs font-ui text-body flex-1 truncate">{s.name}</span>
                <button onClick={e => { e.stopPropagation(); deleteScript(s.id) }}
                  className="opacity-0 group-hover:opacity-100 text-muted hover:text-rose transition-all">
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
              <div className="flex items-center gap-3 mt-1 pl-5">
                <span className="text-[9px] font-mono text-amber">{s.language}</span>
                <span className="text-[9px] font-mono text-muted">{s.hits} hits</span>
                {s.errors > 0 && <span className="text-[9px] font-mono text-rose">{s.errors} err</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Editor + log */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {activeScript ? (
          <>
            {/* Editor toolbar */}
            <div className="flex items-center gap-3 px-4 py-2 border-b border-border shrink-0 bg-surface/30">
              <input
                value={activeScript.name}
                onChange={e => setScripts(s => s.map(x => x.id === activeId ? { ...x, name: e.target.value } : x))}
                className="bg-transparent text-sm font-display font-semibold text-bright outline-none border-b border-transparent focus:border-cyan/50 transition-colors"
              />
              <div className="flex items-center rounded border border-border overflow-hidden ml-1">
                {(['js','go','python'] as const).map(lang => (
                  <button key={lang} onClick={() => setScripts(s => s.map(x => x.id === activeId ? { ...x, language: lang } : x))}
                    className={clsx('px-2 py-0.5 text-[10px] font-mono transition-colors',
                      activeScript.language === lang ? 'bg-cyan/10 text-cyan' : 'text-muted hover:text-body')}>
                    {lang}
                  </button>
                ))}
              </div>
              <div className="ml-auto flex items-center gap-2">
                <button onClick={runScript} disabled={!!running}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald/10 border border-emerald/30 text-emerald text-xs font-ui hover:bg-emerald/20 disabled:opacity-50 transition-all">
                  {running ? <><RotateCcw className="w-3 h-3 animate-spin" /> Running…</> : <><Play className="w-3 h-3" /> Run</>}
                </button>
                <button onClick={() => toggleScript(activeScript.id)}
                  className={clsx('flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-ui transition-all',
                    activeScript.enabled
                      ? 'bg-rose/10 border-rose/30 text-rose hover:bg-rose/20'
                      : 'bg-cyan/10 border-cyan/30 text-cyan hover:bg-cyan/20')}>
                  {activeScript.enabled ? <><Square className="w-3 h-3" /> Disable</> : <><Play className="w-3 h-3" /> Enable</>}
                </button>
              </div>
            </div>

            {/* Code editor */}
            <textarea
              value={activeScript.code}
              onChange={e => updateCode(e.target.value)}
              spellCheck={false}
              className="flex-1 min-h-0 bg-void text-body font-mono text-xs p-4 outline-none resize-none leading-relaxed border-b border-border"
              style={{ tabSize: 2 }}
            />

            {/* Log output */}
            <div className="h-40 flex flex-col shrink-0">
              <div className="flex items-center justify-between px-4 py-1.5 border-b border-border bg-surface/30">
                <div className="flex items-center gap-1.5">
                  <Terminal className="w-3 h-3 text-muted" />
                  <span className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider">Output</span>
                </div>
                <button onClick={() => setLogs([])} className="text-[10px] font-mono text-muted hover:text-body">Clear</button>
              </div>
              <div className="flex-1 overflow-y-auto p-2 font-mono text-[11px] bg-void space-y-0.5">
                {logs.length === 0 && (
                  <div className="text-muted text-center py-4">Run a script to see output</div>
                )}
                {logs.map(l => (
                  <div key={l.id} className="flex items-start gap-2">
                    <span className="text-muted shrink-0 text-[9px]">{new Date(l.at).toLocaleTimeString()}</span>
                    <span className={clsx('shrink-0 text-[9px] font-bold uppercase w-12',
                      l.level === 'error' ? 'text-rose' : l.level === 'warn' ? 'text-amber' : l.level === 'success' ? 'text-emerald' : 'text-cyan')}>
                      [{l.level}]
                    </span>
                    <span className={clsx(l.level === 'error' ? 'text-rose' : l.level === 'warn' ? 'text-amber' : 'text-faint')}>
                      {l.message}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-muted text-sm font-ui">
            Select or create a script on the left
          </div>
        )}
      </div>
    </div>
  )
}
