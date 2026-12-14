# ChessBox: decisions (why it's built this way)

The record of design choices, the features added and dropped, and the reasons. Read it when writing the README or a write-up, or when explaining the project. **Claude keeps it current without being asked** (CLAUDE.md §4).

**Rules:** facts only. A number appears only if it was measured or comes from a named source; otherwise `TBD (measure in <where>)`. **Status** is `Planned` · `Built` · `Verified` (measured, numbers filled in) · `Dropped` (kept, with the reason). Never delete an entry.

**Entry format**
```
### D<n> · <area> · <short title>: Status: <Planned|Built|Verified|Dropped> · Updated: <YYYY-MM-DD HH:MM>
- **Decision:** what was chosen (by whom, if not the builder).
- **Why:** the reasoning, tied to a goal or a measured fact.
- **Alternatives rejected:** what else, and why not.
- **Trade-off / risk:** what it costs, and the fallback.
- **Revisit if:** the condition that would change this.
- **Evidence:** numbers and source, or `TBD (...)`.
- **One-liner:** one sentence someone else could repeat.
```

---

*Entries D1–D9 and D11 were migrated on 2026-11-18 from `documentation/CHESSBOX_MASTER.md` and `ARCHITECTURE.md`. They record Harry's earlier choices as he documented them.*

### D1 · data model · Repertoires are graphs, not trees: Status: Built · Updated: 2026-11-18 17:20
- **Decision:** Nodes keep normal `childIDs` plus a separate `transpositionEdges[{targetId, move}]` edge type pointing at an existing node.
- **Why:** A tree has to duplicate every transposition; with an explicit edge, one canonical node is reached by several move orders.
- **Alternatives rejected:** a plain tree (duplicates); "two parents pointing at one node" (loses the move that made the edge).
- **Trade-off / risk:** walks must check both edge kinds, and the sanitiser has to cut cycles.
- **Revisit if:** the native graph builder needs a different shape.
- **Evidence:** `sanitiseImport.ts` cuts cycles with an iterative DFS.
- **One-liner:** Transpositions are first-class edges, so one position is one node.

### D2 · data format · chessgraph.net v3 compatible import: Status: Built · Updated: 2026-11-26 13:40
- **Decision:** Accept chessgraph exports (nodes as an array, `childIds` / `children`), normalised to `childIDs` in a `Record<id, Node>`.
- **Why:** Harry's existing repertoires were built in chessgraph; no native builder exists yet.
- **Alternatives rejected:** a custom-only format (would strand existing data).
- **Trade-off / risk:** older saved nodes keep `childIds` / `children` until that node is next saved; re-importing doesn't replace them (existing nodes win, `ImportService.ts`). Readers go through `childrenOf`, so every spelling works. Checked 2026-11-24 (A2): all 1,082 of Harry's nodes predate the sanitiser (file last written 18 Jul 2026); nothing broken. Re-checked 2026-11-26 (A2): every write path (import, `saveNodePatch`, new roots) writes `childIDs`. Latent edge: `sanitiseNode` (`sanitiseImport.ts:126`) takes the first *array* while `childrenOf` takes the first *non-empty* one, so `childIds: [], children: [x]` would lose its child on re-sanitise (0 such nodes in Harry's data); 🟢 one-line fix, A2.
- **Revisit if:** the native graph builder lands (export in the same format is Parked).
- **Evidence:** sanitiser + `validateChessGraphExport.ts`.
- **One-liner:** ChessBox reads chessgraph files natively.

### D3 · storage · Local filesystem for user data, Postgres for accounts: Status: Built · Updated: 2026-11-18 17:20
- **Decision:** Repertoires, nodes, games and the auth token go under `%APPDATA%/ChessBox/ChessBox-data/`. Accounts (and later derived analysis records) go in Postgres on the Pi.
- **Why:** Source data is large, per-user, edit-heavy and needs no relational queries. Aggregates like "how often does this deviation happen" are relational.
- **Alternatives rejected:** everything on the server (the Pi becomes the bottleneck and the app stops working offline).
- **Trade-off / risk:** no cross-device sync of repertoires.
- **Revisit if:** multi-device or a community platform becomes a goal.
- **Evidence:** ARCHITECTURE.md "Data Storage on Disk".
- **One-liner:** Raw data stays on your machine; only accounts live on the server.

### D4 · compute placement · Analysis runs client-side: Status: Built · Updated: 2026-11-24
- **Decision:** The graph walk and deviation detection run in the Electron main process. The server only ever receives aggregated output.
- **Why:** A single Pi would be the bottleneck for every user's analysis. Client-side keeps the server thin and stateless.
- **Alternatives rejected:** server-side processing.
- **Trade-off / risk:** analysis speed depends on the user's machine.
- **Revisit if:** a mobile client needs results it can't compute.
- **Evidence:** TBD (measure walk time when T3 lands).
- **One-liner:** Your PC does the thinking; the Pi just stores results.

### D5 · repo layout · Desktop repo + server submodule: Status: Built · Updated: 2026-11-18 17:20
- **Decision:** `ChessBox` (desktop) and `chessbox-server` (API + `@chessbox/shared`), linked as a git submodule at `vendor/chessbox-server`.
- **Why:** The server deploys on its own to the Pi, while the client keeps full tRPC type inference from `AppRouter`.
- **Alternatives rejected:** the old npm-workspaces monorepo.
- **Trade-off / risk:** path resolution is wired in three places (tsconfig paths, webpack `resolve.alias` in main + renderer, ForkTsChecker `configFile`). Client and server can drift (see D9).
- **Revisit if:** a published shared package is worth the extra step.
- **Evidence:** commit a37f968.
- **One-liner:** Two repos, one shared type contract via a submodule.

### D6 · network · API reachable only over Tailscale: Status: Built · Updated: 2026-11-18 17:20
- **Decision:** No public port-forwarding. Plain HTTP on :3001 inside the WireGuard tunnel; Postgres is not published outside the compose network; CORS uses an allow-list (`CORS_ORIGINS`).
- **Why:** The tunnel encrypts the traffic, and nothing is exposed to the internet.
- **Alternatives rejected:** a public API with HTTPS (more attack surface for a single user).
- **Trade-off / risk:** only devices on the tailnet can use the app's online features.
- **Revisit if:** other users or a community platform.
- **Evidence:** ARCHITECTURE.md "Security".
- **One-liner:** The server is invisible to the internet.

### D7 · auth · Argon2id, timing-safe login, JWT sessions: Status: Built · Updated: 2026-11-18 17:20
- **Decision:** Argon2id (64 MB, 3 iterations) via `hash-wasm`, compared against a dummy hash when the user doesn't exist. JWT sessions encrypted at rest with Electron `safeStorage`, with no server-side revocation. Rate limits: global 300/min/IP, 10 per 15 min per user on account linking, max 10 calls per batch.
- **Why:** Resists brute force and username enumeration.
- **Alternatives rejected:** weaker legacy hashes.
- **Trade-off / risk:** login / register have no dedicated limit yet (T5). Limits live in memory and reset on restart.
- **Revisit if:** more than one API instance (Redis).
- **Evidence:** JWT expiry is TBD: 3 days (ARCHITECTURE.md) vs. 7 (old TODO).
- **One-liner:** Strong hashing, no account enumeration, encrypted local session.

### D8 · trust boundary · Sandboxed renderer, main re-sanitises everything: Status: Built · Updated: 2026-11-18 17:20
- **Decision:** `sandbox: true`, context isolation, no Node integration; new windows and navigation blocked. The renderer reads only dialog-picked files (≤20 MB). Main re-runs `sanitiseImport()` on every IPC payload, and ids that become file names match `[A-Za-z0-9_-]{1,64}`.
- **Why:** A `../` id was a real path-traversal bug before this.
- **Alternatives rejected:** trusting renderer payloads.
- **Trade-off / risk:** the CSP still allows `unsafe-eval` and the dev websocket (Parked).
- **Revisit if:** never loosened; only tightened.
- **Evidence:** the 13-case sanitiser script was run once but isn't in the repo (T2).
- **One-liner:** The UI is untrusted; the main process checks everything.

### D9 · auth features · Email verification / reset / sign-out-everywhere reverted: Status: Dropped · Updated: 2026-11-18 17:20
- **Decision:** Built, then reverted on 2026-10-05; the desktop UI (VerifyEmail, SecurityCard) was removed in f317609.
- **Why:** The desktop build and the deployed server got out of step, and sign-in broke.
- **Alternatives rejected:** patching forward on mismatched versions.
- **Trade-off / risk:** no password recovery for now.
- **Revisit if:** rebuilt with the server deployed first (Parked).
- **Evidence:** CHESSBOX_MASTER.md §2.
- **One-liner:** Pulled because client and server drifted; deploy the server first next time.

### D10 · hygiene · Removed dead code and unused deps, declared real deps: Status: Built · Updated: 2026-11-18 17:20
- **Decision:** Deleted unused files and deps (see the tasks.md Done log). Declared react, react-dom, @trpc/server (11.18.0, the exact peer of @trpc/client) and @electron-forge/shared-types. Deleted the monorepo-era root `node_modules` (928 MB, no root `package.json`). Untracked `.vscode/settings.json`. Harry approved the sweep.
- **Why:** The undeclared deps only resolved by hoisting luck; the root modules were leftovers.
- **Alternatives rejected:** keeping them "just in case".
- **Trade-off / risk:** `.vscode/settings.json` (DB connection details) is still in public git history.
- **Revisit if:** a removed dep is needed again (`reactflow` / `dagre` may come back for a graph view).
- **Evidence:** f7335b2; `tsc` 0 errors and `electron-forge package` succeed without the root modules.
- **One-liner:** The repo now builds from what it declares.

### D11 · novelty finder · Layered data + deterministic walk: Status: Built · Updated: 2026-11-24
- **Decision:** Four layers: games (fs) → repertoires + nodes (fs) → match records (derived) → deviation catalogue (derived, one row per `(repertoireId, nodeId, move, sourceType)` with a `count`). Walk ply by ply from the root. A user move must match the single intended child, or it's a `prep-miss`. An opponent move may match a child or a transposition edge, or it's an `opponent-gap`. The deepest same-side walk is the best fit; below a minimum depth the game is discarded. Deviation status goes `new` → `dismissed` / `added`.
- **Why:** The single-response constraint makes matching deterministic, with no fuzzy search. Derived layers can always be wiped and re-walked safely.
- **Alternatives rejected:** fuzzy best-fit matching.
- **Trade-off / risk:** depends on T4. The derived-layer location (Postgres vs. local) is Pending.
- **Revisit if:** Harry's feature md changes the design.
- **Evidence:** built in T3 + T15 (walk, results saved locally per D16 / D18; tests in `NoveltyRunner.test.ts`); run on the Italian: 4,396 games in 22 s, walk ~3 ms / game (📊 Latest).
- **One-liner:** Walk the game down your graph and stop at the first surprise.

### D12 · testing · Vitest, test-first bug fixing: Status: Built · Updated: 2026-11-18 18:10
- **Decision:** Harry picked Vitest 5.1 as the test runner (`npm test`, config `apps/desktop/vitest.config.mts`, tests in `src/**/*.test.ts`). Every bug fix starts with a failing test.
- **Why:** zero-config TypeScript/ESM, a Jest-style API, and easy mocking of `electron` and `fetch`.
- **Alternatives rejected:** Jest + ts-jest (fiddly ESM / alias config, slower); `node:test` (clunky module mocking, aliases need a custom loader).
- **Trade-off / risk:** pulls in Vite as a dev dependency next to the webpack build. No DOM tests yet (that needs jsdom + Testing Library).
- **Revisit if:** component tests are needed (add jsdom), or the suite gets slow.
- **Evidence:** 46 tests in 6 files; the run takes about 0.7 s for the sanitiser file alone (local).
- **One-liner:** Every bug gets a failing test before it gets a fix.

### D13 · failure mode · Startup session check survives the server being offline: Status: Built · Updated: 2026-11-18 19:00
- **Decision:** Harry picked: `restoreAuthToken` clears the saved token only when the server answers `UNAUTHORIZED`, or `NOT_FOUND` for a deleted account (added 2026-11-18 at Harry's request). A network error or any other server error → `unverified`: the token is kept, the app stays unlocked, and a toast says the server can't be reached.
- **Why:** the Pi or Tailscale being down says nothing about whether the session is valid. Before this, you were signed out every time.
- **Alternatives rejected:** keep "any error signs you out".
- **Trade-off / risk:** while `unverified`, `currentUser` is null, so game imports ask you to sign in. Any other server error (e.g. 500) keeps the token.
- **Revisit if:** offline mode needs the cached user (e.g. imports while offline).
- **Evidence:** `src/trpc.test.ts` covers accepted / missing / rejected / unreachable / 500.
- **One-liner:** An unreachable server no longer logs you out.

### D14 · engine · Stockfish as WASM in a Web Worker, lite + full: Status: Built (lite + full single-threaded) · Updated: 2026-11-24
- **Decision:** Harry picked: the `stockfish` npm package (v18, GPL-3, already installed). The lite build (≈7 MB) powers the live eval bar; the full multi-threaded build (≈113 MB) is used for deep novelty checks. One UCI wrapper, so the engine can be swapped later.
- **Why:** no new dependency, runs offline, never blocks the board; the full build gives "high power" where it matters.
- **Alternatives rejected:** a native Stockfish binary in main (strongest, but a new ~80 MB per-OS artifact to ship and update); lite only (too weak for judging novelties).
- **Trade-off / risk:** roughly half native speed (to measure); the full build needs cross-origin isolation (COOP/COEP) for threads. GPL: Stockfish stays a separate file with its licence, never copied into ChessBox code.
- **Revisit if:** deep checks are too slow → native binary behind the same interface.
- **Change (2026-11-19, Harry approved):** the full build runs **single-threaded** for now. The multi-threaded build needs cross-origin isolation (COOP/COEP headers), which the packaged app's `file://` page can't get without more work. Same network strength, just slower.
- **Change (2026-11-24, Harry: "you decide", took the rec):** stay single-threaded (option C). Rejected for now: A `app://` scheme + COOP/COEP (proven in a scratch harness, but every cross-origin asset and the tRPC calls then need CORS / CORP headers; full smoke test needed); B native binary in main (~80 MB per OS, new process, GPL binary). A is the planned upgrade if D38's measured background pass is too slow; full verdict engine first, live board stays lite single.
- **Evidence:** lite, timed 2026-11-24 by A3 (hidden Electron 42.11.18 window, real `stockfish-18-lite-single` worker, MultiPV 2, Threads 1, 3 runs each, Ryzen AI 7 350): load 304 ms · start d15 0.37–0.43 s, d20 3.24–3.65 s · sharp Dragon d15 0.57–0.79 s, d20 6.0–7.2 s · R endgame d15 0.21–0.22 s, d20 1.77–1.95 s · 0.39–0.74 M nps. Threads test (sharp, MultiPV 1, one run, `app://` + COOP/COEP scratch harness): lite 1T d20 2.06 s / 0.61 M nps, lite 4T d20 1.34 s / 2.65 M nps; full 1T d18 2.91 s / 0.24 M nps, full 4T d18 1.47 s / 1.19 M nps (multi-threaded depth times are noisy; nps is the steadier number). Earlier: lite depth 20 after 1.e4 e5 2.Nf3 within ~9 s (observed, not timed). Full single-threaded: depth 18 verdict (two searches) in 4.0 s in the dev app. Full: TBD (T16). Loaded via webpack `?url` assets: the worker gets `script.js#<wasm url>`.
- **One-liner:** A small engine for instant feedback, a big one for verdicts.

### D15 · novelty finder · The user picks the repertoire; it is a Toolkit tool: Status: Built · Updated: 2026-11-19 00:30
- **Decision:** Harry: before running (one game or in bulk), the user chooses which repertoire to check against. No auto-matching. Novelty Finder lives in the Toolkit, like WeakPoints.
- **Why:** the user knows what they were playing; no fuzzy best-fit logic.
- **Alternatives rejected:** auto-picking the deepest-matching repertoire (from D11).
- **Trade-off / risk:** a game that doesn't follow the chosen repertoire just gives an early deviation or novelty.
- **Revisit if:** bulk runs across many repertoires get tedious.
- **Evidence:** n/a.
- **One-liner:** You choose the repertoire; the finder checks your games against it.

### D16 · storage · Novelty results stored locally: Status: Built · Updated: 2026-11-19 00:30
- **Decision:** Harry: local filesystem, next to the existing data at `%APPDATA%/ChessBox/ChessBox-data/` (on his machine `C:\Users\harry\AppData\Roaming\ChessBox\ChessBox-data\`), in a new `novelty/` folder. Exact format shown to Harry before it is written (T15).
- **Why:** repertoires and games are already local; works offline; no server work for the MVP.
- **Alternatives rejected:** Postgres on the Pi now (D11's sketch).
- **Trade-off / risk:** not synced between devices.
- **Revisit if:** repertoires move to a server in stage 2.
- **Evidence:** n/a.
- **One-liner:** Results live next to your games.

### D17 · data model · Exactly one prepared reply on your move: Status: Built · Updated: 2026-11-19 00:30
- **Decision:** Harry: one prepared reply to every position where it's the user's move (D11's single-response constraint). The editor blocks a second; imports flag violations to resolve. "Acceptable alternatives" (other theory or good moves that shouldn't count as a deviation) are a stage-2 idea.
- **Why:** a deviation is then unambiguous, and drills have one right answer.
- **Alternatives rejected:** allowing several replies now.
- **Trade-off / risk:** chessgraph files with several replies need resolving on import.
- **Revisit if:** stage 2 adds alternatives.
- **Evidence:** n/a.
- **One-liner:** One right answer per position, for now.

### D18 · storage · Novelty results: one JSON file per repertoire: Status: Built · Updated: 2026-11-19 00:30
- **Decision:** Harry picked `ChessBox-data/novelty/<repertoireId>.json` holding `games` (per-game result keyed `<site>:<gameId>`, with the moves to the surprise as `line`), `findings` (keyed `nodeId|move|kind`, with count, lastSeen, status new/dismissed/added, optional engine eval) and `nodeHits` (how often each repertoire node was reached).
- **Why:** one read + one write per run; per-game results are the source, findings and hits are recomputed from them (D11), so re-runs never double-count; status and eval carry over.
- **Alternatives rejected:** one small file per finding in `deviations/` and `novelties/` folders (thousands of files, more writes).
- **Trade-off / risk:** the file grows with games (~4k per account today); fine as JSON at this size.
- **Revisit if:** results move to a server (stage 2).
- **Evidence:** walk on real data: 8,340 Chess.com games, ~3 ms per game (measured in a throwaway vitest run, 2026-11-18).
- **One-liner:** Each repertoire keeps its own record of how your games went against it.

### D19 · novelty finder · You pick which imported accounts count: Status: Built · Updated: 2026-11-19 01:10
- **Decision:** Harry: the Novelty Finder lists every imported account folder (`<site>/<username>`) with checkboxes; the selection is remembered per repertoire in its novelty file (`accounts`). Default: all.
- **Why:** imported folders can include other people's accounts (e.g. `lichess/theoneandonlylipika`, ~225 games); works offline, unlike using Settings' linked names.
- **Alternatives rejected:** only accounts linked in Settings (needs the server); keep all folders.
- **Trade-off / risk:** one more control on the page.
- **Revisit if:** accounts move server-side.
- **Evidence:** first bulk run counted 4,396 games, ~225 of them from a second Lichess account.
- **One-liner:** Only your games count, and you decide which those are.

### D20 · dependency · React Flow + dagre for the repertoire builder: Status: Built · Updated: 2026-11-19 01:10
- **Decision:** Harry picked `@xyflow/react` (React Flow) to draw the repertoire graph and `dagre` for a top-down layered layout (M5 / T17).
- **Why:** nodes are React components (mini boards, comments, edit controls), pan / zoom / drag built in; dagre lays out ~900-node trees.
- **Alternatives rejected:** Cytoscape.js (fast canvas, but custom node content is harder); a research pass first.
- **Trade-off / risk:** two new dependencies; very large graphs may need collapsing branches for speed.
- **Revisit if:** 900+ node repertoires feel slow.
- **Evidence:** the 888-node White Aggressive Italian renders in ~1.2 s in the dev app (observed 1,184 / 1,281 ms). Versions pinned to stable releases: `@xyflow/react` 12.12.0 (not the 2-day-old 13.0 major), `@dagrejs/dagre` 3.1.3 (the maintained, typed `dagre`).
- **One-liner:** A React canvas for graphs plus an automatic layout.

### D21 · training · WeakPoints scheduled with FSRS (ts-fsrs 5.4.2): Status: Verified · Updated: 2026-11-21 00:40
- **Decision:** Harry picked FSRS via `ts-fsrs` 5.4.2 (MIT, no dependencies, Node ≥ 20), default parameters, desired retention 90%. A card = one prepared reply on your move, drilled as a short sequence (starting 2–3 moves earlier, opponent moves auto-played), auto-graded: wrong move → Again, right first time → Good.
- **Why:** FSRS beat SM-2 on 99.6% of ~10k benchmarked Anki collections and is Anki's built-in alternative (research Pass 1).
- **Alternatives rejected:** SM-2 by hand (less accurate, can't be tuned); `ts-fsrs` 6.0 (3 weeks old, Node ≥ 24, adds a dependency).
- **Trade-off / risk:** a new dependency; no source measures FSRS on chess-move cards.
- **Revisit if:** enough review history builds up to fit parameters (separate optimiser package).
- **Evidence:** research.md Pass 1. In-app (2026-11-21): Harry drilled both repertoires in the dev app (15 graded reviews saved by 2026-11-20 20:02 UTC).
- **One-liner:** The drills come back just before you'd forget them.

### D22 · storage · WeakPoints schedules in weakpoints/<repertoireId>.json: Status: Built · Updated: 2026-11-20 21:45
- **Decision:** Harry: one local file per repertoire in `ChessBox-data/weakpoints/`, cards keyed by repertoire node id (FSRS state + review log), separate from `novelty/`.
- **Why:** re-running the novelty finder (which rebuilds its derived data) never touches drill history.
- **Alternatives rejected:** a `cards` section inside the novelty file.
- **Trade-off / risk:** two files per repertoire; a deleted repertoire must remove both.
- **Revisit if:** data moves to a server.
- **Evidence:** n/a.
- **One-liner:** Your practice history lives on its own.

### D23 · training · A deviation within 0.3 pawns of the prepared move isn't drilled: Status: Built · Updated: 2026-11-20 21:45
- **Decision:** Harry: if full Stockfish rates the deviation within 0.3 pawns (TUNE) of the prepared move, it isn't drilled as a mistake; deviations without a verdict are drilled.
- **Why:** system.md: "a deviation doesn't necessarily mean it's a bad move… should be taken into account by stockfish".
- **Alternatives rejected:** drill every deviation; decide each one by hand.
- **Trade-off / risk:** needs the score after the prepared move too, so the verdict gains a third search (~2 s more).
- **Revisit if:** the threshold skips moves Harry wants drilled, or vice versa.
- **Evidence:** TBD (how many of the 154 Italian deviations fall inside 0.3).
- **One-liner:** Only real mistakes become drills.

### D24 · auth · Sessions last 3 days: Status: Built · Updated: 2026-11-20 19:00
- **Decision:** Harry: JWT expiry is the standard 3 days. 7 was only ever temporary.
- **Why:** shorter-lived tokens limit the damage of a leaked token, and the server has no revocation (README, Security).
- **Alternatives rejected:** 7 days (temporary value, now retired).
- **Trade-off / risk:** you sign in again every 3 days.
- **Revisit if:** sign-in every 3 days gets annoying enough to justify refresh tokens.
- **Evidence:** `apps/api/src/routers/auth.ts:10` signs with `expiresIn: '3d'` (server `48a45b3`).
- **One-liner:** A login token lasts 3 days.

### D25 · security · Server hardening (Harry's edits, committed 2026-11-20): Status: Verified · Updated: 2026-11-20 20:30
- **Decision:** Harry: env vars checked at startup; CORS allow-list (`localhost:3000`, `null`); rate limits 300/min per IP and 10 account links per 15 min per user (in memory); 64 KB body, 10 calls per batch; `user.me` selects safe fields only; production errors hide internals; Postgres not published; container runs as `node` and runs `prisma migrate deploy` on start; chess usernames limited to `[A-Za-z0-9_-]`, 8 s upstream timeout.
- **Why:** the API was open to any origin, leaked `passwordHash` through `user.me`, and published Postgres on the Pi.
- **Alternatives rejected:** none recorded.
- **Trade-off / risk:** rate limits reset on restart and won't work across several instances (one Pi, so fine).
- **Revisit if:** the API is exposed beyond Tailscale (needs HTTPS) or runs as more than one instance.
- **Evidence:** deployed 2026-11-20; from the desktop over Tailscale: `GET /` → `{"ok":true}`, a foreign `Origin` gets no `Access-Control-Allow-Origin`; the dev app signs in and uses every account call.
- **One-liner:** The server only trusts the app, limits abuse and never sends secrets.

### D26 · security · Login and register rate limits: Status: Built · Updated: 2026-11-20 19:50
- **Decision:** Harry (option A): login = 10 failed tries per 15 min per IP + username, reset on a successful login; register = 5 per hour per IP. Numbers are (TUNE). Re-auth checks in D28 count as login tries.
- **Why:** stops password guessing without letting someone lock you out from every machine; a success resets so typos never lock you out.
- **Alternatives rejected:** per IP only (B: misses nothing on Tailscale but shares a budget per IP); per username only (C: anyone can lock you out).
- **Trade-off / risk:** many usernames from one IP are only held back by the 300/min global limit. Counters are in memory and reset on restart.
- **Revisit if:** the API leaves Tailscale, or the numbers lock Harry out.
- **Evidence:** 6 server tests (`credentials.test.ts`): 11th try blocked even with the right password, other IP unaffected, success clears the count, case-insensitive, 6th sign-up refused, re-auth shares the limit; removing the reset turns its test red. Server `1717269`, deployed 2026-11-20 (limits not hit live).
- **One-liner:** Ten wrong passwords and that login waits 15 minutes.

### D27 · auth · Changing your password doesn't sign out other devices (for now): Status: Dropped (replaced by D43, 2026-11-24) · Updated: 2026-11-24
- **Decision:** Harry (option A, **for now: must be revisited**): existing tokens stay valid until they expire (at most 3 days, D24).
- **Why:** no schema change, consistent with D9 (sign-out-everywhere reverted 2026-10-05); behind Tailscale a stolen token is unlikely.
- **Alternatives rejected (for now):** B: `passwordChangedAt` column, tokens issued before it rejected in `createContext`, the changing device gets a fresh token (one migration).
- **Trade-off / risk:** a leaked token survives a password change for up to 3 days.
- **Revisit if:** before the API is exposed beyond Tailscale, or before stage 2, whichever is first. Tracked in `plan.md` §0 Pending and `tasks.md` 🅿️ Parked.
- **Evidence:** n/a.
- **One-liner:** A new password doesn't kick out old logins yet; that's a known gap to close.

### D28 · contract · Change password / username API: Status: Verified · Updated: 2026-11-20 20:30
- **Decision:** Harry (option A): `user.changePassword({ currentPassword, newPassword })` → `{ ok: true }`; `user.changeUsername({ password, newUsername })` → `{ username }`. Wrong password → `UNAUTHORIZED` "Current password is incorrect"; taken name → `CONFLICT` "Username already taken". The token is unchanged (it holds the user id).
- **Why:** the username is half the login, so changing it is as sensitive as the password; an unlocked laptop can't take the account.
- **Alternatives rejected:** B: only password change re-asks the password.
- **Trade-off / risk:** one extra field per form.
- **Revisit if:** email change or account deletion are added (same re-auth rule).
- **Evidence:** 10 server tests: new hash stored / old rejected, wrong password keeps the hash, password and username rules enforced, signed-out → `UNAUTHORIZED`, deleted account → `NOT_FOUND`, rename then sign in with the new name, taken name → `CONFLICT` (via the unique index, so a race can't double-claim), same name is a no-op. Server `1717269`, deployed; Harry changed username and password in the app on a `dev` account and signed back in (2026-11-20).
- **One-liner:** Changing your login details asks for your password again.

### D29 · tooling · Server tests run on Vitest too: Status: Built · Updated: 2026-11-20 19:50
- **Decision:** Harry: the server (`apps/api`) uses Vitest 5.1.1 as a devDependency, like the desktop (D12). `npm test` in `vendor/chessbox-server/apps/api`.
- **Why:** same runner and API in both repos; T19 had to be tested on the server.
- **Alternatives rejected:** Node's built-in `node --test` (no new dependency, but a different API and weaker output).
- **Trade-off / risk:** one more dev dependency; the Docker image's `npm ci` installs dev deps too, so the image is a bit bigger.
- **Revisit if:** the image size on the Pi matters (`npm ci --omit=dev` would need tsx and prisma moved to dependencies).
- **Evidence:** 17 tests in ~26 s (Argon2id hashing dominates).
- **One-liner:** Both repos test with Vitest.

### D30 · storage · weakpoints/<id>.json = FSRS state + full review log: Status: Verified · Updated: 2026-11-21 00:40
- **Decision:** Harry (took Claude's rec): `{ version: 1, repertoireId, updatedAt, cards: { "<nodeId>": { source, fsrs, log: [{ at, rating, played }] } } }`, keyed by the node where it's your move (same `nodeId` as a deviation `Finding`).
- **Why:** fitting FSRS parameters later (D21 "Revisit if") needs full review history; `version` lets a future format spot old files.
- **Alternatives rejected:** state only (history lost for good); state + last 20 reviews (the optimiser needs full histories).
- **Trade-off / risk:** the file grows ~40 bytes per review (estimate, not measured).
- **Revisit if:** the file gets big enough to slow loading.
- **Evidence:** TBD (measure file size after a month of drills). Sync + queue on the 1,082-node data: Italian ~130 ms, 1.e4 12–21 ms warm (each node replayed once; was 385–603 ms replaying every line from the root), measured in Vitest on `weakpoints-drills`. In-app (2026-11-21): review log in the real file holds rating + played move, e.g. [[3,"e4"],[3,"Nf3"],[3,"d4"],[1,"Bc4"]] on the 1.e4 Repertoire.
- **One-liner:** Every drill you do is kept, not just the next due date.

### D31 · storage · Verdicts store numeric scores from your side: Status: Built · Updated: 2026-11-20 21:45
- **Decision:** Harry (took Claude's rec): `Finding.eval` gains `playedCp` and `preparedCp`, centipawns from the repertoire side; a mate counts as ±100 pawns. The display string stays. Old verdicts without `preparedCp` count as "no verdict" (drilled, D23) until re-evaluated.
- **Why:** store data, not presentation; D23's comparison becomes one subtraction.
- **Alternatives rejected:** parse the `"+0.35"` / `"#3"` strings.
- **Trade-off / risk:** the 12 existing verdicts need Evaluate again to be filtered.
- **Revisit if:** n/a.
- **Evidence:** n/a.
- **One-liner:** Scores are saved as numbers so they can be compared.

### D32 · contract · WeakPoints scheduling runs in main; renderer only reports right / wrong: Status: Verified · Updated: 2026-11-21 00:40
- **Decision:** Harry (took Claude's rec): `weakpoints:queue(repId)` returns due + new cards with their lead-in lines; `weakpoints:grade(repId, nodeId, correct: boolean, played: SAN)`. **Amended 2026-11-20 22:00:** `played` added (validated `[A-Za-z0-9=+#-]{2,10}`) because D30's log keeps the move; Harry's rule: on a conflict the earlier decision wins. Main builds the pool, runs `ts-fsrs` on its own clock, saves.
- **Why:** a boolean is trivial to re-sanitise (D8); the nodes and novelty file already live in main (D4).
- **Alternatives rejected:** renderer runs FSRS and sends whole cards (main must validate ~10 untrusted fields; ts-fsrs in the renderer bundle).
- **Trade-off / risk:** one IPC round trip per grade.
- **Revisit if:** another tool needs to schedule cards from the renderer.
- **Evidence:** n/a. In-app (2026-11-21): every grade in the real files came through `weakpoints:grade` with a validated SAN.
- **One-liner:** The window says "right" or "wrong"; the main process decides when you see it again.

### D33 · training · What becomes a WeakPoints card (TUNE): Status: Built · Updated: 2026-11-20 21:45
- **Decision:** Harry (took Claude's rec): only positions your games reached. Deviations: non-dismissed, outside 0.3 (D23), due now. Rare: your-move positions hit 1–2 times. Strong: hit ≥ 5, never deviated. Rare + strong enter at 10 new per day, rare first. Dismissed deviations are skipped.
- **Why:** `system.md` builds WeakPoints from the novelty-finder data.
- **Alternatives rejected:** count never-reached (0-hit) positions as rare (months-long new queue on the 888-node Italian); every your-move node is a card (Chessable model, drifts from "weak points").
- **Trade-off / risk:** lines you never reach are never drilled.
- **Revisit if:** the queue runs dry, or the numbers feel off.
- **Evidence:** White Aggressive Italian (real data, 2026-11-20): 96 deviation, 37 rare, 42 strong candidates; the first sync makes 106 cards (96 deviations + the 10 new / day). 1.e4 Repertoire: 9 deviation, 6 strong, 15 cards.
- **One-liner:** Your mistakes, your rarely seen lines, and now and then your strong ones.

### D34 · training · Only the target move of a drill is graded: Status: Built · Updated: 2026-11-20 21:45
- **Decision:** Harry (took Claude's rec): a drill starts 2 of your moves before the target (TUNE); a wrong lead-in move shows the right one and carries on ungraded; only the target card gets Again / Good.
- **Why:** FSRS assumes one review per card when it's due; grading lead-ins would review cards early and stop strong ones stretching out.
- **Alternatives rejected:** grade every your-move in the sequence that is a card.
- **Trade-off / risk:** lead-in mistakes go unrecorded.
- **Revisit if:** lead-in moves keep slipping.
- **Evidence:** n/a.
- **One-liner:** One drill, one grade.

### D35 · failure modes · WeakPoints file and repertoire changes: Status: Built · Updated: 2026-11-20 22:00
- **Decision:** Harry (took Claude's rec): an unreadable file is renamed `<id>.corrupt-<time>.json`, a fresh one starts, toast. A card whose node is deleted is dropped; a card whose prepared reply changed resets to New (log kept). No novelty file → "Run the Novelty Finder on this repertoire first" with a button there.
- **Why:** fail safe without deleting anything; old history must not grade you against a move you no longer play.
- **Alternatives rejected:** block WeakPoints until the file is fixed by hand; keep orphaned / changed cards and skip them.
- **Trade-off / risk:** a corrupt file resets the schedule (the backup keeps it). If the rename fails, the load throws rather than overwrite the file. A card stays scheduled when its deviation is later dismissed or re-checked within 0.3 (only a deleted node drops it); confirmed by Harry 2026-11-20 22:00.
- **Revisit if:** n/a.
- **Evidence:** n/a.
- **One-liner:** Bad data is set aside, never lost, and never blocks training.

### D36 · training · WeakPoints has three modes: Focused, Mistakes only, Random: Status: Built · Updated: 2026-11-21 00:10
- **Decision:** Harry: **Focused** = the full D33 pool (deviations + rare + strong, FSRS); **Mistakes only** = deviation cards only (same FSRS schedule); **Random** = random sequences from the repertoire, mainly for when there's no game data.
- **Why:** Harry wanted both "targeted at what I'm weak at" and the broader refresh, as separate choices, plus something that works without novelty data.
- **Alternatives rejected:** picking only one of Focused-as-D33 or deviations-only.
- **Trade-off / risk:** three modes to explain on one page.
- **Revisit if:** one mode is never used.
- **Evidence:** n/a.
- **One-liner:** Drill everything, only your mistakes, or random lines.

### D37 · training · Random mode saves nothing and runs in the renderer: Status: Built · Updated: 2026-11-21 00:10
- **Decision:** Harry: Random drills are practice only: no FSRS, no file writes. Built in the window from the repertoire it already loads, so no new IPC.
- **Why:** a practice path with no side effects can't fill the schedule with arbitrary positions, and D33 stays intact.
- **Alternatives rejected:** a random mistake becomes a Focused card (needs a new IPC call and card source, changes D33); log attempts without scheduling (a second history with no use yet).
- **Trade-off / risk:** mistakes in Random are forgotten.
- **Revisit if:** Harry wants Random mistakes to feed Focused.
- **Evidence:** n/a.
- **One-liner:** Random is free practice; it never touches your schedule.

### D38 · analysis · Deviations are checked by Stockfish automatically; the Evaluate button goes: Status: Verified · Updated: 2026-11-21 00:40
- **Decision:** Harry (took Claude's rec): after a novelty run, and when the page opens, the Novelty Finder checks every deviation without a prepared-move score in the background (full Stockfish, depth 18, the page's worker), showing progress; each verdict is saved as it lands, so leaving the page and coming back resumes. The Evaluate / Re-check buttons are removed.
- **Why:** Harry found the button redundant next to Board; D23 (earlier decision, so it wins) needs a verdict on each deviation.
- **Alternatives rejected:** keep the button, relabelled (only works if pressed); remove it and drop D23 (overrides an earlier decision).
- **Trade-off / risk:** first pass ~6 s per deviation (estimate from the measured ~4 s for two searches), ~10 min for the Italian's 96; novelties no longer get new verdicts (existing ones still show).
- **Revisit if:** the background check makes the page sluggish.
- **Evidence:** TBD (measure the first pass on the Italian). In-app (2026-11-21): in the dev app the background check finished 33 of 33 deviations on the 1.e4 Repertoire; timing not measured, Italian (147) not run yet.
- **One-liner:** Stockfish checks your deviations by itself.

### D39 · training · Deviations on your first 2 moves aren't drilled (TUNE): Status: Built · Updated: 2026-11-21 00:10
- **Decision:** Harry (took Claude's rec): WeakPoints skips deviations on your first 2 moves (you were playing a different opening). The Novelty Finder still lists them. Existing cards for those positions stay in the file (D35) but aren't queued.
- **Why:** Harry got "wrong first move" drills from games where he played another opening.
- **Alternatives rejected:** a new "different opening" outcome in the walk and novelty file (changes D11 / D18, re-run needed).
- **Trade-off / risk:** a real mistake on move 1–2 never gets drilled.
- **Revisit if:** early mistakes matter, or move 3 deviations are also "other openings".
- **Evidence:** n/a.
- **One-liner:** Playing another opening isn't a mistake to drill.

### D40 · training · Drills can be limited to one branch of the repertoire: Status: Built · Updated: 2026-11-21 00:10
- **Decision:** Harry (took Claude's rec): a picker lists the repertoire's main branches (the first point where the opponent has several replies, e.g. "1.e4 e6"), plus Everything. A position belongs to a branch when the branch node is on its parent chain (a transposed position follows its main parent, like D34). Applies to all three modes. `weakpoints:queue` gains `mode` and an optional `branchNodeId` (D32 extended).
- **Why:** Harry wants e.g. French-only drills in the White Aggressive Italian; an opening is a subtree.
- **Alternatives rejected:** named openings from a bundled ECO table (new data dependency; can be layered on later); user tags (everything must be tagged first).
- **Trade-off / risk:** branches are labelled by moves, not opening names.
- **Revisit if:** names are wanted (add the lichess chess-openings table on top).
- **Evidence:** n/a.
- **One-liner:** Drill just the French, or everything.

### D41 · training · Random drills play forward from a random point: Status: Built · Updated: 2026-11-21 00:10
- **Decision:** Harry (took Claude's rec): pick a random your-move position (in the chosen branch), you play your next N moves (1–10, default 5, set on the page), the opponent's replies are picked at random from the repertoire's branches; ends early at the end of a line. Every move you play is scored for the session only (D37).
- **Why:** "random sequences partway through the rep, about 5 moves", length set by the user.
- **Alternatives rejected:** backward to a random position (only the last move tested; deep lines over-picked).
- **Trade-off / risk:** short lines give drills shorter than N.
- **Revisit if:** it keeps landing in the same lines.
- **Evidence:** n/a.
- **One-liner:** Five moves of your prep from somewhere random.

### D42 · process · Four agents, every branch reviewed by all four: Status: Built · Updated: 2026-11-24
- **Decision:** Harry: run 4 Claude Code sessions with agent 1 as master, every change reviewed by all 4 before `main`, agent 1 splits the work. Agent 1 (Claude, on Harry's delegation) picked the lanes: A1 lead + app shell / GUI, A2 repertoires + Novelty Finder + WeakPoints + storage / IPC, A3 analysis board + engine (numbers follow what Harry told each session), A4 server + accounts + security + test lead. Only A1 writes plan docs, publishes and merges; 🟠s go through A1 to Harry. Rules in `agents/TEAM.md` (on the `context` branch).
- **Why:** parallel work on stage 2 without four agents racing on the `context` branch or the same files; lanes follow the existing `src/` folders so branches rarely overlap.
- **Alternatives rejected:** lanes by task type (frontend / backend / tests / docs): every feature would cross all four. Every agent publishing docs: `ctx.sh publish` refuses when `context` moved, so they would block each other.
- **Trade-off / risk:** 3 reviews per branch slows each merge; A1 is a bottleneck for docs and 🟠s.
- **Revisit if:** reviews routinely wait more than a turn, or a lane sits idle.
- **Evidence:** n/a.
- **One-liner:** Four lanes, one lead, nobody merges alone.

### D43 · auth · A password change signs out other devices (token version): Status: Built · Updated: 2026-12-12
- **Decision:** Harry ("go with your decision", took Claude's rec, drafted by A4): option C. `User.tokenVersion Int @default(0)`; tokens carry `ver`; `createContext` rejects `ver != user.tokenVersion`; `changePassword` increments it. Sub-choices: (1) `changePassword` returns a fresh token `{ok, token}` and Settings saves it, so the changing device stays signed in (amends D28); (2) the desktop signs out + toasts on any `UNAUTHORIZED` from the server, not only at app start; (3) tokens from before the deploy have no `ver` and count as 0, so nobody is signed out by the deploy. Replaces D27.
- **Why:** closes D27's gap (a stolen token outliving the new password); exact integer match has no same-second bug; the same counter gives "sign out everywhere" (D9) later.
- **Alternatives rejected:** A keep D27 (gap stays); B `passwordChangedAt` (`iat` is whole seconds, easy to reject the fresh token); D short access + refresh tokens with a `Session` table (most work, reopens D24; possible stage-2 end state, C doesn't block it).
- **Trade-off / risk:** one primary-key lookup per authenticated request (TBD measure in server tests); still all-or-nothing per user. Server must deploy before the desktop (2026-10-05 revert).
- **Revisit if:** per-device sign-out is wanted, or the API leaves Tailscale (then D).
- **Evidence:** TBD (server tests + Pi deploy). **2026-12-12:** live on the Pi since the R1/R7 deploys (server `0be836e`, token version used by reset); desktop saves the fresh token (T30 part 1, `main@76fbd29`); sub-choice (2) shipped as D51's double-checked sign-out (T46). Other-device sign-out not yet watched by eye.
- **One-liner:** Change your password and every other login dies.

### D44 · process · Lanes become Lead / Features / UI / Security: Status: Built (numbering replaced by D55, 2026-11-29) · Updated: 2026-11-29
- **Decision:** Harry (system.md 2.0: "an agent for security and pen tests, an agent for UI and one for feature refining"): A2 Features (all feature logic, incl. board + engine, plus Harry's testing feedback), A3 UI (look of every page, art deco / Casino Royale, accessibility), A4 Security (pen tests, server, accounts, test lead), A1 Lead (routes Harry's feedback; overflow coding; README + legal text). Replaces D42's lanes; D42's review and docs rules stay.
- **Why:** 2.0 is mostly UI and security work, plus changes Harry finds by testing by hand.
- **Alternatives rejected:** keep D42's lanes by code area (UI and security would cut across all four).
- **Trade-off / risk:** UI and Features both touch page `.tsx` files: they message each other before editing one with an open branch.
- **Revisit if:** one lane runs dry while another queues.
- **Evidence:** n/a.
- **One-liner:** One agent each for features, looks and security, plus a lead.

### D45 · UI · Moodboard approved; only Harry's licensed Flaticon icons, else no icons: Status: Built · Updated: 2026-11-29
- **Decision:** Harry approved the T34 art deco / Casino Royale moodboard (https://claude.ai/artifact/HWpo5fazbStkTH3xZjnGES), including A3's token map on `restyle-moodboard` and the 3 OFL fonts (Limelight, Jost, DM Mono) bundled as font files with their licences. His rule: no emoji and no icon-like symbols that "look too AI". The only icons are his licensed Flaticon set in `src/assets/icons/`. Where they don't fit the style, use no icon at all; an icon stays only where it's needed.
- **Why:** generic symbols are on his avoid lists (sparkles, arrows on every button, lucide everywhere); he picked and licensed the Flaticon set to avoid that.
- **Alternatives rejected:** a new icon library, Unicode glyphs or emoji as icons.
- **Trade-off / risk:** some buttons become text-only. Deco ornaments drawn in CSS (rules, frames, corner brackets) are decoration, not icons; A3 lists any glyph-like ornament (sunburst, chevron band) for Harry before building it.
- **Revisit if:** a control is unclear without an icon in Harry's testing.
- **Evidence:** n/a.
- **Amended 2026-11-26 14:30:** Harry: "i like the sunburst. it doesn't need to be minimalist at all". The sunburst and chevron band stay at full strength; the look can be rich, and only the icon rule limits it.
- **One-liner:** Deco look as on the moodboard, with Harry's own icons or none.

### D46 · training · WeakPoints "Open in board" sits under the drill text after you answer; the drill pauses there: Status: Verified · Updated: 2026-11-26 15:00
- **Decision:** Harry (F1, 2026-11-26): every drill gets an Open in board button below its text. It appears only once you've answered, and the drill then waits for a Next click instead of auto-advancing. Opening the board ends the drill session with no confirm step (grades are already saved). Amends the 2026-11-21 auto-advance feedback (0.7 s right / 1.8 s wrong): the pause replaces it.
- **Why:** before an answer the board's engine would give the move away; with auto-advance the button would vanish in under 2 s.
- **Alternatives rejected:** keep auto-advance with the button flashing up; always visible (spoils the answer); a "last drill" link in the side panel; a list on the Done screen.
- **Trade-off / risk:** one extra click per drill.
- **Revisit if:** the extra click feels slow in Harry's testing (a keyboard shortcut for Next is the cheap fix).
- **Evidence:** merged `main@e19237f`; 3 DrillPanel tests (no button before the answer, Next waits for a click, opens at `boardNodeId`); Harry clicked through in the dev app 2026-11-26: "i like open in board".
- **One-liner:** Answer, then choose Next or Open in board.

### D47 · data · An import saves only the nodes reachable from the repertoires you ticked (T31 a): Status: Built · Updated: 2026-11-26 15:40
- **Decision:** Harry (2026-11-26, "choose an agent to fix the import bugs", taking A2's recommendation B): `importRepertoires` in main keeps only nodes reachable from the imported repertoires' roots (childIDs + transpositionEdges) after sanitising. `storage:importRepertoires` keeps its arguments, and its promise becomes "saves only reachable nodes". No start-up sweep.
- **Why:** D8, the rule lives at the trust boundary; the failing test `ImportService.test.ts:27` already checks it; Harry's data has 0 orphans (1,082 nodes, measured 2026-11-24), so a sweep has nothing to do.
- **Alternatives rejected:** filter in the renderer (the guarantee sits at the untrusted end); B + a sweep on load (startup code that deletes data, for 0 orphans); leave it.
- **Trade-off / risk:** ~15 lines in main; a wrong walk would drop real nodes, so the tests cover transpositions.
- **Revisit if:** orphans ever show up (the same walk can sweep).
- **Evidence:** merged `main@8e30cfe` (A4, T45): `ImportService.test.ts:27` green, transposition case tested; 229 desktop tests. Narrower orphan (A2 review): a node reached only via a transposition into an unticked repertoire keeps that repertoire's id, so deleteRepertoire never removes it; Harry's data has 7 transposition edges, 0 cross-repertoire (2026-11-26). Not handled; a 🟠 data rule if it ever matters.
- **One-liner:** Importing some repertoires from a file saves only their moves.

### D48 · failure modes · Lichess imports give up after 30 s connect / 60 s idle and keep what arrived (T31 b): Status: Built · Updated: 2026-11-26 15:40
- **Decision:** Harry (2026-11-26, same message, taking A2's recommendation C): 30 s (TUNE) for Lichess to start answering, then abort if no data arrives for 60 s (TUNE), through an AbortController on the fetch. Games already saved are kept, and the result is `ok: false` plus the count saved ("Lichess stopped responding after N games; run it again to fetch the rest"). The same fix reports the count when blitz succeeds and rapid fails.
- **Why:** a stream can be long and healthy, so a total timeout would cut big accounts short; each saved file is complete and a re-run skips existing files.
- **Alternatives rejected:** a total timeout (cuts big imports); idle only (no separate "can't reach Lichess" error).
- **Trade-off / risk:** two numbers to tune.
- **Revisit if:** real imports hit the idle limit while healthy.
- **Evidence:** merged `main@8e30cfe` (A4, T45): `LichessImporter.test.ts` green incl. connect timeout, idle timeout with count, stall before the first game, blitz ok / rapid failed. Not yet tried on a real import by Harry.
- **One-liner:** A stalled Lichess import stops within a minute and tells you how many games it got.

### D49 · data · Deleting imported games: per game, selected, or a whole account: Status: Built · Updated: 2026-12-04
- **Decision:** Harry (T44, 2026-11-26, took every recommendation). (a) Separate IPC channels: `games:deleteGames(keys[])` (each key `^(lichess|chesscom):[A-Za-z0-9_-]{1,64}$`, max 10,000 per call (TUNE), any bad key → throws "Invalid game" and nothing is touched, returns `{deleted, notFound}`), `games:deleteAccount(account)` (`^(lichess|chesscom)/[A-Za-z0-9_-]{1,50}$`, path checked inside `games/`, returns `{deleted}`), read-only `games:accounts()` and `games:list(account)`. Both deletes refuse while a Novelty run or an import is running. (a2) A per-game delete removes every copy of that game key; an account delete removes only that folder. (b) Novelty results are scrubbed first (keys removed, account dropped from `accounts`, findings rebuilt with `buildResults`, verdicts and dismissals kept where other games still produce them), then files are deleted. (c) WeakPoints cards are kept. (d) An "Imported games" section in Settings: account rows with counts and "Delete all…", a game list 50 per page (TUNE) with checkboxes, per-game Delete and "Delete selected (n)"; confirmations name exactly what goes, Cancel has default focus. A Delete in the Novelty Finder's game lists is a small follow-up.
- **Why:** each call means one thing, so input can't escalate a small delete into a big one; deleted means deleted, including derived data; scrub-then-delete means a crash leaves only a re-runnable gap.
- **Alternatives rejected:** one combined channel; per-game only; delete only this account's copy; leave novelty results until the next run; wipe all novelty files; drop WeakPoints cards.
- **Trade-off / risk:** 4 channels; `games:list` reads PGN headers (4,396 files: TBD, measure while building).
- **Revisit if:** the list is slow on large accounts.
- **Evidence:** `games:list` on copies of chesscom/Harry_Tennant (A4, 2026-11-29, 15 runs): 8,332 files p50 893 ms, p95 1,123 ms, 1.15 MB JSON; 4,396 files p50 445 ms. Not slow enough to trigger the revisit; Settings shows a loading state. **2026-12-04:** T44 merged `main@64724a7` (Settings section, games handlers behind the D54 sender check), 337 desktop tests. Not yet clicked through by Harry.
- **One-liner:** Delete one game, a selection, or a whole account, and the Novelty Finder forgets them too.

### D50 · engine · Strongest Stockfish = your own native download, plus "Open on Lichess": Status: Planned · Updated: 2026-11-26 15:40
- **Decision:** Harry (F2, 2026-11-26): Settings points at a native Stockfish he downloads from stockfishchess.org. Main runs it as a separate process and talks UCI over stdin/stdout; it's used for Novelty Finder verdicts and deep board analysis. If the file is missing or broken, the built-in engine is used. Plus an "Open on Lichess" button that opens the current position in Lichess's analysis page (the position is sent to Lichess). The live eval bar keeps the lite WASM engine (D14).
- **Why:** only native uses every core at full speed; his own download keeps an ~80 MB GPL-3 binary out of the app and is upgraded by swapping the file.
- **Alternatives rejected:** ship stockfish.exe with the app; multi-threaded WASM (cross-origin headers on every page, still slower per thread); only a Lichess link.
- **Trade-off / risk:** a new IPC contract + a path setting (A2 sends the contract as a 🟠 before building); spawning a process from main; `shell.openExternal` needs an https allow-list (A4's Electron check).
- **Revisit if:** the native process is unreliable on Windows.
- **Evidence:** TBD (measure nps on Harry's PC once built).
- **One-liner:** Point ChessBox at a real Stockfish for full strength.

### D51 · auth · An UNAUTHORIZED answer is double-checked before signing out: Status: Built · Updated: 2026-11-29
- **Decision:** Harry (2026-11-26): on an UNAUTHORIZED, the desktop calls `auth.me` once and signs out only if that is refused too (UNAUTHORIZED / NOT_FOUND, as D13). A wrong current password just shows the form error. Server unreachable during the check → stay signed in. Sign-out message: "Your session ended. Please sign in again."
- **Why:** the server uses UNAUTHORIZED for both a dead login and a wrong current password; no server change while Harry isn't connected; one "logged out" rule everywhere.
- **Alternatives rejected:** any UNAUTHORIZED signs out (a typo kicks you out); server answers FORBIDDEN (a D28 contract change + deploy; still possible later); reading error text (fragile).
- **Trade-off / risk:** one extra request, only after an UNAUTHORIZED.
- **Revisit if:** the server moves to FORBIDDEN for wrong passwords.
- **Evidence:** TBD (A4 builds).
- **One-liner:** A wrong password never signs you out; a dead login does.

### D52 · failure modes · Server said yes but the token couldn't be saved: tell the truth: Status: Built · Updated: 2026-11-29
- **Decision:** Harry (2026-11-26): login, register and change password treat the server step as done when only the local save fails, and show a warning toast (wording A1's: "Signed in, but this device couldn't save your sign-in, so you'll need to sign in again next time ChessBox opens."). Change password also clears the stale token from disk (best effort). One helper, `adoptToken(token) → {saved}`.
- **Why:** the server step can't be undone, so the only honest answer is partial success; register was telling people their own new username was taken.
- **Alternatives rejected:** leave it; retry the save first; save the token unencrypted (reopens D7).
- **Trade-off / risk:** you sign in again at the next start (you're told).
- **Revisit if:** saving fails often in practice.
- **Evidence:** TBD (A4 builds).
- **One-liner:** If the PC can't remember your sign-in, it says so instead of claiming the sign-in failed.

### D53 · security · Ids `__proto__`, `constructor`, `prototype` are refused at import (reverses B1): Status: Built · Updated: 2026-11-29
- **Decision:** Harry (🟠 9, 2026-11-26) chose to reverse his earlier B1 decision: `isSafeId` rejects these three ids, so the node is dropped with a warning at the trust boundary (D8).
- **Why:** one rule at the boundary protects every plain-object write by id, now and later; chessgraph ids are random strings, so the cost is close to nothing.
- **Alternatives rejected:** keep B1 and fix the 3 writes (`MainStorage.ts:195`, `replyConflicts.ts:88`, `cards.ts:110`) with null-prototype objects (the next `obj[id] =` would reopen it).
- **Trade-off / risk:** a real file using those ids loses those nodes.
- **Revisit if:** a real export ever uses one.
- **Evidence:** TBD (A4's failing tests in `reserved-ids-test` turn green).
- **One-liner:** Ids that would break JavaScript objects are refused on import.

### D54 · security · Electron permissions allow-list + IPC sender check: Status: Verified · Updated: 2026-12-04
- **Decision:** Harry (2026-11-26): `setPermissionRequestHandler` + `setPermissionCheckHandler` allow only clipboard write (Copy FEN / PGN; exact permission name confirmed on the branch) and deny everything else; every IPC handler checks that the sender frame's URL is the app's own page.
- **Why:** Electron approves every permission by default; least privilege stops an injected script becoming camera / mic / location access. Electron's security guide recommends both.
- **Alternatives rejected:** allow-list without the sender check; deny everything (breaks copy); leave it.
- **Trade-off / risk:** a future feature that needs a permission must add it to the list.
- **Revisit if:** a feature needs a new permission.
- **Evidence:** A4's Electron audit 2026-11-26 (sandbox, contextIsolation, navigation guards and fuses already pass). **2026-12-04:** merged `main@2d291f3`; in the packaged Windows build, clipboard write works (text reached the system clipboard), notifications and microphone are denied, IPC from the app page works (checked over DevTools by Claude).
- **One-liner:** The app gets only the browser permissions it uses.

### D55 · process · Lane numbers become A2 UI, A3 Security, A4 Features: Status: Built · Updated: 2026-11-29
- **Decision:** Harry (2026-11-29): "2 is primarily UI and 3 is primarily pen testing"; confirmed against D44 by question: A2 UI (`chessbox-e4`), A3 Security (`chessbox-87`), A4 Features (`chessbox-8d`), A1 Lead (`chessbox-32`). The lanes keep D44's scope; only the numbers move. A2 also takes other tasks when UI runs dry (what Harry told that session).
- **Why:** matches how Harry numbered the sessions he started.
- **Alternatives rejected:** keep D44's numbering (A2 Features, A3 UI, A4 Security).
- **Trade-off / risk:** older tags in `tasks.md` / `decisions.md` use the old numbers (old A2 → A4, old A3 → A2, old A4 → A3); TEAM.md says so. Open work moves with its lane: `restyle-moodboard` (T37) → A2; `reserved-ids-test` (T47), T46, T48, T38–T40 → A3; T44, F2 → A4.
- **Revisit if:** Harry renumbers again.
- **Evidence:** n/a.
- **One-liner:** Same four lanes, new numbers: 2 UI, 3 security, 4 features.

### D56 · contract · The game list comes back whole; Settings pages it: Status: Planned · Updated: 2026-11-29
- **Decision:** Harry ("go with what you think is best", 2026-11-29, on A4's 🟠 1 for T44): `games:accounts()` → `[{account, count}]`; `games:list(account)` → every game in that account as `[{key, white, black, result, playedAt}]`, newest first. The Settings page does the 50-per-page split (D49) and select-all itself.
- **Why:** the cost is reading each file's headers, which paging in main would repeat on every page turn; one call keeps the contract simple.
- **Alternatives rejected:** main returns one page at a time `{games, total}` (re-reads or needs a cache; select-all needs another call).
- **Trade-off / risk:** the whole list crosses IPC at once (chesscom/Harry_Tennant holds 8,332 games).
- **Revisit if:** A4's `games:list` timing on 8,332 files is slow (D49's revisit).
- **Evidence:** 8,332 files p50 893 ms / p95 1,123 ms, 1.15 MB over IPC; 4,396 p50 445 ms; one file at a time was 3,978 ms p50 on 8,332; all at once crashed with EMFILE, so it reads 64 at a time (TUNE) (A4, copies, 2026-11-29).
- **One-liner:** Main hands over the whole game list; the page does the paging.

### D57 · failure modes · A game delete runs alone; imports, runs and verdict saves still run side by side: Status: Planned · Updated: 2026-11-29
- **Amended 2026-11-29 (A1, within Harry's "go with what you think is best"):** first logged as one busy lock for all four. A4 found that this also refuses every Novelty run and verdict save for the whole of an import (minutes on a big Chess.com account) and refuses two imports at once, which work side by side today. Narrowed to: a delete is exclusive against imports, runs and verdict saves (and they against it); those three don't block each other. Same message: "ChessBox is busy: <what>, try again when it finishes."
- **Decision:** Harry ("go with what you think is best", 2026-11-29, on A4's 🟠 2 for T44): imports, `novelty:run`, both game deletes and `novelty:update` share one busy lock in main. Whichever comes second is refused with "ChessBox is busy: <what>, try again when it finishes." Extends D49 (deletes refuse while a run or import is going) to the other direction. Also accepted, A4's stated assumptions: duplicate keys count once; `deleted` = keys with a file removed, `notFound` = keys with none; deleting a missing account folder returns `{deleted: 0}`; a game imported under two accounts stays in novelty results only if the other account still counts for that repertoire; an `accounts` list emptied by a delete stays `[]` (none ticked), never "all".
- **Why:** without it an import, a run, or a verdict save mid-delete can write deleted games back, breaking D49's "deleted means deleted".
- **Alternatives rejected:** queue verdict saves behind a delete (more state for a gap of milliseconds); only D49's one-way refusal (the races stay).
- **Trade-off / risk:** a background verdict save during a delete fails and shows an error; D38's background check retries unchecked deviations on its next pass.
- **Revisit if:** deletes take long enough that refused saves become noticeable.
- **Evidence:** TBD (delete time, measure in T44).
- **One-liner:** Only one of import, run, delete or verdict save at a time; the second is told ChessBox is busy.

### D58 · engine · No multi-threaded WASM Stockfish; native Stockfish (D50) is the speed path: Status: Planned · Updated: 2026-11-29
- **Decision:** Harry ("go with what you think is best", 2026-11-29): close D14's Pending item. Verdicts stay on single-threaded WASM until F2's native Stockfish (D50) lands; multi-threaded WASM is not built.
- **Why:** native uses every core at full speed and needs no cross-origin isolation headers on every page; at ~4 s per check, 2,627 deviations take ~3 h single-threaded, which F2 fixes.
- **Alternatives rejected:** multi-threaded WASM via an `app://` scheme with COOP/COEP (~5× nps at 4 threads, measured; changes how every page loads); several single-threaded workers in parallel (kept as the fallback if F2 slips).
- **Trade-off / risk:** until F2, the background check stays slow on big accounts.
- **Revisit if:** F2 slips, or the native process is unreliable on Windows.
- **Evidence:** ~4 s per verdict at depth 18 (📊 Latest).
- **One-liner:** Speed comes from a real native Stockfish, not threads in the browser.


### D59 · config · The API address is fixed per build: Status: Verified · Updated: 2026-12-04
- **Decision:** `CHESSBOX_API_URL` at package time sets the tRPC URL (webpack DefinePlugin); without it the build points at the Pi over Tailscale, as before. The client caps batches at 10 calls (`maxItems`) to match the hardening doc (`FRONTEND_CHANGES.md`). Harry: "assume there could be other users"; Claude's recommendation (build-time over a runtime config file) taken.
- **Why:** Downloaded demo builds need the public address baked in; nobody should have to edit a config file. Least code, no new config surface for main to sanitise.
- **Alternatives rejected:** runtime JSON in `%APPDATA%/ChessBox` (a new input to sanitise, no user needs it); keep hard-coding (no way to ship a public build).
- **Trade-off / risk:** changing the address means a new release. Fallback: add a runtime override later if self-hosting matters.
- **Revisit if:** users need to point the app at their own server.
- **Evidence:** desktop tests green, tsc clean, lint 0 errors (branch `api-url-and-batch-cap@3654b3b`, 2026-12-01). **2026-12-04:** merged `main@56b1073`; a package built with `CHESSBOX_API_URL=https://api.example.test/trpc` bakes that address into the bundle and its CSP.
- **One-liner:** each release knows its server address; the client never sends more than 10 calls per batch.

### D60 · trust and access · The API goes public through a Cloudflare Tunnel: Status: Planned · Updated: 2026-12-01
- **Decision:** Harry picked a Cloudflare Tunnel (`cloudflared` on the Pi dials out; Cloudflare serves `https://<api domain>`). No router ports open. Reverses D6 (Tailscale only) for the API; Postgres stays unpublished. Server CORS allows `null` (packaged Electron) and `http://localhost:3000` (dev).
- **Why:** Harry is the main user but wants anyone (employers) to be able to download and use it. The Pi is also his adblocker, so no inbound door onto the home network; home IP stays hidden; free HTTPS and flood protection.
- **Alternatives rejected:** port 443 forwarded to Caddy (home IP public, an API bug is a foothold next to his DNS); cloud VPS (monthly cost and a DB move, kept as the path if real users arrive).
- **Trade-off / risk:** a new outside service; Cloudflare sees decrypted traffic, passwords included. The domain's DNS has to be on Cloudflare (it is: Harry bought the domain from Cloudflare on 2026-11-30). `null` origin is low-risk because auth is a Bearer token, not cookies.
- **Revisit if:** real user numbers grow (move to a VPS: a DNS change, D59), or Harry's own VPN replaces it.
- **Evidence:** TBD (measure after setup: health check from outside Tailscale).
- **One-liner:** the API is public over HTTPS without opening a single port at home.

### D61 · release · Releases are built by GitHub Actions: Status: Built · Updated: 2026-12-04
- **Decision:** Harry picked GitHub Actions: pushing a `v*` tag builds the Windows installer (Squirrel, unsigned, auto-update via `update-electron-app` + update.electronjs.org) and Linux `.deb` + `.rpm` (no auto-update) on clean runners and attaches them to a GitHub Release; the website links to the latest release; macOS shown as "coming soon".
- **Why:** both installers always come from the same commit; no skipped Linux uploads; each release links to its build log (reproducible, auditable, reads well to employers).
- **Alternatives rejected:** hand builds on Windows + WSL (environments drift, uncommitted files leak in, steps get skipped); plain zip (no installer, no updates); signed Windows build (about $10/month, later); macOS (Apple blocks unsigned apps, $99/year).
- **Trade-off / risk:** a workflow file to maintain; SmartScreen warning until signed; Linux users update by hand.
- **Revisit if:** users hit the SmartScreen wall, or macOS demand appears.
- **Evidence:** TBD (first tagged release). **2026-12-04:** `.github/workflows/release.yml`, Squirrel startup handled by hand (no electron-squirrel-startup), `update-electron-app` 3.3.0, packaged CSP without `unsafe-eval` (Stockfish WASM runs under it in the packaged build), merged `main@56b1073`. Not run yet: needs the `CHESSBOX_API_URL` repo variable and a `v*` tag.
- **One-liner:** push a tag, CI builds and publishes Windows + Linux installers.

### D62 · data · Delete your account (T40, option A): Status: Verified · Updated: 2026-12-04
- **Decision:** Harry picked A: Settings has a danger-zone "Delete account" that asks for your password; the server deletes the `User` row (username, email, hash, linked site names, token version); this device forgets its token; other devices sign out on their next request (D13 already treats `NOT_FOUND` as signed out). Local files stay.
- **Why:** UK GDPR Art. 17 once the app is public (research Pass 6); password re-entry matches the change-password re-auth rule; after the MVP all storage moves to the database (Pending), so a local wipe would be short-lived work.
- **Alternatives rejected:** B: also wipe local data (big irreversible delete in main, and T44 already deletes games per account); C: confirm by typing the username (anyone at an unlocked PC could do it).
- **Trade-off / risk:** someone may expect local data to go too; PRIVACY.md says it stays and how to remove it. Request logs keep the IP for up to 30 days (D63).
- **Revisit if:** storage moves to the database (then delete covers everything).
- **Evidence:** 2026-12-04: server `35ad065` on the Pi, backend agent smoke test on the real DB (wrong password refused, right one `{ok:true}`, second session then NOT_FOUND); desktop 4 `deleteAccount` tests, merged `main@c871981`.
- **One-liner:** one password-confirmed button deletes everything the server knows about you.

### D63 · data · Server request logs kept 30 days: Status: Planned · Updated: 2026-12-12
- **Decision:** Harry picked 30 days for API request logs (IP, time, path). He also suggested backing the files up locally: what that covers (logs, the database, or both) and where is still open (plan §0 Pending).
- **Why:** long enough to investigate abuse, short enough to defend under storage limitation (Art. 5(1)(e)); stated in PRIVACY.md.
- **Alternatives rejected:** 7 days (too short to notice slow abuse); errors only (loses the trail when something goes wrong).
- **Trade-off / risk:** anything older than 30 days can't be investigated. Backups must put deleted accounts "beyond use" (ICO).
- **Revisit if:** abuse shows up that needs longer, or Cloudflare's own logs cover the need.
- **Evidence:** TBD (server rotation built and checked, R1 / R5). **2026-12-12:** how = D70 (journald, 30 days); backups = D71 (database only, 7 days, no logs).
- **One-liner:** server logs delete themselves after 30 days.

### D64 · auth · Email is kept, for verification and password reset, before v1: Status: Planned · Updated: 2026-12-01
- **Decision:** Harry 2026-12-01: "I wanted to collect for email verification for if a user forgot password. This needs to be done before mvp." Email stays on sign-up; it gets verified and is used to reset a forgotten password. Revisits D9 (built, reverted 2026-10-05 over a client/server version mismatch) and changes F3's "no email verification" (2026-11-24). How it's sent, the flow and the schema are open 🟠s (see handoff 2026-12-01).
- **Why:** with no reset, a forgotten password means a lost account; and the email has to have a use to be worth collecting (UK GDPR data minimisation, COMPLIANCE.md).
- **Alternatives rejected:** stop collecting email (no recovery); Google sign-in only (F3, more work, kept for later).
- **Trade-off / risk:** a new outside service to send mail, a new table, and the D9 failure mode: deploy the server before the desktop.
- **Revisit if:** Google sign-in (F3) lands and replaces passwords.
- **Evidence:** TBD (R7).
- **One-liner:** your email is how you get back in when you forget your password.

### D65 · auth · Sign in with Google as well as a password: Status: Dropped · Updated: 2026-12-01
- **Decision:** Harry 2026-12-01: "there is no google sign in either, I want this." Google sign-in comes alongside username + password + email reset (D64), not instead of it. Shape follows research Pass 4: system browser + loopback redirect + PKCE from Electron main; the server verifies Google's ID token and issues our own JWT; accounts keyed on Google's `sub`, never on email. Timing (before v1 or straight after), account model and Google consent-screen publishing are open 🟠s.
- **Why:** quicker sign-up for people trying the app; no password to forget.
- **Alternatives rejected:** Google only (F3's original "instead of email verification"; Harry now wants both).
- **Trade-off / risk:** a new outside identity provider; a Google Cloud project with a consent screen (home page + privacy policy URL); PRIVACY.md must name Google.
- **Revisit if:** Google's audience rules force verification for basic scopes.
- **Evidence:** TBD (F3).
- **One-liner:** sign in with Google or with a password, your choice.
- **Dropped 2026-12-01:** Harry: "scrap sign in with google. Lets verify emails instead." Email verification + reset (D64) is the recovery path. Research Pass 4 stays as the reference if it comes back.

### D66 · auth · How email verification and reset work (R7): Status: Verified · Updated: 2026-12-12
- **Decision:** Harry picked, 2026-12-01: (a) **Resend** sends mail from `harrytennant.dev` (new service + `resend` npm dependency on the server; key in the server `.env` as `RESEND_API_KEY`). (b) **6-digit codes** typed into the app, with these defaults (TUNE): expire in 15 min, dead after 5 wrong tries, stored only as a hash, single use, the server answers the same whether or not an email has an account, a reset bumps the token version (D43) so every device signs out. (c) **Verification is required at sign-up**: an account can't be used until its email is verified. (d) **New `EmailCode` table** (`id`, `userId`, `purpose` verify | reset, `codeHash`, `expiresAt`, `attempts`, `usedAt`, cascade-deleted with the user) plus `User.emailVerifiedAt`.
- **Why:** recovery for a forgotten password (D64); the whole flow stays inside the desktop app; one mechanism for both purposes; every account is recoverable and nobody can register someone else's address.
- **Alternatives rejected:** Amazon SES (sandbox approval, more setup); Gmail SMTP (exposes Harry's Gmail, daily caps); links to a web page (a second front end); verification optional (Claude's recommendation, not taken); columns on `User` (one live code per user).
- **Trade-off / risk:** sign-up depends on Resend being up. Resend Free sends at most 100 emails a day and 3,000 a month (Pass 7), so sign-ups plus resends cap at about 100 a day. Resend sees recipient addresses (PRIVACY.md must name it). Still open, decided at build time: what happens to accounts that already exist unverified, and the resend-code cooldown.
- **Revisit if:** daily sign-ups approach 100, or Resend's terms change.
- **Evidence:** **2026-12-04:** server `0be836e` live on the Pi (97 server tests); desktop code screens merged `main@8910339` (342 tests). Harry 2026-12-04: forgot password works end to end with a real emailed code (Resend domain verified, key OK). **2026-12-12:** Harry checked sign-up with a code, old-account sign-in and deleting the test account in the dev app against the live server: "i believe everything works fine".
- **One-liner:** a 6-digit emailed code verifies your account and resets a forgotten password.

### D67 · auth · R7's two open points: existing accounts and resend limits: Status: Verified · Updated: 2026-12-12
- **Decision:** Harry 2026-12-04 ("just go for your recommendation"): (a) accounts that exist before R7 count as verified: the migration backfills `emailVerifiedAt = now()`; (b) a new code can be sent 60 s after the last one, at most 5 codes per address per hour (TUNE); over the limit → `TOO_MANY_REQUESTS` "Try again in N seconds."
- **Why:** (a) only a handful of accounts exist (Harry and people he knows); locking one out over a mistyped old email is worse than a reset code going to a dead address. (b) Resend Free sends ~100 emails a day (Pass 7): one person hammering resend could block every sign-up for the day.
- **Alternatives rejected:** (a) B: verify at next sign-in (a mistyped email leaves the account stuck until fixed by hand). (b) A: 60 s cooldown only (doesn't protect the daily cap).
- **Trade-off / risk:** old accounts' emails stay unchecked until their owner uses reset; an extra limiter to test.
- **Revisit if:** sign-ups grow past a few a day, or abuse of the resend button shows up.
- **Evidence:** **2026-12-04:** backfill migration ran on the Pi with the deploy; limits in `rateLimit.ts` (`codeCooldown` 1/min, `codeHourly` 5/h). **2026-12-12:** Harry's old account signed in with no code screen (backfill works). Resend limits not exercised by hand.
- **One-liner:** old accounts stay usable, and codes can't be spammed past Resend's daily limit.

### D68 · tooling · ECC plugin installed for agent work: Status: Built · Updated: 2026-12-04
- **Decision:** Harry installed ECC (`ecc-universal`, "Everything Claude Code", MIT, github.com/affaan-m/ECC) as a Claude Code plugin; `/reload-plugins` reports 428 skills, 79 agents, 28 hooks, 1 MCP server. Scope not recorded.
- **Why:** optimise the agent setup for post-MVP development (Harry 2026-12-04).
- **Alternatives rejected:** Claude recommended cherry-picking a few skills into `skills/` (B) or a project-scope install with hooks off (C); Harry chose the install.
- **Trade-off / risk:** per-session token cost of the skill list; ECC hooks run on tool calls (one, "Fact-Forcing Gate", already gates the first Bash command each session); two workflows overlap (ECC vs `solo-init` / no-slop / debug). CLAUDE.md still wins over skills, not over hooks.
- **Revisit if:** sessions get expensive or hooks block normal work: trim with `ecc:agent-sort`, or move to project scope.
- **Evidence:** TBD (compare session cost before / after).
- **One-liner:** ECC's agents, skills and hooks are now part of the toolkit.


### D69 · trust and access · Real user IPs behind the Cloudflare Tunnel (R5 3a): Status: Planned · Updated: 2026-12-12
- **Decision:** Harry 2026-12-12 ("go with your recommendation on anything"), Claude's rec A: (1) `cloudflared` runs as a **container in the server's `docker-compose.yml`** (token in the server `.env` as `TUNNEL_TOKEN`), on a pinned compose subnet with a fixed address; (2) Fastify `trustProxy` is set to **that one address only** (from a `TRUST_PROXY` env var, unset = trust nothing), so `req.ip` is the client IP Cloudflare appended, not anything the client wrote in `X-Forwarded-For`; (3) the API's host port is bound to `127.0.0.1:3001`, so the tunnel is the only way in from outside the Pi; (4) public hostname `api.harrytennant.dev` → `http://api:3001`. The dev app then talks to the tunnel URL too (D59 default changes from the Tailscale IP).
- **Why:** behind the tunnel every request arrives from one address, so the per-IP limits (login, register, 10 code requests / h) would be shared by every user (R5 blocker). Trusting exactly one hop reads the right entry and can't be spoofed by a client-sent header. A compose service starts, stops and restarts with the API, and its address is fixed in the same file that trusts it.
- **Alternatives rejected:** B read `CF-Connecting-IP` directly (custom code; anyone reaching the port could forge it unless the port is also locked down, so A's lock-down is needed anyway); C limit by username / email only (register and code requests have no stable key, and spraying across accounts gets through); `trustProxy: true` (takes the leftmost `X-Forwarded-For` entry, which the client controls); cloudflared as a Pi systemd service (one more thing to install and keep in step outside the compose file).
- **Trade-off / risk:** Tailscale access to `:3001` ends; maintenance goes through the tunnel or SSH on the Pi. A wrong `TRUST_PROXY` falls back to one shared limit (safe, not open). Cloudflare outage = API down.
- **Revisit if:** the API moves to a VPS (D60 revisit) or a second proxy hop is added.
- **Evidence:** TBD (server tests with a spoofed header; health check from outside Tailscale after R5).
- **One-liner:** the server trusts only the tunnel's hop, so each user gets their own rate limit.

### D70 · data · How server logs are deleted after 30 days (D63, R5 3b): Status: Planned · Updated: 2026-12-12
- **Decision:** Harry 2026-12-12 ("go with your recommendation on anything"), Claude's rec A: every compose service logs to the **`journald`** Docker log driver, and the Pi's `/etc/systemd/journald.conf` sets `MaxRetentionSec=30day` (plus `Storage=persistent`). Harry sets the journald side on the Pi; the compose change goes in the server repo.
- **Why:** an age limit, which is what PRIVACY.md promises (D63); journald enforces it itself with no cron job; `docker compose logs` still works with this driver.
- **Alternatives rejected:** B Docker `json-file` size cap (a size, not an age: the notice would need rewording); C dated files + a nightly delete job (more moving parts, fails silently if the job stops).
- **Trade-off / risk:** the limit covers the whole Pi journal, not only ChessBox (fine: the Pi's own logs don't need longer). journald vacuums on rotation, so the oldest entries can outlive 30 days by up to a rotation interval (TUNE `MaxFileSec=1day` keeps that to a day).
- **Revisit if:** logs move off the Pi, or a log tool replaces journald.
- **Evidence:** TBD (`journalctl --header` / oldest entry date checked on the Pi after R5).
- **One-liner:** the Pi's journal deletes ChessBox logs once they're 30 days old.

### D71 · data · Database backups (plan §0 Pending, R5): Status: Planned · Updated: 2026-12-12
- **Decision:** Harry 2026-12-12 ("go with your recommendation on anything"), Claude's rec: a nightly `pg_dump` of the database only, at 03:00 by the Pi's crontab, gzipped to `~/chessbox-backups/chessbox-YYYYMMDD.sql.gz` on the Pi, **kept 7 days** (TUNE), then deleted. Logs are never backed up. The script lives in the server repo (`scripts/backup-db.sh`, fails loudly on a bad dump); one restore into a scratch database is tried at R5.
- **Why:** Harry 2026-12-01 "we could backup the files locally". The database is the only server data that can't be rebuilt (accounts, verified emails). 7 days covers a bad migration noticed late in the week while keeping deleted accounts in backups only briefly (PRIVACY.md already says they may sit in a backup until it's overwritten; ICO "beyond use"). Backing up logs would break D63's 30 days.
- **Alternatives rejected:** no backups (one bad migration loses every account); 30-day retention (deleted accounts linger a month); off-site copy to Harry's PC or cloud storage (PC isn't always on; cloud is a new service and a new processor in PRIVACY.md).
- **Trade-off / risk:** the backups sit on the same Pi disk as the database, so a disk failure takes both (Pi SSD reliability is already a Parked concern). Restores are manual.
- **Revisit if:** the account count grows or the Pi disk acts up: add an off-Pi copy.
- **Evidence:** TBD (first dump size + a restore test at R5).
- **One-liner:** the database is dumped every night on the Pi and kept for a week.

### D72 · config · Account-check timeout stays 8 s (R1 open point): Status: Built · Updated: 2026-12-12
- **Decision:** Harry 2026-12-12 ("go with your recommendation on anything"): the server's Lichess / Chess.com account-check timeout stays **8 s** as in the code and D25; `FRONTEND_CHANGES.md`'s 5 s is the outdated number.
- **Why:** D25 (2026-11-20) set 8 s before the spec said 5 s, and Harry's rule is that the earlier decision wins. Chess.com is sometimes slow, and 8 s only affects linking a site.
- **Alternatives rejected:** 5 s (more false "account not found" answers on a slow upstream for no security gain).
- **Trade-off / risk:** a hung upstream holds a request 3 s longer.
- **Revisit if:** linking feels slow, or upstream timeouts show up in logs.
- **Evidence:** `connection.ts` already uses 8 s (server `0be836e`).
- **One-liner:** linking an account waits up to 8 seconds for Lichess or Chess.com.

### D73 · trust and access · The tunnel stays; the merged Caddy setup goes (reaffirms D60 / D69): Status: Planned · Updated: 2026-12-12
- **Decision:** Harry 2026-12-12 picked **A**: server `main@95ce993` ("ADD: final", merging his 2026-12-01 local deploy branch) brought a `caddy` service on ports 80 / 443 with Let's Encrypt; it is replaced by a `cloudflared` service. Everything else in that merge stays (D74). Simplifies D69's mechanics: the API port is not published at all (`expose: 3001`, as merged), and `TRUST_PROXY=true` trusts exactly one hop, whichever compose peer it is, so no pinned subnet or fixed address is needed.
- **Why:** D60's reason still holds: no inbound door on the home network where the Pi is also the adblocker; home IP hidden. The merged one-hop trust already reads the right `X-Forwarded-For` entry behind cloudflared.
- **Alternatives rejected:** B keep Caddy (router forwards 80 / 443, home IP in DNS, a likely clash with whatever already listens on port 80 on the Pi, breaks on an IP change).
- **Trade-off / risk:** Cloudflare sees decrypted traffic (accepted in D60). With the port unpublished, maintenance calls go through `docker compose exec` on the Pi.
- **Revisit if:** the API moves to a VPS (Caddy then makes sense there).
- **Evidence:** TBD (health check from outside Tailscale after R5). Review of `95ce993`: 134 server tests pass, `tsc` clean (Claude, scratch clone, 2026-12-12).
- **One-liner:** the public API comes in through Cloudflare's tunnel, not through ports opened at home.

### D74 · security · Pre-launch scan fixes merged into server main: Status: Built · Updated: 2026-12-12
- **Decision:** Harry's own merge, 2026-12-12 (`95ce993`, from his 2026-12-01 pre-launch scan branch `66111c0`): (a) `loginByIp`: at most 30 password checks per IP per 15 min (TUNE), whatever the username, never cleared on success, on login and on every re-auth; (b) the API refuses to start in production with a `JWT_SECRET` under 32 characters (Harry 2026-12-12: his is longer); (c) migration `20261201120000_normalize_emails` trims and lowercases stored emails, skipping any pair that would collide (left for a manual call); (d) a one-off `migrate` service runs `prisma migrate deploy` before the API starts; container healthchecks; `/health` capped at 2 s and 503 `{status:"error"}`; `dockerfile` → `Dockerfile` (closes plan §8's case question); generated Prisma files untracked.
- **Why:** each Argon2id check blocks the event loop ~0.25 s, so one IP rotating usernames could stall the server (a); a short secret can be brute-forced from any token and logins forged (b); the duplicate-email check is an exact match, so old mixed-case rows slipped past it (c).
- **Alternatives rejected:** not recorded (scan output).
- **Trade-off / risk:** (a) 30 tries / 15 min per IP is shared by everyone behind one NAT; (c) is a data change that runs on deploy; its migration name sorts before the already-applied `add_email_codes`, which `migrate deploy` still applies.
- **Revisit if:** genuine users hit the per-IP login limit.
- **Evidence:** 134 server tests pass, `tsc` clean at `95ce993` (Claude, scratch clone, 2026-12-12). Not deployed yet.
- **One-liner:** the scan's fixes (login flood limit, strong JWT secret, clean emails, migrations on deploy) are on server main.

### D75 · scope · v1 frozen at R5 + R6; everything else is 2.0: Status: Planned · Updated: 2026-12-13
- **Decision:** Harry 2026-12-13: "theres no time for new features, everything else is for 2.0". v1 = finish R5 (tunnel, journald, backups, desktop API URL + submodule pointer) and R6 (repo variable, tag, clean install). F4–F7 go to 2.0, F7 included (reverses its 2026-12-12 pull into v1).
- **Why:** release today; the remaining work is deploy, not code.
- **Alternatives rejected:** keeping F7 in v1 (small, but still new desktop code to test before a release).
- **Trade-off / risk:** a user who hits the server's global rate limit sees "can't reach the server" instead of "too many requests".
- **Revisit if:** users report the wrong message after launch.
- **Evidence:** n/a (scope call).
- **One-liner:** v1 ships with deploy steps only; F4–F7 wait for 2.0.

### D76 · build · Patch the rpm spec template in CI for rpm 4.20: Status: Built · Updated: 2026-12-13
- **Decision:** Harry 2026-12-13 picked **A1**: a Linux-only step in `release.yml` rewrites `cp -r usr/*` to `cp -r %{_topdir}/BUILD/usr/*` in `electron-installer-redhat` 3.4.0's `resources/spec.ejs` before `make`, and fails if that line is not found.
- **Why:** the v1.0.0 run on `880ede7` failed: rpm 4.20 on GitHub's Ubuntu runner runs `%install` from `BUILD/<name>-build`, so the tool's relative `usr/*` copy finds nothing. The tool has no option for a custom template (checked: `installer.js:72` hard-codes it; Claude first claimed a `specTemplate` option existed, which was wrong, and the decision was re-asked).
- **Alternatives rejected:** A2 `patch-package` (new dependency); A3 build on `ubuntu-22.04` (rpm 4.17; breaks again when GitHub retires it); B ship v1 without `.rpm` (fallback if this fails in CI).
- **Trade-off / risk:** we patch `node_modules` in CI; a tool update that changes the line trips the guard and fails the build loudly.
- **Revisit if:** electron-installer-redhat fixes this upstream (then delete the step), or the CI run fails on rpm again (then B).
- **Evidence:** WSL, rpm 4.18.2, with rpm 4.20's directory change simulated: unpatched fails with the CI error (`cp: cannot stat 'usr/*'`), patched builds; patched on plain 4.18 builds `chessbox-desktop-1.0.0-1.x86_64.rpm` holding `/usr/bin/chessbox-desktop` → `ChessBox`; guard exits 1 on a changed template. Real rpm 4.20: TBD (next CI run).
- **One-liner:** CI rewrites one line of the rpm tool's template so Fedora packages build on rpm 4.20.

### D77 · scope · ChessBox mobile = a WeakPoints trainer, in 2.0, after the storage move: Status: Planned · Updated: 2026-12-14
- **Decision:** Harry 2026-12-14: "there could be a chessbox mobile thats an accompanying trainer as apart of 2.0. when i switch to no local storage. This wouldnt be the engine to import or extract data, but be just for training weakpoints based on sessions from the desktop app". Mobile trains WeakPoints only; importing games, novelty runs and building repertoires stay on the desktop. It comes after 2.0's move to database storage (§0 Pending), which it depends on.
- **Why:** all user data is local files today (D3), so a phone can't see it until it lives on the server; drills suit a phone, the builder and 8,000-game novelty runs don't. Code measured 2026-12-14: ~8,100 non-test lines, ~5,200 of them React UI / chess logic that carries over, 26 IPC calls, ~1,100 lines of file storage.
- **Alternatives rejected:** a full mobile copy of the desktop (thumb-unfriendly builder, heavy engine runs); building mobile before the storage move (no data to train on).
- **Trade-off / risk:** desktop and phone can both grade the same card, so the review log needs a sync rule. Platform not chosen yet (PWA vs Capacitor app; see §0 Pending).
- **Revisit if:** the storage move slips, or v1 download counts say nobody but Harry uses ChessBox.
- **Evidence:** TBD (measure after the storage move).
- **One-liner:** 2.0 brings a phone companion for WeakPoints drills, fed by what the desktop app imports and finds.
