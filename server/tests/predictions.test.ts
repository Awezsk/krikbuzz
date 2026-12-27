import { describe, expect, it } from 'vitest';
import type { Ball } from '../src/engine.js';
import { bucketFor, finishedOver, openOver, pointsFor } from '../src/predict-rules.js';

const ball = (over: Partial<Ball> = {}): Ball => ({
  seq: 1, cycle: 1, innings: 1, over_no: 1, ball_no: 1, batter: 'A', bowler: 'B',
  runs_bat: 1, extras: 0, extra_type: null, wicket: false, ...over,
});
const many = (n: number, over: Partial<Ball> = {}) => Array.from({ length: n }, () => ball(over));

describe('predictions', () => {
  it('puts runs in the right bucket', () => {
    expect([0, 5, 6, 10, 11].map(bucketFor)).toEqual(['0-5', '0-5', '6-10', '6-10', '11+']);
  });

  it('gives 10, 3 or 0 points', () => {
    expect(pointsFor('0-5', '0-5')).toBe(10);
    expect(pointsFor('6-10', '11+')).toBe(3);
    expect(pointsFor('0-5', '11+')).toBe(0);
  });

  it('closes an over once its first ball is bowled', () => {
    expect(openOver([], 1)).toEqual({ cycle: 1, innings: 1, over: 1 });
    expect(openOver([ball()], 1)).toEqual({ cycle: 1, innings: 1, over: 2 });
  });

  it('moves to the next innings and cycle after the last over', () => {
    expect(openOver([ball({ over_no: 20 })], 1)).toEqual({ cycle: 1, innings: 2, over: 1 });
    expect(openOver([ball({ innings: 2, over_no: 20 })], 1)).toEqual({ cycle: 2, innings: 1, over: 1 });
  });

  it('finishes an over only after six legal balls', () => {
    const wide = ball({ runs_bat: 0, extras: 1, extra_type: 'wide' });
    expect(finishedOver([...many(5), wide])).toBeNull();
    expect(finishedOver([...many(5), wide, ball()])?.runs).toBe(7);
  });
});