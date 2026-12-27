import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from './auth.js';
import { pool } from './db.js';
import type { Ball } from './engine.js';
import { BUCKETS, openOver } from './predict-rules.js';

const schema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(20), // overs are numbered 1 to 20
  bucket: z.enum(BUCKETS),
});

const BALLS =
  'select cycle, innings, over_no, runs_bat, extras, extra_type, wicket from balls where match_id = $1 and cycle = $2 order by seq';

export const predictionRouter = Router();

predictionRouter.get('/:id/predictions/open', async (req, res) => {
  const match = (await pool.query('select cycle from matches where id = $1', [req.params.id])).rows[0];
  if (!match) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }
  const balls = (await pool.query<Ball>(BALLS, [req.params.id, match.cycle])).rows;
  res.json(openOver(balls, match.cycle));
});

predictionRouter.post('/:id/predictions', requireAuth, async (req, res) => {
  const input = schema.safeParse(req.body);
  if (!input.success) {
    res.status(400).json({ error: 'Send innings (1-2), over (1-20) and bucket (0-5, 6-10 or 11+)' });
    return;
  }
  const { innings, over, bucket } = input.data;
  const matchId = String(req.params.id);

  const client = await pool.connect();
  try {
    await client.query('begin');
    // This lock stops a new ball being saved until the prediction is in.
    const match = (
      await client.query('select cycle from matches where id = $1 for share', [matchId])
    ).rows[0];
    if (!match) {
      await client.query('rollback');
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    const balls = (await client.query<Ball>(BALLS, [matchId, match.cycle])).rows;
    const open = openOver(balls, match.cycle);
    if (innings !== open.innings || over !== open.over) {
      await client.query('rollback');
      res.status(409).json({ error: 'Predictions for that over are closed', open });
      return;
    }

    const saved = await client.query(
      `insert into predictions (match_id, cycle, innings, over_no, user_id, bucket)
       values ($1, $2, $3, $4, $5, $6) on conflict do nothing`,
      [matchId, open.cycle, innings, over, req.user!.id, bucket]
    );
    await client.query('commit');

    if (!saved.rowCount) {
      res.status(409).json({ error: 'You have already predicted this over' });
      return;
    }
    res.status(201).json({ prediction: { innings, over, bucket } });
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
});

predictionRouter.get('/:id/leaderboard', async (req, res) => {
  const { rows } = await pool.query(
    `select rank() over (order by sum(p.points) desc)::int as rank,
            u.id as "userId", u.name, sum(p.points)::int as points, count(*)::int as predictions
     from predictions p join users u on u.id = p.user_id
     where p.match_id = $1 and p.points is not null
     group by u.id, u.name
     order by points desc, u.name
     limit 50`,
    [req.params.id]
  );
  res.json({ leaderboard: rows });
});