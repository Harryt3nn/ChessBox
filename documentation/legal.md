# Legal: licences and credits

The ChessBox source code is released under the MIT License (`LICENSE` at the repository root).
Everything below keeps its own licence. The app ships all of it in `resources/legal/`
(source: `apps/desktop/legal/`, copied by `forge.config.ts`). The full compliance check is in
[COMPLIANCE.md](COMPLIANCE.md); the privacy notice is in [PRIVACY.md](PRIVACY.md); the terms are in [TERMS.md](TERMS.md).

## Stockfish (GPL-3.0)
- Bundled unmodified: `stockfish` npm 18.0.8 (Stockfish.js, a WebAssembly port of Stockfish 18).
- ChessBox only sends it UCI text commands through a Web Worker, so the two are separate programs
  (GPL FAQ, "mere aggregation"). The MIT licence of ChessBox is unaffected.
- Shipped: `legal/Stockfish-GPL-3.0.txt` plus source directions in `legal/NOTICES.md`.
- Each GitHub Release attaches the Stockfish.js source (GPL-3.0 §6(d): we stay responsible for keeping it available).
- Upgrading the `stockfish` package means updating the version in `legal/NOTICES.md`.

## Icons (Flaticon Premium)
- 10 icons are in use, from two packs: `044-knight.png` (Magnific chess pack, licence
  `license-247082437-3915439.pdf`) and the board controls `011-copy`, `015-download`, `019-refresh`,
  `029-forward`, `030-backward`, `031-remove`, `033-left arrow`, `034-right arrow`, `038-upload`
  (Mayor Icons pack, licence `license-247082437-4701339.pdf`). Licence PDFs stay in
  `apps/desktop/src/assets/licenses/`. Unused icons were removed on 2026-12-01 (Harry keeps backups).
- Premium removes the attribution requirement. Flaticon icons may not be used as the app's logo.
- **Open risk:** the licence forbids redistributing the icons as a raw pack. The repo is public, so the PNGs
  (and, in git history, the ~90 removed ones) can be downloaded from GitHub. Options: ask Flaticon support
  whether a public source repo is fine, or move the icons out of the public repo and pull them in at build time.
- If the subscription lapses, check Flaticon's current terms for icons downloaded while subscribed.

## Fonts (SIL Open Font License 1.1)
Limelight, Jost and DM Mono. Licences: `apps/desktop/legal/*-OFL.txt`.

## Other packages
`scripts/third-party-licenses.mjs` writes `legal/THIRD_PARTY_LICENSES.txt` on every package: every bundled
npm package with its licence text (MIT, ISC, BSD, Apache-2.0; 88 packages on 2026-12-01).

## Trademarks
ChessBox is not affiliated with or endorsed by Chess.com, Lichess or the Stockfish project. Chess.com asks
API users to respect its IP (boards, pieces, sounds); ChessBox uses none of it.
