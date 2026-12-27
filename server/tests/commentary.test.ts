import { describe, expect, it } from 'vitest';
import { isGrounded, parseLines, templateLine } from '../src/commentary-rules.js';
import type { Ball } from '../src/engine.js';

const dot: Ball = {
  seq: 1, cycle: 1, innings: 1, over_no: 1, ball_no: 1, batter: 'A. Sharma', bowler: 'E. Varma',
  runs_bat: 0, extras: 0, extra_type: null, wicket: false,
};

describe('commentary', () => {
  it('accepts a line that sticks to the ball', () => {
    expect(isGrounded('Tight from E. Varma, A. Sharma cannot get it away.', dot)).toBe(true);
    expect(isGrounded(templateLine(dot), dot)).toBe(true);
  });

  it('rejects invented facts', () => {
    for (const line of ['That brings up his fifty!', 'He has 34 now.', 'FOUR more!', 'He is out!']) {
      expect(isGrounded(line, dot)).toBe(false);
    }
  });

  it('reads the reply even with text around the JSON', () => {
    expect(parseLines('Sure: {"lines":[{"id":7,"text":" Nice. "}]}').get(7)).toBe('Nice.');
  });
});