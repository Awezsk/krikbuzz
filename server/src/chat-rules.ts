// A first filter for obvious abuse in English and Hinglish. Add words as you find them.
const BLOCKED = ['fuck', 'fucking', 'motherfucker', 'bitch', 'bastard', 'asshole',
  'chutiya', 'chutiye', 'madarchod', 'bhenchod', 'behenchod', 'bhosdike', 'bsdk', 'gandu', 'randi'];

export function hasBlockedWord(text: string) {
  const words = text.toLowerCase().split(/[^\p{L}]+/u);
  return words.some((word) => BLOCKED.includes(word));
}

const LIMIT = 5;
const WINDOW_MS = 10_000;
const sent = new Map<number, number[]>(); // userId -> times of recent messages

export function allowMessage(userId: number, now = Date.now()) {
  const recent = (sent.get(userId) ?? []).filter((time) => now - time < WINDOW_MS);
  const allowed = recent.length < LIMIT;
  if (allowed) recent.push(now);
  sent.set(userId, recent);
  return allowed;
}