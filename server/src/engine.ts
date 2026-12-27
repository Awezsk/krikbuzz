// Pure match logic: no database and no timers, so it is easy to test.
export const TEAMS = [
  {
    name: 'Mumbai Mavericks',
    players: ['A. Sharma', 'R. Iyer', 'K. Nair', 'S. Patil', 'V. Rao', 'M. Khan',
      'D. Joshi', 'P. Singh', 'N. Das', 'T. Shaikh', 'H. Gill'],
  },
  {
    name: 'Chennai Chargers',
    players: ['B. Menon', 'G. Reddy', 'J. Kumar', 'L. Thomas', 'C. Pillai', 'F. Ali',
      'E. Varma', 'O. Bose', 'U. Mehta', 'Y. Yadav', 'Z. Ansari'],
  },
];

export const MAX_OVERS = 20;

export type Ball = {
  seq: number;
  cycle: number;
  innings: number;
  over_no: number;
  ball_no: number;
  batter: string;
  bowler: string;
  runs_bat: number;
  extras: number;
  extra_type: 'wide' | 'noball' | null;
  wicket: boolean;
};

export const isLegal = (b: Ball) => b.extra_type === null;

export function totals(balls: Ball[]) {
  return {
    runs: balls.reduce((sum, b) => sum + b.runs_bat + b.extras, 0),
    wickets: balls.filter((b) => b.wicket).length,
    legalBalls: balls.filter(isLegal).length,
  };
}

export function inningsOver(balls: Ball[], target: number | null) {
  const t = totals(balls);
  return t.wickets >= 10 || t.legalBalls >= MAX_OVERS * 6 || (target !== null && t.runs >= target);
}

// Replays the innings to find who faces the next ball.
function striker(balls: Ball[], order: string[]) {
  let on = 0;
  let off = 1;
  let next = 2;
  let legal = 0;
  for (const b of balls) {
    if (b.wicket) on = next++;
    const ran = b.runs_bat + (b.extra_type ? b.extras - 1 : 0);
    if (ran % 2 === 1) [on, off] = [off, on];
    if (isLegal(b) && ++legal % 6 === 0) [on, off] = [off, on];
  }
  return order[on]!;
}

function outcome(random: () => number) {
  const r = random() * 100;
  const make = (runs_bat: number, extras = 0, extra_type: Ball['extra_type'] = null, wicket = false) =>
    ({ runs_bat, extras, extra_type, wicket });

  if (r < 34) return make(0);
  if (r < 66) return make(1);
  if (r < 74) return make(2);
  if (r < 75) return make(3);
  if (r < 85) return make(4);
  if (r < 90) return make(6);
  if (r < 95) return make(0, 0, null, true);
  if (r < 98) return make(0, 1, 'wide');
  return make(Math.floor(random() * 3), 1, 'noball');
}

// history = every ball of the current cycle, oldest first.
export function nextBall(history: Ball[], cycle: number, lastSeq: number, random = Math.random): Ball {
  let innings = history.at(-1)?.innings ?? 1;
  const first = history.filter((b) => b.innings === 1);
  const target = () => totals(history.filter((b) => b.innings === 1)).runs + 1;
  let balls = history.filter((b) => b.innings === innings);

  if (innings === 1 && inningsOver(first, null)) {
    innings = 2;
    balls = [];
  } else if (innings === 2 && inningsOver(balls, target())) {
    cycle += 1;
    innings = 1;
    balls = [];
  }

  const batting = TEAMS[innings - 1]!;
  const bowling = TEAMS[innings === 1 ? 1 : 0]!;
  const { legalBalls } = totals(balls);
  const over_no = Math.floor(legalBalls / 6) + 1;

  return {
    seq: lastSeq + 1,
    cycle,
    innings,
    over_no,
    ball_no: (legalBalls % 6) + 1,
    batter: striker(balls, batting.players),
    bowler: bowling.players[6 + ((over_no - 1) % 5)]!,
    ...outcome(random),
  };
}