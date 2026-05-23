import type { Flow, SearchResult, Stats, SchemaColumn, TableData } from '../types'

const BASE = '/api/v1'

async function get<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path)
  if (!res.ok) throw new Error(`API ${path}: ${res.status}`)
  return res.json()
}

export const api = {
  health:       () => get<{ status: string }>('/health'),
  stats:        () => get<Stats>('/stats'),
  flows:        (page = 1, size = 25, channel = '') =>
    get<SearchResult>(`/flows?page=${page}&size=${size}&channel=${channel}`),
  flow:         (id: string) => get<Flow>(`/flows/${id}`),
  compare:      (id: string) => get<Record<string, number>>(`/flows/${id}/compare`),
  search:       (q: string, channel = '', page = 1, size = 25) =>
    get<SearchResult>(`/search?q=${encodeURIComponent(q)}&channel=${channel}&page=${page}&size=${size}`),
  autocomplete: (q: string) =>
    get<{ suggestions: string[] }>(`/autocomplete?q=${encodeURIComponent(q)}&limit=10`),
  schema:       () => get<SchemaColumn[]>('/schema'),
  tableData:    (table: string, page = 1, size = 20) =>
    get<TableData>(`/tables/${table}?page=${page}&size=${size}`),
  exportCSV:    (table: string) => `/api/v1/tables/${table}/export`,
  certs:        () => get<Record<string, unknown>[]>('/certs'),
}
