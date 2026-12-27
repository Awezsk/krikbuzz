import 'dotenv/config';
import { WebSocket } from 'ws';

const base = process.env.BASE_URL ?? `http://localhost:${process.env.PORT ?? 3000}`;
const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws?matchId=demo`);
const balls: { seq: number; at: number }[] = [];
const lines = new Map<number, { text: string; ai: boolean }>();

ws.on('message', (data) => {
  const msg = JSON.parse(data.toString());
  if (msg.type === 'ball') balls.push({ seq: msg.seq, at: Date.now() });
  if (msg.type === 'commentary') {
    lines.set(msg.seq, msg);
    console.log(msg.ai ? 'AI      ' : 'template', `#${msg.seq}`, msg.text);
  }
});

console.log('Listening for 60 seconds...');
await new Promise((done) => setTimeout(done, 60_000));
ws.close();

// Recent balls may still be waiting for their line, so check the older ones.
const due = balls.filter((b) => Date.now() - b.at > 30_000);
const missing = due.filter((b) => !lines.has(b.seq)).length;
const gaps = balls.slice(1).map((b, i) => b.at - balls[i]!.at);

console.log(`Balls: ${balls.length}, longest wait between balls: ${Math.max(...gaps)} ms`);
console.log(`AI lines: ${[...lines.values()].filter((l) => l.ai).length}, without a line: ${missing}`);
console.log(due.length && !missing && Math.max(...gaps) < 3500 ? 'PASS' : 'FAIL');