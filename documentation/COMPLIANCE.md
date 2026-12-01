# ChessBox v1: legal compliance check

**Checked:** 1 December 2026, against the v1 release plan (public download, accounts on a server reached
through a Cloudflare Tunnel, D59–D61). Sources and grades: `research.md` Pass 6 (on the `context` branch).
This is a careful engineer's reading of the rules, **not legal advice**.

**Why it applies even if only Harry uses it:** UK GDPR only excludes processing "by an individual in the
course of a purely personal or household activity" (Art. 2(2)). A public sign-up page offers the service
to anyone, so the rules apply from launch, whoever actually signs up.

Status: ✅ done · 🟡 done in the repo, goes live with a release task · ❌ open

## Data protection (UK GDPR / DPA 2018)

| Requirement | Source | Status | Evidence / what's left |
|---|---|---|---|
| Privacy notice with every Art. 13 item (controller + contact, purposes, lawful basis, recipients, transfers, retention, rights, complaints) | Art. 13 | ✅ | `PRIVACY.md`, contact `contact@harrytennant.dev` (Cloudflare Email Routing) |
| Show the notice at sign-up, not just on a website | Art. 13 "at the time when personal data are obtained"; ICO (WEAK) | ❌ | Needs a "Privacy notice · Terms" link on the sign-up form (R2/R4) |
| Delete your account yourself | Art. 17 | ❌ | D62 (option A) chosen; server endpoint + Settings button to build (R2) |
| Answer other rights requests within one month | ICO right to erasure; Art. 12 | ✅ | Contact email in `PRIVACY.md` |
| Retention periods set and kept | Art. 5(1)(e), Art. 13(2)(a) | ❌ | Logs 30 days (D63) not yet enforced on the server (R1/R5). Accounts: until deleted |
| Backups: deleted accounts put "beyond use" | ICO right to erasure | 🟡 | Stated in `PRIVACY.md`. Backup plan itself is pending (D63) |
| Collect only what's needed | Art. 5(1)(c) | ❌ | **Email is collected but never used** (T41). Keep it and name a use (account recovery later), or stop collecting it: a 🟠 |
| Security of processing | Art. 32 | 🟡 | Argon2id, HS256-pinned JWTs, rate limits, HTTPS via Cloudflare, Postgres unpublished. Pentest fixes not deployed yet (R1, R5) |
| Processor contract with Cloudflare | Art. 28 | 🟡 | Cloudflare's customer DPA says it is a processor and forms part of the self-serve agreement. Free-plan coverage isn't stated: check the dashboard's DPA acceptance |
| International transfer (Cloudflare, USA) named | Art. 13(1)(f) | ✅ | In `PRIVACY.md` |
| Age: 13+ | Art. 8 (UK age 13) | ✅ | `PRIVACY.md` and `TERMS.md`. No age check at sign-up (a 🟠 if wanted) |
| Children's code (apps "likely to be accessed by children") | DPA 2018 s.123; ICO (WEAK) | ❌ | Probably not "more probable than not" for a niche training app, but a chess app could draw under-18s. Minimal data, no tracking, no nudges already fits most of the 15 standards. Harry to decide whether to assess it |
| ICO data protection fee | Data Protection (Charges and Information) Regs 2018 | ❌ | Exempt only if processing is *only* for listed purposes. A public account service probably isn't "household". **Harry runs the ICO self-assessment** (ico.org.uk → data protection fee) |
| No cookies or tracking, so no PECR consent banner | PECR | ✅ | No cookies, analytics or crash reporting in the app |

## Licences

| Requirement | Source | Status | Evidence |
|---|---|---|---|
| Stockfish GPL-3.0 text ships with the app | GPL-3.0 §4, §6 | ✅ | `apps/desktop/legal/Stockfish-GPL-3.0.txt` → `resources/legal/` (checked in a packaged build, 2026-12-01) |
| Clear directions to Stockfish's exact source | GPL-3.0 §6(d) | 🟡 | `legal/NOTICES.md` links stockfish.js 18.0.8 + Stockfish 18. The release workflow must attach the stockfish.js source to each GitHub Release (R6), so it stays available |
| Bundling GPL Stockfish in an MIT app | GPL FAQ: mere aggregation, pipes/command-line = separate programs | ✅ | ChessBox talks to Stockfish only through UCI text messages to a Web Worker |
| MIT / ISC / BSD / Apache notices travel with copies | each licence | ✅ | `scripts/third-party-licenses.mjs` writes `THIRD_PARTY_LICENSES.txt` (88 packages) on every package |
| Font licences (OFL 1.1) ship with the fonts | OFL §2 | ✅ | `legal/*-OFL.txt` |
| Electron / Chromium licences | their licences | ✅ | Electron Packager ships `LICENSE` + `LICENSES.chromium.html` |
| Flaticon Premium: no attribution needed, no redistribution as raw icons | Flaticon licence PDFs | 🟡 | Only the 10 icons in use remain, both pack licences kept. They are still readable in the public repo and its git history: see `legal.md` |
| Repo licence visible | | 🟡 | `documentation/LICENSE` (MIT). GitHub only detects a root `LICENSE`: move it at release |

## Third-party services

| Service | Terms checked | Status |
|---|---|---|
| Chess.com Published-Data API | Serial access unlimited; parallel may 429; User-Agent with contact recommended; respect their IP | ✅ imports are serial and send `User-Agent: ChessBox (+https://github.com/Harryt3nn/ChessBox)` |
| Lichess API | API reference v2.0.183 (read 2026-12-01): every request MUST carry a `User-Agent` naming the app, site or a contact; only one request at a time; on 429 wait a minute and slow down | 🟡 desktop importer: one request at a time, User-Agent sent, a 429 is shown and never retried. **Server** username check (`connection.ts`) sends no User-Agent yet: add with R1 |
| Cloudflare | DPA v6.4 | 🟡 see above |
| update.electronjs.org | free for public GitHub repos | 🟡 named in `PRIVACY.md`; built in R6 |

## Before v1 ships (in `tasks.md`, R1–R6)
1. Account deletion (R2), and a Privacy · Terms link on the sign-up form.
2. Server: 30-day log retention, hardening, deploy (R1, R5).
3. Decide on email collection (🟠) and run the ICO fee self-assessment.
4. Release workflow attaches the Stockfish source (R6).
