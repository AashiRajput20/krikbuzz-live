# Krikbuzz Live

A real-time cricket match centre with live scores, ball-by-ball commentary, predictions, fan chat and Ask the Match. It runs a simulated match with fictional players.

## Stack
React, TypeScript, Vite, Tailwind, Express, WebSockets, PostgreSQL (Neon), Prisma, Redis (optional), Gemini (optional), Vitest.

## Architecture
```mermaid
flowchart LR
  Browser -->|HTTP and WebSocket| API[Express API]
  API --> DB[(PostgreSQL)]
  Sim[Simulator] --> DB
  API <-.->|notifications| Redis[(Redis)]
  Sim -.-> Redis
  API -.->|moderation and intent| Gemini
```

## Run locally
1. Install Node.js 22.12 or newer.
2. Copy `.env.example` to `.env` and fill it in.
3. Run:

```bash
npm install
npm run db:migrate -w server
npm run db:seed -w server
npm run dev
npm run simulate    # in a second terminal
```
Open http://localhost:5173

Make an admin: `npm run make-admin -w server -- you@example.com`

## Environment variables
| Name | Required | Purpose |
|---|---|---|
| DATABASE_URL | Yes | PostgreSQL connection |
| JWT_SECRET | Yes | 32 characters or more |
| REDIS_URL | No | Shares chat and limits between instances |
| GEMINI_API_KEY | No | AI moderation and question matching |
| GEMINI_MODEL | No | Defaults to gemini-3.5-flash-lite |
| SIM_SEED | No | Repeatable simulator |

## API
| Method and path | Access |
|---|---|
| GET /api/health | Public |
| POST /api/auth/signup, /api/auth/login | Public |
| GET /api/auth/me | Logged in |
| GET /api/matches | Public |
| GET /api/matches/:id/balls?since=seq | Public |
| GET, POST /api/matches/:id/predictions | Logged in |
| GET /api/matches/:id/leaderboard | Public |
| POST /api/matches/:id/chat | Logged in |
| POST /api/matches/:id/ask | Public |
| POST /api/matches/:id/simulate | Admin |
| GET /api/admin/check | Admin |

Send the token as `Authorization: Bearer <token>`. It lasts 2 hours.

Request bodies:
- signup: `{ email, password, displayName }`
- login: `{ email, password }`
- prediction: `{ inningsNumber, overNumber, bucket }` where bucket is `0-5`, `6-10` or `11+`
- chat: `{ text }`
- ask: `{ question }`

Limits: chat 5 per 10 seconds, ask 10 per minute, predictions 30 per minute, signup and login 20 per 15 minutes combined.

## WebSocket protocol
**Balls:** `/ws?matchId=demo&since=<seq>`
- Sends `{ type: "ball", seq, matchId, ...ball }` in sequence order.
- Without `since`, it starts at the current innings.
- `{ type: "ready" }` means catch-up is finished.
- Reconnect with the last `seq` you received, and ignore repeats.
- Close codes: 4000 bad `since`, 4004 unknown match.

**Chat:** `/ws/chat?matchId=demo`
- Sends `{ type: "history", messages }`, then `{ type: "message", message }`.
- Remove repeats by message `id`.

## Tests
`npm test` runs the unit, API and WebSocket tests. Database tests run only when `TEST_DATABASE_URL` points to a seeded throwaway database, because they delete match data.

## Deploy to Vercel
Import the GitHub repository, set `DATABASE_URL` (pooled) and `JWT_SECRET`, then deploy. Run migrations and the seed from your computer first. On Vercel the match advances only while someone is watching.

## Performance
No load test has been run. An automated test delivered balls to 50 local WebSocket clients within one second, without a database. No larger capacity is claimed.

## Known limitations
- Not built: offline/PWA support, push notifications, admin controls (the dashboard is a layout only), load testing.
- Commentary uses fixed sentences, not AI. There are no innings summaries.
- Without `GEMINI_API_KEY`, chat moderation is only a basic word filter.
- Predictions stay "Waiting" if an innings ends partway through the over.
- The login token is stored in the browser, where a script injection could read it.
- Login limits are counted per server instance.
- `npm install` reported 4 high severity warnings, not yet reviewed.
- No browser tests or lint setup are included in the repository.
- Local development and the live site share one database if they use the same `DATABASE_URL`.