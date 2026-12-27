import { describe, expect, it } from 'vitest';
import { isLegal, nextBall, totals, type Ball } from '../src/engine.js';

function play(count: number) {
  let history: Ball[] = [];
  const all: Ball[] = [];
  let cycle = 1;
  for (let i = 0; i < count; i++) {
    const ball = nextBall(history, cycle, i);
    if (ball.cycle !== cycle) history = [];
    cycle = ball.cycle;
    history.push(ball);
    all.push(ball);
  }
  return all;
}

const innings = (all: Ball[], cycle: number, n: number) =>
  all.filter((b) => b.cycle === cycle && b.innings === n);

describe('simulator engine', () => {
  const all = play(3000);

  it('numbers balls with no gaps', () => {
    all.forEach((b, i) => expect(b.seq).toBe(i + 1));
  });

  it('never exceeds 20 overs or 10 wickets', () => {
    for (let c = 1; c <= all.at(-1)!.cycle; c++) {
      for (const n of [1, 2]) {
        const t = totals(innings(all, c, n));
        expect(t.legalBalls).toBeLessThanOrEqual(120);
        expect(t.wickets).toBeLessThanOrEqual(10);
      }
    }
  });

  it('keeps the over going after a wide or no-ball', () => {
    all.forEach((b, i) => {
      const next = all[i + 1];
      if (!isLegal(b) && next && next.innings === b.innings && next.cycle === b.cycle) {
        expect([next.over_no, next.ball_no]).toEqual([b.over_no, b.ball_no]);
      }
    });
  });

  it('restarts with a new cycle', () => {
    expect(all.at(-1)!.cycle).toBeGreaterThan(1);
  });
});