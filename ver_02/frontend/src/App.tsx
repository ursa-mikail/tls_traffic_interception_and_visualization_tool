import { useEffect, useCallback } from 'react'
import { useStore } from './stores/appStore'
import { api } from './lib/api'
import { useWebSocket } from './hooks/useWebSocket'
import type { WSEvent } from './types'

import { Sidebar }          from './components/Sidebar'
import { Topbar }           from './components/Topbar'
import { FlowPanel }        from './components/FlowPanel'
import { SchemaPanel }      from './components/SchemaPanel'
import { LivePanel }        from './components/LivePanel'
import { ComparePanel }     from './components/ComparePanel'
import { CertsPanel }       from './components/CertsPanel'
import { FlowDetail }       from './components/FlowDetail'
import { NetworkScanner }   from './components/NetworkScanner'
import { FullPayloadModal } from './components/FullPayloadModal'
import { FeatureHub }       from './components/FeatureHub'
import { GuidePanel }       from './components/GuidePanel'
import { InterceptPanel }   from './components/InterceptPanel'
import { ReplayPanel }      from './components/ReplayPanel'
import { ScriptPanel }      from './components/ScriptPanel'
import { DecodePanel }      from './components/DecodePanel'
import { TimelinePanel }    from './components/TimelinePanel'
import { ExportPanel }      from './components/ExportPanel'
import { OptionsPanel }     from './components/OptionsPanel'

export default function App() {
  const { activePanel, setConnected, addEvent, bumpTLS, bumpPlain, bumpCapture, setStats, payloadFlow, setPayloadFlow } = useStore()

  const handleWS = useCallback((ev: WSEvent) => {
    if (ev.type === 'connected')    { setConnected(true);  return }
    if (ev.type === 'disconnected') { setConnected(false); return }
    addEvent(ev)
    if (ev.type === 'tls_request')   bumpTLS()
    if (ev.type === 'plain_request') bumpPlain()
    if (ev.type === 'flow_captured') bumpCapture()
  }, [setConnected, addEvent, bumpTLS, bumpPlain, bumpCapture])

  useWebSocket(handleWS)

  useEffect(() => {
    const load = async () => { try { setStats(await api.stats()) } catch {} }
    load(); const t = setInterval(load, 5000); return () => clearInterval(t)
  }, [setStats])

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-void grid-bg">
      <Sidebar />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Topbar />
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <main className="flex-1 min-w-0 overflow-hidden">
            {activePanel === 'guide'     && <GuidePanel />}
            {activePanel === 'hub'       && <FeatureHub />}
            {activePanel === 'flows'     && <FlowPanel />}
            {activePanel === 'live'      && <LivePanel />}
            {activePanel === 'intercept' && <InterceptPanel />}
            {activePanel === 'replay'    && <ReplayPanel />}
            {activePanel === 'scripts'   && <ScriptPanel />}
            {activePanel === 'compare'   && <ComparePanel />}
            {activePanel === 'decode'    && <DecodePanel />}
            {activePanel === 'timeline'  && <TimelinePanel />}
            {activePanel === 'scanner'   && <NetworkScanner />}
            {activePanel === 'schema'    && <SchemaPanel />}
            {activePanel === 'export'    && <ExportPanel />}
            {activePanel === 'certs'     && <CertsPanel />}
            {activePanel === 'options'   && <OptionsPanel />}
          </main>
          <FlowDetail />
        </div>
      </div>
      {payloadFlow && <FullPayloadModal flow={payloadFlow} onClose={() => setPayloadFlow(null)} />}
    </div>
  )
}
