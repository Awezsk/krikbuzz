import { describe, expect, it } from 'vitest';
import { allowMessage, hasBlockedWord } from '../src/chat-rules.js';

describe('chat rules', () => {
  it('blocks abuse in any case, but not words that only contain it', () => {
    expect(hasBlockedWord('You CHUTIYA!')).toBe(true);
    expect(hasBlockedWord('What a brandishing shot')).toBe(false);
  });

  it('allows 5 messages per 10 seconds', () => {
    const first = [0, 1, 2, 3, 4, 5].map((i) => allowMessage(1, 1000 + i));
    expect(first).toEqual([true, true, true, true, true, false]);
    expect(allowMessage(1, 11_100)).toBe(true);
    expect(allowMessage(2, 1000)).toBe(true);
  });
});