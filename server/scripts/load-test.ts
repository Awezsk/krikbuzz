import { WebSocket } from 'ws';

const base = (process.env.BASE_URL ?? 'http://localhost:3000').replace(/^http/, 'ws');
const CLIENTS = 50;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Seqs = number[] & { live?: boolean };
const firstSeen = new Map<number, number>(); // seq -> time the first client got it
let worstSpread = 0;

const { matches } = (await (await fetch(base.replace(/^ws/, 'http') + '/api/matches')).json()) as any;
const start: number = matches[0].lastSeq;

function connect(since: number, got: Seqs) {
  const ws = new WebSocket(`${base}/ws?matchId=demo&since=${since}`);
  ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());
    if (msg.type !== 'ball') return;
    got.push(msg.seq);
    // Replayed balls are old, so only time balls sent to connected clients.
    const first = firstSeen.get(msg.seq);
    if (first === undefined) firstSeen.set(msg.seq, Date.now());
    else if (got.live) worstSpread = Math.max(worstSpread, Date.now() - first);
  });
  ws.on('error', (err) => console.log('Socket error:', err.message));
  return ws;
}

const clients = Array.from({ length: CLIENTS }, () => {
  const got: Seqs = [];
  return { got, ws: connect(start, got) };
});

await sleep(3000);
clients.forEach((c) => (c.got.live = true));
await sleep(10_000);

// Disconnect half, wait, then reconnect from the last ball each one received.
const half = clients.slice(0, CLIENTS / 2);
half.forEach((c) => {
  c.got.live = false;
  c.ws.close();
});
await sleep(10_000);
half.forEach((c) => (c.ws = connect(c.got.at(-1) ?? start, c.got)));
await sleep(8000);
clients.forEach((c) => c.ws.close());

const complete = clients.filter(
  (c) => c.got.length > 0 && c.got.every((seq, i) => seq === start + i + 1)
).length;

console.log(`Balls received by client 1: ${clients[0]!.got.length}`);
console.log(`Clients with no gaps or repeats: ${complete}/${CLIENTS}`);
console.log(`Worst gap between first and last client: ${worstSpread} ms`);
console.log(complete === CLIENTS && worstSpread < 1000 ? 'PASS' : 'FAIL');
process.exit(complete === CLIENTS && worstSpread < 1000 ? 0 : 1);