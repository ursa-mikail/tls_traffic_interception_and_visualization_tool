import { useState, useEffect, useRef } from 'react'
import { Search, X, Filter, Zap } from 'lucide-react'
import { useStore } from '../stores/appStore'
import { api } from '../lib/api'
import clsx from 'clsx'

const CHANNELS = ['all', 'tls', 'plaintext', 'both'] as const

export function Topbar() {
  const {
    searchQuery, setSearchQuery,
    searchChannel, setSearchChannel,
    connected, tlsCount, plainCount, captureCount,
  } = useStore()

  const [suggestions, setSuggestions] = useState<string[]>([])
  const [showSugg, setShowSugg]       = useState(false)
  const [focused, setFocused]         = useState(false)
  const inputRef  = useRef<HTMLInputElement>(null)
  const timerRef  = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mouseDown = useRef(false)   // tracks if mouse is down on a suggestion

  // Debounced autocomplete — plain useRef-based debounce, no useCallback complexity
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    if (!searchQuery || searchQuery.length < 2) {
      setSuggestions([])
      return
    }
    timerRef.current = setTimeout(async () => {
      try {
        const r = await api.autocomplete(searchQuery)
        setSuggestions(r.suggestions ?? [])
        setShowSugg(true)
      } catch {
        setSuggestions([])
      }
    }, 220)
    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [searchQuery])

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
      }
      if (e.key === 'Escape') {
        setShowSugg(false)
        inputRef.current?.blur()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  function handleBlur() {
    setFocused(false)
    // Only hide if the mouse is NOT currently pressed on a suggestion item
    // Use a short delay so mouseDown fires before we hide
    setTimeout(() => {
      if (!mouseDown.current) setShowSugg(false)
    }, 200)
  }

  function selectSuggestion(s: string) {
    setSearchQuery(s)
    setShowSugg(false)
    mouseDown.current = false
    inputRef.current?.blur()
  }

  function clearSearch() {
    setSearchQuery('')
    setSuggestions([])
    setShowSugg(false)
  }

  return (
    <header className="h-12 flex items-center gap-3 px-4 bg-panel border-b border-border shrink-0">
      {/* Brand */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="font-display font-bold text-sm text-gradient-cyan tracking-wider">TLSVision</span>
        <span className="text-[10px] font-mono text-muted bg-surface px-1 rounded border border-border">v1.0</span>
      </div>

      <div className="w-px h-5 bg-border shrink-0" />

      {/* Search box */}
      <div className="relative flex-1 max-w-xl">
        <div className={clsx(
          'flex items-center gap-2 px-3 h-8 rounded-md border transition-all duration-200',
          focused
            ? 'bg-surface border-cyan/50 shadow-[0_0_0_3px_rgba(0,212,255,0.08)]'
            : 'bg-surface/50 border-border',
        )}>
          <Search className="w-3.5 h-3.5 text-muted shrink-0" />
          <input
            ref={inputRef}
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value)
              if (e.target.value.length >= 2) setShowSugg(true)
              else setShowSugg(false)
            }}
            onFocus={() => {
              setFocused(true)
              if (suggestions.length > 0) setShowSugg(true)
            }}
            onBlur={handleBlur}
            placeholder="Search flows by URL, host, path…"
            className="flex-1 bg-transparent text-sm font-mono text-body placeholder:text-muted outline-none min-w-0"
          />
          {searchQuery && (
            <button onClick={clearSearch} className="shrink-0">
              <X className="w-3 h-3 text-muted hover:text-body" />
            </button>
          )}
          <kbd className="kbd hidden sm:flex shrink-0">⌘K</kbd>
        </div>

        {/* Autocomplete dropdown */}
        {showSugg && suggestions.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-panel border border-border rounded-lg shadow-2xl z-50 overflow-hidden animate-in">
            <div className="px-2 py-1.5 border-b border-border flex items-center gap-1.5">
              <Zap className="w-3 h-3 text-amber" />
              <span className="text-[10px] font-ui text-muted uppercase tracking-wider">Suggestions from DB</span>
            </div>
            {suggestions.map((s, i) => (
              <button
                key={i}
                // mousedown fires before blur — set the flag so blur doesn't close dropdown
                onMouseDown={() => { mouseDown.current = true }}
                onMouseUp={() => { mouseDown.current = false }}
                onClick={() => selectSuggestion(s)}
                className="w-full text-left px-3 py-2 text-sm font-mono text-faint hover:bg-surface hover:text-body transition-colors flex items-center gap-2"
              >
                <Search className="w-3 h-3 text-muted shrink-0" />
                <span className="truncate">{s}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Channel filter */}
      <div className="flex items-center gap-1 shrink-0">
        <Filter className="w-3.5 h-3.5 text-muted" />
        <div className="flex items-center rounded-md border border-border overflow-hidden">
          {CHANNELS.map(ch => (
            <button
              key={ch}
              onClick={() => setSearchChannel(ch)}
              className={clsx(
                'px-2 py-1 text-xs font-mono transition-all duration-150',
                searchChannel === ch
                  ? ch === 'tls'       ? 'bg-cyan-dim text-cyan'
                  : ch === 'plaintext' ? 'bg-emerald-dim text-emerald'
                  : ch === 'both'      ? 'bg-violet-dim text-violet'
                  :                      'bg-surface text-body'
                  : 'text-muted hover:text-faint hover:bg-surface/50',
              )}
            >
              {ch}
            </button>
          ))}
        </div>
      </div>

      {/* Live counters */}
      <div className="flex items-center gap-3 shrink-0 ml-auto">
        <Stat label="TLS"   value={tlsCount}     color="text-cyan"    />
        <Stat label="PLAIN" value={plainCount}   color="text-emerald" />
        <Stat label="CAP"   value={captureCount} color="text-violet"  />
        <div className={clsx(
          'flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-mono border',
          connected
            ? 'bg-emerald-dim border-emerald/30 text-emerald'
            : 'bg-rose-dim border-rose/30 text-rose',
        )}>
          <div className={clsx('w-1.5 h-1.5 rounded-full', connected ? 'bg-emerald animate-pulse' : 'bg-rose')} />
          {connected ? 'LIVE' : 'OFFLINE'}
        </div>
      </div>
    </header>
  )
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex flex-col items-center leading-none">
      <span className={clsx('text-sm font-mono font-bold tabular-nums', color)}>{value}</span>
      <span className="text-[9px] font-ui text-muted uppercase tracking-wider">{label}</span>
    </div>
  )
}
