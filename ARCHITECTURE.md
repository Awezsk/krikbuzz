# Architecture

```mermaid
flowchart LR
  UI[React app] -->|REST| API[Express API]
  SIM[Simulator, every 2.5 s] --> DB[(Postgres)]
  SIM --> HUB[WebSocket hub]
  HUB -->|balls, chat, commentary| UI
  API --> DB
  API --> LLM[Groq]
  SIM --> LLM
```

## Data model
| Table | Holds | Key rule |
|---|---|---|
| users | email, password hash, role | unique email |
| matches | cycle, innings, over, last_seq | row lock for ordering |
| balls | every delivery, commentary | unique (match_id, seq) |
| predictions | bucket, points | one per user per over |
| chat_messages | accepted messages | |
| innings_summaries | summary, highlights | one per innings |

## Trade-offs
- One server: simple, but limits scale. Next step is Redis pub/sub.
- Commentary is batched to fit a free AI plan, so lines arrive late.
- Rate limits are in memory and reset on restart.
- Moderation falls back to a word list if the AI is down.
- The commentary fact check is word-based and can miss things.
