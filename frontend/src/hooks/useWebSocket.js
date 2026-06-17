import { useEffect, useRef } from 'react';

// A single shared WebSocket connection with a simple subscriber registry.
// Components subscribe to specific event types via the useWsEvent hook.
const listeners = new Set();
let socket = null;
let reconnectTimer = null;

function connect() {
  if (socket && (socket.readyState === 0 || socket.readyState === 1)) return;
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  socket = new WebSocket(`${proto}://${window.location.host}/ws`);

  socket.onmessage = (event) => {
    let msg;
    try { msg = JSON.parse(event.data); } catch { return; }
    for (const fn of listeners) fn(msg);
  };
  socket.onclose = () => {
    // Auto-reconnect after a short delay.
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, 2000);
  };
  socket.onerror = () => socket && socket.close();
}

// Subscribe to a single event type (or '*' for all). handler(payload, type).
export function useWsEvent(type, handler) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    connect();
    const listener = (msg) => {
      if (type === '*' || msg.type === type) {
        handlerRef.current(msg.payload, msg.type);
      }
    };
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, [type]);
}
