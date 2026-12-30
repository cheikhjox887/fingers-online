# Accounts on Fingroon: plan

Goal (Joey): real sign up / sign in; name, face, age, custom cards, wins and leaderboard position saved to the account; deleting the account wipes everything that player made.

## Shape
- Postgres on Supabase free tier. `DATABASE_URL` lives in Render env for the design service only, never in the repo.
- `db/schema.sql` is the whole store: users, sessions, custom_cards, wins, plus a cascade delete.
- Auth is our own: scrypt password hash, opaque session token in the phone's localStorage. No third-party auth keys needed, no email round trip for sign in.
- Server seam: `ACCOUNTS=1` turns the database path on. With the flag off (today) the design build keeps using the file store, so nothing breaks while the database is being set up.
- Wins: `recordWin` writes to `wins` when the flag is on, and the weekly board reads `wins_weekly`. The file-based weekly store stays as the fallback.

## Steps
1. Provision the project, set DATABASE_URL on the design service only.
2. Run `db/schema.sql`.
3. `POST /api/signup`, `POST /api/signin`, `POST /api/signout`, `GET /api/me`, `POST /api/account/delete`.
4. Move custom cards and wins behind the account when a session is present; keep the anonymous path for a player who has not signed up.
5. Screens: sign up / sign in in the Jawaker shape, then the You page reads from `/api/me`.
6. Test: sign up, sign in on a second browser context, restart the service and confirm the data is still there, delete the account and confirm the rows are gone.
