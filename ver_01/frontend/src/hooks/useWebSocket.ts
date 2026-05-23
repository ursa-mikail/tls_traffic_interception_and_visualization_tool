import { useEffect, useRef, useCallback } from 'react'
import type { WSEvent } from '../types'

type Handler = (event: WSEvent) => void

export function useWebSocket(onEvent: Handler) {
  const ws = useRef<WebSocket | null>(null)
  const handlerRef = useRef(onEvent)
  handlerRef.current = onEvent

  const connect = useCallback(() => {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws'
    const url = `${proto}://${location.host}/ws`
    ws.current = new WebSocket(url)

    ws.current.onopen = () => {
      handlerRef.current({ type: 'connected', payload: {}, at: new Date().toISOString() })
    }

    ws.current.onmessage = (e) => {
      try {
        const ev = JSON.parse(e.data) as WSEvent
        handlerRef.current(ev)
      } catch {}
    }

    ws.current.onclose = () => {
      handlerRef.current({ type: 'disconnected', payload: {}, at: new Date().toISOString() })
      setTimeout(connect, 2000)
    }

    ws.current.onerror = () => {
      ws.current?.close()
    }
  }, [])

  useEffect(() => {
    connect()
    return () => {
      ws.current?.close()
    }
  }, [connect])

  return {
    send: (data: unknown) => ws.current?.send(JSON.stringify(data)),
    readyState: ws.current?.readyState,
  }
}
