import { Router } from 'express';
import { z } from 'zod';
import { answer, INTENTS, matchQuestion, type Query } from './ask-rules.js';
import { requireAuth } from './auth.js';
import { allowMessage } from './chat-rules.js';
import { pool } from './db.js';
import { TEAMS, type Ball } from './engine.js';
import { askLlm } from './llm.js';

const body = z.object({ question: z.string().trim().min(1).max(200) });

const intentSchema = z.object({
  intent: z.enum(INTENTS),
  team: z.string().nullish(),
  player: z.string().nullish(),
});

const PROMPT = `Classify a question about the current cricket match. Do not answer it.
Teams and players: ${TEAMS.map((t) => `${t.name}: ${t.players.join(', ')}`).join('; ')}.
Intents: ${INTENTS.join(', ')}.
Use "unsupported" for predictions, opinions, past matches, players not listed, part of an innings,
statistics with no matching intent, or anything else not exactly covered.
Reply with JSON only: {"intent":"...","team":null,"player":null}`;

// The AI only picks the kind of question. It never supplies a number.
async function classify(question: string): Promise<Query> {
  const known = matchQuestion(question);
  if (known) return known;
  try {
    const reply = await askLlm(PROMPT, question, 4000);
    return intentSchema.parse(JSON.parse(reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1)));
  } catch (err) {
    console.error('Ask:', (err as Error).message);
    return { intent: 'unsupported' };
  }
}

export const askRouter = Router();

askRouter.post('/:id/ask', requireAuth, async (req, res) => {
  const input = body.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: 'Send a question of 1 to 200 characters' });
    return;
  }
  const match = (await pool.query('select cycle from matches where id = $1', [req.params.id])).rows[0];
  if (!match) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }
  // A negative id keeps this limit separate from the chat limit.
  if (!allowMessage(-req.user!.id)) {
    res.status(429).json({ error: 'Slow down: 5 questions every 10 seconds' });
    return;
  }

  const query = await classify(input.data.question);
  const { rows } = await pool.query<Ball>(
    `select innings, batter, bowler, runs_bat, extras, extra_type, wicket
     from balls where match_id = $1 and cycle = $2 order by seq`,
    [req.params.id, match.cycle]
  );
  res.json({ answer: answer(query, rows) });
});