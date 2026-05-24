import { useState, useEffect, useRef } from 'react'
import { RefreshCw, ChevronLeft, ChevronRight, Info } from 'lucide-react'
import { useStore } from '../stores/appStore'
import { api } from '../lib/api'
import type { SearchResult, Flow } from '../types'
import { FlowRow } from './FlowRow'
import { ExpressionFilter } from './ExpressionFilter'
import clsx from 'clsx'

export function FlowPanel() {
  const { searchQuery, searchChannel, selectedFlow, setSelectedFlow } = useStore()
  const [result, setResult] = useState<SearchResult | null>(null)
  const [filteredFlows, setFilteredFlows] = useState<Flow[]>([])
  const [page, setPage]     = useState(1)
  const [loading, setLoading] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  // Reset to page 1 whenever query or channel changes
  useEffect(() => { setPage(1) }, [searchQuery, searchChannel])

  useEffect(() => {
    // Cancel any in-flight request
    if (abortRef.current) abortRef.current.abort()
    abortRef.current = new AbortController()

    const ch = searchChannel === 'all' ? '' : searchChannel

    const load = async () => {
      setLoading(true)
      try {
        const r = searchQuery.trim()
          ? await api.search(searchQuery.trim(), ch, page)
          : await api.flows(page, 25, ch)
        setResult(r)
      } catch (e: unknown) {
        // Ignore abort errors
        if (e instanceof Error && e.name !== 'AbortError') console.error(e)
      } finally {
        setLoading(false)
      }
    }

    load()

    // Auto-refresh every 3s only when there is no search query
    let interval: ReturnType<typeof setInterval> | null = null
    if (!searchQuery.trim()) {
      interval = setInterval(load, 3000)
    }

    return () => {
      if (interval) clearInterval(interval)
    }
  }, [searchQuery, searchChannel, page])

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border shrink-0">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-display font-semibold text-bright">Flow Inspector</h2>
          {result && (
            <span className="text-xs font-mono text-muted">
              {result.total.toLocaleString()} flow{result.total !== 1 ? 's' : ''}
              {searchQuery && <span className="text-cyan"> matching "{searchQuery}"</span>}
            </span>
          )}
          {loading && <RefreshCw className="w-3 h-3 text-muted animate-spin" />}
        </div>
        <div className="flex items-center gap-1 text-xs text-muted font-ui">
          <Info className="w-3 h-3" />
          <span>Click a flow to inspect • {searchQuery ? 'search active' : 'auto-refreshes every 3s'}</span>
        </div>
      </div>

      {/* Column headers */}
      <div className="flex items-center gap-3 px-3 py-1.5 border-b border-border bg-surface/30 shrink-0">
        {['METHOD','STATUS','HOST','PATH','CH','TLS','PLAIN','DIFF%','ENTROPY','TIME'].map(h => (
          <span key={h} className="text-[10px] font-ui font-semibold text-muted uppercase tracking-wider flex-1 first:flex-none first:w-14 last:flex-none last:w-16">
            {h}
          </span>
        ))}
      </div>

      <ExpressionFilter
        flows={result?.flows || []}
        onFiltered={setFilteredFlows}
      />
      {/* Flow list */}
      <div className="flex-1 overflow-y-auto">
        {!result || result.flows.length === 0 ? (
          <EmptyState loading={loading} query={searchQuery} />
        ) : (
          filteredFlows.map(flow => (
            <FlowRow
              key={flow.id}
              flow={flow}
              active={selectedFlow?.id === flow.id}
              onClick={() => setSelectedFlow(selectedFlow?.id === flow.id ? null : flow)}
            />
          ))
        )}
      </div>

      {/* Pagination */}
      {result && result.total_pages > 1 && (
        <div className="flex items-center justify-between px-4 py-2 border-t border-border shrink-0 bg-panel">
          <span className="text-xs font-mono text-muted">
            Page {result.page} of {result.total_pages} ({result.total} total)
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="btn-ghost px-2 py-1 disabled:opacity-30"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {Array.from({ length: Math.min(5, result.total_pages) }, (_, i) => {
              const p = Math.max(1, Math.min(result.total_pages - 4, page - 2)) + i
              return (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={clsx(
                    'w-7 h-7 text-xs font-mono rounded transition-colors',
                    p === page
                      ? 'bg-cyan/10 text-cyan border border-cyan/30'
                      : 'text-muted hover:text-body hover:bg-surface',
                  )}
                >
                  {p}
                </button>
              )
            })}
            <button
              onClick={() => setPage(p => Math.min(result.total_pages, p + 1))}
              disabled={page === result.total_pages}
              className="btn-ghost px-2 py-1 disabled:opacity-30"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function EmptyState({ loading, query }: { loading: boolean; query: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 text-center p-8">
      {loading ? (
        <>
          <div className="w-8 h-8 border-2 border-cyan/30 border-t-cyan rounded-full animate-spin" />
          <p className="text-sm text-muted font-ui">Loading flows…</p>
        </>
      ) : query ? (
        <>
          <div className="w-16 h-16 rounded-2xl bg-surface border border-border flex items-center justify-center">
            <span className="text-3xl">🔍</span>
          </div>
          <div>
            <p className="text-sm font-display font-semibold text-body mb-1">
              No flows match "{query}"
            </p>
            <p className="text-xs text-muted font-ui">
              Try a shorter query, different channel filter, or wait for more traffic to be captured.
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="w-16 h-16 rounded-2xl bg-surface border border-border flex items-center justify-center">
            <span className="text-3xl">🔬</span>
          </div>
          <div>
            <p className="text-sm font-display font-semibold text-body mb-1">No flows captured yet</p>
            <p className="text-xs text-muted font-ui max-w-xs">
              Traffic appears here automatically as the TLS and plaintext servers exchange data.
              The simulator generates traffic every 2 seconds.
            </p>
          </div>
        </>
      )}
    </div>
  )
}
