import 'dotenv/config';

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

const { body: signup } = await post('/api/auth/signup', {
  email: `q${Date.now()}@example.com`, password: 'password123', name: 'Asker',
});

for (const question of ['Who is the top scorer?', "What's the score?", 'What is the run rate?',
  'Who has taken the most wickets?', 'Who will win?']) {
  const { status, body } = await post('/api/matches/demo/ask', { question }, signup.token);
  console.log(status, question, '->', body.answer ?? body.error);
}