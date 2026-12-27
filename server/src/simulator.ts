import { pool } from './db.js';
import { nextBall, type Ball } from './engine.js';
import { publish } from './hub.js';
import { bucketFor, finishedOver, pointsFor, BUCKETS } from './predict-rules.js';
import { queueCommentary } from './commentary.js';
import { summarise } from './summary.js';
import { lastVisit } from './activity.js';

const INTERVAL_MS = 2500;
const COLUMNS = 'seq, cycle, innings, over_no, ball_no, batter, bowler, runs_bat, extras, extra_type, wicket';

// Balls of the current cycle, kept in memory to avoid reading them all every time.
let cache: { matchId: string; lastSeq: number; balls: Ball[] } | null = null;

// Creates one ball, saves it and returns it.
export async function bowl(matchId = 'demo'): Promise<Ball> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    // The row lock stops two balls from getting the same seq.
    const match = (
      await client.query('select cycle, last_seq from matches where id = $1 for update', [matchId])
    ).rows[0];
    if (!match) throw new Error(`Match ${matchId} not found`);

    let history: Ball[];
    if (cache && cache.matchId === matchId && cache.lastSeq === match.last_seq) {
      history = cache.balls;
    } else {
      history = (
        await client.query<Ball>(
          `select ${COLUMNS} from balls where match_id = $1 and cycle = $2 order by seq`,
          [matchId, match.cycle]
        )
      ).rows;
    }

    const b = nextBall(history, match.cycle, match.last_seq);
    await client.query(
      `insert into balls (match_id, ${COLUMNS})
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [matchId, b.seq, b.cycle, b.innings, b.over_no, b.ball_no, b.batter, b.bowler,
        b.runs_bat, b.extras, b.extra_type, b.wicket]
    );
    await client.query(
      'update matches set cycle = $2, innings = $3, over_no = $4, last_seq = $5 where id = $1',
      [matchId, b.cycle, b.innings, b.over_no, b.seq]
    );
    // Score predictions in the same transaction as the ball that ends the over.
    const balls = b.cycle === match.cycle ? [...history, b] : [b];
    const done = finishedOver(balls);
    if (done) {
      const actual = bucketFor(done.runs);
      for (const guess of BUCKETS) {
        await client.query(
          `update predictions set points = $6
           where match_id = $1 and cycle = $2 and innings = $3 and over_no = $4 and bucket = $5`,
          [matchId, done.cycle, done.innings, done.over, guess, pointsFor(guess, actual)]
        );
      }
    }
    await client.query('commit');

    cache = { matchId, lastSeq: b.seq, balls };
    publish(matchId, b);
    queueCommentary(matchId, b);
    summarise(matchId, balls).catch((err) => console.error('Summary:', err.message));
    return b;
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export function startSimulator(onBall: (ball: Ball) => void) {
  const tick = async () => {
    const started = Date.now();
    try {
      if (fansWatching('demo') || Date.now() - lastVisit < 600_000) onBall(await bowl());
    } catch (err) {
      console.error('Simulator error:', (err as Error).message);
    }
    // Schedule after finishing, so two ticks never overlap.
    setTimeout(tick, Math.max(0, INTERVAL_MS - (Date.now() - started)));
  };
  void tick();
}

function fansWatching(_matchId: string): boolean {
  // Treat recent activity as a signal that someone is currently following the match.
  return Date.now() - lastVisit < 600_000;
}
