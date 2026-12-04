# ChessBox v1: pre-deploy checklist

**Written:** 1 December 2026 · **Goal:** a public v1 download on harrytennant.dev (Windows installer + Linux .deb/.rpm, macOS "coming soon").
Pick up here. Tick things off as they land. Details live in `tasks.md` (R1–R7) and `decisions.md` (D59–D66) on the `context` branch.

## Where things stand

- **MVP features:** all done (M1–M7).
- **Desktop branches waiting to merge** (all tests green, 254 passing on the latest):
  - `api-url-and-batch-cap` · API address set per build (`CHESSBOX_API_URL`), batches capped at 10 (D59)
  - `release-legal-prep` · licences ship in `resources/legal/`, unused icons removed, Lichess/Chess.com User-Agent, PRIVACY / TERMS / COMPLIANCE / legal.md rewritten
  - `electron-permissions` (T48) · needs your Copy FEN / PGN click
  - `delete-games` + `settings-imported-games` (T44) · needs a re-review
- **Server:** blocked on your merge conflict. `origin/main` is still `0ab5ac2`, and the Pi is still on `1717269` (old: the JWT fix isn't live).

## Your to-dos

- [ ] Fix the server merge conflict and **push** ChessBox-Server.
- [ ] `npm start` in `apps/desktop`, sign in, and check it still works → I merge the two desktop branches.
- [ ] Click Copy FEN / PGN on the `electron-permissions` build (T48).
- [ ] **Cloudflare Email Routing:** check `contact@harrytennant.dev` forwards to your Gmail (send a test).
- [ ] **Resend:** create an account, add `harrytennant.dev`, put its DKIM / SPF records in Cloudflare DNS with the **grey cloud** (DNS only), then add DMARC. Find Resend's DPA in the dashboard.
- [ ] Put `RESEND_API_KEY` in the server `.env` yourself (Claude never reads `.env`).
- [ ] **ICO data protection fee:** run the self-assessment on ico.org.uk. You probably owe a small yearly fee.
- [ ] **Flaticon:** email support asking whether icons in a public GitHub repo are OK under Premium (the removed icons are still in git history).
- [ ] **Cloudflare DPA:** check it's accepted for your account (dashboard).

## Claude's to-dos, in order (once the server is pushed)

1. **R1 · Server hardening** (`FRONTEND_CHANGES.md`): check it's on server `main`. If not, write a handover doc for another agent. Includes: batch cap 10, `/health`, lowercase emails, connect-username rule, 5 s provider timeout, prod error masking, **User-Agent on the server's Lichess / Chess.com check** (`connection.ts`), 30-day log retention (D63).
2. **R2 · Delete account** (D62): password-confirmed button in Settings; server deletes the user row; other devices drop on `NOT_FOUND`.
3. **R7 · Email verification + forgot password** (D64, D66): Resend, 6-digit codes (15 min, 5 tries, hashed, single use), required at sign-up, `EmailCode` table. Two questions for you at build time: what happens to existing unverified accounts (yours too), and the cooldown before a code can be resent.
4. **R4 · Legal leftovers:** Privacy · Terms links on the sign-up form; add Resend to `PRIVACY.md`; root `LICENSE` for GitHub.
5. **R5 · Deploy:** server to the Pi **first** (D9 lesson), Cloudflare Tunnel up (D60), `CORS_ORIGINS=null,http://localhost:3000`, bump the submodule pointer.
6. **R6 · Release pipeline** (D61): GitHub Actions on a `v*` tag builds Windows (auto-update via update.electronjs.org) + Linux .deb / .rpm, sets `CHESSBOX_API_URL`, attaches the Stockfish.js source (GPL §6(d)), packaged CSP.
7. **Tag `v1.0.0`**, install on a clean Windows machine, sign up, verify email, reset password, delete the account. Then link the release from harrytennant.dev.

## Decisions made today (2026-12-01)

| # | What | Pick |
|---|---|---|
| D59 | API address | Set per build via `CHESSBOX_API_URL` |
| D60 | Going public | Cloudflare Tunnel, no open ports at home |
| D61 | Releases | GitHub Actions, Windows + Linux, macOS later |
| D62 | Delete account | Password-confirmed, server data only |
| D63 | Server logs | Kept 30 days (local backups: still open) |
| D64 | Email | Kept, for verification + password reset |
| D65 | Google sign-in | Dropped |
| D66 | Email flow | Resend, 6-digit codes, required at sign-up, `EmailCode` table |

## Still open (not decided)

- Backups: which files (logs, database), where, how often, how long.
- After v1: move all storage to the database, no local files.
- Code signing for Windows (removes the SmartScreen warning, about $10 a month).

## Commands

```
./ctx.sh sync                                  # pull the latest plan docs
cd apps/desktop && npm test && npm start       # check the app
git fetch && git log --oneline -3 origin/main  # inside vendor/chessbox-server: is the server pushed?
```
