# v1 launch: pick up here (written 2026-12-05)

Read this, then `tasks.md` ▶ Now · Release v1. Everything below is what's left between today and a public `v1.0.0`.

## Where things stand
- **Desktop `main` @ 8910339**, 342 tests, lint 0 / 0. **Not pushed: 43 commits ahead of GitHub.**
- **Server `main` @ 0be836e**, live on the Pi (97 server tests). Rebuild there with:
  `cd ~/chessbox-server && git pull && docker compose --env-file ./apps/api/.env up -d --build`
- **Done for v1:** R1 hardening, R2 delete account, R3 merges, R6 pipeline (built, never run), R7 email codes (server + desktop), Postgres password rotated (2026-12-04), Resend domain verified, DNS records live.
- **R7 tested by Harry:** forgot password with a real emailed code ✅.

## 1. Finish testing R7 (Harry, ~5 min, `npm start` in `apps/desktop`)
- [ ] Old account signs in with no code screen (proves the D67 backfill).
- [ ] Sign up with a second email → code → signed in.
- [ ] Delete that test account in Settings → Delete account.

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

## 3. Two 🟠 decisions waiting on Harry (full blocks were in chat 2026-12-04; summary here)
**a) Real user IP behind the Cloudflare Tunnel.** Without it every user shares one rate limit (e.g. 10 code requests an hour for everyone).
- A *(Claude's rec)*: Fastify `trustProxy` set to the tunnel's address only + bind port 3001 to `127.0.0.1` so the tunnel is the only way in (the dev app then uses the tunnel URL).
- B: read `CF-Connecting-IP` directly for tunnel requests. C: limit by username / email instead of IP (weaker).
- Also needed: does `cloudflared` run as a Pi service or a Docker container? (Sets the trusted address.)

**b) How logs really get deleted after 30 days (D63, already promised in PRIVACY.md).**
- A *(Claude's rec)*: Docker `journald` log driver + `MaxRetentionSec=30day` on the Pi (applies to the whole Pi journal).
- B: Docker size cap (not an age limit; the notice would need rewording). C: dated log files + a nightly delete job.

Once picked: Claude writes one backend-agent prompt covering both (same pattern as R1 / R7: branch, tests, push, stop), reviews it, Harry rebuilds the Pi.

## 4. Harry's admin (from `documentation/PREDEPLOY.md`)
- [ ] Test email to `contact@harrytennant.dev` arrives in Gmail.
- [ ] Accept Resend's and Cloudflare's DPAs in their dashboards.
- [ ] ICO data protection fee self-assessment (ico.org.uk).
- [ ] Flaticon: are icons in a public repo OK under Premium?
- [ ] Settings → Imported games → delete one game (the only merged feature not tried by Harry).
- [ ] `git push origin main` (desktop).

## 5. Launch (R5 → R6)
1. Cloudflare Tunnel to the Pi; server `CORS_ORIGINS=null,http://localhost:3000`; decide backups (plan §0 Pending).
2. GitHub repo variable `CHESSBOX_API_URL` = `https://<tunnel domain>/trpc`.
3. Tag `v1.0.0` (must match `apps/desktop/package.json` version) → Actions builds Windows + Linux.
4. Install on a clean Windows PC: sign up → verify → reset → delete account. Link the release from harrytennant.dev.

## Gotchas
- ECC is installed (D68): its "Fact-Forcing Gate" hook wants facts stated before the first Bash command each session and before writing new docs.
- Packaged-app checks: kill every `ChessBox.exe` first, launch with `--remote-debugging-port=9333`. Packaged runs use Harry's real app data and session: never sign out or delete in a test. Overriding `APPDATA` does not give a clean profile.
- Multi-line scripts for the Pi: paste into a file with `nano`, then `bash file.sh` (a typed `exit` ends the SSH session).
- Old worktrees in `ChessBox-wt/` (4) and merged local branches can go once Harry OKs it (TEAM.md rule 1: remove junctions first).
- After v1: Node 20 → 22 in the server image (end of life), T50 flaky test, F2 native Stockfish, trim ECC with `ecc:agent-sort` if sessions get costly.
