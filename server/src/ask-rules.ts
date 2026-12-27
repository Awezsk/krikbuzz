import { TEAMS, type Ball } from './engine.js';
import { scorecard } from './scorecard.js';

export const INTENTS = ['top_scorer', 'top_wicket_taker', 'score', 'run_rate', 'target',
  'player_runs', 'player_wickets', 'unsupported'] as const;
export type Query = { intent: (typeof INTENTS)[number]; team?: string | null; player?: string | null };

export const REFUSAL = "I can't answer that from this match's data.";

const PLAYERS = TEAMS.flatMap((t) => t.players);
const surname = (player: string) => player.split(' ').at(-1)!.toLowerCase();

// Common questions, matched in full so that nothing extra is silently ignored.
const PATTERNS: [Query['intent'], RegExp][] = [
  ['top_scorer', /^(who is )?(top|highest) (run )?(scorer|getter)( for TEAM)?$|^who (has )?(scored|made) most runs( for TEAM)?$/],
  ['top_wicket_taker', /^(who is )?(top|highest|leading|best) (wicket taker|bowler)( for TEAM)?$|^who (has )?(taken )?most wickets( for TEAM)?$/],
  ['score', /^(what is )?(TEAM )?(score|total)( of TEAM)?$|^how many runs (has|have|did) TEAM (scored?|made|make)$/],
  ['run_rate', /^(what is )?(TEAM )?run rate( of TEAM)?$/],
  ['target', /^(what is )?target$|^how many runs (are )?(needed|required)( to win)?$/],
  ['player_runs', /^how many runs (has|did) PLAYER (scored?|made|make)$|^(what is )?PLAYER (score|runs)$/],
  ['player_wickets', /^how many wickets (has|did) PLAYER (taken|take|got|get)$|^PLAYER wickets$/],
];

// Returns null if the question is not one of the common forms.
export function matchQuestion(question: string): Query | null {
  let text = question.toLowerCase().replace(/[’]/g, "'")
    .replace(/\b(what|who)'s\b/g, '$1 is').replace(/'s\b/g, '')
    .replace(/[^a-z0-9 ]/g, ' ');
  let team: string | null = null;
  let player: string | null = null;

  for (const name of PLAYERS) {
    const [initial] = name.toLowerCase();
    const found = new RegExp(`\\b(${initial} +)?${surname(name)}\\b`);
    if (found.test(text)) {
      player = name;
      text = text.replace(found, 'PLAYER');
      break;
    }
  }
  for (const { name } of TEAMS) {
    const [city, nick] = name.toLowerCase().split(' ');
    const found = new RegExp(`\\b(${city} ${nick}|${city}|${nick})\\b`);
    if (found.test(text)) {
      team = name;
      text = text.replace(found, 'TEAM');
      break;
    }
  }
  text = text.replace(/\b(the|current|currently|now|right now|so far|today|in this match)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();

  const hit = PATTERNS.find(([, pattern]) => pattern.test(text));
  return hit ? { intent: hit[0], team, player } : null;
}

function leaders(balls: Ball[], who: (b: Ball) => string, value: (b: Ball) => number) {
  const totals = new Map<string, number>();
  for (const b of balls) totals.set(who(b), (totals.get(who(b)) ?? 0) + value(b));
  const best = Math.max(0, ...totals.values());
  return { best, names: [...totals].filter(([, v]) => v === best && best > 0).map(([n]) => n) };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// balls = current cycle. Every number in the answer is counted here.
export function answer({ intent, team, player }: Query, balls: Ball[]): string {
  if (intent === 'unsupported' || !balls.length) return REFUSAL;

  // team means the team batting, except for bowling questions.
  const innings = TEAMS.findIndex((t) => t.name === team) + 1;
  const bowlingQuestion = intent === 'top_wicket_taker';
  const scope = !innings ? balls
    : balls.filter((b) => b.innings === (bowlingQuestion ? 3 - innings : innings));

  if (intent === 'top_scorer') {
    const top = leaders(scope, (b) => b.batter, (b) => b.runs_bat);
    if (!top.best) return 'No runs have been scored off the bat yet.';
    return `${top.names.join(' and ')}: top score with ${plural(top.best, 'run')}.`;
  }
  if (intent === 'top_wicket_taker') {
    const top = leaders(scope, (b) => b.bowler, (b) => Number(b.wicket));
    if (!top.best) return 'No wickets have fallen yet.';
    return `${top.names.join(' and ')}: most wickets with ${top.best}.`;
  }
  if (intent === 'player_runs' || intent === 'player_wickets') {
    if (!player || !PLAYERS.includes(player)) return REFUSAL;
    if (intent === 'player_runs') {
      const faced = balls.filter((b) => b.batter === player);
      if (!faced.length) return `${player} has not faced a ball yet.`;
      return `${player} has scored ${plural(faced.reduce((s, b) => s + b.runs_bat, 0), 'run')}.`;
    }
    const bowled = balls.filter((b) => b.bowler === player);
    if (!bowled.length) return `${player} has not bowled yet.`;
    return `${player} has taken ${plural(bowled.filter((b) => b.wicket).length, 'wicket')}.`;
  }

  const current = balls.at(-1)!.innings;
  if (intent === 'target') {
    if (current === 1) return 'There is no target yet: the first innings is in progress.';
    const target = scorecard(balls.filter((b) => b.innings === 1)).runs + 1;
    const need = Math.max(0, target - scorecard(balls.filter((b) => b.innings === 2)).runs);
    return `The target is ${target}. ${TEAMS[1]!.name} need ${plural(need, 'more run')}.`;
  }

  const n = innings || current;
  const name = TEAMS[n - 1]!.name;
  if (n > current) return `${name} have not batted yet.`;
  const card = scorecard(balls.filter((b) => b.innings === n));
  return intent === 'run_rate'
    ? `Run rate for ${name}: ${card.runRate}.`
    : `${name}: ${card.runs}/${card.wickets} in ${card.overs} overs.`;
}