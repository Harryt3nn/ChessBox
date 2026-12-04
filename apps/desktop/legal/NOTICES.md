# ChessBox: licences and notices

ChessBox is free software by Harry Tennant. Its own code is under the MIT License
(https://github.com/Harryt3nn/ChessBox/blob/main/documentation/LICENSE).
This folder ships with every copy of the app.

## Stockfish (GPL-3.0)

ChessBox bundles the Stockfish chess engine, unmodified, as two WebAssembly builds
(`stockfish-18-lite-single` and `stockfish-18-single`) from the `stockfish` npm package, version 18.0.8
(Stockfish.js by Nathan Rugg, a WebAssembly port of Stockfish 18 by the Stockfish developers).
Stockfish runs as a separate program inside the app; ChessBox only sends it UCI text commands.

Stockfish is free software: you can redistribute it and/or modify it under the terms of the
GNU General Public License version 3. The full licence text is in `Stockfish-GPL-3.0.txt`.

**Source code.** The complete corresponding source for the exact engine builds shipped here is:
- Stockfish.js 18.0.8: https://github.com/nmrugg/stockfish.js (npm: https://www.npmjs.com/package/stockfish/v/18.0.8)
- Stockfish 18: https://github.com/official-stockfish/Stockfish

Each ChessBox release on https://github.com/Harryt3nn/ChessBox/releases also carries a copy of the
Stockfish.js source as a download, so it stays available even if those projects move.

## Fonts (SIL Open Font License 1.1)

Limelight, Jost and DM Mono. Licences: `Limelight-OFL.txt`, `Jost-OFL.txt`, `DMMono-OFL.txt`.

## Icons

The icons inside ChessBox are from Flaticon, used under a Flaticon Premium licence.
They are not covered by the MIT License and may not be extracted or reused.

## Other packages

Every other bundled package and its licence (MIT, ISC, BSD, Apache-2.0) is listed in
`THIRD_PARTY_LICENSES.txt`. Electron and Chromium licences ship beside the app as
`LICENSE` and `LICENSES.chromium.html`.

ChessBox is not affiliated with or endorsed by Chess.com, Lichess or the Stockfish project.
