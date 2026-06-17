// A tiny WebSocket hub. Clients connect and receive broadcast events.
// Events are simple JSON messages: { type, payload }.
// Kept deliberately minimal: every connected client receives every event,
// and the frontend decides what to do with each event type.
import { WebSocketServer } from 'ws';

let wss = null;

export function initWebSocket(server) {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({ type: 'connected', payload: { ok: true } }));
    ws.on('error', () => {});
  });

  console.log('WebSocket server ready at /ws');
  return wss;
}

// Broadcast an event to every connected client.
export function broadcast(type, payload = {}) {
  if (!wss) return;
  const message = JSON.stringify({ type, payload });
  for (const client of wss.clients) {
    if (client.readyState === 1 /* OPEN */) {
      client.send(message);
    }
  }
}
