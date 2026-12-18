import React, { createContext, useContext, useEffect, useRef, useCallback } from 'react';
import { WS_URL } from './api';
import { useAuth } from './auth';

const RealtimeContext = createContext({ subscribe: () => () => {}, send: () => {} });
export const useRealtime = () => useContext(RealtimeContext);

// One WebSocket per signed-in session; reconnects with backoff.
export function RealtimeProvider({ children }) {
  const { token } = useAuth();
  const wsRef = useRef(null);
  const handlers = useRef(new Set());

  useEffect(() => {
    if (!token) return undefined;
    let closed = false;
    let retry = 0;
    let timer;

    const connect = () => {
      const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;
      ws.onopen = () => { retry = 0; };
      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          handlers.current.forEach((h) => h(msg));
        } catch { /* ignore */ }
      };
      ws.onclose = () => {
        if (closed) return;
        timer = setTimeout(connect, Math.min(15000, 1000 * 2 ** retry++));
      };
    };
    connect();

    return () => {
      closed = true;
      clearTimeout(timer);
      wsRef.current?.close();
    };
  }, [token]);

  const subscribe = useCallback((fn) => {
    handlers.current.add(fn);
    return () => handlers.current.delete(fn);
  }, []);

  const send = useCallback((obj) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
  }, []);

  return <RealtimeContext.Provider value={{ subscribe, send }}>{children}</RealtimeContext.Provider>;
}
