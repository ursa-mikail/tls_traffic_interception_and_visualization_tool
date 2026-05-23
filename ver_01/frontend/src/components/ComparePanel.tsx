import { useStore } from '../stores/appStore'
import { GitCompare, Zap, Shield, Globe } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, RadarChart, PolarGrid, PolarAngleAxis, Radar } from 'recharts'

export function ComparePanel() {
  const { stats, liveEvents } = useStore()

  // Derive comparison data from recent flow_captured events
  const recentCaptures = liveEvents
    .filter(e => e.type === 'flow_captured')
    .slice(0, 20)
    .reverse()

  const entropyData = recentCaptures.map((e, i) => ({
    name: `F${i+1}`,
    TLS: Number(e.payload.entropy_tls || 0).toFixed(2),
    Plain: Number(e.payload.entropy_plain || 0).toFixed(2),
  }))

  const sizeData = recentCaptures.map((e, i) => ({
    name: `F${i+1}`,
    TLS: e.payload.tls_size || 0,
    Plain: e.payload.plain_size || 0,
  }))

  const diffData = recentCaptures.map((e, i) => ({
    name: `F${i+1}`,
    diff: Number(e.payload.diff_percent || 0),
  }))

  const radarData = [
    { metric: 'Entropy',   TLS: (stats?.avg_entropy_tls || 7.9) * 12.5, Plain: 30 },
    { metric: 'Randomness',TLS: 95, Plain: 20 },
    { metric: 'Privacy',   TLS: 100, Plain: 0  },
    { metric: 'Overhead',  TLS: 60,  Plain: 10 },
    { metric: 'Speed',     TLS: 70,  Plain: 100},
  ]

  return (
    <div className="flex flex-col h-full overflow-auto">
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border shrink-0">
        <GitCompare className="w-4 h-4 text-violet" />
        <h2 className="text-sm font-display font-semibold text-bright">Dual Channel Analysis</h2>
        <span className="text-xs font-mono text-muted">TLS 1.3 vs Plaintext</span>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-4">

        {/* Explanation banner */}
        <div className="panel p-4 bg-gradient-to-r from-cyan-dim/50 to-violet-dim/50 border-cyan/20">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-cyan/10 border border-cyan/30 flex items-center justify-center shrink-0">
              <Zap className="w-4 h-4 text-cyan" />
            </div>
            <div>
              <h3 className="text-sm font-display font-semibold text-bright mb-1">How This Works</h3>
              <p className="text-xs font-ui text-faint leading-relaxed">
                Two Go servers exchange the <strong className="text-body">identical data payload</strong> simultaneously —
                one over <strong className="text-cyan">TLS 1.3</strong> (encrypted, high entropy, indistinguishable from random)
                and one over <strong className="text-emerald">plaintext HTTP</strong> (readable, low entropy, structured).
                The MITM proxy intercepts both, compares byte-for-byte, and streams results here in real-time.
              </p>
            </div>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-3">
          <ChannelCard
            icon={<Shield className="w-5 h-5 text-cyan" />}
            label="TLS 1.3 Channel"
            value="TLS_AES_256_GCM_SHA384"
            sub="Avg entropy: 7.9 bits/byte"
            color="cyan"
          />
          <div className="panel p-4 flex flex-col items-center justify-center text-center">
            <div className="text-2xl font-mono font-bold text-gradient-rose">
              {recentCaptures.length > 0
                ? `${Number(recentCaptures[recentCaptures.length-1]?.payload?.diff_percent || 100).toFixed(0)}%`
                : '~100%'}
            </div>
            <div className="text-xs text-muted font-ui mt-1">Latest byte difference</div>
            <div className="text-[10px] text-muted/60 font-ui mt-0.5">Same data, unrecognizable when encrypted</div>
          </div>
          <ChannelCard
            icon={<Globe className="w-5 h-5 text-emerald" />}
            label="Plaintext Channel"
            value="HTTP/1.1 unencrypted"
            sub="Avg entropy: ~3.5 bits/byte"
            color="emerald"
          />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-2 gap-3">
          <div className="panel p-4">
            <div className="text-xs font-ui font-semibold text-muted uppercase tracking-wider mb-3">
              Shannon Entropy per Flow
            </div>
            {entropyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={entropyData} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#6e7681' }} />
                  <YAxis domain={[0, 8]} tick={{ fontSize: 9, fill: '#6e7681' }} />
                  <Tooltip
                    contentStyle={{ background: '#0d1117', border: '1px solid #21262d', borderRadius: 6, fontSize: 11 }}
                    labelStyle={{ color: '#c9d1d9' }}
                  />
                  <Bar dataKey="TLS" fill="#00d4ff" opacity={0.8} radius={[2,2,0,0]} />
                  <Bar dataKey="Plain" fill="#00ff9d" opacity={0.8} radius={[2,2,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <PlaceholderChart />}
          </div>

          <div className="panel p-4">
            <div className="text-xs font-ui font-semibold text-muted uppercase tracking-wider mb-3">
              Byte Difference % per Flow
            </div>
            {diffData.length > 0 ? (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={diffData} margin={{ top: 4, right: 4, bottom: 4, left: -20 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#6e7681' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#6e7681' }} />
                  <Tooltip
                    contentStyle={{ background: '#0d1117', border: '1px solid #21262d', borderRadius: 6, fontSize: 11 }}
                    formatter={(v: number) => [`${Number(v).toFixed(1)}%`, 'Diff']}
                  />
                  <Bar dataKey="diff" radius={[2,2,0,0]}>
                    {diffData.map((entry, i) => (
                      <Cell key={i} fill={entry.diff > 50 ? '#ff4d6d' : entry.diff > 20 ? '#ffb800' : '#00ff9d'} opacity={0.85} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : <PlaceholderChart />}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {/* Payload size comparison */}
          <div className="panel p-4">
            <div className="text-xs font-ui font-semibold text-muted uppercase tracking-wider mb-3">
              Payload Size (bytes)
            </div>
            {sizeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={sizeData} margin={{ top: 4, right: 4, bottom: 4, left: -10 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#6e7681' }} />
                  <YAxis tick={{ fontSize: 9, fill: '#6e7681' }} />
                  <Tooltip
                    contentStyle={{ background: '#0d1117', border: '1px solid #21262d', borderRadius: 6, fontSize: 11 }}
                  />
                  <Bar dataKey="TLS" fill="#00d4ff" opacity={0.8} radius={[2,2,0,0]} />
                  <Bar dataKey="Plain" fill="#00ff9d" opacity={0.8} radius={[2,2,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <PlaceholderChart />}
          </div>

          {/* Radar: TLS vs Plain characteristics */}
          <div className="panel p-4">
            <div className="text-xs font-ui font-semibold text-muted uppercase tracking-wider mb-3">
              Channel Characteristics
            </div>
            <ResponsiveContainer width="100%" height={160}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#21262d" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 9, fill: '#6e7681' }} />
                <Radar dataKey="TLS" stroke="#00d4ff" fill="#00d4ff" fillOpacity={0.15} />
                <Radar dataKey="Plain" stroke="#00ff9d" fill="#00ff9d" fillOpacity={0.15} />
                <Tooltip
                  contentStyle={{ background: '#0d1117', border: '1px solid #21262d', borderRadius: 6, fontSize: 11 }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  )
}

function ChannelCard({ icon, label, value, sub, color }: {
  icon: React.ReactNode; label: string; value: string; sub: string; color: 'cyan' | 'emerald'
}) {
  return (
    <div className={`panel p-4 border-${color}/20 bg-${color}-dim/20`}>
      <div className="flex items-center gap-2 mb-2">{icon}<span className="text-xs font-ui font-semibold text-body">{label}</span></div>
      <div className={`text-[10px] font-mono text-${color} mb-1`}>{value}</div>
      <div className="text-[10px] text-muted font-ui">{sub}</div>
    </div>
  )
}

function PlaceholderChart() {
  return (
    <div className="h-40 flex items-center justify-center text-muted text-xs font-ui">
      Waiting for live data…
    </div>
  )
}
