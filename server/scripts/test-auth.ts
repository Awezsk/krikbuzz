export {};

const base = process.env.BASE_URL ?? 'http://localhost:3000';
const email = `test${Date.now()}@example.com`;
const password = 'password123';

async function check(label: string, expected: number, path: string, body?: object, token?: string) {
  const res = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  console.log(res.status === expected ? 'PASS' : 'FAIL', res.status, label);
  if (res.status !== expected) process.exitCode = 1;
  return res.json() as Promise<any>;
}

const signup = await check('signup', 201, '/api/auth/signup', { email, password, name: 'Test', role: 'admin' });
await check('duplicate email', 409, '/api/auth/signup', { email, password, name: 'Test' });
await check('login', 200, '/api/auth/login', { email, password });
await check('wrong password', 401, '/api/auth/login', { email, password: 'wrongpass1' });
await check('bad input', 400, '/api/auth/signup', { email: 'x', password: '1', name: '' });
await check('me with token', 200, '/api/auth/me', undefined, signup.token);
await check('me without token', 401, '/api/auth/me');
await check('fan on admin route', 403, '/api/admin/ping', undefined, signup.token);
console.log('Role after sending role=admin:', signup.user?.role);