import express, { type ErrorRequestHandler } from 'express';
import { askRouter } from './ask.js';
import { authRouter, requireAdmin, requireAuth } from './auth.js';
import { chatRouter } from './chat.js';
import { matchRouter } from './matches.js';
import { predictionRouter } from './predictions.js';

export const app = express();
app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api/matches', matchRouter);
app.use('/api/matches', predictionRouter);
app.use('/api/matches', chatRouter);
app.use('/api/matches', askRouter);

app.get('/api/admin/ping', requireAuth, requireAdmin, (_req, res) => {
  res.json({ ok: true });
});

const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong' : 'Bad request' });
};
app.use(onError);