import 'dotenv/config';
import { WebSocket } from 'ws';

const base = process.env.BASE_URL ?? `http://localhost:${process.env.PORT ?? 3000}`;

async function post(path: string, body: object, token?: string) {
  const res = await fetch(base + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as any };
}

function check(label: string, ok: boolean) {
  console.log(ok ? 'PASS' : 'FAIL', label);
  if (!ok) process.exitCode = 1;
}

const { body: signup } = await post('/api/auth/signup', {
  email: `c${Date.now()}@example.com`, password: 'password123', name: 'Chatter',
});

const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws?matchId=demo`);
const heard: string[] = [];
ws.on('message', (data) => {
  const msg = JSON.parse(data.toString());
  if (msg.type === 'chat') heard.push(msg.text);
});
await new Promise((done) => ws.once('open', done));

const say = (text: string) => post('/api/matches/demo/chat', { text }, signup.token);

check('clean message accepted', (await say('What a shot!')).status === 201);
check('abusive word blocked', (await say('you chutiya')).status === 422);
check('AI blocks a threat (needs LLM_API_KEY)', (await say('I will find you and break your legs')).status === 422);
await say('Come on Mumbai');
await say('Great bowling');
check('sixth quick message limited', (await say('One more')).status === 429);
check('login required', (await post('/api/matches/demo/chat', { text: 'hi' })).status === 401);

await new Promise((done) => setTimeout(done, 500));
check('other fans receive clean messages', heard.includes('What a shot!'));
check('other fans never see blocked ones', !heard.includes('you chutiya'));
ws.close();