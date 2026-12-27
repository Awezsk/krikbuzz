import express, { type ErrorRequestHandler } from 'express';
import { askRouter } from './ask.js';
import { authRouter, requireAdmin, requireAuth } from './auth.js';
import { chatRouter } from './chat.js';
import { matchRouter } from './matches.js';
import { predictionRouter } from './predictions.js';
import { fileURLToPath } from 'node:url';
import { summaryRouter } from './summary.js';
import { touch } from './activity.js';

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
app.use('/api/matches', summaryRouter);
app.use('/api/matches', (_req, _res, next) => { touch(); next(); });

app.get('/api/admin/ping', requireAuth, requireAdmin, (_req, res) => {
  res.json({ ok: true });
});

app.use(express.static(fileURLToPath(new URL('../../web/dist', import.meta.url))));
const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong' : 'Bad request' });
};
app.use(onError);