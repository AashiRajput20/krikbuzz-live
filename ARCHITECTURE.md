# Krikbuzz Live: Architecture

## Overview
A React app and an Express server in one repository. PostgreSQL is the only source of truth for match data. Redis and Gemini are optional.

```mermaid
flowchart TD
  subgraph Browser
    UI[React app]
    SW[Service worker]
  end
  subgraph Server[Express on Vercel]
    REST[REST API]
    BallHub[Ball WebSocket hub]
    ChatHub[Chat WebSocket hub]
    Sim[Simulator]
  end
  DB[(Neon PostgreSQL)]
  Redis[(Redis, optional)]
  Gemini[Gemini, optional]
  Push[Browser push services]

  UI -->|HTTP| REST
  UI <-->|/ws| BallHub
  UI <-->|/ws/chat| ChatHub
  Sim --> DB
  REST --> DB
  BallHub --> DB
  ChatHub --> DB
  ChatHub <-.-> Redis
  BallHub <-.-> Redis
  REST -.-> Gemini
  Sim -.-> Push
  Push -.-> SW
```

## Folders
| Path | Contents |
|---|---|
| client/src | Screens, live feed, offline scorecard |
| client/public | Manifest, icon, service worker |
| server/src | API, authentication, predictions, Ask, admin, push |
| server/src/cricket | Scoring rules |
| server/src/simulator | Delivery generation and saving |
| server/src/realtime | Ball WebSocket hub |
| server/src/chat | Chat, moderation, rate limit |
| server/prisma | Schema and migrations |
| shared/src | Shared types |
| api | Vercel entry point |
| load | k6 load test |

## How a ball reaches a fan
```mermaid
sequenceDiagram
  participant S as Simulator
  participant D as PostgreSQL
  participant H as Ball hub
  participant F as Fan
  F->>H: connect with since=seq
  H->>D: balls after seq
  H->>F: missed balls, then "ready"
  S->>D: transaction: lock match, check rules, save ball
  H->>D: poll every 500 ms or on wake-up
  H->>F: new balls in order
```

- Each match has an increasing `seq`. The match row is locked while a ball is saved, so numbers cannot repeat.
- Replay and live delivery use the same per-client cursor, so there is no switch-over gap.
- Slow clients are skipped until their buffer drains. Dead connections are removed by ping/pong.
- The browser reconnects with its last `seq` and ignores repeats.
- Scores are calculated from ball history rather than stored as totals.

## Data model
| Table | Purpose |
|---|---|
| User | Login and role (FAN or ADMIN) |
| Team, Player | Fictional squads |
| Match, Innings, Ball | Match history |
| Commentary | One line per ball |
| Prediction | One pick per user per over |
| ChatMessage | Chat history |
| PushSubscription | One row per device |
| Notification | Stops repeat wicket alerts |

## Key decisions
- **Predictions:** picks take the same lock as ball saving. Points are written in the same transaction as the over's last ball.
- **Chat:** length check, rate limit, word filter, then Gemini if configured. A blocked message is never saved. If Gemini is configured but fails, the message is held.
- **Ask the Match:** answers are calculated from the database. Gemini only identifies the type of question.
- **Security:** bcrypt passwords, 2-hour JWTs, and roles read from the database on each request.
- **Offline:** the service worker caches the app, and the last scorecard is shown marked as not live.

## Running modes
| | Local | Vercel |
|---|---|---|
| Server | Node on port 4000 | Function in `syd1`, near the database |
| Simulator | `npm run simulate` | Runs inside the server while someone is watching |
| Connections | Stay open | Close after 300 seconds, then reconnect |

The database drops unfinished transactions after 10 seconds, so a paused server cannot hold the match lock for long. This is a database setting, not part of the migrations. For a new database, run:

```sql
ALTER DATABASE neondb SET idle_in_transaction_session_timeout = '10s';
ALTER DATABASE neondb SET lock_timeout = '5s';
```

## Limits
- On Vercel, the match pauses when nobody is watching.
- Without Redis, chat messages may not reach fans on other server instances.
- Login and Ask rate limits are counted per server instance.
- The load test passed at 500 clients and failed the 1-second target at 5,000. See PERFORMANCE.md.