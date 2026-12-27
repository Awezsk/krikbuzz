import { Router } from 'express';
import { pool } from './db.js';
import { inningsOver, TEAMS, totals, type Ball } from './engine.js';
import { askLlm } from './llm.js';

const conceded = (b: Ball) => b.runs_bat + b.extras;

function group(balls: Ball[], key: (b: Ball) => string) {
  const groups = new Map<string, Ball[]>();
  for (const b of balls) groups.set(key(b), [...(groups.get(key(b)) ?? []), b]);
  return [...groups];
}

// balls = current cycle. Returns null unless the latest ball ended an innings.
export function factsOf(balls: Ball[]) {
  const last = balls.at(-1);
  if (!last) return null;
  const own = balls.filter((b) => b.innings === last.innings);
  const first = totals(balls.filter((b) => b.innings === 1)).runs;
  if (!inningsOver(own, last.innings === 2 ? first + 1 : null)) return null;

  const { runs, wickets } = totals(own);
  const team = TEAMS[last.innings - 1]!.name;
  let headline = `${team} scored ${runs}/${wickets}.`;
  if (last.innings === 2) {
    headline += runs > first ? ` ${team} won the chase.`
      : runs === first ? ' The match is tied.'
      : ` ${TEAMS[0]!.name} won by ${first - runs} runs.`;
  }

  const bat = group(own, (b) => b.batter)
    .map(([name, list]) => ({
      name,
      runs: list.reduce((s, b) => s + b.runs_bat, 0),
      faced: list.filter((b) => b.extra_type !== 'wide').length,
    }))
    .sort((a, b) => b.runs - a.runs)[0]!;

  const bowl = group(own, (b) => b.bowler)
    .map(([name, list]) => ({
      name,
      wickets: list.filter((b) => b.wicket).length,
      runs: list.reduce((s, b) => s + conceded(b), 0),
    }))
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0]!;

  const over = group(own, (b) => String(b.over_no))
    .map(([no, list]) => ({ no, runs: list.reduce((s, b) => s + conceded(b), 0) }))
    .sort((a, b) => b.runs - a.runs)[0]!;

  return {
    cycle: last.cycle,
    innings: last.innings,
    headline,
    highlights: [
      `Top scorer: ${bat.name}, ${bat.runs} runs off ${bat.faced} balls.`,
      `Best bowler: ${bowl.name}, ${bowl.wickets} wickets for ${bowl.runs} runs.`,
      `Biggest over: over ${over.no}, ${over.runs} runs.`,
    ],
  };
}

// Rejects any number that is not in the facts.
export function usesOnlyFacts(text: string, facts: string) {
  const known = new Set(facts.match(/\d+/g));
  if (/\b(two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|hundred|century)\b/i.test(text)) {
    return false;
  }
  return (text.match(/\d+/g) ?? []).every((n) => known.has(n));
}

const PROMPT = `Write a cricket innings summary in at most 2 short sentences.
Use only the facts given. Write numbers as digits. Do not add any other names, numbers or events.`;

export async function summarise(matchId: string, balls: Ball[]) {
  const data = factsOf(balls);
  if (!data) return;
  const facts = [data.headline, ...data.highlights].join(' ');

  let summary = data.headline;
  try {
    const text = await askLlm(PROMPT, facts, 10_000);
    if (usesOnlyFacts(text, facts)) summary = text;
  } catch (err) {
    console.error('Summary:', (err as Error).message);
  }

  await pool.query(
    `insert into innings_summaries (match_id, cycle, innings, summary, highlights)
     values ($1, $2, $3, $4, $5) on conflict do nothing`,
    [matchId, data.cycle, data.innings, summary, JSON.stringify(data.highlights)]
  );
}

export const summaryRouter = Router();

summaryRouter.get('/:id/summary', async (req, res) => {
  const { rows } = await pool.query(
    `select innings, summary, highlights from innings_summaries
     where match_id = $1 order by cycle desc, innings desc limit 1`,
    [req.params.id]
  );
  res.json({ summary: rows[0] ?? null });
});