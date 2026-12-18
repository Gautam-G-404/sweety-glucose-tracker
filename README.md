# Sweety – Blood Glucose Tracker

A personal log for fasting and post-meal glucose readings in mg/dl. Sweety tracks and summarizes entries without providing medical advice. All example data is fictional.

![Dashboard with seeded readings](screenshots/dashboard.png)

## Run locally

Use Node.js 24 and npm. Start in the repository root. Choose one database setup.

### Docker Compose

With Docker Engine and Compose v2 installed, run

```sh
node setup.cjs
docker compose up --build -d --wait
docker compose exec api npm run seed
```

Open http://localhost:8080. The web container proxies /api to Express. The API initializes the schema after PostgreSQL becomes healthy. Only the web port is published. Use `docker compose down` to stop while preserving the named database volume. Container startup has not been exercised in the development environment.

### Native development

Install PostgreSQL 17 or newer with its command-line utilities. The following Bash example assumes a regular Linux user with PostgreSQL binaries on PATH, including initdb and pg_ctl. On Debian or Ubuntu, add the versioned bin directory to PATH first, for example `export PATH=/usr/lib/postgresql/17/bin:$PATH`. Use an unused port 55432 and a new data directory. WSL users should keep PostgreSQL files in the Linux home directory so PostgreSQL can enforce permissions.

```bash
node setup.cjs
npm ci --prefix server
npm ci --prefix client
export PGDATA="$HOME/.local/share/sweety/postgres"
mkdir -p "$HOME/.local/share/sweety"
export PGPASSWORD=$(sed -n 's/^POSTGRES_PASSWORD=//p' .env)
initdb -D "$PGDATA" -U sweety -A scram-sha-256 --pwfile=<(printf '%s\n' "$PGPASSWORD") --locale=C -E UTF8
pg_ctl -D "$PGDATA" -l "$HOME/.local/share/sweety/db.log" -o "-p 55432 -h 127.0.0.1 -k $HOME/.local/share/sweety" start
createdb -h 127.0.0.1 -p 55432 -U sweety sweety
createdb -h 127.0.0.1 -p 55432 -U sweety sweety_test
unset PGPASSWORD
npm run migrate --prefix server
npm run seed --prefix server
npm start --prefix server
```

In another terminal run `npm run dev --prefix client -- --host 127.0.0.1`. Visit http://127.0.0.1:5173 and check http://127.0.0.1:3000/api/health. On subsequent runs start the existing cluster with the same PGDATA and pg_ctl command if stopped, then start both npm processes. Stop the cluster with `pg_ctl -D "$PGDATA" stop`.

For an existing PostgreSQL installation, skip cluster initialization, create dedicated sweety and sweety_test databases owned by your development role, and set both connection URLs in the root .env. The schema initializer creates missing tables and can run repeatedly.

### Configuration and demo

Run `node setup.cjs` only once. It copies .env.example with random database and JWT secrets and refuses to overwrite .env. DATABASE_URL and TEST_DATABASE_URL control native connections. Compose builds its internal connection from POSTGRES_PASSWORD. Keep PORT at 3000 for the supplied proxy. APP_TIMEZONE defaults to Asia/Kolkata. Set COOKIE_SECURE=true behind HTTPS. Never publish .env.

Sign in with **demo@example.com** and **DemoSweet42!** after seeding. The optional seed fills the previous month and current month through today, skipping occupied slots. Use it only locally. Register a separate account for a blank log.

## Architecture

- client/src contains React Router screens, Fetch calls, a reusable reading form, Tailwind CSS, Lucide icons and Recharts. Vite serves development requests and nginx serves the production bundle.
- server/src contains Express routing, authentication, pg connection and setup scripts. database/schema.sql defines ownership, range and slot constraints. The unique index on user, date and slot supports date filtering and prevents concurrent duplicates.
- server/tests contains Jest and Supertest integration tests. The React Testing Library suite runs alongside the form with Vitest.
- screenshots contains real Playwright captures. Bonus features include paginated history, charts, Compose and frontend tests.

## API

All paths start with /api. Send JSON and include the session cookie after authentication. Every write requires the header `X-Sweety: 1`. Responses are JSON except for successful logout and deletion (204). Errors contain an error string. Invalid input returns 400, missing authentication 401, missing write header 403, unavailable resources 404, conflicts 409 and throttling 429.

| Method | Path | Purpose |
|---|---|---|
| GET | /health | Check database connectivity |
| POST | /auth/register | Send name, email and password (minimum 8 characters, maximum 72 bytes) |
| POST | /auth/login | Send email and password |
| POST | /auth/logout | Clear the browser cookie |
| GET | /auth/me | Return identity, today and allowed slots |
| GET | /readings?page=1&limit=20 | Newest first, with page, limit, total and totalPages. Maximum limit 100 |
| POST | /readings | Create a reading |
| GET, PUT, DELETE | /readings/:id | Retrieve, replace or delete an owned reading |
| GET | /reports/daily?date=2026-10-15 | October 15 in slot order |
| GET | /reports/month-to-date?date=2026-10-15 | October 1 through 15 |
| GET | /reports/monthly?date=2026-10-15 | September 1 through 30 |

POST and PUT accept the same fields.

```json
{"reading_date":"2026-10-15","time_slot":"After lunch","glucose_value":128}
```

Choose Morning (fasting), After breakfast, After lunch or After dinner. Each slot accepts one integer from 40 through 600 per user per day. Edit any field or confirm deletion. Reports include start, finish, highest, lowest, average (one-decimal string), count and chronological readings. Empty aggregates are null.

## Verification

Use the native setup with a dedicated sweety_test database. Jest initializes the schema and removes its own fixture accounts. Never point tests at a shared database.

```sh
npm test --prefix server
npm test --prefix client
npm run lint --prefix client
npm run build --prefix client
```

[Login](screenshots/login.png) · [Add](screenshots/add.png) · [Validation](screenshots/validation.png) · [History](screenshots/history.png) · [Daily](screenshots/daily.png) · [Month to date](screenshots/mtd.png) · [Previous month](screenshots/monthly.png) · [Mobile](screenshots/mobile.png)

## Notes

- A reading represents a calendar day in the configured application timezone. PostgreSQL DATE values stay as ISO strings. Refresh an open tab after midnight to update today's date. Future dates are rejected. SQL uses inclusive bounds and calendar arithmetic. Charts average recorded values per logged day and omit missing dates.
- bcrypt hashes passwords at cost 12. An eight-hour signed JWT travels in an HttpOnly, SameSite=Strict cookie. Same-origin proxies, no cross-origin permissions and a required custom header block ordinary cross-site writes. Helmet and login throttling add protection. Logout clears the cookie. A copied token remains valid until expiry.
- This is a local assignment build. Before deployment use a least-privilege database role, HTTPS, per-user token revocation, shared rate limiting and backups. The current limiter is process-local and proxied clients can share a quota. Lazy-loading charts could reduce the initial bundle.
- OpenAI Codex assisted with implementation, test execution, debugging, documentation and browser captures.
