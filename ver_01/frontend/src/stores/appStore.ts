import { create } from 'zustand'
import type { Flow, Stats, WSEvent } from '../types'

interface LiveEvent {
  id: string
  type: string
  payload: Record<string, unknown>
  at: string
}

interface AppStore {
  connected: boolean
  setConnected: (v: boolean) => void
  stats: Stats | null
  setStats: (s: Stats) => void
  selectedFlow: Flow | null
  setSelectedFlow: (f: Flow | null) => void
  payloadFlow: Flow | null
  setPayloadFlow: (f: Flow | null) => void
  liveEvents: LiveEvent[]
  addEvent: (e: WSEvent) => void
  clearEvents: () => void
  tlsCount: number
  plainCount: number
  captureCount: number
  bumpTLS: () => void
  bumpPlain: () => void
  bumpCapture: () => void
  searchQuery: string
  setSearchQuery: (q: string) => void
  searchChannel: string
  setSearchChannel: (c: string) => void
  activePanel: 'flows' | 'schema' | 'compare' | 'certs' | 'live' | 'scanner'
  setActivePanel: (p: AppStore['activePanel']) => void
}

let eventId = 0

export const useStore = create<AppStore>((set) => ({
  connected: false,
  setConnected: (v) => set({ connected: v }),
  stats: null,
  setStats: (s) => set({ stats: s }),
  selectedFlow: null,
  setSelectedFlow: (f) => set({ selectedFlow: f }),
  payloadFlow: null,
  setPayloadFlow: (f) => set({ payloadFlow: f }),
  liveEvents: [],
  addEvent: (e) => set((s) => ({
    liveEvents: [
      { id: String(++eventId), type: e.type, payload: e.payload, at: e.at },
      ...s.liveEvents.slice(0, 199),
    ]
  })),
  clearEvents: () => set({ liveEvents: [] }),
  tlsCount: 0,
  plainCount: 0,
  captureCount: 0,
  bumpTLS:     () => set((s) => ({ tlsCount:     s.tlsCount + 1 })),
  bumpPlain:   () => set((s) => ({ plainCount:   s.plainCount + 1 })),
  bumpCapture: () => set((s) => ({ captureCount: s.captureCount + 1 })),
  searchQuery: '',
  setSearchQuery: (q) => set({ searchQuery: q }),
  searchChannel: 'all',
  setSearchChannel: (c) => set({ searchChannel: c }),
  activePanel: 'flows',
  setActivePanel: (p) => set({ activePanel: p }),
}))
