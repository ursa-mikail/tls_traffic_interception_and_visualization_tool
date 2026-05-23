import { useState, useEffect } from 'react'
import { Database, Download, ChevronLeft, ChevronRight, Table2, RefreshCw } from 'lucide-react'
import { api } from '../lib/api'
import type { SchemaColumn, TableData } from '../types'
import clsx from 'clsx'

const TABLES = ['flows', 'certificates', 'comparisons'] as const

export function SchemaPanel() {
  const [schema, setSchema] = useState<SchemaColumn[]>([])
  const [activeTable, setActiveTable] = useState<string>('flows')
  const [tableData, setTableData] = useState<TableData | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [view, setView] = useState<'data' | 'schema'>('data')

  useEffect(() => {
    api.schema().then(setSchema).catch(() => {})
  }, [])

  useEffect(() => {
    setLoading(true)
    api.tableData(activeTable, page).then(setTableData).catch(() => {}).finally(() => setLoading(false))
  }, [activeTable, page])

  const tableSchema = schema.filter(c => c.table === activeTable)
  const cols = tableData?.rows?.[0] ? Object.keys(tableData.rows[0]) : []

  function formatCell(val: unknown): string {
    if (val === null || val === undefined) return '—'
    if (typeof val === 'object') return JSON.stringify(val).slice(0, 60) + (JSON.stringify(val).length > 60 ? '…' : '')
    const s = String(val)
    return s.length > 60 ? s.slice(0, 60) + '…' : s
  }

  function cellColor(col: string, val: unknown): string {
    if (col === 'channel') {
      const v = String(val)
      return v === 'tls' ? 'text-cyan' : v === 'plaintext' ? 'text-emerald' : v === 'both' ? 'text-violet' : ''
    }
    if (col.includes('entropy')) return 'text-amber'
    if (col.includes('tls_version')) return 'text-cyan'
    if (col.includes('id') && String(val).length > 10) return 'text-muted text-[10px]'
    if (col === 'method') {
      const v = String(val)
      return v === 'GET' ? 'text-emerald' : v === 'POST' ? 'text-cyan' : 'text-amber'
    }
    return 'text-body'
  }

  return (
    <div className="flex h-full">
      {/* Table list sidebar */}
      <div className="w-44 border-r border-border bg-panel flex flex-col shrink-0">
        <div className="px-3 py-2.5 border-b border-border">
          <div className="flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-muted" />
            <span className="text-xs font-display font-semibold text-bright">Tables</span>
          </div>
        </div>
        <nav className="flex-1 py-2">
          {TABLES.map(t => (
            <button
              key={t}
              onClick={() => { setActiveTable(t); setPage(1) }}
              className={clsx(
                'w-full flex items-center gap-2 px-3 py-2 text-xs font-mono transition-colors',
                activeTable === t
                  ? 'text-cyan bg-cyan/5 border-r-2 border-cyan'
                  : 'text-muted hover:text-body hover:bg-surface/50'
              )}
            >
              <Table2 className="w-3 h-3 shrink-0" />
              {t}
            </button>
          ))}
        </nav>
      </div>

      {/* Main area */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-sm font-display font-semibold text-bright">{activeTable}</span>
            {tableData && (
              <span className="text-xs font-mono text-muted">{tableData.total.toLocaleString()} rows</span>
            )}
            {loading && <RefreshCw className="w-3 h-3 text-muted animate-spin" />}
          </div>
          <div className="flex items-center gap-2">
            {/* View toggle */}
            <div className="flex items-center rounded-md border border-border overflow-hidden text-xs font-mono">
              <button
                onClick={() => setView('data')}
                className={clsx('px-2.5 py-1 transition-colors', view === 'data' ? 'bg-cyan/10 text-cyan' : 'text-muted hover:text-body')}
              >Data</button>
              <button
                onClick={() => setView('schema')}
                className={clsx('px-2.5 py-1 transition-colors', view === 'schema' ? 'bg-cyan/10 text-cyan' : 'text-muted hover:text-body')}
              >Schema</button>
            </div>
            {/* CSV Export */}
            <a
              href={api.exportCSV(activeTable)}
              download
              className="flex items-center gap-1.5 btn-ghost text-xs"
              title="Download as CSV"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </a>
          </div>
        </div>

        {view === 'schema' ? (
          <SchemaView columns={tableSchema} />
        ) : (
          <>
            {/* Data table */}
            <div className="flex-1 overflow-auto">
              {!tableData || tableData.rows.length === 0 ? (
                <div className="flex items-center justify-center h-full text-muted text-sm font-ui">
                  {loading ? 'Loading…' : 'No data'}
                </div>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 bg-surface z-10">
                    <tr>
                      {cols.map(c => (
                        <th key={c} className="text-left px-3 py-2 text-[10px] font-ui font-semibold text-muted uppercase tracking-wider border-b border-border whitespace-nowrap">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tableData.rows.map((row, i) => (
                      <tr key={i} className="border-b border-border/50 hover:bg-surface/50 transition-colors">
                        {cols.map(c => (
                          <td key={c} className={clsx('px-3 py-2 font-mono whitespace-nowrap', cellColor(c, row[c]))}>
                            {formatCell(row[c])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination */}
            {tableData && tableData.total_pages > 1 && (
              <div className="flex items-center justify-between px-4 py-2 border-t border-border shrink-0 bg-panel">
                <span className="text-xs font-mono text-muted">
                  Page {tableData.page} of {tableData.total_pages}
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page === 1}
                    className="btn-ghost p-1 disabled:opacity-30">
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-mono text-body px-2">{page}</span>
                  <button onClick={() => setPage(p => p+1)} disabled={page >= tableData.total_pages}
                    className="btn-ghost p-1 disabled:opacity-30">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function SchemaView({ columns }: { columns: SchemaColumn[] }) {
  return (
    <div className="flex-1 overflow-auto p-4">
      <div className="panel overflow-hidden">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-surface">
              {['Column', 'Type', 'Nullable', 'Default'].map(h => (
                <th key={h} className="text-left px-3 py-2 text-[10px] font-ui font-semibold text-muted uppercase tracking-wider border-b border-border">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {columns.map(col => (
              <tr key={col.column} className="border-b border-border/50 hover:bg-surface/50">
                <td className="px-3 py-2 font-mono text-cyan">{col.column}</td>
                <td className="px-3 py-2 font-mono text-amber">{col.type}</td>
                <td className="px-3 py-2 font-mono text-muted">{col.nullable}</td>
                <td className="px-3 py-2 font-mono text-muted">{col.default || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
