import type { IncomingMessage, Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { pool } from './db.js';
import type { Ball } from './engine.js';

// buffer holds live balls while a new client is still getting missed ones.
type Client = { ws: WebSocket; buffer: Ball[] | null; alive: boolean };

const rooms = new Map<string, Set<Client>>();

const COLUMNS =
  'seq, cycle, innings, over_no, ball_no, batter, bowler, runs_bat, extras, extra_type, wicket, commentary';

function send(ws: WebSocket, ball: Ball) {
  if (ws.readyState !== WebSocket.OPEN) return;
  // Drop a client that cannot keep up. It will reconnect and replay.
  if (ws.bufferedAmount > 4_000_000) return ws.terminate();
  ws.send(JSON.stringify({ type: 'ball', ...ball }));
}

export function publish(matchId: string, ball: Ball) {
  for (const client of rooms.get(matchId) ?? []) {
    if (client.buffer) client.buffer.push(ball);
    else send(client.ws, ball);
  }
}

async function onConnect(ws: WebSocket, req: IncomingMessage) {
  ws.on('error', () => ws.terminate());

  const params = new URL(req.url ?? '/', 'http://localhost').searchParams;
  const matchId = params.get('matchId') ?? '';
  const sinceText = params.get('since');
  const since = sinceText === null ? null : Number(sinceText);
  if (since !== null && (!Number.isSafeInteger(since) || since < 0)) {
    return ws.close(1008, 'Bad since');
  }

  // 1. Start buffering live balls before reading the database.
  const client: Client = { ws, buffer: [], alive: true };
  const room = rooms.get(matchId) ?? new Set<Client>();
  rooms.set(matchId, room.add(client));
  ws.on('close', () => room.delete(client));
  ws.on('pong', () => (client.alive = true));

  const match = await pool.query('select 1 from matches where id = $1', [matchId]);
  if (!match.rowCount) return ws.close(1008, 'Match not found');

  // 2. Send the missed balls. Without "since", only live balls are sent.
  let last = since ?? 0;
  if (since !== null) {
    const { rows } = await pool.query<Ball>(
      `select ${COLUMNS} from balls where match_id = $1 and seq > $2 order by seq`,
      [matchId, since]
    );
    for (const ball of rows) {
      send(ws, ball);
      last = ball.seq;
    }
  }

  // 3. Send what arrived meanwhile, skipping repeats, then go live.
  for (const ball of client.buffer!) if (ball.seq > last) send(ws, ball);
  client.buffer = null;
}

export function attachHub(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 });

  wss.on('connection', (ws, req) => {
    onConnect(ws, req).catch((err) => {
      console.error('WebSocket error:', (err as Error).message);
      ws.close(1011, 'Try again');
    });
  });

  // Remove connections that died without closing, such as a phone losing signal.
  setInterval(() => {
    for (const room of rooms.values()) {
      for (const client of room) {
        if (!client.alive) client.ws.terminate();
        else {
          client.alive = false;
          client.ws.ping();
        }
      }
    }
  }, 30_000);
}
// For messages without a seq, such as chat.
export function broadcast(matchId: string, message: object) {
  const data = JSON.stringify(message);
  for (const client of rooms.get(matchId) ?? []) {
    if (client.ws.readyState === WebSocket.OPEN) client.ws.send(data);
  }
}
export const fansWatching = (matchId: string) => rooms.get(matchId)?.size ?? 0;