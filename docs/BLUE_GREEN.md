# Global Reklam on Ubuntu

The production workflow uses Node 24.18.0, one PM2 fork per slot and the Node HTTP server in `backend.js`. There is no package installation, compilation, lint or typecheck step for this application. CI runs `node --test tests/*.test.js`. The optional Playwright suite in [the deployment notes](DEPLOYMENT.md) needs Chromium and WebKit.

| Resource | Location |
| --- | --- |
| Public site | `https://globalreklam.az` |
| PM2 owner and unit | `globalreklam`, `pm2-globalreklam.service` |
| Blue and green | `globalreklam-3010` and `globalreklam-3011`, bound to IPv4 loopback |
| Server tools | `/opt/globalreklam/bin/{node,npm,pm2}` |
| Releases | `/var/www/globalreklam/releases/<SHA>` and `/var/www/globalreklam/current` |
| App state | `/var/lib/globalreklam/{data,uploads,backups,.pm2}` |
| Runtime | `/var/lib/globalreklam/runtime-secrets.json`, `ecosystem-<PORT>.config.cjs` and `deploy.lock` |
| Runner | `globalreklam-runner.service`, user `globalreklam-runner`, directory `/opt/actions-runner/globalreklam`, label `globalreklam-prod` |
| Site | `/etc/nginx/sites-available/globalreklam` and `/etc/nginx/sites-enabled/globalreklam` |
| Site recovery | `/var/backups/globalreklam` |
| Commands | `/usr/local/sbin/{deploy-globalreklam,rollback-globalreklam,globalreklam-site}` |

## Release policy

Only pushes to main can deploy. Pull requests run on GitHub-hosted CI. Keep approval for every external contributor and inspect workflow changes before merging or approving. The production runner checks the job, event, repository, branch and workflow path. It uses Ubuntu's `sudo.ws` for the two fixed commands because the sudo-rs argument matcher differs. The application owner can run only the fixed Nginx operations through sudo. The runner has no deployment SSH key or registry password.

CI uploads a Git bundle. The server verifies its object connectivity and exact commit against the public main ref, extracts the application, sets read-only permissions and reruns the tests. A stale workflow cannot deploy an old main commit. The deploy and rollback jobs share a concurrency group and a server lock. A repeated successful deployment of the live SHA only rechecks health. Keep the bundle below 64 MiB. The runner does not update root-owned infrastructure from repository contents.

Changes under `ops/` need separate administrator review and installation. The files reflect the provisioned server. Scripts under `/usr/local/sbin` and helpers in `/opt/globalreklam` are root-owned. The service files live under `/etc/systemd/system`, the policy in `/etc/sudoers.d/globalreklam` and the ACME challenge configuration in `/etc/globalreklam/acme.conf`. Validate with `visudo -cf`, `visudo.ws -cf`, `systemd-analyze verify` and `nginx -t` as applicable. Never overwrite the active Nginx site from the template during a release.

## First activation

1. Check the latest main run in GitHub Actions. A green run marked `STAGED ONLY` has verified the local candidate. It has not created a public route or set `current`. Inspect the seed content before launch. The first run imports `data/cms-db.json` only when the database is empty. Follow the [migration instructions](DEPLOYMENT.md) if a separate live database exists. Do not copy an open SQLite file.
2. On the VPS, set the editor credentials with `sudo -u globalreklam /opt/globalreklam/set-admin`. The initial random password is discarded. The command writes a salted hash with mode 0600. The next slot start loads it. For subsequent rotations refresh both slot configurations in successive releases and revoke existing sessions separately if required.
3. Point the apex A record to `13.51.248.217`. Cloudflare proxying can stay enabled. Keep HTTP requests under `/.well-known/acme-challenge/` reachable without redirects, caching or browser challenges. Forward public HTTPS traffic to the HTTPS origin.
4. Run `sudo /usr/local/sbin/globalreklam-site prepare-tls` on the VPS. This enables only an ACME webroot and an HTTP 503 placeholder. The helper serves a one-time challenge from the local Nginx site and verifies it through the public domain before requesting a certificate. An issuance failure leaves the challenge path available for a retry. Each live switch verifies a fresh challenge and the certificate.
5. In GitHub Actions, rerun **all jobs** for the most recent main push. If it has expired, use the next reviewed push to main. Confirm the deploy log reports `ACTIVE`. Confirm the SHA at `https://globalreklam.az/api/health`, check the HTTP redirect, public pages, `/admin`, and the public snapshot. The first live release has no earlier live version. The next different successful release leaves the first one online for rollback.

## Rollback and recovery

Choose **Global Reklam → Run workflow → main → rollback** or run the following command on the VPS.

```bash
sudo -u globalreklam /usr/local/sbin/rollback-globalreklam
```

The previous slot must exist and pass local checks. The command switches only the application upstream and verifies public HTTPS before saving PM2 and the current symlink. Both slots share the SQLite WAL database and uploads. Only deploy additive schema changes compatible with both versions. Rollback changes the serving process and preserves all writes.

Each new release keeps the latest seven completed pre-start backup sets under `/var/lib/globalreklam/backups`. Each includes a compressed upload archive and, when present, an integrity-checked SQLite online backup. Keep encrypted off-host copies separately. Monitor the free space for releases, Nginx snapshots and logs.

If an interrupted switch leaves a pending Nginx snapshot, inspect the active upstream, both local health responses and the current symlink. With no deployment running, `sudo /usr/local/sbin/globalreklam-site restore` reinstates that pending snapshot. Verify the prior SHA and reconcile the symlink and PM2 dump before retrying. Never restart shared Nginx or another PM2 daemon to recover this site.
