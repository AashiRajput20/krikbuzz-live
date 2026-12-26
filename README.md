# Krikbuzz Live

A real-time cricket match centre that runs a simulated match with fictional players.

**Live site:** https://your-app.vercel.app

## Features
- Live scoreboard and ball-by-ball feed over WebSockets, with replay after reconnecting
- Automatic match simulator
- Predictions and leaderboard
- Fan chat with moderation and rate limiting
- Ask the Match, answered from the database
- Signup, login and fan/admin roles
- Admin dashboard: start, stop, bowl one ball and view match numbers
- Installable app with an offline scorecard
- Wicket push notifications

## Stack
React, TypeScript, Vite, Tailwind, Express, WebSockets, PostgreSQL (Neon), Prisma, Vitest, k6. Redis, Gemini and Web Push are optional.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design and [PERFORMANCE.md](PERFORMANCE.md) for load test results.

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

To make an admin, sign up first, then run:

```bash
npm run make-admin -w server -- you@example.com
```

## Environment variables
| Name | Required | Purpose |
|---|---|---|
| DATABASE_URL | Yes | PostgreSQL connection |
| JWT_SECRET | Yes | 32 characters or more |
| REDIS_URL | No | Shares chat and chat limits between instances |
| GEMINI_API_KEY | No | AI moderation and question matching |
| GEMINI_MODEL | No | Defaults to gemini-3.5-flash-lite |
| VAPID_PUBLIC_KEY | No | Push notifications |
| VAPID_PRIVATE_KEY | No | Push notifications |
| VAPID_SUBJECT | No | `mailto:` address for push |
| SIM_SEED | No | Repeatable simulator |

Create push keys with `npx web-push generate-vapid-keys`. In Vercel, enter values without quotes.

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
| GET /api/admin/check, /api/admin/stats | Admin |
| POST /api/admin/simulator | Admin |
| GET /api/push/key | Public |
| POST /api/push/subscribe, /api/push/unsubscribe | Logged in |

Send the token as `Authorization: Bearer <token>`. It lasts 2 hours.

Request bodies:
- signup: `{ email, password, displayName }`
- login: `{ email, password }`
- prediction: `{ inningsNumber, overNumber, bucket }` where bucket is `0-5`, `6-10` or `11+`
- chat: `{ text }` (blocked messages return 422)
- ask: `{ question }`
- simulator: `{ running }`

## WebSocket protocol
**Balls:** `/ws?matchId=demo&since=<seq>`
- Sends `{ type: "ball", seq, matchId, ...ball }` in sequence order.
- Without `since`, it starts at the current innings.
- `{ type: "ready" }` means catch-up is finished.
- Reconnect with the last `seq` received, and ignore repeats.

**Chat:** `/ws/chat?matchId=demo`
- Sends `{ type: "history", messages }`, then `{ type: "message", message }`.

## Tests
```bash
npm test
npm run build
```
Database tests run only when `TEST_DATABASE_URL` points to a seeded throwaway database, because they delete match data.

## Deploy to Vercel
1. Run the migrations and seed from your computer.
2. Import the GitHub repository into Vercel.
3. Add the environment variables, using Neon's pooled connection string.
4. Set `regions` in `vercel.json` to the region nearest your database.
5. Set the database timeouts described in ARCHITECTURE.md.
6. Deploy.

## Known limitations
- On Vercel, the match advances only while someone is watching.
- The load test passed at 500 clients and failed at 5,000. 100,000 is not demonstrated.
- Commentary uses fixed sentences, not AI. There are no innings summaries.
- Without `GEMINI_API_KEY`, chat moderation is only a basic word filter.
- The admin dashboard manages one match and does not list blocked messages.
- Real push notification delivery has not been verified.
- Predictions stay "Waiting" if an innings ends partway through the over.
- The login token is stored in the browser, where a script injection could read it.
- Login and Ask limits are counted per server instance.
- No browser tests or lint setup are included in the repository.
- `npm install` reported 4 high severity warnings, not yet reviewed.
- Local and live apps share data if they use the same `DATABASE_URL`.