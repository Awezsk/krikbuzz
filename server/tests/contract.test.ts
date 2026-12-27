import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { bowl } from '../src/simulator.js';

// Runs before the imports, so tests never use your AI quota.
vi.hoisted(() => {
  process.env.LLM_API_KEY = '';
});

import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { attachHub } from '../src/hub.js';

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

const server = createServer(app);
attachHub(server);
const api = request(server);
const match = '/api/matches/demo';
const user = { email: `t${Date.now()}@example.com`, password: 'password123', name: 'Tester' };
let auth: { Authorization: string };

const lastSeq = async () => (await api.get(`${match}/scorecard`)).body.lastSeq as number;

// Collects ball numbers from the socket until there are "count" of them.
function listen(since: number, count: number, onOpen?: () => void) {
  const { port } = server.address() as AddressInfo;
  const ws = new WebSocket(`ws://localhost:${port}/ws?matchId=demo&since=${since}`);
  return new Promise<number[]>((resolve, reject) => {
    const seqs: number[] = [];
    ws.on('open', () => onOpen?.());
    ws.on('error', reject);
    ws.on('message', (data) => {
      const msg = JSON.parse(data.toString());
      if (msg.type === 'ball') seqs.push(msg.seq);
      if (seqs.length === count) {
        ws.close();
        resolve(seqs);
      }
    });
  });
}

beforeAll(async () => {
  await new Promise<void>((done) => server.listen(0, done));
  for (let i = 0; i < 3; i++) await bowl();
  const res = await api.post('/api/auth/signup').send(user);
  auth = { Authorization: `Bearer ${res.body.token}` };
});

afterAll(async () => {
  server.close();
  await pool.end();
});

describe('contract', () => {
  it('health', async () => {
    const res = await api.get('/api/health');
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('login returns a token and user', async () => {
    const res = await api.post('/api/auth/login').send(user);
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user.role).toBe('fan');
  });

  it('lists matches and balls', async () => {
    expect((await api.get('/api/matches')).body.matches.length).toBeGreaterThan(0);
    const since = (await lastSeq()) - 3;
    const res = await api.get(`${match}/balls?since=${since}`);
    expect(res.body.balls.map((b: any) => b.seq)).toEqual([since + 1, since + 2, since + 3]);
  });

  it('lets only an admin simulate', async () => {
    expect((await api.post(`${match}/simulate`)).status).toBe(401);
    expect((await api.post(`${match}/simulate`).set(auth)).status).toBe(403);
  });

  it('replays missed balls in order', async () => {
    const since = (await lastSeq()) - 3;
    expect(await listen(since, 3)).toEqual([since + 1, since + 2, since + 3]);
  });

  it('sends a new ball over the WebSocket', async () => {
    await pool.query("update users set role = 'admin' where email = $1", [user.email]);
    const since = await lastSeq();
    const seqs = await listen(since, 1, () => {
      void api.post(`${match}/simulate`).set(auth).then();
    });
    expect(seqs).toEqual([since + 1]);
  });

  it('accepts one prediction per over', async () => {
    const open = (await api.get(`${match}/predictions/open`)).body;
    const guess = { innings: open.innings, over: open.over, bucket: '6-10' };
    expect((await api.post(`${match}/predictions`).set(auth).send(guess)).status).toBe(201);
    expect((await api.post(`${match}/predictions`).set(auth).send(guess)).status).toBe(409);
    expect((await api.get(`${match}/leaderboard`)).body.leaderboard).toBeInstanceOf(Array);
  });

  it('moderates and rate limits chat', async () => {
    const say = async (text: string) => (await api.post(`${match}/chat`).set(auth).send({ text })).status;
    expect(await say('What a shot!')).toBe(201);
    expect(await say('you chutiya')).toBe(422);
    for (let i = 0; i < 3; i++) await say('Come on');
    expect(await say('Once more')).toBe(429);
  });

  it('answers a question', async () => {
    const res = await api.post(`${match}/ask`).set(auth).send({ question: 'Who is the top scorer?' });
    expect(res.status).toBe(200);
    expect(res.body.answer).toBeTypeOf('string');
  });
});