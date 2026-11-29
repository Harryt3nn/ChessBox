# ChessBox agents: restart guide (read first next time)

Written 2026-11-29 when Harry stopped all four agents. `TEAM.md` holds the rules; this file says **how to restart** and **where every agent stopped**.

## 1. Starting the team again (Harry)
1. Open 4 Claude Code sessions in the main checkout. Tell each one its number in the first message:
   - A1: "you are agent 1 of 4, the lead. Read agents/agents.md, then TEAM.md, then assign tasks."
   - A2: "you are agent 2, UI. Read agents/agents.md and agent-2.md, then wait for A1."
   - A3: "you are agent 3, security and pen testing. Read agents/agents.md and agent-3.md, then wait for A1."
   - A4: "you are agent 4, features. Read agents/agents.md and agent-4.md, then wait for A1."
2. A1 runs `ListAgents`, sends each peer an `ASK` for its number, then fixes the session names in `TEAM.md` (they change every restart).
3. A1 sends each agent its **Resume** line from §3 below as its first `TASK`.

Lanes (D55): **A1 Lead** · **A2 UI** · **A3 Security** · **A4 Features**. Tags in `tasks.md` / `decisions.md` written before 2026-11-29 use the old numbers (old A2 = now A4, old A3 = now A2, old A4 = now A3).

## 2. State at the stop
- **`main`:** e652ea7, pushed. 252 desktop tests (27 files), type-check clean, lint 0 errors / 4 warnings. Merged this session: T47, T42 + T43, T37, T46, T49.
- **Server:** paused (Harry: frontend first). Desktop's submodule pointer 0267f60 is behind server main 0c25879; the Pi runs 1717269. Bump goes with the deploy (T38).
- **Open branches** (all pushed, no uncommitted work unless noted):

| Branch @ sha | Owner | Task | Review state |
|---|---|---|---|
| `electron-permissions` @ a08a754 | A3 | T48 Electron permissions + IPC sender guard (D54) | A1, A2, A4 APPROVE. Waits only on Harry's Copy FEN / PGN click |
| `delete-games` @ 87f7052 | A4 | T44 main side: games:accounts / list / deleteGames / deleteAccount, scrub, D57 lock | A1 + A2 approved f16c201 (**stale**); 87f7052 fixes A3's CHANGES (deletes skip linked account folders). Needs A1, A2, A3 at 87f7052 |
| `settings-imported-games` @ a3f07ce | A2 | T44 UI: `ImportedGames` component, stacked on delete-games | REVIEW sent, none in yet. Review with `git diff origin/delete-games...origin/settings-imported-games` |
| `repertoire-tree-memory` @ e652ea7 | A4 | T50 flaky long-line test | Worktree made, no edits, not pushed |

## 3. Resume, per agent
- **A1 (lead):**
  1. Ask Harry for the 4 open items in §4.
  2. Re-review `delete-games` @ 87f7052, then `settings-imported-games`.
  3. Merge order: **T48 → T44 main → T44 UI**. Whichever of T44 / T48 lands second moves the 4 `games:*` handlers onto T48's `handle()` guard (agree it with A4 before merging).
  4. Put A3's T40 draft (`agents/T40-account-deletion-draft.md`, 5 🟠 blocks) and A4's open 🟠 (below) to Harry.
- **A2 (UI):** answer review comments on `settings-imported-games`. When T44 main is on `main`, rebase / merge it. Then wait for T44 wiring. Parked unless Harry says yes: board sizes to the window; neutral icon on "done, but…" toasts.
- **A3 (security):**
  1. Re-review `delete-games` @ 87f7052.
  2. Wire `<ImportedGames api={window.api} />` into `Settings.tsx` after Change password (Settings logic is A3's), and update the PRIVACY "no delete button yet" and README "Coming soon" lines in the same merge (T44 Done when).
  3. Then T51 (4 lint warnings; get a go from A4 for `validateChessGraphExport.ts` / `NoveltyFinder.tsx` and A1 for `renderer.tsx`).
- **A4 (features):** T50 in `repertoire-tree-memory`. Replace `lineTo`'s per-node line copies (`repertoireTree.ts:102`) with parent pointers and rebuild lines only for transposition targets. Run the 13 repertoireTree tests, then 10 full runs timing that test (baseline alone: 563 / 1,549 / 1,655 ms). If chess.js cost alone keeps it near 5 s, send a 🟠. After T50: F2 native Stockfish (D50, D58). Its IPC contract goes to A1 as a 🟠 first.

## 4. Waiting on Harry
1. **T48:** in `ChessBox-wt/electron-permissions/apps/desktop`, `npm start`, Copy FEN + Copy PGN on the board, paste both, close the app.
2. **🟠 from A4 (T44):** should `listGames` also skip linked folders for Novelty runs and the account list (lstat everywhere), not only for deletes? Changes reads outside deletes.
3. **T40 account deletion:** the 5 🟠 blocks in `agents/T40-account-deletion-draft.md`, plus: are there Postgres backups / dumps on the Pi?
4. **Small yes / no:** board resizes to the window (A2's ⛔ off-plan); neutral toast icon.
5. **Six leftover folders** in `ChessBox-wt/` (`contrast-fixes`, `reserved-ids-test`, `restyle-moodboard`, `sign-in-edge-cases`, `sign-out-always`, `test-lead`): `cmd /c rmdir` the `vendor\chessbox-server\node_modules\chessbox-api` (and `@chessbox\shared`) junction, then delete the few files left. Say "go" and A1 does it.

Follow-up candidates (not on the plan yet): atomic novelty writes (temp file + rename) and putting `weakpoints:queue` under `alongside()` (A3's notes on T44); a verdict saved mid-run can be overwritten (parked).

## 5. Lessons from 2026-11-29 (do these next time)
- **Check the sha before merging.** A1 merged T47 at 360dfa0 while two approvals named 9f5c178. Compare `git rev-parse --short origin/<branch>` with the approvals first.
- **`git rev-parse --short` takes one ref.** Two refs fail, and a `&&` chain stops silently before the merge.
- **Junctions block worktree removal.** `cmd /c rmdir` every junction first (TEAM.md rule 1), or the folder half-removes.
- **One dev app at a time** (port 9000). Ask who owns a PID before killing it; `taskkill /PID <pid> /T /F` when done.
- **Weigh a lock against long jobs.** D57's first pick (one lock for everything) would have frozen Novelty runs for a whole import; A4 caught it.
- **Peers send messages before they read a STOP.** After a STOP, reply "don't start X" to any message that names new work.
- **Real numbers come from Harry's real data sizes.** The Chess.com account holds 8,332 games, not the 4,396 White-only figure.
- **Temp files die.** Anything an agent writes to its scratchpad that matters gets copied into `agents/` or the plan docs.
