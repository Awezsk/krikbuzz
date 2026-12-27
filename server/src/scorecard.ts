import { TEAMS, totals, type Ball } from './engine.js';

export function scorecard(balls: Ball[]) {
  const { runs, wickets, legalBalls } = totals(balls);
  return {
    runs,
    wickets,
    overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
    runRate: legalBalls ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0,
  };
}

// balls = every ball of the current cycle, oldest first.
export function matchSummary(balls: Ball[]) {
  const current = balls.at(-1)?.innings ?? 1;
  const innings = [1, 2].slice(0, current).map((n) => ({
    innings: n,
    team: TEAMS[n - 1]!.name,
    ...scorecard(balls.filter((b) => b.innings === n)),
  }));
  return {
    currentInnings: current,
    target: current === 2 ? innings[0]!.runs + 1 : null,
    innings,
  };
}