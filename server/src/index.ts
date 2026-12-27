import 'dotenv/config';
import { createServer } from 'node:http';
import { app } from './app.js';

const port = Number(process.env.PORT) || 3000;
// A plain HTTP server, so the WebSocket hub can attach to it in Step 6.
const server = createServer(app);

server.listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
});