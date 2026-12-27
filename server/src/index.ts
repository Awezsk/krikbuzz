import 'dotenv/config';
import { createServer } from 'node:http';
import { createClient } from 'redis';
import { app } from './app.js';
import { attachHub } from './hub.js';
import { startSimulator } from './simulator.js';

const port = Number(process.env.PORT) || 3000;
const server = createServer(app);
attachHub(server);
connectRedis().catch((err) => console.error('Redis:', err.message));

server.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
  if (process.env.SIMULATOR === 'off') return;
  startSimulator((b) => {
    const result = b.wicket ? 'WICKET' : `${b.runs_bat + b.extras}${b.extra_type ? ` (${b.extra_type})` : ''}`;
    console.log(`#${b.seq} inn ${b.innings} ${b.over_no - 1}.${b.ball_no} ${b.batter}: ${result}`);
  });
});

async function connectRedis(): Promise<void> {
  const client = createClient({
    url: process.env.REDIS_URL ?? 'redis://localhost:6379',
  });
  client.on('error', (err) => console.error('Redis client:', err.message));
  await client.connect();
  console.log('Connected to Redis');
}
