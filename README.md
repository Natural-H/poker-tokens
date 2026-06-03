# Poker Tokens

Chips, turns, and tokens for Texas Hold'em poker nights.

A Next.js 16 / React 19 web app that handles the **chip and turn management** layer of a poker game. Cards are assumed to come from a separate system (this repo exposes card-agnostic hooks — `communityRevealed: 0|3|4|5` — for the card system to plug into).

## Features

- **Create or join rooms** with a 6-character room code
- **Real-time sync** via Server-Sent Events (no WebSocket server, deploys to Vercel)
- **Room isolation** — every room is its own independent state
- **Administrator role** — the creator is admin; can transfer admin to another player mid-game
- **Configurable blinds & starting chips** in the lobby
- **Late join** — players can request to join a game in progress; admin approves them in for the next hand
- **Full betting engine** — preflop → flop → turn → river → showdown with Texas Hold'em no-limit rules
- **Side pots** computed automatically on all-ins
- **Player actions** — check, bet, call, raise, fold, all-in
- **Admin showdown awarding** — at showdown, admin clicks each pot to its winner (works without a card evaluator)
- **Rebuy** — admin can grant custom chip amounts to busted players between hands
- **Disconnect policy** — hand blocks on a disconnected player; admin can force-fold/check/call

## Stack

- Next.js 16 (App Router, Turbopack)
- React 19, TypeScript, Tailwind 4
- Zod (event validation)
- Vitest (engine tests)
- In-memory state (server singleton), per-room mutex
- HMAC-signed player cookies

## Run

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000>, enter a name, and either create a room or join one with a code.

## Test

```bash
pnpm test          # headless
pnpm test:ui       # interactive
pnpm test:watch    # watch mode
```

35 tests covering the betting engine, side pots, dealer rotation, and chip format.

## Build

```bash
pnpm build
pnpm start
```

## Project structure

```
app/
  page.tsx                          Landing
  room/[code]/page.tsx              Room view (server-rendered)
  api/rooms/                        POST create
  api/rooms/[code]/join/            POST join (sets cookie)
  api/rooms/[code]/leave/           POST leave
  api/rooms/[code]/state/           GET SSE stream
  api/rooms/[code]/events/          POST action dispatcher
components/
  LandingForm, RoomView, RoomLobby, GameTable
  StatusBar, PlayerSeat, ActionPanel, BetInput, ChipStack
  AdminControls, RebuyDialog, AwardPotDialog, ConnectionBanner
lib/
  shared/                           types, schemas, chips, constants
  server/                           rooms store, cookie, sse, dispatch
    engine/                         blinds, betting, sidePots, dealer
hooks/
  useRoomStream.ts                  SSE → React state
```

## Card integration

The engine exposes a single card-agnostic slot: `hand.communityRevealed` (`0 | 3 | 4 | 5`). When the engine advances to flop/turn/river, this updates; your card system should:
1. Read the value to know how many community cards to display.
2. Render the actual cards.
3. On showdown, your card evaluator resolves which seat wins each pot (the admin can also do this manually via the Award Pot dialog).

To wire a `currentPlayerCards` per seat, extend the `Player` type and add a `dealCards` admin event to `dispatch` — the engine doesn't need to know about them.

## Engine rules (no-limit Texas Hold'em)

- Heads-up: dealer posts SB, other player is BB, SB acts first preflop
- 3+ players: SB and BB are next two after dealer, first active player left of BB acts first preflop
- Postflop: first active player left of dealer acts first
- Raise re-opens action only if the raise is at least the previous min-raise increment **and** the player had enough chips to make a full min-raise
- All-in for less than a full raise does not re-open action

## Environment

| Variable | Purpose | Default |
| --- | --- | --- |
| `ROOM_SECRET` | HMAC key for signing player cookies. | Random per-process in dev. |
| `ALLOWED_ORIGINS` | Comma-separated list of origins allowed to call `/api/*` cross-origin. | In dev, all `localhost` and LAN IPs are allowed. In production, only origins in this list (same-origin always works). |
| `COOKIE_SAMESITE` | `lax`, `strict`, or `none`. Set to `none` for cross-origin auth. | `lax` |
| `COOKIE_SECURE` | Force the `Secure` flag on the cookie. | Auto-enabled when `COOKIE_SAMESITE=none`. |

See `.env.example` for a starter file.

## CORS / cross-origin

The API ships with CORS enabled via Next.js `proxy.ts` (formerly `middleware.ts`). It runs on every `/api/*` request.

**Same-origin (page and API on the same host)**: works out of the box. No config needed. Cookie uses `SameSite=Lax`.

**Cross-origin (e.g. frontend on `pokertokens.com`, API on `api.pokertokens.com`)**:
1. Set `ALLOWED_ORIGINS=https://pokertokens.com` (your frontend origin).
2. Set `COOKIE_SAMESITE=none` (auto-enables `Secure`).
3. Ensure HTTPS — browsers reject `SameSite=None` cookies over plain HTTP.
4. The server must be on HTTPS too (cookies' `Secure` flag and the `Origin` header checks both assume TLS).

**LAN testing in dev**: by default, all `http://localhost:*`, `http://127.0.0.1:*`, and `http://<lan-ip>:*` origins are allowed. Access from a phone on the same Wi-Fi using `http://192.168.x.x:3000` works without configuration.

If you hit a CORS error:
- Open the browser dev tools → Network tab → look for the failed request's `Origin` request header and the `Access-Control-Allow-Origin` response header.
- The `Origin` must match what the server returns. The server echoes your origin (not `*`) because we use `credentials: include`.
- If the origin is missing from the allowlist, add it via `ALLOWED_ORIGINS` (production) or rely on the dev defaults.

## Limitations (v1)

- No persistence — state is lost on server restart
- No real auth — identity is a signed cookie with a display name
- No card evaluator — showdown requires manual pot awarding
- No ante support
- No run-it-twice, no straddle, no bomb pots
