export type Channel = 'tls' | 'plaintext' | 'both' | 'all'

export interface Flow {
  id: string
  created_at: string
  flow_id: string
  method: string
  url: string
  host: string
  path: string
  status_code: number
  channel: Channel
  tls_size: number
  plain_size: number
  duration_ms: number
  entropy_tls: number
  entropy_plain: number
  diff_ratio: number
  tls_version: string
  cipher_suite: string
  cert_subject: string
  request_headers: Record<string, string>
  response_headers: Record<string, string>
  tags: string[]
}

export interface SearchResult {
  flows: Flow[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

export interface Stats {
  total_flows: number
  tls_flows: number
  plain_flows: number
  both_flows: number
  avg_diff_ratio: number
  avg_entropy_tls: number
  total_certs: number
}

export interface WSEvent {
  type: string
  payload: Record<string, unknown>
  at: string
}

export interface ByteDiff {
  index: number
  tls: number | null
  plain: number | null
  different: boolean
}

export interface DiffRegion {
  start: number
  end: number
  type: 'match' | 'differ' | 'tls_only' | 'plain_only'
}

export interface SchemaColumn {
  table: string
  column: string
  type: string
  nullable: string
  default: string
}

export interface TableData {
  rows: Record<string, unknown>[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

export type WSEventType =
  | 'flow_captured'
  | 'tls_request'
  | 'plain_request'
  | 'cert_seen'
  | 'compare_ready'
