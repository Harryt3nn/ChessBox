# R5 server handover: real IP, 30-day logs, backups (written 2026-12-12)

For whoever builds R5's server side in `ChessBox-Server` (submodule `vendor/chessbox-server`). Checked against server `main@0be836e`, which is live on the Pi.
Decisions: **D69** (real IP), **D70** (logs), **D71** (backups) in `decisions.md`. Same pattern as R1 / R7: branch `r5-tunnel`, tests for every change (happy path, edge cases, failure paths), `npm test` in `apps/api` before and after, push the branch, stop. Claude reviews, Harry merges and rebuilds the Pi.
Never open any `.env` file. New variable names go in `apps/api/.env.example` and the README only.

## 1. Trust exactly one proxy hop (D69)
- `apps/api/src/env.ts`: add `trustProxy` from `TRUST_PROXY` (a single IP). Unset → `false` (trust nothing: dev and tests behave as now).
- `apps/api/src/app.ts`: pass it to `Fastify({ trustProxy })`. **Never `true`**: that takes the leftmost `X-Forwarded-For` entry, which the client writes.
- Nothing else changes: the global hook and `createContext` already use `req.ip`.
- Tests (`security/http.test.ts`, `inject` with `remoteAddress`):
  - trusted `remoteAddress` + `X-Forwarded-For: 6.6.6.6, 1.2.3.4` → the limiter is keyed on `1.2.3.4` (spoofed left entry ignored).
  - untrusted `remoteAddress` + the same header → keyed on the `remoteAddress`.
  - `TRUST_PROXY` unset → the header is ignored.
  - two clients behind the trusted proxy with different real IPs don't share a login limit.

## 2. docker-compose.yml (D69 + D70)
- Pin the default network: `networks: default: ipam: config: [{ subnet: 172.30.0.0/24 }]`.
- New `cloudflared` service: `image: cloudflare/cloudflared:<pinned version, not latest>`, `command: tunnel --no-autoupdate run`, `environment: TUNNEL_TOKEN: ${TUNNEL_TOKEN}`, `restart: unless-stopped`, `depends_on: [api]`, `networks: default: ipv4_address: 172.30.0.10`.
- `api`: `ports: ["127.0.0.1:3001:3001"]` (was `"3001:3001"`), `TRUST_PROXY: 172.30.0.10`, `CORS_ORIGINS: ${CORS_ORIGINS:-null,http://localhost:3000}`.
- Every service: `logging: { driver: journald, options: { tag: "chessbox-{{.Name}}" } }` (a YAML anchor keeps it to one block).
- Check: `docker compose config` parses.

## 3. Backups (D71)
- New `scripts/backup-db.sh` (repo root), `set -euo pipefail`:
  - `docker compose exec -T postgres pg_dump -U chessbox chessbox | gzip > ~/chessbox-backups/chessbox-$(date +%Y%m%d).sql.gz.tmp`, then rename to drop `.tmp` only if the dump succeeded (a failed dump must never replace a good file).
  - Delete files older than 7 days: `find ~/chessbox-backups -name 'chessbox-*.sql.gz' -mtime +6 -delete`.
  - `cd` to the script's own repo folder first so `docker compose` finds the file from cron.
- No password in the script: `pg_dump` runs inside the postgres container as its own user.

## 4. Docs in the server repo
- `apps/api/.env.example`: add `TUNNEL_TOKEN=` and a comment that `TRUST_PROXY` is set in compose.
- README: tunnel setup, the backup cron line, the restore command, and journald retention (Harry's steps below).

## Harry's steps on the Pi (after merge)
1. Cloudflare dashboard → Zero Trust → Networks → Tunnels → create a tunnel (Docker) → copy the token → public hostname `api.harrytennant.dev` → `http://api:3001`.
2. Add `TUNNEL_TOKEN=<token>` to `~/chessbox-server/apps/api/.env` yourself (`nano`).
3. `sudo nano /etc/systemd/journald.conf` → under `[Journal]`: `Storage=persistent`, `MaxRetentionSec=30day`, `MaxFileSec=1day` → `sudo systemctl restart systemd-journald`.
4. `cd ~/chessbox-server && git pull && docker compose --env-file ./apps/api/.env up -d --build`
5. `mkdir -p ~/chessbox-backups && crontab -e` → `0 3 * * * /home/harryt3nn/chessbox-server/scripts/backup-db.sh >> /home/harryt3nn/chessbox-backups/backup.log 2>&1`
6. Run the script once by hand, then try a restore into a scratch database (README command).
7. From the PC with Tailscale **off**: `curl -s https://api.harrytennant.dev/health`.

## Then the desktop (Claude, after the Pi answers on the tunnel)
- `apps/desktop/webpack.plugins.ts:13` default and the dev CSP in `forge.config.ts:40`: Tailscale IP → `https://api.harrytennant.dev`.
- Bump the submodule pointer as its own commit.
- GitHub repo variable `CHESSBOX_API_URL` = `https://api.harrytennant.dev/trpc`, then R6 (tag `v1.0.0`).
