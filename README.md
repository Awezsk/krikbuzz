# Krikbuzz Live
A real-time cricket match centre with AI.
Live: https://krikbuzz-5a4i.onrender.com

## Test logins
| Role | Email | Password |
|---|---|---|
| Fan | fan@krikbuzz.test | Awez1211# |
| Admin | admin@krikbuzz.test | Pass@1211 |

## Setup
Needs Node 22 and Postgres.
1. `cd server && npm install`
2. Copy `.env.example` to `.env` and fill it in
3. `npx tsx scripts/setup-db.ts`
4. `npm run dev`
5. In a second terminal: `cd web && npm install && npm run dev`

Tests: `npm test` in `server`.

## Feature status
| Feature | Status |
|---|---|
| M1 to M7 (mandatory) | Done |
| G1 Redis scaling | Added (set REDIS_URL; extra instances use SIMULATOR=off). Live link runs one instance |
| G2 Innings summary | Done |
| Offline PWA scorecard | Done |
| Voice "Ask the match" | Done |
| Push notifications | Not done |

The simulator pauses after 10 idle minutes to save database hours, and resumes when someone visits.

## AI usage log
| Used | For |
|---|---|
| Claude (development) | Build plan, most of the code and tests, debugging help, docs |
| Me | Setup, running and checking on my machine, deployment |
| Groq `openai/gpt-oss-20b` (in the app) | Commentary, chat moderation, question classification, innings summary |

See ARCHITECTURE.md for the design.
