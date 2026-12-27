import { describe, expect, it } from 'vitest';
import type { Ball } from '../src/engine.js';
import { matchSummary, scorecard } from '../src/scorecard.js';

const ball = (over: Partial<Ball> = {}): Ball => ({
  seq: 1, cycle: 1, innings: 1, over_no: 1, ball_no: 1, batter: 'A', bowler: 'B',
  runs_bat: 0, extras: 0, extra_type: null, wicket: false, ...over,
});

describe('scorecard', () => {
  it('is all zero before the first ball', () => {
    expect(scorecard([])).toEqual({ runs: 0, wickets: 0, overs: '0.0', runRate: 0 });
  });

  it('counts runs from wides and no-balls but not as balls', () => {
    const card = scorecard([
      ball({ runs_bat: 4 }),
      ball({ extras: 1, extra_type: 'wide' }),
      ball({ runs_bat: 2, extras: 1, extra_type: 'noball' }),
    ]);
    expect(card).toEqual({ runs: 8, wickets: 0, overs: '0.1', runRate: 48 });
  });

  it('counts wickets and completes an over after six legal balls', () => {
    const balls = [ball({ wicket: true }), ...Array.from({ length: 5 }, () => ball({ runs_bat: 1 }))];
    expect(scorecard(balls)).toEqual({ runs: 5, wickets: 1, overs: '1.0', runRate: 5 });
  });

  it('sets the target in the second innings', () => {
    const summary = matchSummary([ball({ runs_bat: 6 }), ball({ innings: 2, runs_bat: 1 })]);
    expect(summary.target).toBe(7);
    expect(summary.innings.map((i) => i.runs)).toEqual([6, 1]);
  });
});