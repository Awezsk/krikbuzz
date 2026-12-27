// @ts-ignore -- Express declaration types are not installed.
import express from 'express';

export const app = express();
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});