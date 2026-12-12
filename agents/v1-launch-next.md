# v1 launch: pick up here (written 2026-12-05, updated 2026-12-12)

Read this, then `tasks.md` ▶ Now · Release v1. Everything below is what's left between today and a public `v1.0.0`.

## Where things stand
- **Desktop `main` @ 8910339**, 342 tests, lint 0 / 0. Pushed (checked 2026-12-12).
- **Server `main` @ 0be836e**, live on the Pi (97 server tests). Rebuild there with:
  `cd ~/chessbox-server && git pull && docker compose --env-file ./apps/api/.env up -d --build`
- **Done for v1:** R1 hardening, R2 delete account, R3 merges, R6 pipeline (built, never run), R7 email codes (server + desktop), Postgres password rotated (2026-12-04), Resend domain verified, DNS records live.
- **R7 tested by Harry:** forgot password with a real emailed code ✅.

## 1. Finish testing R7: done 2026-12-12 (Harry: "i believe everything works fine")
- [x] Old account signs in with no code screen (proves the D67 backfill).
- [x] Sign up with a second email → code → signed in.
- [x] Delete that test account in Settings → Delete account.

## 2. Small things on the Pi (Harry)
- [ ] `RESEND_API_KEY` line has quotes. Fix and check (prints no secret):
  ```bash
  cd ~/chessbox-server
  sed -i -E 's/^RESEND_API_KEY="([^"]*)"$/RESEND_API_KEY=\1/' apps/api/.env
  docker compose --env-file ./apps/api/.env up -d
  docker compose --env-file ./apps/api/.env exec api sh -c 'case "$RESEND_API_KEY" in re_*) echo "key looks right";; \"*) echo "key still has a quote";; *) echo "key missing or odd";; esac'
  ```
  (Reset worked with the quotes, so Compose strips them; this is tidy-up, not a blocker.)
- [ ] DMARC: Cloudflare DNS → TXT `_dmarc` = `v=DMARC1; p=none; rua=mailto:contact@harrytennant.dev` (missing on 2026-12-04).

## 3. Decisions: settled 2026-12-12 (Harry: "go with your recommendation on anything")
- **Real IP behind the tunnel → D69:** cloudflared as a compose container on a fixed address, `trustProxy` trusts only that address, API on `127.0.0.1:3001`, `api.harrytennant.dev`.
- **30-day logs → D70:** journald log driver + `MaxRetentionSec=30day` on the Pi.
- **Backups → D71:** nightly `pg_dump` of the database at 03:00 on the Pi, kept 7 days; no log backups.
- **Timeout → D72:** stays 8 s.
- Build steps (server branch, Pi steps, desktop follow-up): **`agents/r5-server-handover.md`**.

## 4. Harry's admin (from `documentation/PREDEPLOY.md`)
- [ ] Test email to `contact@harrytennant.dev` arrives in Gmail.
- [ ] Accept Resend's and Cloudflare's DPAs in their dashboards.
- [ ] ICO data protection fee self-assessment (ico.org.uk).
- [ ] Flaticon: are icons in a public repo OK under Premium?
- [ ] Settings → Imported games → delete one game (the only merged feature not tried by Harry).
- [x] `git push origin main` (desktop): done, `origin/main` = 8910339.

## 5. Launch (R5 → R6)
1. R5 per `agents/r5-server-handover.md`: server branch → Harry's Pi steps (tunnel, journald, cron) → desktop API URL moves to the tunnel.
2. GitHub repo variable `CHESSBOX_API_URL` = `https://api.harrytennant.dev/trpc`.
3. Tag `v1.0.0` (must match `apps/desktop/package.json` version) → Actions builds Windows + Linux.
4. Install on a clean Windows PC: sign up → verify → reset → delete account. Link the release from harrytennant.dev.

## Gotchas
- ECC is installed (D68): its "Fact-Forcing Gate" hook wants facts stated before the first Bash command each session and before writing new docs.
- Packaged-app checks: kill every `ChessBox.exe` first, launch with `--remote-debugging-port=9333`. Packaged runs use Harry's real app data and session: never sign out or delete in a test. Overriding `APPDATA` does not give a clean profile.
- Multi-line scripts for the Pi: paste into a file with `nano`, then `bash file.sh` (a typed `exit` ends the SSH session).
- Old worktrees in `ChessBox-wt/` (4): merged and clean, junctions removed 2026-12-12, but `git worktree remove` refuses worktrees that hold a submodule. Stopped there (memory rule: no forced folder delete); Harry decides how to finish.
- After v1: Harry's feedback F4–F6 in `tasks.md` ▶ Next (graveyard shows pieces, a back button, FEN scrollbar). Node 20 → 22 in the server image (end of life), T50 flaky test, F2 native Stockfish, trim ECC with `ecc:agent-sort` if sessions get costly.
