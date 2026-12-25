# TradeLog

A web app for keeping a public log of trades. It is a study project from a course at SoftUni (July and August 2024).
The first version used the practice server of the course. In September 2025 it got its own API (Express, Prisma, SQLite),
and in December 2026 security and dependency fixes.

It runs on your own computer. The repository has no deployment set-up. It is not financial advice, and all accounts and
trades in the code are invented demo data.

## Quick start

You need Node.js 20 or newer. The app was last checked on 25.12.2026 with Node 20.11 on Windows.

```sh
git clone https://github.com/PetkoKrPetkov/TradeLog.git
cd TradeLog
```

### 1. API (`server-2`, port 3030)

```sh
cd server-2
npm install
cp .env.example .env
```

Open `.env` and set `JWT_SECRET`. The API does not start without it. This prints a random value:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Create the database, add the demo data if you want it, and start:

```sh
npm run prisma:generate
npx prisma migrate deploy
npm run seed
npm start
```

`npm run seed` is optional. It creates two invented users, `alice@example.com` and `bob@example.com`, both with the
password `demo-password`, and some sample trades. Use it only on a local database.

`npm run dev` starts the API with automatic restart. <http://localhost:3030/health> answers `{"ok":true}` when it runs.

### 2. Client (`client`, port 2112)

In a second terminal, from the root of the repository:

```sh
cd client
npm install
npm run dev
```

Open <http://localhost:2112>.

## Settings

`server-2/.env` (see [server-2/.env.example](server-2/.env.example)):

| Name | Needed | Meaning |
|---|---|---|
| `DATABASE_URL` | yes | SQLite file, relative to `prisma/`. The example value gives `server-2/prisma/dev.db`. |
| `JWT_SECRET` | yes | Signs the login tokens. |
| `CLIENT_ORIGIN` | no | Allowed client addresses, separated by commas. Empty allows every address. |
| `ALLOW_ALL_ORIGINS` | no | `true` allows every address and ignores `CLIENT_ORIGIN`. |
| `PORT` | no | Default 3030. |
| `PUBLIC_BASE_URL` | no | Base address for the links to screenshots. |

`client/.env`: `VITE_API_URL` is the address of the API. The default is `http://localhost:3030`.

`.env` files, databases and uploaded files are ignored by git.

## What it does

Without login:

- `/` shows market widgets from TradingView. They load scripts from tradingview.com, so they need the internet.
- `/trades` lists all trades, newest first, six at a time. The filter by direction and tag works only on the trades that
  are already loaded.
- `/trades/:tradeId/details` shows a trade with its comments and screenshots.
- `/register` and `/login`.

With login:

- `/create-trade` adds a trade. The owner can edit and delete it.
- The owner can add and delete screenshots: PNG, JPEG, GIF or WebP, up to 5 MB each.
- Every user can comment on trades.
- `/profile` shows your own trades with counts, filters and sorting.

There is a light and a dark theme.

## Tests and checks

| Where | Command | Result on 25.12.2026 |
|---|---|---|
| `server-2` | `npm test` | passes; uses a temporary database and upload folder, not your data |
| `client` | `npm run build` | passes |
| `client` | `npm run lint` | fails, mostly missing prop types and unused variables or imports |

The client has no tests.

## Known gaps

- Everything is public: anyone who can reach the API can read all trades, comments and screenshots.
- Logout only removes the token from the browser. The token itself stays valid until it expires after two days.
- The token is kept in `localStorage`.
- The server has no rule for the length of a password and no limit on login attempts.
- The API has `/market/quotes` and `/market/chart`, which call unofficial Yahoo Finance addresses. The client does not
  use them.

## Folders

| Folder | Content |
|---|---|
| `client` | React 18, React Router, Vite, Zod for form validation, CSS Modules |
| `server-2` | the API: Express, Prisma, SQLite, tests |
| `server-1.0.0` | the practice server of the course, kept for reference. The client does not use it. The users inside it are sample data of the course. |

## Licence

The repository has no licence file.
