import { WebSocketServer } from 'ws';
import { verifyToken } from './auth.js';

const clients = new Map(); // userId -> Set<WebSocket>

export function pushToUser(userId, payload) {
  const set = clients.get(Number(userId));
  if (!set) return;
  const data = JSON.stringify(payload);
  for (const ws of set) if (ws.readyState === ws.OPEN) ws.send(data);
}

export function attachWs(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    const token = new URL(req.url, 'http://localhost').searchParams.get('token');
    const auth = token && (await verifyToken(token));
    if (!auth) return ws.close(4401, 'unauthorized');

    const { userId } = auth;
    if (!clients.has(userId)) clients.set(userId, new Set());
    clients.get(userId).add(ws);

    ws.isAlive = true;
    ws.on('pong', () => (ws.isAlive = true));

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        // Typing indicator relay: { type: 'typing', to: <userId>, conversation_id }
        if (msg.type === 'typing' && msg.to) {
          pushToUser(msg.to, { type: 'typing', from: userId, conversation_id: msg.conversation_id });
        }
      } catch {
        /* ignore malformed frames */
      }
    });

    ws.on('close', () => {
      const set = clients.get(userId);
      if (!set) return;
      set.delete(ws);
      if (!set.size) clients.delete(userId);
    });
  });

  const interval = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000);
  wss.on('close', () => clearInterval(interval));
}
