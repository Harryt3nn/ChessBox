# ChessBox

ChessBox is a free desktop app for chess training, built around your own opening repertoires and your own games. Repertoires are stored as graphs rather than trees, so a position reached by two move orders is one position, not two copies. The Novelty Finder walks your imported Lichess and Chess.com games through a repertoire and shows where you, or your opponent, left your preparation. WeakPoints then drills those positions with spaced repetition.

It is a personal project by Harry Tennant, a computer science student at Newcastle University. It was built to train with, and to learn system design, desktop development and self-hosting.

## Status

**The first version is feature complete.** The home hub, the analysis board with Stockfish, the repertoire builder, the Novelty Finder, WeakPoints and the settings page all work end to end, in an art deco look of black lacquer, card-table green and brass.

The work now is security hardening and account deletion before the first public release (v1): a Windows installer and Linux `.deb` / `.rpm` packages on GitHub Releases, with macOS coming soon. See [Coming soon](#coming-soon). Until then, ChessBox runs from source.

## Why it exists

Many of the training tools I wanted are paywalled, and the free ones are spread across many sites that each do one thing. ChessBox puts the tools I use in one place, driven by my own game data.

The graph model comes from [chessgraph.net](https://chessgraph.net), which represents repertoires as graphs to handle transpositions. ChessBox imports its JSON format and adds what it was missing for me: a way to use that data, by checking your own games against it.

## Features

**Repertoires**
- Import chessgraph.net JSON exports, organised into folders.
- A visual graph builder to create, rename and delete repertoires and moves, with collapsible branches for large repertoires.
- One prepared reply per position on your move, so matching a game against a repertoire is deterministic.
- Open any repertoire in the analysis board, and jump between a board position and its node in the graph.

**Analysis board**
- Lichess-style board with variations, legal-move hints, FEN and PGN copy.
- Stockfish running locally in a Web Worker, with an eval bar and the best lines.
- Captured pieces and the material difference shown beside the board.

**Novelty Finder**
- Checks one game or every imported game against the repertoire you pick, using the accounts you choose.
- Reports where you deviated from your prep and where the opponent played something your repertoire doesn't cover, following transpositions.
- Checks each deviation in the background with a deeper Stockfish search (the full build, not the lite one used on the live board), and lets you add a move to the repertoire or open it on the board.

**WeakPoints**
- Drills positions from your deviations, from lines you rarely reach and from lines you know well, as short move sequences on a board with no analysis.
- Schedules reviews with FSRS, the spaced-repetition algorithm also available in Anki.
- Three modes: Focused, Mistakes only and Random, limited to one opening branch or the whole repertoire.
- Open any answered drill in the analysis board to look at the line.

**Accounts and imports**
- Sign up and sign in, with the session stored encrypted by the operating system.
- Link your Lichess and Chess.com usernames, and change your username or password from one settings page.
- Import your blitz and rapid games from both sites. A Lichess import that stalls gives up, keeps the games it already saved and tells you how many.
- Delete imported games from Settings, one at a time, a selection or a whole account, with the matching Novelty Finder results cleaned up.

## How it works

```
React renderer (sandboxed)  ──IPC──▶  Electron main  ──▶  files in %APPDATA%/ChessBox/ChessBox-data/
        │                                   └──▶  Lichess and Chess.com public APIs (game imports)
        └──tRPC over HTTPS (Cloudflare Tunnel)──▶  Fastify API  ──▶  PostgreSQL (accounts only)
```

- **Local first.** Repertoires, games, Novelty Finder results and WeakPoints schedules are files on your machine. The server only handles accounts.
- **Analysis runs on your machine.** The graph walk and Stockfish both run in the desktop app, so a full check of 4,396 games took 22 s in the dev app (measured 2026-11).
- **Untrusted input is checked twice.** The renderer is sandboxed, and the main process re-checks everything that arrives over IPC or from an imported file before it touches the disk.

The full picture, including the data formats, is in [ARCHITECTURE.md](documentation/ARCHITECTURE.md).

## Tech stack

| Part | Built with |
|---|---|
| Desktop app | Electron, React, TypeScript, Electron Forge (webpack), react-chessboard, chess.js, React Flow |
| Engine | Stockfish (WebAssembly, in a Web Worker) |
| Training | ts-fsrs |
| API | Fastify, tRPC, zod, Prisma, PostgreSQL, Argon2id (hash-wasm), JWT |
| Hosting | Docker Compose on a Raspberry Pi 5, published through a Cloudflare Tunnel (no open ports at home) |
| Tests | Vitest, for both the desktop app and the API |

The API lives in a separate repository, [ChessBox-Server](https://github.com/Harryt3nn/ChessBox-Server). It is included here as a git submodule at `vendor/chessbox-server`, so the desktop app gets full tRPC type inference from the server's router.

## Repository layout

```
ChessBox/
├── apps/desktop/            Electron app (main process, preload, React renderer)
├── documentation/           Architecture, privacy, legal
├── vendor/chessbox-server/  API + shared schemas (git submodule)
└── tsconfig.json            Shared TypeScript config, incl. the @chessbox/shared path mapping
```

## Getting started

You need Git and Node.js 20 or newer (ChessBox is developed on Node 24). The API also needs Docker.

### Clone with the submodule

```bash
git clone --recurse-submodules https://github.com/Harryt3nn/ChessBox.git
# or, in an existing clone:
git submodule update --init
```

### Install dependencies

The desktop app compiles the shared schemas straight from the submodule, so both need installing:

```bash
cd vendor/chessbox-server && npm install
cd ../../apps/desktop && npm install
```

### Run the desktop app

```bash
cd apps/desktop
npm start
```

The window opens once the console shows `[ForkTsCheckerWebpackPlugin] No errors found.` A type error stops it from opening, so check the terminal if nothing appears.

The app talks to the API at the address in `apps/desktop/src/trpc.ts`. Signing in needs that API running and reachable on the tailnet.

### Run the tests

```bash
cd apps/desktop && npm test                               # desktop
cd vendor/chessbox-server/apps/api && npm test            # API
npx --prefix apps/desktop tsc --noEmit -p tsconfig.json   # type-check, from the repository root
```

### Run the API

Full instructions are in [`vendor/chessbox-server/README.md`](vendor/chessbox-server/README.md). In short:

```bash
cd vendor/chessbox-server
cp apps/api/.env.example apps/api/.env      # then fill in every value
docker compose --env-file ./apps/api/.env up --build
```

Pending database migrations run automatically when the API container starts.

## Troubleshooting

**`npm start` can't find Electron after an `npm install`.** npm sometimes hoists the `electron` package into a parent `node_modules` instead of `apps/desktop/node_modules`, and Electron Forge only looks in the app's own folder. Copy it back into place:

```powershell
Copy-Item -Recurse ..\..\node_modules\electron .\node_modules\electron
```

**Every page looks unstyled.** CSS Modules are exported in camelCase (`webpack.renderer.config.ts`). If that option is removed, kebab-case class names such as `.topbar-actions` stop matching `styles.topbarActions`.

**Sign-in fails with a validation error right after updating.** The desktop app and the API have to agree on the shape of each call. If a change touches both, deploy the API first.

## Security

- Passwords are hashed with Argon2id, and login does the same hashing work whether or not the username exists, so it takes about the same time.
- Sessions are JWTs that last 3 days, stored on disk encrypted by the operating system.
- Login and registration are rate-limited, and browsers can only call the API from an allow-list of origins (CORS).
- The renderer runs sandboxed with every permission denied except writing to the clipboard, IPC calls are only answered for the app's own page, and packaged builds run under a Content Security Policy that only reaches the API. The main process re-checks everything that arrives over IPC or from an imported file, including refusing ids such as `__proto__` that could tamper with JavaScript objects.
- The API is published through a Cloudflare Tunnel, so the server opens no inbound ports, and the database is never exposed outside its Docker network. Server request logs are kept for 30 days.

The full list is in the Security section of [ARCHITECTURE.md](documentation/ARCHITECTURE.md#security).

## Coming soon

**Before launch: testing and hardening**
- A penetration-test pass over the API and the desktop app. Every item on the list has been triaged. Of the two holes found, reserved ids in imported files are fixed in the app; the other, pinning the JWT algorithm, waits on the next server deploy.
- Changing your password signs out your other devices. Built and tested on the server, deploying with the same update.
- Server request logs deleted after 30 days.
- Server dependency updates and a move from Node 20 to Node 22.

**Before launch: features**
- Use the strongest Stockfish: a native engine you download and set in Settings, or open a position on Lichess.
- Delete your account from inside the app.
- Installers built by GitHub Actions on every release: Windows (with automatic updates) and Linux.

**After launch**
- Google sign-in.
- Statistics per repertoire and overall, including Chess.com game-review data.
- Explanations for engine moves, with no paid API.
- More than one acceptable reply per position, so a sound move outside your prep isn't marked as a mistake.
- A tournament mode and an endgame trainer.

## Credits

- Repertoire graph model and import format: [chessgraph.net](https://chessgraph.net).
- Engine: [Stockfish](https://stockfishchess.org) via [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0), bundled unmodified. Its licence text and source links ship with the app.
- Spaced repetition: [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs).
- Fonts: Limelight, Jost and DM Mono, under the SIL Open Font License 1.1. The licence files are in `apps/desktop/legal/`.

ChessBox is not affiliated with or endorsed by Chess.com or Lichess. It reads public game data through their published APIs.

What ChessBox stores and sends is described in [PRIVACY.md](documentation/PRIVACY.md). Using an account means agreeing to the [Terms of use](documentation/TERMS.md).

## License

The code is MIT licensed, see [LICENSE](documentation/LICENSE). The icons in `apps/desktop/src/assets/icons/` are Flaticon assets used under a Premium licence and are **not** covered by the MIT licence. Every bundled licence ships with the app in its `legal` folder; see [legal.md](documentation/legal.md).
