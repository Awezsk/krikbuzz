import 'dotenv/config';
import { createServer } from 'node:http';
import { app } from './app.js';
import { attachHub } from './hub.js';
import { startSimulator } from './simulator.js';

const port = Number(process.env.PORT) || 3000;
const server = createServer(app);
attachHub(server);

server.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
  if (process.env.SIMULATOR === 'off') return;
  startSimulator((b) => {
    const result = b.wicket ? 'WICKET' : `${b.runs_bat + b.extras}${b.extra_type ? ` (${b.extra_type})` : ''}`;
    console.log(`#${b.seq} inn ${b.innings} ${b.over_no - 1}.${b.ball_no} ${b.batter}: ${result}`);
  });
});