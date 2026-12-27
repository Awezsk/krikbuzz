import { describe, expect, it } from 'vitest';
import { answer, matchQuestion, REFUSAL } from '../src/ask-rules.js';
import type { Ball } from '../src/engine.js';

const ball = (over: Partial<Ball> = {}): Ball => ({
  seq: 1, cycle: 1, innings: 1, over_no: 1, ball_no: 1, batter: 'A. Sharma', bowler: 'E. Varma',
  runs_bat: 0, extras: 0, extra_type: null, wicket: false, ...over,
});
const balls = [ball({ runs_bat: 4 }), ball({ runs_bat: 6, batter: 'R. Iyer' }), ball({ wicket: true })];
const ask = (q: string) => answer(matchQuestion(q) ?? { intent: 'unsupported' }, balls);

describe('ask the match', () => {
  it('counts answers from the balls', () => {
    expect(ask('Who is the top scorer?')).toBe('R. Iyer: top score with 6 runs.');
    expect(ask("What's the score?")).toBe('Mumbai Mavericks: 10/1 in 0.3 overs.');
    expect(ask('How many runs has Sharma scored?')).toBe('A. Sharma has scored 4 runs.');
    expect(ask('Who has taken the most wickets?')).toBe('E. Varma: most wickets with 1.');
  });

  it('refuses what the data cannot answer', () => {
    for (const q of ['Who will win?', 'What did Kohli score?', 'Score in the last match?']) {
      expect(ask(q)).toBe(REFUSAL);
    }
  });

  it('refuses everything before the first ball', () => {
    expect(answer({ intent: 'score' }, [])).toBe(REFUSAL);
  });
});