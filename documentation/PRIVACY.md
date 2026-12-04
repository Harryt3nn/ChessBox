# Privacy notice

**Last updated:** 1 December 2026 · applies to ChessBox v1 and later

ChessBox is a free chess training app made by Harry Tennant, an individual in the UK. Harry is the
data controller for the ChessBox server. Contact: contact@harrytennant.dev.

The short version: your repertoires, games and training stay on your computer. The server only keeps
your account. You can delete your account from inside the app at any time.

## On your computer

Everything you create in ChessBox stays on your computer, in the app's data folder
(`%APPDATA%/ChessBox/ChessBox-data/` on Windows, `~/.config/ChessBox/ChessBox-data/` on Linux).
None of it is sent to the server.

- **Repertoires, folders and moves** (`folders.json`, `repertoires/`, `nodes.json`). Kept until you delete
  them. Deleting a repertoire also deletes its Novelty Finder results and WeakPoints history.
- **Imported games** (`games/<site>/<username>/`). Copies of public games from Lichess and Chess.com,
  including your opponents' usernames, ratings and game dates. Kept until you delete them in Settings.
- **Novelty Finder results and WeakPoints history** (`novelty/`, `weakpoints/`). Worked out from your games
  and repertoires.
- **Your sign-in token** (`auth.token`), encrypted by your operating system. It lasts 3 days and is deleted
  when you sign out.

Uninstalling ChessBox does not remove this folder. Delete it by hand to remove everything.

## On the ChessBox server

**What it keeps, for each account:**

| Data | Why | Kept for |
|---|---|---|
| Username, email address | To run your account and tell accounts apart | Until you delete the account |
| Password, stored only as an Argon2id hash (the password itself is never stored) | To sign you in | Until you delete the account |
| Lichess and Chess.com usernames you link | To import your games | Until you unlink them or delete the account |
| When the account was created, and a counter that signs out other devices after a password change | Account security | Until you delete the account |
| When your email was verified, and the 6-digit codes emailed to you, stored only as a hash with their expiry and number of tries | To check you own the address, and to reset a forgotten password | Until you delete the account; an unused code is replaced by the next one and stops working after 15 minutes |
| Request logs: your IP address, the time and the address requested. No passwords or request bodies | Security and abuse investigation | 30 days |
| Your IP address and username while you sign in or sign up, in memory only | Rate limiting (10 attempts per 15 minutes) | Up to 1 hour, never written to disk |
| Your email address when a code is requested, in memory only | Limiting codes (one a minute, five an hour) | Up to 1 hour, never written to disk |

**Lawful basis (UK GDPR Art. 6):** running your account is needed to provide the service you asked for
(contract, Art. 6(1)(b)). Request logs and rate limiting are kept for the legitimate interest of keeping the
service and its users secure (Art. 6(1)(f)).

**Who else sees it:**
- **Cloudflare** carries all traffic between the app and the server (HTTPS) and acts as a processor
  under its Data Processing Addendum. It sees your IP address and the encrypted connection's contents
  as they pass through. Cloudflare is based in the USA, so this involves an international transfer,
  covered by Cloudflare's safeguards in that addendum.
- **Resend** sends the emails with your codes, as a processor under its Data Processing Addendum. It sees
  your email address and the email it delivers. Resend is based in the USA, so this involves an
  international transfer, covered by the safeguards in that addendum.
- **Lichess and Chess.com:** when you link an account, the server asks the site whether that username
  exists. That request comes from the server, so they see the server's address, not yours.
- No one else. Nothing is sold, and there is no advertising, analytics or tracking.

**Backups:** if the server's database is backed up, a deleted account may stay in a backup until that
backup is overwritten. Backups are never used to restore a deleted account.

## What leaves your computer

- **To the ChessBox server (through Cloudflare):** your username, email and password when you register or
  sign in, your sign-in token with each request, and the site usernames you link.
- **To Lichess and Chess.com:** the username you import games for, sent directly from your computer, so they
  see your IP address as with any website.
- **Update checks (Windows):** the app asks GitHub, through `update.electronjs.org`, whether a newer version
  exists. That request carries the app version, your operating system and your IP address.

Stockfish runs entirely on your computer. ChessBox uses no cookies, analytics or crash reporting.

## Your rights

You can ask to see, correct, export or delete your data, or object to how it's used. Most of this you can
do in the app: Settings lets you change your username and password, unlink sites and **delete your
account**, which removes everything the server holds about you straight away (logs age out within 30 days).
For anything else, email contact@harrytennant.dev. You'll get an answer within one month.

If you're unhappy with how your data is handled, tell Harry first. You can also complain to the
Information Commissioner's Office (ico.org.uk).

## Age

ChessBox accounts are for people aged 13 and over.

## Changes

If this notice changes, the "Last updated" date changes, and anything significant is listed in the
release notes.

ChessBox is not affiliated with or endorsed by Chess.com, Lichess or the Stockfish project.
Credits and licences: [legal.md](legal.md).
