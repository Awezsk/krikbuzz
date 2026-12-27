import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin, requireAuth } from './auth.js';
import { pool } from './db.js';
import { TEAMS, type Ball } from './engine.js';
import { matchSummary } from './scorecard.js';
import { bowl } from './simulator.js';

const COLUMNS =
  'seq, cycle, innings, over_no, ball_no, batter, bowler, runs_bat, extras, extra_type, wicket, commentary';

const sinceSchema = z.coerce.number().int().min(0).default(0);

type Match = { id: string; cycle: number; last_seq: number };

async function findMatch(id: string) {
  const { rows } = await pool.query<Match>('select id, cycle, last_seq from matches where id = $1', [id]);
  return rows[0];
}

async function summaryOf(match: Match) {
  const { rows } = await pool.query<Ball>(
    `select ${COLUMNS} from balls where match_id = $1 and cycle = $2 order by seq`,
    [match.id, match.cycle]
  );
  return {
    id: match.id,
    teams: TEAMS.map((t) => t.name),
    lastSeq: rows.at(-1)?.seq ?? match.last_seq,
    ...matchSummary(rows),
  };
}

export const matchRouter = Router();

matchRouter.get('/', async (_req, res) => {
  const { rows } = await pool.query<Match>('select id, cycle, last_seq from matches order by id');
  res.json({ matches: await Promise.all(rows.map(summaryOf)) });
});

matchRouter.get('/:id/scorecard', async (req, res) => {
  const match = await findMatch(req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }
  res.json(await summaryOf(match));
});

matchRouter.get('/:id/balls', async (req, res) => {
  const since = sinceSchema.safeParse(req.query.since);
  if (!since.success) {
    res.status(400).json({ error: 'since must be a whole number, 0 or more' });
    return;
  }
  const match = await findMatch(req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }
  const { rows } = await pool.query(
    `select ${COLUMNS} from balls where match_id = $1 and seq > $2 order by seq`,
    [match.id, since.data]
  );
  res.json({ balls: rows });
});

matchRouter.post('/:id/simulate', requireAuth, requireAdmin, async (req, res) => {
  const match = await findMatch(String(req.params.id));
  if (!match) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }
  res.status(201).json({ ball: await bowl(match.id) });
});