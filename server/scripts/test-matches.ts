import 'dotenv/config';

const base = process.env.BASE_URL ?? `http://localhost:${process.env.PORT ?? 3000}`;

async function check(label: string, expected: number, path: string, init?: RequestInit) {
  const res = await fetch(base + path, init);
  console.log(res.status === expected ? 'PASS' : 'FAIL', res.status, label);
  if (res.status !== expected) process.exitCode = 1;
  return res.json() as Promise<any>;
}

const post = (body: object, token?: string): RequestInit => ({
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  },
  body: JSON.stringify(body),
});

const list = await check('list matches', 200, '/api/matches');
await check('scorecard', 200, '/api/matches/demo/scorecard');
const all = await check('all balls', 200, '/api/matches/demo/balls?since=0');
const since = Math.max(0, (all.balls?.length ?? 0) - 5);
const some = await check('balls since', 200, `/api/matches/demo/balls?since=${since}`);
await check('bad since', 400, '/api/matches/demo/balls?since=abc');
await check('unknown match', 404, '/api/matches/nope/balls');
await check('simulate without login', 401, '/api/matches/demo/simulate', post({}));

const user = { email: `m${Date.now()}@example.com`, password: 'password123', name: 'Fan' };
const fan = await check('signup fan', 201, '/api/auth/signup', post(user));
await check('simulate as fan', 403, '/api/matches/demo/simulate', post({}, fan.token));

const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
if (email && password) {
  const admin = await check('admin login', 200, '/api/auth/login', post({ email, password }));
  await check('simulate as admin', 201, '/api/matches/demo/simulate', post({}, admin.token));
}

const inOrder = some.balls?.every((b: any) => b.seq > since);
console.log(inOrder ? 'PASS' : 'FAIL', '    only newer balls returned');
console.log(JSON.stringify(list.matches?.[0]?.innings));