import type { Ball } from './engine.js';

const RUN_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];

export function resultOf(b: Ball) {
  if (b.wicket) return 'wicket';
  if (b.extra_type === 'wide') return 'wide';
  const runs = `${RUN_WORDS[b.runs_bat]} run${b.runs_bat === 1 ? '' : 's'} off the bat`;
  return b.extra_type === 'noball' ? `no-ball plus ${runs}` : runs;
}

// Used when the AI is unavailable or its line fails the check.
export function templateLine(b: Ball) {
  if (b.wicket) return `OUT! ${b.bowler} gets the wicket of ${b.batter}.`;
  if (b.extra_type === 'wide') return `Wide from ${b.bowler}.`;
  if (b.extra_type === 'noball') return `No-ball from ${b.bowler}.`;
  if (b.runs_bat === 6) return `SIX! ${b.batter} clears the rope.`;
  if (b.runs_bat === 4) return `FOUR! ${b.batter} finds the boundary.`;
  if (b.runs_bat === 0) return `Dot ball. ${b.bowler} keeps ${b.batter} quiet.`;
  return `${b.batter} takes ${RUN_WORDS[b.runs_bat]} off ${b.bowler}.`;
}

// Rejects lines that claim more than the ball data says.
export function isGrounded(text: string, b: Ball) {
  const line = text.toLowerCase();
  if (!line || line.length > 160) return false;
  // No figures or statistics: the model is only given this one ball.
  if (/\d|fifty|hundred|century|hat.?trick|average|strike rate|partnership/.test(line)) return false;
  // How a batter got out is not in the data.
  if (/\b(bowled him|clean bowled|caught|lbw|stumped|run out)\b/.test(line)) return false;
  if (!b.wicket && /\b(wicket|dismissed|is out|departs)\b|out!/.test(line)) return false;
  if (b.runs_bat !== 6 && /\bsix\b|maximum/.test(line)) return false;
  if (b.runs_bat !== 4 && /\bfour\b|boundary/.test(line)) return false;
  return true;
}

// Reads {"lines":[{"id":1,"text":"..."}]} from the model's reply.
export function parseLines(reply: string) {
  const json = reply.slice(reply.indexOf('{'), reply.lastIndexOf('}') + 1);
  const lines = new Map<number, string>();
  for (const item of JSON.parse(json).lines ?? []) {
    if (typeof item?.text === 'string') lines.set(Number(item.id), item.text.trim());
  }
  return lines;
}