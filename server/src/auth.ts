import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { Router, type RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from './db.js';

const secret = process.env.JWT_SECRET ?? '';
if (secret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters. Check server/.env');
}

type User = { id: number; email: string; name: string; role: 'fan' | 'admin' };

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8).max(72),
});

const signupSchema = loginSchema.extend({
  name: z.string().trim().min(1).max(40),
});

function session(user: User) {
  const token = jwt.sign({ sub: String(user.id) }, secret, { expiresIn: '7d' });
  return { token, user };
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    res.status(401).json({ error: 'Login required' });
    return;
  }

  let userId: number;
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    userId = Number(payload.sub);
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  // Read the role from the database, so role changes apply at once.
  const { rows } = await pool.query<User>(
    'select id, email, name, role from users where id = $1',
    [userId]
  );
  if (!rows[0]) {
    res.status(401).json({ error: 'User not found' });
    return;
  }
  req.user = rows[0];
  next();
};

// Always use after requireAuth.
export const requireAdmin: RequestHandler = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ error: 'Admins only' });
    return;
  }
  next();
};

export const authRouter = Router();

authRouter.post('/signup', async (req, res) => {
  const input = signupSchema.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: 'Enter a valid email, a name and a password of 8 to 72 characters' });
    return;
  }
  const { email, password, name } = input.data;
  const hash = await bcrypt.hash(password, 10);

  // The role is never taken from the request. Everyone signs up as a fan.
  const { rows } = await pool.query<User>(
    `insert into users (email, password_hash, name) values ($1, $2, $3)
     on conflict (email) do nothing
     returning id, email, name, role`,
    [email, hash, name]
  );
  if (!rows[0]) {
    res.status(409).json({ error: 'Email already registered' });
    return;
  }
  res.status(201).json(session(rows[0]));
});

authRouter.post('/login', async (req, res) => {
  const input = loginSchema.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: 'Enter a valid email and password' });
    return;
  }
  const { rows } = await pool.query(
    'select id, email, name, role, password_hash from users where email = $1',
    [input.data.email]
  );
  const found = rows[0];
  if (!found || !(await bcrypt.compare(input.data.password, found.password_hash))) {
    res.status(401).json({ error: 'Wrong email or password' });
    return;
  }
  const { password_hash, ...user } = found;
  res.json(session(user));
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});