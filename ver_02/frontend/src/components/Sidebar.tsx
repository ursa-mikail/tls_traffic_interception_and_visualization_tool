import { Shield, Activity, Database, GitCompare, Key, Wifi, WifiOff, Target, LayoutGrid,
         Pause, RotateCcw, Terminal, Cpu, Clock, Download, Settings, BookOpen } from 'lucide-react'
import { useStore } from '../stores/appStore'
import type { PanelKey } from '../stores/appStore'
import clsx from 'clsx'

const NAV: { id: PanelKey; icon: React.ElementType; label: string; hint: string; group: string }[] = [
  { id:'guide',    icon:BookOpen,    label:'How-to Guide',      hint:'Step-by-step walkthroughs',   group:'top'     },
  { id:'hub',      icon:LayoutGrid,  label:'Feature Hub',       hint:'All features & status',        group:'top'     },
  { id:'flows',    icon:Activity,    label:'Flow Inspector',    hint:'Live captured flows',           group:'inspect' },
  { id:'live',     icon:Wifi,        label:'Live Stream',       hint:'Real-time events',              group:'inspect' },
  { id:'intercept',icon:Pause,       label:'Intercept',         hint:'Pause & edit live flows',       group:'inspect' },
  { id:'replay',   icon:RotateCcw,   label:'Replay',            hint:'Client & server replay',        group:'replay'  },
  { id:'scripts',  icon:Terminal,    label:'Scripts',           hint:'Addon scripting',               group:'replay'  },
  { id:'compare',  icon:GitCompare,  label:'Dual Channel',      hint:'TLS vs Plaintext compare',      group:'analyze' },
  { id:'decode',   icon:Cpu,         label:'Decode',            hint:'Protobuf / gRPC / binary',      group:'analyze' },
  { id:'timeline', icon:Clock,       label:'Timeline',          hint:'Waterfall chart',               group:'analyze' },
  { id:'scanner',  icon:Target,      label:'Network Scanner',   hint:'Port scan + sniffer targets',   group:'network' },
  { id:'schema',   icon:Database,    label:'DB Schema',         hint:'Table browser + CSV',           group:'data'    },
  { id:'export',   icon:Download,    label:'Export',            hint:'HAR / PCAP / JA3',              group:'data'    },
  { id:'certs',    icon:Key,         label:'Certificates',      hint:'TLS cert inspector',            group:'data'    },
  { id:'options',  icon:Settings,    label:'Options',           hint:'Live proxy settings',           group:'config'  },
]

const DIVIDERS: Partial<Record<string, string>> = {
  inspect:'INSPECT', replay:'REPLAY', analyze:'ANALYZE',
  network:'NETWORK', data:'DATA', config:'CONFIG',
}

export function Sidebar() {
  const { activePanel, setActivePanel, connected, captureCount } = useStore()
  let lastGroup = ''

  return (
    <aside className="w-14 flex flex-col items-center py-2 bg-panel border-r border-border z-10 shrink-0 overflow-y-auto">
      <div className="mb-3 flex flex-col items-center shrink-0">
        <div className="w-8 h-8 rounded-lg bg-cyan/10 border border-cyan/30 flex items-center justify-center">
          <Shield className="w-4 h-4 text-cyan" />
        </div>
      </div>

      <nav className="flex flex-col gap-0.5 flex-1 w-full px-1">
        {NAV.map(({ id, icon: Icon, label, hint, group }) => {
          const isTop = group === 'top'
          const showDiv = !isTop && group !== lastGroup
          if (!isTop) lastGroup = group
          const divLabel = showDiv ? DIVIDERS[group] : null
          const isActive = activePanel === id
          return (
            <div key={id}>
              {divLabel && (
                <div className="text-[7px] font-ui font-bold text-muted/40 uppercase tracking-widest text-center py-1 mt-0.5">
                  {divLabel}
                </div>
              )}
              <button
                title={label}
                onClick={() => setActivePanel(id)}
                className={clsx(
                  'group relative w-full flex flex-col items-center py-2 rounded-md transition-all duration-150',
                  isActive
                    ? id === 'guide'
                      ? 'bg-emerald/10 text-emerald border border-emerald/20'
                      : id === 'hub'
                        ? 'bg-violet/10 text-violet border border-violet/20'
                        : 'bg-cyan/10 text-cyan border border-cyan/20'
                    : 'text-muted hover:text-body hover:bg-surface border border-transparent'
                )}
              >
                <Icon className="w-4 h-4" />
                <div className="absolute left-[58px] top-1/2 -translate-y-1/2 z-50 hidden group-hover:flex
                                bg-surface border border-border rounded-md px-2.5 py-1.5 shadow-xl ml-0.5
                                pointer-events-none flex-col min-w-max gap-0.5">
                  <span className="text-xs font-ui font-medium text-body">{label}</span>
                  <span className="text-[10px] font-ui text-muted">{hint}</span>
                </div>
              </button>
            </div>
          )
        })}
      </nav>

      <div className="flex flex-col items-center gap-1.5 py-2 shrink-0">
        <div title={connected ? 'Connected' : 'Disconnected'}>
          {connected
            ? <Wifi className="w-3.5 h-3.5 text-emerald animate-pulse-slow" />
            : <WifiOff className="w-3.5 h-3.5 text-rose" />}
        </div>
        <div className="text-center" title="Captured flows">
          <div className="text-[10px] font-mono text-cyan font-bold">{captureCount}</div>
          <div className="text-[8px] text-muted">cap</div>
        </div>
      </div>
    </aside>
  )
}
