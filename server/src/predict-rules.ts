import { MAX_OVERS, inningsOver, isLegal, totals, type Ball } from './engine.js';

export const BUCKETS = ['0-5', '6-10', '11+'] as const;
export type Bucket = (typeof BUCKETS)[number];

export const bucketFor = (runs: number): Bucket => (runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+');

// 10 for the right bucket, 3 for a neighbouring one.
export function pointsFor(guess: Bucket, actual: Bucket) {
  const distance = Math.abs(BUCKETS.indexOf(guess) - BUCKETS.indexOf(actual));
  return distance === 0 ? 10 : distance === 1 ? 3 : 0;
}

function inningsState(balls: Ball[]) {
  const last = balls.at(-1)!;
  const current = balls.filter((b) => b.innings === last.innings);
  const target =
    last.innings === 2 ? totals(balls.filter((b) => b.innings === 1)).runs + 1 : null;
  return { last, current, ended: inningsOver(current, target) };
}

// The first over that has not started. balls = current cycle, oldest first.
export function openOver(balls: Ball[], cycle: number) {
  if (!balls.length) return { cycle, innings: 1, over: 1 };
  const { last, ended } = inningsState(balls);
  if (!ended && last.over_no < MAX_OVERS) {
    return { cycle, innings: last.innings, over: last.over_no + 1 };
  }
  return last.innings === 1
    ? { cycle, innings: 2, over: 1 }
    : { cycle: cycle + 1, innings: 1, over: 1 };
}

// If the latest ball ended an over, returns that over's total runs.
export function finishedOver(balls: Ball[]) {
  if (!balls.length) return null;
  const { last, current, ended } = inningsState(balls);
  const sixth = isLegal(last) && totals(current).legalBalls % 6 === 0;
  if (!sixth && !ended) return null;
  const { runs } = totals(current.filter((b) => b.over_no === last.over_no));
  return { cycle: last.cycle, innings: last.innings, over: last.over_no, runs };
}