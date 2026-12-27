import { describe, expect, it } from 'vitest';
import { usesOnlyFacts } from '../src/summary.js';

describe('innings summary', () => {
  it('rejects invented numbers', () => {
    const facts = 'Mumbai scored 150/6.';
    expect(usesOnlyFacts('Mumbai made 150 and lost 6 wickets.', facts)).toBe(true);
    expect(usesOnlyFacts('Mumbai made 175.', facts)).toBe(false);
    expect(usesOnlyFacts('A fifty lit up the innings.', facts)).toBe(false);
  });
});