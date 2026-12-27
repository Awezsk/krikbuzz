create table if not exists users (
  id serial primary key,
  email text unique not null,
  password_hash text not null,
  name text not null,
  role text not null default 'fan' check (role in ('fan','admin')),
  created_at timestamptz not null default now()
);

create table if not exists matches (
  id text primary key,
  cycle int not null default 1,
  innings int not null default 1,
  over_no int not null default 1,
  last_seq int not null default 0
);

create table if not exists balls (
  match_id text not null references matches(id),
  seq int not null,
  cycle int not null,
  innings int not null,
  over_no int not null,
  ball_no int not null,
  batter text not null,
  bowler text not null,
  runs_bat int not null default 0,
  extras int not null default 0,
  extra_type text,
  wicket boolean not null default false,
  commentary text,
  created_at timestamptz not null default now(),
  primary key (match_id, seq)
);

create table if not exists predictions (
  match_id text not null references matches(id),
  cycle int not null,
  innings int not null,
  over_no int not null,
  user_id int not null references users(id),
  bucket text not null check (bucket in ('0-5','6-10','11+')),
  points int,
  created_at timestamptz not null default now(),
  primary key (match_id, cycle, innings, over_no, user_id)
);

create table if not exists chat_messages (
  id serial primary key,
  match_id text not null references matches(id),
  user_id int not null references users(id),
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists chat_by_match on chat_messages (match_id, created_at);

insert into matches (id) values ('demo') on conflict (id) do nothing;

create table if not exists innings_summaries (
  match_id text not null references matches(id),
  cycle int not null,
  innings int not null,
  summary text not null,
  highlights jsonb not null,
  primary key (match_id, cycle, innings)
);