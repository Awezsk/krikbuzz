import { isGrounded, parseLines, resultOf, templateLine } from './commentary-rules.js';
import { pool } from './db.js';
import type { Ball } from './engine.js';
import { broadcast, fansWatching } from './hub.js';
import { askLlm } from './llm.js';

// One AI call covers many balls, to stay within a free plan's limits.
const EVERY_MS = Number(process.env.COMMENTARY_EVERY_MS) || 20_000;
const DAILY_LIMIT = Number(process.env.COMMENTARY_DAILY_LIMIT ?? 60);

const PROMPT = `You write live cricket commentary.
For each ball, write one lively line of at most 20 words, using only that ball's data.
Do not use digits, scores, statistics, shot directions, fielders or how a batter got out.
Reply with JSON only: {"lines":[{"id":<id>,"text":"<line>"}]}`;

let waiting: { matchId: string; ball: Ball }[] = [];
let usage = { day: '', calls: 0 };

async function save(matchId: string, seq: number, text: string, ai: boolean) {
  await pool.query('update balls set commentary = $3 where match_id = $1 and seq = $2', [matchId, seq, text]);
  broadcast(matchId, { type: 'commentary', seq, text, ai });
}

const report = (err: unknown) => console.error('Commentary:', (err as Error).message);

function useTemplate(matchId: string, ball: Ball) {
  save(matchId, ball.seq, templateLine(ball), false).catch(report);
}

// Returns at once, so the live feed is never held up.
export function queueCommentary(matchId: string, ball: Ball) {
  const day = new Date().toISOString().slice(0, 10);
  if (usage.day !== day) usage = { day, calls: 0 };

  if (!process.env.LLM_API_KEY || !fansWatching(matchId) || usage.calls >= DAILY_LIMIT) {
    useTemplate(matchId, ball);
  } else {
    waiting.push({ matchId, ball });
  }
}

async function flush() {
  const batch = waiting.splice(0);
  if (!batch.length) return;

  let lines = new Map<number, string>();
  try {
    usage.calls++;
    const balls = batch.map(({ ball }) => ({
      id: ball.seq, batter: ball.batter, bowler: ball.bowler, result: resultOf(ball),
    }));
    lines = parseLines(await askLlm(PROMPT, JSON.stringify(balls), 15_000, 2000));
  } catch (err) {
    report(err);
  }

  for (const { matchId, ball } of batch) {
    const text = lines.get(ball.seq) ?? '';
    if (isGrounded(text, ball)) await save(matchId, ball.seq, text, true).catch(report);
    else useTemplate(matchId, ball);
  }
}

setInterval(() => void flush(), EVERY_MS).unref();