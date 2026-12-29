# Global Reklam deployment

For the provisioned VPS, use the [blue-green operations guide](BLUE_GREEN.md). The single-process example below covers local development and standalone migrations.

Run `backend.js` on a persistent host with Node.js 22.23.2 or a compatible newer Node release supporting `node:sqlite` and `backup`. Node 22.23.2 reports an experimental SQLite API warning. The server requires no npm runtime dependencies.

## Local development

Run `ADMIN_PASSWORD='a-long-local-test-password' ADMIN_EMAIL='editor@example.test' node backend.js` with your own test password. The default origin is `http://127.0.0.1:3000`. Sign in with the configured email at `/admin`. The public pages, API, uploads, robots.txt and sitemap.xml all come from this server.

## Production migration

1. Stop writes to the old site. Archive its actual `data/cms-db.json` and `uploads` securely, outside the web root, before updating the checkout. The repository JSON is sample data. Keep live submissions out of Git.
2. Run one Node instance with a persistent local filesystem. Set `DATA_DIR` and `UPLOAD_DIR` to private writable directories. Copy existing uploads into `UPLOAD_DIR`, retaining the `admin/` subdirectory. Set `CMS_SEED` to the absolute path of the archived JSON. First launch imports it once into `DATA_DIR/globalreklam.sqlite` with a single transaction. It also adds editable pages and blog categories. An ID or route conflict, unsupported legacy slug or orphaned record can stop the import. Reconcile a copy of the archived JSON before retrying. Check the content and inquiry counts before enabling public traffic. Further restarts use SQLite. Changing the JSON will not change a migrated site.
3. Generate a password hash locally with `node backend.js --hash-password` while `ADMIN_PASSWORD` is set in the environment. Store the complete output in the host's secret manager as `ADMIN_PASSWORD_HASH`. Remove the plain password from the runtime environment. Set `ADMIN_EMAIL` to the actual editor address. Existing browser tokens are retired. Editors sign in again.
4. Set `SITE_URL` to the canonical public HTTPS origin, `NODE_ENV=production`, `HOST=127.0.0.1`, `PORT=3000` and start `node backend.js` under a process supervisor. Production uses secure cookies and HSTS. Verify HTTPS before switching traffic.
5. Check `/api/public/snapshot`, `/sitemap.xml`, `/admin`, a test inquiry, an uploaded image, and a hidden page. Monitor HTTP errors and disk usage. If reverting before enabling writes, restore the previous application, original JSON and its uploads. After new writes, preserve the current database and reconcile those records before reverting.

## Reverse proxy

Place this in the HTTPS server block. Redirect HTTP to HTTPS separately. Keep the Node port private. Use `TRUST_PROXY=1` only if a trusted upstream overwrites `X-Real-IP` with the actual client IP. Otherwise the server groups rate limits by socket address. With a CDN, configure real client IP resolution on the proxy first.

```nginx
location / {
    client_max_body_size 28m;
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

The application accepts individual uploads up to 25 MiB. Keep intermediate proxy limits above the multipart request size. Do not serve the project directory with a static file server. Only the Node allowlist should handle public files.

## Optional Netlify proxy

`netlify.toml` builds a proxy-only directory from `_headers` and `_redirects`. Set `NODE_ORIGIN` to a separate HTTPS origin running the Node server, without a trailing slash. `SITE_URL` on Node should match the public domain. The build stops if the origin is missing. Verify upstream limits, cookie forwarding, request IP handling and upload sizes on the actual plan. Direct HTTPS reverse proxying is the primary configuration.

## Analytics

Tracking stays off for absent IDs. Configure only approved integrations through `GOOGLE_TAG_MANAGER`, `GOOGLE_ANALYTICS_4`, `GOOGLE_ADS_CONVERSION`, `META_PIXEL`, and `LINKEDIN_PIXEL`. Verify the applicable consent flow, browser network events and conversion settings before enabling campaign tracking.

## Backups and tests

Run `node server/backup.js` from the deployment directory as a scheduled job with the same `DATA_DIR` and a private `BACKUP_DIR`. It makes a consistent SQLite copy and verifies integrity. Back up `UPLOAD_DIR` separately, arrange off-host retention and test restoration in isolation. To restore, stop the application and use a clean data directory with the backup renamed `globalreklam.sqlite`. Never reuse WAL files from another database. Clear old sessions after restoring a backup.

Run `node --test tests/*.test.js`. For UI regression tests, make Playwright and its Chromium and WebKit binaries available to Node and run `node tests/browser.cjs`. Use `QA_SHOTS` with an existing directory to save screenshots. Tests use temporary databases and synthetic contacts.
