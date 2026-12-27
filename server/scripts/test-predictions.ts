import 'dotenv/config';

const base = process.env.BASE_URL ?? `http://localhost:${process.env.PORT ?? 3000}`;
const api = `${base}/api/matches/demo`;

async function call(url: string, body?: object, token?: string) {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: (await res.json()) as any };
}

function check(label: string, ok: boolean) {
  console.log(ok ? 'PASS' : 'FAIL', label);
  if (!ok) process.exitCode = 1;
}

const { body: signup } = await call(`${base}/api/auth/signup`, {
  email: `p${Date.now()}@example.com`, password: 'password123', name: 'Predictor',
});
const token: string = signup.token;

let open = (await call(`${api}/predictions/open`)).body;
let guess = { innings: open.innings, over: open.over, bucket: '6-10' };
let first = await call(`${api}/predictions`, guess, token);
if (first.status === 409 && first.body.open) {
  // The over started while we were asking. Try the new one.
  open = first.body.open;
  guess = { ...guess, innings: open.innings, over: open.over };
  first = await call(`${api}/predictions`, guess, token);
}
check(`predict innings ${guess.innings} over ${guess.over}`, first.status === 201);
check('second prediction refused', (await call(`${api}/predictions`, guess, token)).status === 409);
const late = { ...guess, over: guess.over === 1 ? 20 : guess.over - 1 };
check('closed over refused', (await call(`${api}/predictions`, late, token)).status === 409);
check('bad bucket refused', (await call(`${api}/predictions`, { ...guess, bucket: '7' }, token)).status === 400);
check('login required', (await call(`${api}/predictions`, guess)).status === 401);

console.log('Waiting for the over to finish (up to 90 seconds)...');
let mine: any;
for (let i = 0; i < 45 && !mine; i++) {
  await new Promise((done) => setTimeout(done, 2000));
  const { body } = await call(`${api}/leaderboard`);
  mine = body.leaderboard.find((row: any) => row.userId === signup.user.id);
}
check(`scored: ${mine?.points} points`, [0, 3, 10].includes(mine?.points));