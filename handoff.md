# ChessBox: handoff notes (newest first)

For the next session. One entry per handoff, at most ~15 lines.

```
## <YYYY-MM-DD HH:MM> · <what this session was>
- **Done:** …
- **In progress:** <file, function, what's left>
- **Next step:** <the exact next action>
- **Gotchas:** …
- **Commands to run:** …
```

---

## 2026-12-13 late · v1.0.0 RELEASED
- **Done:** R5 complete (journald drop-in, backups + restore = 4 users, cron, CORS checked). `v1.0.0` published from `main@9da915b` after 3 CI fixes (Linux makers `bin`, rpm 4.20 patch D76, upload files not folders); asset list + sizes in `tasks.md` 📊 Latest.
- **Next step:** Harry: clean-PC install test (sign up → code → reset → delete). Tell the website agent the release is out → it checks its 3 links and pushes. Then close R6.
- **Gotchas:** moving a tag: Harry's final `git push origin v1.0.0` silently didn't land twice; check `git ls-remote --tags origin`. "Re-run failed jobs" uses the workflow at the tag's commit, so a workflow fix needs a tag move. WSL scratch clone `~/cbx-repro` (Node 24 + rpm) can be deleted.

## 2026-12-13 · launch day: desktop on the tunnel, ready to tag
- **Done:** v1 frozen (D75). Pi live on server `edf8139` through the tunnel. Desktop `main@4c7fc59` pushed: tunnel URL, submodule `edf8139`, release workflow generates the Prisma client (server stopped committing it; without it `tsc` fails). Package build checked. 2.0 items F8–F12 added to `tasks.md` ▶ Next. Website agent waits (Windows asset name has dots, not a space).
- **Next step:** Harry: journald + backups on the Pi → repo variable `CHESSBOX_API_URL` (web UI; `gh` not signed in) → `git tag v1.0.0 && git push origin v1.0.0` → Claude checks the real asset names → website agent pushes → clean-PC install test.
- **Gotchas:** to type-check locally after a fresh server checkout, run `npx prisma generate --schema=apps/api/prisma/schema.prisma` in `vendor/chessbox-server` (from its root, so `.env` isn't loaded).

## 2026-12-12 evening · server main reviewed, tunnel reaffirmed
- **Done:** reviewed server `main@95ce993` (Harry merged his 12-01 deploy branch): 134 tests, `tsc` clean, code fixes logged as D74; its Caddy (ports 80/443) conflicted with D60, so Harry picked A: tunnel stays (D73). JWT secret ≥ 32 chars (Harry). Handover rewritten against `95ce993`.
- **Next step:** Harry sends `agents/r5-server-handover.md` to the server agent → branch `r5-tunnel` → Claude reviews → Harry's Pi steps → desktop URL + pointer bump → R6 (F7 moved to 2.0, D75).
- **Gotchas:** don't rebuild the Pi from `95ce993` as is (needs `DOMAIN`, takes port 80, drops `:3001`). Once R5 is up, `:3001` over Tailscale stops answering.

## 2026-12-12 · MVP audit + R5 decisions logged
- **Done:** stage-1 MVP confirmed complete (all M1–M7). Harry: "go with your recommendation on anything" → D69 real IP (cloudflared container, trust one hop, `127.0.0.1:3001`, `api.harrytennant.dev`), D70 journald 30 days, D71 nightly DB dump kept 7 days, D72 timeout 8 s. T29/T30 closed. Desktop `main` confirmed pushed.
- **In progress:** nothing in code. 4 merged worktrees in `ChessBox-wt/`: junctions removed, but `git worktree remove` refuses submodule worktrees; left as is.
- **Next step:** R7 checks passed (Harry, later the same day). Harry sends `agents/r5-server-handover.md` to the server agent; Claude reviews that branch, then Harry's Pi steps, then the desktop API URL move, then R6. Post-release feedback F4–F6 is in `tasks.md` ▶ Next (F5 needs Harry to say which "back" he means).
- **Gotchas:** the ECC gate also blocks Bash commands whose text contains destructive-looking words; use Edit for doc changes. `gh` isn't signed in.
- **Commands to run:** `./ctx.sh sync` · `cd apps/desktop && npm test`

## 2026-12-05 · v1 nearly there: R1, R2, R7 live; two 🟠s and testing left
- **Done:** server `0be836e` live on the Pi (hardening, delete account, email codes; 97 tests). Desktop `main@8910339` (342 tests): delete account, code screens, Forgot password, PRIVACY names Resend. Postgres password rotated. Resend domain verified; reset tested by Harry with a real email ✅. D67 + D68 (ECC) logged.
- **In progress:** nothing uncommitted. Desktop `main` 43 commits ahead of GitHub, not pushed.
- **Next step:** open `agents/v1-launch-next.md`: Harry finishes the R7 test, picks the 2 🟠s (real IP behind tunnel, 30-day logs), then R5 → R6.
- **Gotchas:** ECC Fact-Forcing Gate hook before the first Bash. Pi rebuild needs `--env-file ./apps/api/.env`. Packaged-app tests use Harry's real session.
- **Commands to run:** `./ctx.sh sync` · `cd apps/desktop && npm test` · `curl -s http://100.79.222.16:3001/health`

## 2026-12-04 · v1 push (deadline today): every desktop branch merged
- **Done:** `main@43afadc` (not pushed): release pipeline (workflow, Squirrel startup, auto-update, packaged CSP), api-url, release-legal-prep, T48, T44 (+ Settings wiring), sign-up Terms/Privacy links, root LICENSE, T51. 338 tests, lint 0/0. Deadline filled (2026-12-04).
- **In progress:** nothing uncommitted. Server untouched: `origin/main` still 0ab5ac2.
- **Next step:** Harry pushes the server → follow `agents/server-handover.md` (R1 gaps, R2, R7 with its 2 open questions) → R5 deploy → set repo variable `CHESSBOX_API_URL` → `git push origin main` → tag `v1.0.0`.
- **Gotchas:** packaged-app checks were done over `--remote-debugging-port=9333`; kill every ChessBox.exe first or the port goes to a stale one. Packaged runs share Harry's real app data and session: never sign out in tests. "Can not find Squirrel" in a non-installed build is expected. Old worktrees in `ChessBox-wt/` (delete-games, electron-permissions, settings-imported-games, repertoire-tree-memory) can go once Harry OKs it (junction rule, TEAM.md 1).
- **Commands to run:** `./ctx.sh sync` · `cd apps/desktop && npm test` · `git -C vendor/chessbox-server fetch && git -C vendor/chessbox-server log --oneline -1 origin/main`

## 2026-12-01 · v1 release prep (single agent)
- **Done:** D59–D66 logged. `api-url-and-batch-cap@3654b3b` (API URL per build, batch cap 10). `release-legal-prep` (licences in `resources/legal/`, 91 unused icons removed, User-Agent on importers, PRIVACY / TERMS / COMPLIANCE / legal.md, `documentation/PREDEPLOY.md`). Research Passes 6–7. Google sign-in dropped (D65).
- **In progress:** nothing uncommitted. Both branches wait on Harry's `npm start` before merging to `main`.
- **Next step:** read `documentation/PREDEPLOY.md` on `release-legal-prep`. Once the server is pushed: R1 → R2 → R7 → R4 → R5 → R6.
- **Gotchas:** server `origin/main` still `0ab5ac2` (Harry fixing a merge conflict); don't touch the submodule until he pushes. Deploy the server before the desktop (D9). Untracked `FRONTEND_CHANGES.md` at the repo root is Harry's hardening spec: keep it.
- **Commands to run:** `./ctx.sh sync` · `git -C vendor/chessbox-server fetch && git -C vendor/chessbox-server log --oneline -3 origin/main` · `cd apps/desktop && npm test`

## 2026-11-29 · A1 lead session · Harry stopped all 4 agents
- **Done:** lanes renumbered (D55: A2 UI, A3 Security, A4 Features); merged T47, T42 + T43 (README at root), T37 restyle, T46, T49 → `main@e652ea7` (252 tests); D56–D58 logged (D57 narrowed after A4's finding).
- **In progress:** T48 `electron-permissions@a08a754` (3 approvals, waits on Harry's Copy FEN / PGN click) · T44 `delete-games@87f7052` (needs re-review after A3's lstat fix) + `settings-imported-games@a3f07ce` (UI, stacked) · T50 `repertoire-tree-memory` (no edits). Nothing uncommitted anywhere; no dev app running.
- **Next step:** read `agents/agents.md` (restart guide: per-agent resume lines, merge order T48 → T44 main → T44 UI, Harry's open items).
- **Gotchas:** npm-workspace junctions block `git worktree remove`: `cmd /c rmdir` every junction first (TEAM.md rule 1). Six half-removed folders in `ChessBox-wt/` wait on Harry. Check the approved sha before merging.
- **Commands to run:** `./ctx.sh sync` · `git worktree list` · `git fetch && git diff main...origin/delete-games`

## 2026-11-24 18:45 · A1 lead: 2.0 under way, usage limit hit
- **Done:** lanes D44 (A2 Features, A3 UI, A4 Security). Merged to `main@981958d`: T30 pt1, T31 tests, csp-leftover, T36 accessibility, tidy-after-a11y. Server `main@0c25879` = T29 (D43) + pentest fixes, **not deployed**. Research Passes 2–4. Moodboard: https://claude.ai/artifact/HWpo5fazbStkTH3xZjnGES.
- **Open branches:** `readme-rewrite@dc4d116` (A2 + A3 approved older shas; needs re-approval from all 3, merge only after the Pi deploy) · `weakpoints-open-in-board@e0db23f` (F1 groundwork, waits on Harry's a/b/c) · `reserved-ids-test` (A4, uncommitted tests, waits on 🟠 9).
- **Waiting on Harry:** Pi deploy · F1 a/b/c · F2 Stockfish · F3 Google (table) · T40 deletion + backups question · port 3001 binding (A4 rec A) · 🟠 1–9 · moodboard OK · check the local server `.env` (see the incident below).
- **Next step:** log Harry's picks in decisions.md and route them: F1, 2, 3, 7, 9 → A2; 1, 4, 6, T40, F3, port → A4; moodboard → A3 (T37, token map ready). After the deploy: merge readme, A4 bumps the submodule pointer 0267f60 → 0c25879.
- **Gotchas:** junction incident (below). Approvals name a sha. A2 relays Harry's answers from its own session.
- **Commands:** `./ctx.sh sync` · `cd apps/desktop && npm test` · ListAgents (A2 chessbox-80, A3 chessbox-65, A4 chessbox-36).

## 2026-11-24 18:20 · Incident: main checkout's node_modules + server source deleted (fixed)
- **What:** A3's `accessibility-pass` worktree had `node_modules` junctioned to the main checkout's (desktop + server). `git worktree remove --force` followed them: main's desktop and server `node_modules` emptied, and through npm's workspace junctions 40 tracked server files (`apps/api`, `packages/shared`) were deleted.
- **Fixed:** `git checkout -- .` in `vendor/chessbox-server` (deletions only), `npm ci` in both. Desktop 211 + 2 expected fail, type-check clean, server 24 at `0267f60`.
- **Not checkable by Claude:** the untracked local `vendor/chessbox-server/apps/api/.env` was inside a deleted folder. Harry must check and restore it himself if he uses a local server. The Pi is untouched.
- **Rule added:** TEAM.md rule 1 (no linked `node_modules`; check for links before removing a worktree).

## 2026-11-21 00:40 · M7 merged: WeakPoints + Novelty Finder polish on main
- **Done:** `weakpoints-drills` merged to `main@cf9f9ee` (pushed, branch deleted). T21 + T24–T28 ticked. D21, D30, D32, D38 Verified in the app; the rest Built. 209 tests.
- **In progress:** nothing; no open branches.
- **Next step:** open the Novelty Finder on the White Aggressive Italian and let the 147 deviation checks finish (~15 min, estimate); time it for D38's evidence. Then ▶ Now is empty for stage 1: offer the Parked list.
- **Gotchas:** Harry's rule: on a conflict his earlier decision wins. Random drills live in `src/weakpoints/lines.ts` (no ts-fsrs in the renderer).
- **Commands to run:** `./ctx.sh sync` · `cd apps/desktop && npm test` · `npm start`

## 2026-11-21 00:10 · WeakPoints modes, branch filter, auto verdicts, board ↔ graph
- **Done:** on `weakpoints-drills` (`db9be75`, pushed): Harry's feedback (layout, Home badge, auto-advance, explicit repertoire pick) + D36–D41 built: Focused / Mistakes only / Random, opening branch filter, early deviations skipped, automatic deviation verdicts (Evaluate button gone), game dates + times, Graph buttons, builder ↔ board at the selected node. 209 tests green.
- **In progress:** not merged; Harry to try it in the dev app.
- **Next step:** Harry checks WeakPoints (all 3 modes, an opening filter), Novelty Finder (background check progress, game lists, Graph), board "Show in graph". Then merge, tick T21 + T24–T28, measure D38's first pass on the Italian.
- **Gotchas:** novelties no longer get new verdicts (D38 is deviations only). Random lives in `src/weakpoints/lines.ts` (no ts-fsrs in the renderer). Rule: on a conflict Harry's earlier decision wins.
- **Commands to run:** `./ctx.sh sync` · `cd apps/desktop && npm test` · `npm start`

## 2026-11-20 21:45 · T21 WeakPoints built on a branch
- **Done:** D30–D35 decided (Harry took all recs) and built on `weakpoints-drills` (`2b805d7`, pushed): `src/weakpoints/cards.ts` (pool, lead-in, FSRS), `src/Storage/WeakPoints.ts` (file + IPC), `pages/WeakPoints.tsx`, verdict gains `playedCp` / `preparedCp` + a Re-check button. 196 tests green.
- **In progress:** not merged. Needs Harry to run a drill session in the dev app.
- **Next step:** Harry: Toolkit → WeakPoints → Start, play a few drills (get one wrong on purpose). Then merge, tick T21, set D21–D35 Verified.
- **Gotchas:** Harry: on a conflict the earlier decision wins (D32 amended to send `played`; D35 backup name; dismissed deviations keep their card). Old verdicts need Re-check to be filtered by the 0.3 rule.
- **Commands to run:** `./ctx.sh sync` · `cd apps/desktop && npm test` · `npm start`

## 2026-11-20 20:30 · M6 done: settings page + server account features live
- **Done:** T18 merged (`main@bfa85b4`), T19 deployed (server `1717269`) and checked live by Harry on a new `dev` account (linked both sites, renamed, changed password, signed back in). D25 + D28 Verified.
- **In progress:** nothing; no open branches.
- **Next step:** T21 WeakPoints drills (D21–D23; adds `ts-fsrs` 5.4.2 to the desktop).
- **Gotchas:** see the 20:00 entry. D27 still needs revisiting before the API leaves Tailscale.
- **Commands to run:** `./ctx.sh sync` · `cd apps/desktop && npm test` · server `cd vendor/chessbox-server/apps/api && npm test`

## 2026-11-20 20:00 · T23 done, server hardening committed, T19 server built, T18 on a branch
- **Done:** T23 builder polish (`main@b34dc17`). Harry's server edits committed and merged with 3 Pi commits (`48a45b3`); T19 server side (`1717269`): change password / username, login + register limits, Vitest on the server (D24–D29). Submodule URL now `ChessBox-Server`.
- **In progress:** T18 settings page on branch `settings-page` (`bfa85b4`, pushed). Not merged: needs the server deployed, and nobody has seen it signed in.
- **Next step:** Harry deploys the server on the Pi (`git pull && docker compose --env-file ./apps/api/.env up --build -d`), signs in to the dev app, and checks Settings: link a site, rename, change password. Then merge `settings-page`, tick T18 + T19. Then T21 WeakPoints.
- **Gotchas:** the dev app came up **signed out** at 19:55 (server rejected the saved token: expired, or the deploy changed `JWT_SECRET`). npm in the server crashed with `reading 'location'`: workspace junctions had lower-case paths; fixed by recreating them. `createCaller` skips the API error formatter, so tests see raw zod messages. "magnus" is on the username blacklist. D27 must be revisited (plan §0 Pending).
- **Commands to run:** `./ctx.sh sync` · desktop `cd apps/desktop && npm test` · server `cd vendor/chessbox-server/apps/api && npm test`

## 2026-11-19 02:40 · Stage-1 MVP: M1–M5 done
- **Done:** M4 finished (T16 actions, T22 account picker) and M5 builder (T17). `main@bb66569`, pushed. 159 tests.
- **In progress:** nothing uncommitted. Dev app processes stopped.
- **Next step:** M6 needs Harry first: `vendor/chessbox-server` has his own uncommitted edits (README, dockerfile, index.ts, routers, trpc.ts, shared schemas), and server changes must be deployed to the Pi before the desktop uses them. Then T18 settings page. M7: T20 research pass (SM-2 / FSRS, Aimchess) can start any time. T23 builder polish is UI-only.
- **Gotchas:** as before; plus the Write tool strips trailing spaces from edit patterns; React Flow controls are default-styled.
- **Commands to run:** `./ctx.sh sync` · `cd apps/desktop && npm test`

## 2026-11-19 00:30 · Stage-1 MVP: M1–M3 done, M4 half done
- **Done:** M1 layout, M2 board (graveyard, edge cases, Stockfish lite + eval bar), M3 repertoire in board + save back, M4 T3 walk / T4 import gate / T15 runs. All merged + pushed, `main@fd04a4a`.
- **In progress:** nothing uncommitted.
- **Next step:** T16 (Stockfish verdict on findings, add to repertoire, dismiss, open in board), then M5 builder (graph library is a 🟠 for Harry).
- **Open question for Harry:** bulk runs include every imported games folder, e.g. `lichess/theoneandonlylipika` (someone else's?). Restrict to chosen accounts?
- **Gotchas:** `tsc` before every commit with `set -o pipefail` (a piped `| head` once hid a failure). Real data uses chessgraph `childIds`: always read children via `childrenOf()`. Live tests that write data: back up `%APPDATA%/ChessBox/ChessBox-data` first and restore after. Dev app for screenshots: `npx electron-forge start -- --remote-debugging-port=9333` + Playwright `connectOverCDP` from the scratchpad; stopping the shell leaves forge/electron running, so kill them by command line containing `ChessBox\apps\desktop`.
- **Commands to run:** `./ctx.sh sync` · `cd apps/desktop && npm test` · type-check `npx --prefix apps/desktop tsc --noEmit -p tsconfig.json`

## 2026-11-18 17:20 · Workflow setup + cleanup
- **Done:** solo-agent-kit installed (branch mode). Committed the WIP (f317609), cleanup T1 (f7335b2). Filled the charter; migrated TODO/MASTER/ARCHITECTURE into plan/tasks/decisions.
- **In progress:** Harry is writing a feature md (1.0 goal, deadline, Stockfish, new features). Next session: turn it into tasks, decisions and plan milestones.
- **Next step:** read Harry's md and fill the Goal / deadline / Done-when / gates / milestones blanks; then T2 (pick a test runner: a 🟠 decision).
- **Gotchas:** never open any .env. Commits are Harry's `TYPE: message` style, with no Claude trailer. `main` is 2 commits ahead of origin, not pushed. The submodule has uncommitted edits of Harry's inside it; leave them alone.
- **Commands to run:** `./ctx.sh sync` · type-check `npx --prefix apps/desktop tsc --noEmit -p tsconfig.json`
