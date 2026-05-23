import { Shield, Activity, Database, GitCompare, Key, Wifi, WifiOff, Target } from 'lucide-react'
import { useStore } from '../stores/appStore'
import clsx from 'clsx'

const NAV = [
  { id: 'flows',   icon: Activity,   label: 'Flow Inspector',       hint: 'Live captured flows' },
  { id: 'live',    icon: Wifi,       label: 'Live Stream',          hint: 'Real-time events' },
  { id: 'compare', icon: GitCompare, label: 'Dual Channel',         hint: 'TLS vs Plaintext' },
  { id: 'scanner', icon: Target,     label: 'Network Scanner',      hint: 'Port scan + sniffer targets' },
  { id: 'schema',  icon: Database,   label: 'DB Schema',            hint: 'Table browser + CSV' },
  { id: 'certs',   icon: Key,        label: 'Certificates',         hint: 'TLS cert chain' },
] as const

export function Sidebar() {
  const { activePanel, setActivePanel, connected, captureCount } = useStore()

  return (
    <aside className="w-14 flex flex-col items-center py-3 bg-panel border-r border-border z-10 shrink-0">
      <div className="mb-6 flex flex-col items-center">
        <div className="w-8 h-8 rounded-lg bg-cyan/10 border border-cyan/30 flex items-center justify-center mb-1">
          <Shield className="w-4 h-4 text-cyan" />
        </div>
      </div>

      <nav className="flex flex-col gap-1 flex-1 w-full px-1">
        {NAV.map(({ id, icon: Icon, label, hint }) => (
          <button
            key={id}
            title={`${label} — ${hint}`}
            onClick={() => setActivePanel(id)}
            className={clsx(
              'group relative w-full flex flex-col items-center py-2.5 rounded-md transition-all duration-150',
              activePanel === id
                ? 'bg-cyan/10 text-cyan border border-cyan/20'
                : 'text-muted hover:text-body hover:bg-surface border border-transparent'
            )}
          >
            <Icon className="w-4 h-4" />
            <div className="absolute left-14 top-1/2 -translate-y-1/2 z-50 hidden group-hover:flex
                            bg-surface border border-border rounded-md px-2 py-1 text-xs font-ui
                            text-body whitespace-nowrap shadow-xl ml-1 pointer-events-none items-center gap-1.5">
              <span>{label}</span>
              <span className="text-muted text-[10px]">— {hint}</span>
            </div>
          </button>
        ))}
      </nav>

      <div className="flex flex-col items-center gap-2 mb-2">
        <div title={connected ? 'WebSocket connected' : 'Disconnected'}>
          {connected
            ? <Wifi className="w-3.5 h-3.5 text-emerald animate-pulse-slow" />
            : <WifiOff className="w-3.5 h-3.5 text-rose" />}
        </div>
        <div className="text-center" title="Total captured flows">
          <div className="text-[10px] font-mono text-cyan font-bold leading-none">{captureCount}</div>
          <div className="text-[8px] text-muted">cap</div>
        </div>
      </div>
    </aside>
  )
}
