import { useState, useEffect } from 'react'
import { Code, HelpCircle, CheckCircle, XCircle, Zap } from 'lucide-react'
import clsx from 'clsx'
import type { Flow } from '../types'

interface Token { type: 'field' | 'op' | 'value' | 'logic' | 'error'; text: string }

const FIELDS: Record<string, { desc: string; example: string }> = {
  '~u': { desc: 'URL matches',       example: '~u /login'    },
  '~m': { desc: 'Method equals',     example: '~m POST'      },
  '~s': { desc: 'Status code',       example: '~s 200'       },
  '~h': { desc: 'Header contains',   example: '~h auth'      },
  '~b': { desc: 'Body contains',     example: '~b password'  },
  '~d': { desc: 'Domain matches',    example: '~d api.com'   },
  '~t': { desc: 'Duration > N ms',   example: '~t 500'       },
  '~c': { desc: 'Channel equals',    example: '~c tls'       },
  '~e': { desc: 'Entropy > value',   example: '~e 7.0'       },
}

function tokenise(expr: string): Token[] {
  const tokens: Token[] = []
  const parts = expr.trim().split(/\s+/)
  for (const p of parts) {
    if (!p) continue
    if (p === '&' || p === '|' || p === '!')  tokens.push({ type: 'logic', text: p })
    else if (p.startsWith('~'))               tokens.push({ type: 'field', text: p })
    else                                       tokens.push({ type: 'value', text: p })
  }
  return tokens
}

function matchFlow(flow: Flow, expr: string): boolean {
  if (!expr.trim()) return true
  try {
    // Split on & and | preserving operator
    const andParts = expr.split('&').map(s => s.trim())
    return andParts.every(part => {
      const orParts = part.split('|').map(s => s.trim())
      return orParts.some(clause => {
        const negate = clause.startsWith('!')
        const clean  = negate ? clause.slice(1).trim() : clause
        const [field, ...rest] = clean.split(/\s+/)
        const val = rest.join(' ').toLowerCase()
        let match = false
        switch (field) {
          case '~u': match = flow.url.toLowerCase().includes(val);                       break
          case '~m': match = flow.method.toLowerCase() === val;                          break
          case '~s': match = String(flow.status_code).startsWith(val.replace('xx',''))   ; break
          case '~h': match = JSON.stringify(flow.request_headers).toLowerCase().includes(val); break
          case '~d': match = flow.host.toLowerCase().includes(val);                      break
          case '~c': match = flow.channel.toLowerCase() === val;                         break
          case '~t': match = flow.duration_ms > Number(val);                             break
          case '~e': match = flow.entropy_tls > Number(val);                             break
          default:   match = false
        }
        return negate ? !match : match
      })
    })
  } catch { return false }
}

const EXAMPLES = [
  { label: 'POST to login',      expr: '~u /login & ~m POST'        },
  { label: 'Slow requests',      expr: '~t 200'                      },
  { label: 'Errors',             expr: '~s 4xx | ~s 5xx'            },
  { label: 'High entropy TLS',   expr: '~c tls & ~e 7.5'            },
  { label: 'Not health checks',  expr: '! ~u /health & ! ~u /ready' },
  { label: 'Auth endpoints',     expr: '~u /auth | ~h authorization' },
]

interface Props { flows: Flow[]; onFiltered: (flows: Flow[]) => void }

export function ExpressionFilter({ flows, onFiltered }: Props) {
  const [expr, setExpr] = useState('')
  const [valid, setValid] = useState<boolean | null>(null)
  const [showHelp, setShowHelp] = useState(false)
  const tokens = tokenise(expr)
  const matched = flows.filter(f => matchFlow(f, expr))

  useEffect(() => {
    if (!expr.trim()) { setValid(null); onFiltered(flows); return }
    try { flows.filter(f => matchFlow(f, expr)); setValid(true); onFiltered(matched) }
    catch { setValid(false); onFiltered(flows) }
  }, [expr, flows])

  return (
    <div className="border-b border-border bg-panel shrink-0">
      <div className="flex items-center gap-2 px-4 py-2">
        <Code className="w-3.5 h-3.5 text-amber shrink-0" />
        {/* Tokenised display */}
        <div className={clsx(
          'flex-1 flex items-center flex-wrap gap-1 min-h-7 px-2 py-1 rounded-md border text-xs font-mono transition-colors relative',
          valid === false ? 'border-rose/50 bg-rose/5' : expr ? 'border-cyan/40 bg-surface' : 'border-border bg-surface/50'
        )}>
          <input
            value={expr}
            onChange={e => setExpr(e.target.value)}
            placeholder="~u /login & ~m POST | ~s 4xx …"
            className="absolute inset-0 bg-transparent px-2 py-1 outline-none text-xs font-mono text-transparent caret-cyan placeholder:text-muted"
          />
          {/* Syntax highlighted overlay */}
          <div className="pointer-events-none flex items-center flex-wrap gap-1 text-xs font-mono">
            {expr ? tokens.map((t, i) => (
              <span key={i} className={clsx(
                t.type === 'field' ? 'text-amber' :
                t.type === 'logic' ? 'text-violet font-bold' :
                t.type === 'error' ? 'text-rose underline' : 'text-cyan'
              )}>{t.text}</span>
            )) : <span className="text-muted">~u /login &amp; ~m POST | ~s 4xx …</span>}
          </div>
        </div>

        {/* Status */}
        {expr && (
          <div className="flex items-center gap-1.5 shrink-0">
            {valid === true
              ? <><CheckCircle className="w-3.5 h-3.5 text-emerald" /><span className="text-xs font-mono text-emerald">{matched.length} matches</span></>
              : valid === false
                ? <><XCircle className="w-3.5 h-3.5 text-rose" /><span className="text-xs font-mono text-rose">syntax error</span></>
                : null}
          </div>
        )}

        <button onClick={() => setExpr('')} className={clsx('text-xs font-mono text-muted hover:text-body shrink-0', !expr && 'invisible')}>
          clear
        </button>
        <button onClick={() => setShowHelp(v => !v)} className="shrink-0">
          <HelpCircle className={clsx('w-3.5 h-3.5 transition-colors', showHelp ? 'text-cyan' : 'text-muted hover:text-body')} />
        </button>
      </div>

      {showHelp && (
        <div className="px-4 pb-3 grid grid-cols-2 gap-4">
          {/* Field reference */}
          <div>
            <div className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider mb-2">Fields</div>
            <div className="space-y-1">
              {Object.entries(FIELDS).map(([f, { desc, example }]) => (
                <div key={f} className="flex items-center gap-3 text-[11px]">
                  <button onClick={() => setExpr(e => e ? `${e} ${f} ` : `${f} `)}
                    className="font-mono text-amber hover:text-amber/70 w-7 shrink-0 text-left transition-colors">{f}</button>
                  <span className="text-muted flex-1">{desc}</span>
                  <button onClick={() => setExpr(example)}
                    className="font-mono text-muted/60 hover:text-cyan transition-colors shrink-0">{example}</button>
                </div>
              ))}
              <div className="text-[11px] text-muted mt-2">Operators: <span className="text-violet font-mono">&amp; | !</span></div>
            </div>
          </div>
          {/* Examples */}
          <div>
            <div className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider mb-2">
              <Zap className="w-3 h-3 inline mr-1 text-amber" />Examples
            </div>
            <div className="space-y-1.5">
              {EXAMPLES.map(ex => (
                <button key={ex.expr} onClick={() => { setExpr(ex.expr); setShowHelp(false) }}
                  className="w-full text-left flex items-center justify-between gap-2 group">
                  <span className="text-[11px] font-ui text-muted group-hover:text-body transition-colors">{ex.label}</span>
                  <span className="text-[11px] font-mono text-amber/60 group-hover:text-amber transition-colors truncate">{ex.expr}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
