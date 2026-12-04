# Server handover: R1, R2, R7 (written 2026-12-04)

For whoever picks up `ChessBox-Server` once Harry has pushed his merge fix. Checked against server `origin/main@0ab5ac2`.
Spec: `FRONTEND_CHANGES.md` (desktop repo root). Decisions: D59–D66 in `decisions.md`. Deploy the server **before** the desktop (D9).
Run `npm test` in `apps/api` before and after each item; add tests for every change (happy, edge, failure).

## R1 · Hardening: what's already on `main` and what isn't
**Already done:** batch cap 10 (`app.ts`), connect usernames `[A-Za-z0-9_-]` (`schemas/connections.ts`), upstream timeout (`connection.ts`), stack traces hidden in production (`trpc.ts`), `user.me` safe fields (`user.ts`).

**Still to do:**
1. **`GET /health`** in `app.ts`: 200 `{status:'ok'}`; 503 when `prisma.$queryRaw\`SELECT 1\`` fails. Remove `GET /` (spec says it goes).
2. **Emails trimmed and lowercased:** `packages/shared/src/schemas/auth.ts` `emailSchema = z.string().trim().toLowerCase().pipe(z.email())`. Existing mixed-case rows: check with Harry before any data fix (a 🟠, it's a data change).
3. **Login checks shape only:** `loginInputSchema = { username: z.string().min(1).max(64), password: z.string().min(1).max(128) }` so tightening sign-up rules can't lock people out.
4. **Register race → `CONFLICT`:** `auth.ts` register has a find-then-create; catch Prisma `P2002` on create and answer `CONFLICT` with the same two messages.
5. **User-Agent on the account check** (`connection.ts` fetch): `headers: { 'User-Agent': 'ChessBox (+https://github.com/Harryt3nn/ChessBox)' }`. Lichess requires one on every request.
6. **Timeout number:** code says 8 s, `FRONTEND_CHANGES.md` says 5 s. D25 says 8 s. Ask Harry which wins (earlier decision wins by his rule, so 8 s unless he says otherwise), then make the spec and code agree.
7. **Logs kept 30 days (D63):** a Docker logging config (`docker-compose.yml`: `json-file` with `max-size` / `max-file`) only caps size, not age. Age needs rotation on the Pi (logrotate `maxage 30`) or a dated file per day. How is a 🟠 for Harry (where computation runs / data kept).

## R2 · Delete account (D62, option A)
- New `user.deleteAccount` (protected) input `{ password }` (reuse the change-password re-auth: wrong password → `UNAUTHORIZED` "Wrong password", rate-limited like the others).
- Deletes the `User` row only. Answers `{ ok: true }`. A second device then gets `NOT_FOUND` from `auth.me`, which D13 already treats as signed out.
- The exact input / output shape is an interface contract: show it to Harry before merging (CLAUDE.md §2).
- Desktop side (after the server deploy): a danger-zone section in Settings asking for the password, then `forgetToken` + `onLogout`. PRIVACY.md already describes this.

## R7 · Email verification + forgot password (D64, D66)
- `resend` dependency, `RESEND_API_KEY` in the server `.env` (Harry sets it; never read `.env`).
- Migration: `EmailCode` (`id`, `userId`, `purpose` verify | reset, `codeHash`, `expiresAt`, `attempts`, `usedAt`, cascade on user delete) + `User.emailVerifiedAt`.
- Codes: 6 digits, 15 min, 5 wrong tries, stored hashed, single use; request-reset answers the same whether or not the email exists; a reset bumps `tokenVersion` (D43).
- Unverified accounts can't use the API (sign-up required verification, D66 c).
- **Open, ask Harry before building:** (a) what happens to existing unverified accounts (his included); (b) the cooldown before a code can be resent.
- Afterwards: add Resend to `documentation/PRIVACY.md` (who sees recipient addresses).

## Status 2026-12-04
R1 + R2 server side done: `main@35ad065`, deployed to the Pi, smoke-tested against the real database by the backend agent. **Rebuild on the Pi:** `cd ~/chessbox-server && git pull && docker compose --env-file ./apps/api/.env up -d --build`.

## Then R5
Deploy to the Pi, Cloudflare Tunnel, `CORS_ORIGINS=null,http://localhost:3000`, bump the desktop's submodule pointer, set the repo variable `CHESSBOX_API_URL` (GitHub → Settings → Variables) to the tunnel's `https://<domain>/trpc` before tagging `v1.0.0`.
