# T40 · Account deletion: decisions for Harry (draft by A3, nothing built)

Facts these rest on (checked in code, 2026-11-29):
- The server keeps one row per account: `User` = id, username, email, passwordHash, createdAt, lichessName, chesscomName, tokenVersion (server main 0c25879). There are no other tables.
- Nothing on your PC is tied to the ChessBox account. Repertoires, imported games, Novelty results and WeakPoints live in `%APPDATA%/ChessBox/ChessBox-data/` and work signed out. Games are filed by Lichess / Chess.com username, not by ChessBox account. Only `auth.token` belongs to the account.
- The server also holds: request log lines (Tailscale IP + URL, no username, no time limit) and rate-limit entries in memory (IP / username, up to an hour).
- Server work is paused (frontend first). Every option below needs a new server procedure, so it ships after the T38 deploy (server first, as always).

---

> **🟠 DECISION 1: What "delete my account" deletes** *(your call)*
> **What's being decided:** whether deleting the account also wipes the ChessBox data on this PC.
> **Options:**
> **A: Server account only, plus this device's sign-in.** Deletes the `User` row (username, email, password hash, linked names) and `auth.token`. Repertoires, games and results stay on the PC; deleting games is already T44's job. ✅ Matches what the account actually holds, and keeps the fewest failure modes. ⚠️ Someone might expect "delete everything".
> **B: Server account + all local data on this PC.** ✅ One button and nothing left behind. ⚠️ Destroys repertoires that work fine without an account, and only on the device you click from; other PCs keep theirs anyway.
> **C: A, with a tick box "also delete everything on this PC".** ✅ Lets you choose. ⚠️ Two deletes in one flow means more failure states (see Decision 4), and more UI and tests.
> **My recommendation:** A. The account and the local data are separate things by design (`plan.md` §5: the server stays thin, local first), and a wipe would only reach one device. PRIVACY.md would say exactly this.
> **🧭 What this entails:** "data minimisation" (keep only what you need) and "right to erasure" (delete what you hold about someone on request) are the two privacy ideas in play. Think of a library card: cancelling it deletes your record at the library, not the books you bought. Engineers care because a delete button that removes less than people think it does is a trust bug, and one that removes more is a data-loss bug. Interviewers ask "what does delete actually delete, and where are the copies?" (logs, backups, caches). Pick now vs switch later: A → C later is easy (add the tick box); B → A later is hard, because nobody can undo a wipe.
> **What I need from you:** A / B / C, or "you decide".

> **🟠 DECISION 2: How it's confirmed, and the API shape** *(your call)*
> **What's being decided:** what you must do before the server deletes the account, and what the new server call looks like.
> **Options:**
> **A: Re-enter your password.** `user.deleteAccount({ password }) → { ok: true }`, rate-limited like login (10 per 15 min per user). Wrong password → the form error (D51 already keeps you signed in). ✅ Proves it's you, not someone at an unlocked PC with a saved token; it's the same pattern as change username and change password (D28). ⚠️ One more server procedure and shared schema.
> **B: Password + type your username to confirm.** Same call, plus a typed check in the dialog only (the server ignores it). ✅ Also stops a misclick or autofill. ⚠️ A little more friction.
> **C: A confirm dialog only, no password.** ✅ Simplest. ⚠️ Anyone with your PC unlocked can delete the account; it's the only destructive action without a password.
> **My recommendation:** B. The password is the real check (it's server-side, like D28). The typed username costs nothing and it's the standard guard on something with no undo (see Decision 3).
> **🧭 What this entails:** this is "re-authentication for sensitive actions". A valid session proves a device was signed in once; re-entering the password proves the person is here now. It's like a bank asking for your PIN again before closing an account, even though you're already logged in. The password check also needs a rate limit, or the delete endpoint becomes a free password-guessing tool. That's a classic interview catch.
> **What I need from you:** A / B / C, or "you decide".

> **🟠 DECISION 3: Delete at once, or after a grace period** *(your call)*
> **What's being decided:** whether the row is removed immediately or kept, hidden, for a few days so it can be restored.
> **Options:**
> **A: Hard delete, now.** The row is gone in the same request; the username and email are free to register again straight away. ✅ Simple and honest ("deleted" means deleted). ⚠️ No undo.
> **B: Soft delete with a 7-day (TUNE) restore window.** Adds a `deletedAt` column, sign-in is blocked while it's set, and a job purges it later. ✅ Undo for mistakes. ⚠️ A schema migration, a scheduled purge on the Pi, and with D9 reverted there's no email to send a restore link to. Restoring would mean asking you by hand.
> **My recommendation:** A. Decision 2's password + typed username covers mistakes, and B adds a migration and a background job to a server we're keeping thin.
> **🧭 What this entails:** "soft delete" marks a row as deleted instead of removing it. It's like a recycle bin versus shredding. It's common in big products and costly: every query has to remember to skip deleted rows, and a forgotten filter leaks deleted users. Pick now vs later: A → B later needs a migration, but nothing is lost by starting with A.
> **What I need from you:** A / B, or "you decide".

> **🟠 DECISION 4: Failure modes and other devices** *(your call)*
> **What's being decided:** what you see when part of the delete fails, and what your other signed-in PCs do.
> **The cases and my proposed answers:**
> 1. **Server unreachable or errors:** nothing is deleted, the dialog says so ("Can't reach the ChessBox server…"), and you stay signed in.
> 2. **Server deleted it, but this PC can't remove `auth.token`:** count it as done, sign out of this run (as `forgetToken` already does), and show "Account deleted, but this device couldn't remove your saved sign-in." That's harmless: at the next start the server refuses the token and you're signed out (D13).
> 3. **Server deleted it, but the answer never arrived (network drop):** you see an error and stay signed in. The next account call gets UNAUTHORIZED, the D51 check is refused too, and you're signed out with "Your session ended." No extra code is needed.
> 4. **Other PCs:** once 0c25879 (token version, D43) is deployed, every request from another device is refused because the user no longer exists. D51 then signs them out on their next account call, or at their next start. **This needs the T38 deploy first.** On today's Pi (1717269), another PC's calls get NOT_FOUND or "Something went wrong" until it restarts.
> 5. **Only with Decision 1 = B or C (local wipe):** the server goes first, then local. If the local delete fails part-way, the account is still gone, and the message says which data couldn't be removed. Never local first: otherwise a server failure leaves you with an account and no data.
> **Options:** **A: the five answers above.** ✅ They reuse D13, D51 and D52 with no new rules. ⚠️ Case 3 shows an error for something that worked, but it settles itself on the next call. **B: A, plus a retry in case 3** (on an error, call auth.me: if refused, show "Account deleted"). ✅ Clearer message. ⚠️ An extra path to build and test.
> **My recommendation:** A. It's the same tell-the-truth rule as D52, and gate deletion on the T38 deploy so other devices get signed out properly.
> **🧭 What this entails:** a delete that spans a server and a PC can't be "atomic" (all or nothing), because there's no shared transaction across a network. So you pick an order (server first, it's the one that matters) and make every half-done state safe and honestly reported. Interviewers call this partial failure, or the "two generals" problem. The 3-day token life (D24) is why the token version matters: without it, a deleted user's other devices hold a valid-looking token for up to 3 days.
> **What I need from you:** A / B, or "you decide". Also confirm that deletion waits for the T38 deploy.

> **🟠 DECISION 5: Copies left on the server after deletion** *(your call)*
> **What's being decided:** what happens to server data about you that isn't in the `User` row.
> **Facts:** request log lines keep a Tailscale IP + URL, with no username or email, and have no time limit. Rate-limit memory clears itself within an hour. **Unknown: are there Postgres backups or dumps of the Docker volume on the Pi?** Only you know. If yes, a deleted account lives on in them.
> **Options:** **A: Leave logs as they are; PRIVACY.md says deletion removes the account but logs (no name, no email) stay.** ✅ No server work. ⚠️ Logs are kept forever. **B: A, plus a log retention limit (e.g. 30 days (TUNE), Docker log rotation).** ✅ Fixes "kept with no time limit" for everyone. ⚠️ A Pi config change (yours to run).
> **My recommendation:** B, plus telling me whether backups exist so PRIVACY.md can say how long a deleted account survives in them.
> **What I need from you:** A / B, and yes / no on backups.
