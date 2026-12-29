#!/usr/bin/env node
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const ASSET_DIR = path.join(PUBLIC_DIR, 'assets');
process.umask(0o077);

const { openStore, fail, checkEmail, checkPhone, checkText } = require('./server/store');
const { resolve, sectionPath } = require('./public/routes');
const i18n = require('./public/i18n');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(ROOT, 'uploads');
const secure = process.env.NODE_ENV === 'production';
const site = new URL(process.env.SITE_URL || 'https://globalreklam.az').origin;
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'globalreklam@gmail.com').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH || '';
const MAX_BODY = 28 * 1024 * 1024;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
};

function safeId(prefix = 'row') {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(5).toString('hex')}`;
}

function passwordHash(password) {
  const salt = crypto.randomBytes(16).toString('base64url');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('base64url');
  return `scrypt$${salt}$${hash}`;
}

function verifyPasswordHash(password, storedHash) {
  const [scheme, salt, expected] = String(storedHash || '').split('$');
  if (scheme !== 'scrypt' || !salt || !expected) return false;
  const actual = crypto.scryptSync(String(password), salt, 64);
  const expectedBuffer = Buffer.from(expected, 'base64url');
  return actual.length === expectedBuffer.length && crypto.timingSafeEqual(actual, expectedBuffer);
}

function timingSafeStringEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function verifyAdminPassword(password) {
  if (ADMIN_PASSWORD_HASH) return verifyPasswordHash(password, ADMIN_PASSWORD_HASH);
  return ADMIN_PASSWORD ? timingSafeStringEqual(password, ADMIN_PASSWORD) : false;
}

function validateSecurityConfig() {
  if (!ADMIN_PASSWORD_HASH && !ADMIN_PASSWORD) {
    throw new Error(
      'ADMIN_PASSWORD_HASH env təyin edilməyib. Hash yaratmaq üçün: ADMIN_PASSWORD="güclü-parol" node backend.js --hash-password',
    );
  }
  if (!ADMIN_PASSWORD_HASH && ADMIN_PASSWORD.length < 12) {
    throw new Error(
      'ADMIN_PASSWORD ən azı 12 simvol olmalıdır. Production üçün ADMIN_PASSWORD_HASH istifadə edin.',
    );
  }
}

function securityHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Content-Security-Policy':
      "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' https:; frame-src https://www.youtube.com https://www.youtube-nocookie.com; script-src 'self' https://www.googletagmanager.com https://connect.facebook.net https://snap.licdn.com; connect-src 'self' https://*.google-analytics.com https://*.googletagmanager.com https://www.facebook.com https://px.ads.linkedin.com",
    ...(secure ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
    ...extra,
  };
}

function json(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data ?? {});
  res.writeHead(
    status,
    securityHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': Buffer.byteLength(body),
      ...extraHeaders,
    }),
  );
  res.end(body);
}

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function readBody(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(httpError(413, 'Request body çox böyükdür.'));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) fail('JSON tələb olunur.', 415);
  const body = await readBody(req, req.url.startsWith('/api/admin/') ? 1024 * 1024 : 32768);
  if (!body.length) return {};
  try {
    const value = JSON.parse(body.toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error();
    return value;
  } catch {
    throw httpError(400, 'JSON formatı yanlışdır.');
  }
}

function createContact(payload) {
  const limits = {
    name: 120,
    email: 254,
    phone: 40,
    company: 120,
    message: 4000,
    service: 220,
    page_url: 2048,
    page_path: 1024,
    source: 2048,
    campaign: 512,
    started_at: 32,
    website: 255,
  };
  for (const [key, max] of Object.entries(limits)) checkText(payload[key] ?? '', max);
  checkEmail(payload.email?.trim());
  checkPhone(payload.phone);
  const name = String(payload.name || '').trim();
  const email = String(payload.email || '').trim();
  const message = String(payload.message || '').trim();
  if (String(payload.website || '').trim()) fail('Sorğu qəbul olunmadı.');
  if (name.length < 2 || !email.includes('@') || message.length < 10)
    throw httpError(400, 'Ad, email və mesaj sahələrini düzgün doldurun.');
  return {
    id: safeId('contact'),
    name,
    email,
    phone: String(payload.phone || '').trim(),
    company: String(payload.company || '').trim(),
    service: String(payload.service || '').trim(),
    message,
    page_url: String(payload.page_url || '').trim(),
    page_path: String(payload.page_path || '').trim(),
    source: String(payload.source || '').trim(),
    campaign: String(payload.campaign || '').trim(),
    started_at: String(payload.started_at || '').trim(),
    status: 'new',
    created_at: new Date().toISOString(),
    read_at: null,
  };
}
const formats = {
  'image/jpeg': [['jpg', 'jpeg'], (b) => b.readUIntBE(0, 3) === 0xffd8ff],
  'image/png': [['png'], (b) => b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'],
  'image/gif': [['gif'], (b) => /^GIF8[79]a/.test(b.toString('ascii', 0, 6))],
  'image/webp': [['webp'], (b) => riff(b, 'WEBP')],
  'video/mp4': [['mp4'], (b) => b.toString('ascii', 4, 8) === 'ftyp'],
  'video/webm': [['webm'], (b) => b.readUInt32BE() === 0x1a45dfa3],
  'audio/mpeg': [
    ['mp3'],
    (b) => b.toString('ascii', 0, 3) === 'ID3' || (b.readUInt16BE() & 0xffe0) === 0xffe0,
  ],
  'audio/wav': [['wav'], (b) => riff(b, 'WAVE')],
  'audio/ogg': [['ogg'], (b) => b.toString('ascii', 0, 4) === 'OggS'],
  'application/pdf': [['pdf'], (b) => b.toString('ascii', 0, 5) === '%PDF-'],
};
function riff(b, type) {
  return b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === type;
}
async function upload(req) {
  const type = req.headers['content-type'] || '';
  if (!type.startsWith('multipart/form-data')) fail('Fayl formatı yanlışdır.');
  const buffer = await readBody(req);
  const form = await new Response(buffer, { headers: { 'content-type': type } })
    .formData()
    .catch(() => fail('Fayl oxunmadı.'));
  const file = form.get('file'),
    format = formats[file?.type];
  if (
    !(file instanceof File) ||
    !format ||
    file.size < 8 ||
    file.size > 25 * 1024 * 1024 ||
    (form.get('kind') === 'image' && !file.type.startsWith('image/'))
  )
    fail('Fayl tipi və ya ölçüsü uyğun deyil.');
  const data = Buffer.from(await file.arrayBuffer());
  if (!format[0].includes(path.extname(file.name).slice(1).toLowerCase()) || !format[1](data))
    fail('Faylın formatı uzantısı ilə uyğun gəlmir.');
  const name = crypto.randomUUID() + '.' + format[0][0];
  await fs.promises.mkdir(path.join(UPLOAD_DIR, 'admin'), { recursive: true });
  await fs.promises.writeFile(path.join(UPLOAD_DIR, 'admin', name), data, { flag: 'wx' });
  return { url: '/uploads/admin/' + name };
}
const rates = new Map();
function limit(req, key, max) {
  const ip =
    process.env.TRUST_PROXY === '1'
      ? req.headers['x-real-ip'] || req.socket.remoteAddress
      : req.socket.remoteAddress;
  const id = key + ip,
    now = Date.now();
  let row = rates.get(id);
  if (!row || row.until <= now) {
    row = { count: 0, until: now + LOGIN_WINDOW_MS };
    rates.set(id, row);
  }
  if (++row.count > max) fail('Çox cəhd edildi. Bir az sonra yenidən yoxlayın.', 429);
  return id;
}
const digest = (token) => crypto.createHash('sha256').update(token).digest('hex');
const cookie = (token, ttl) =>
  'globalreklam_session=' +
  token +
  '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' +
  ttl +
  (secure ? '; Secure' : '');
function sessionKey(req) {
  return digest(req.headers.cookie?.match(/(?:^|; *)globalreklam_session=([\w-]+)/)?.[1] || '');
}
let store, cached;
function getPublic() {
  const version = store.version();
  if (cached?.version !== version) {
    const data = store.snapshot();
    cached = { version, data, body: JSON.stringify(data), etag: '"' + digest(JSON.stringify(data)) + '"' };
  }
  return cached;
}
async function handleApi(req, res, url) {
  const { pathname } = url,
    method = req.method;
  const db = store.db;
  const user = { id: 'admin', email: ADMIN_EMAIL };
  if (method === 'GET' && pathname === '/api/health') {
    // A real read also checks that the SQLite schema has been initialized.
    store.version();
    const sha = process.env.RELEASE_SHA;
    return json(res, 200, { ok: true, release: /^[0-9a-f]{40}$/.test(sha) ? sha : null });
  }
  if (method === 'GET' && pathname === '/api/public/snapshot') {
    const { etag, body } = getPublic();
    const headers = securityHeaders({
      'Cache-Control': 'private, no-cache',
      ETag: etag,
      'Content-Type': 'application/json; charset=utf-8',
    });
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, headers);
      return res.end();
    }
    res.writeHead(200, headers);
    return res.end(body);
  }
  if (method === 'POST' && pathname === '/api/contact') {
    limit(req, 'contact', 8);
    const row = createContact(await readJson(req));
    store.addContact(row);
    return json(res, 201, { ok: true, id: row.id });
  }
  if (
    method !== 'GET' &&
    (req.headers['x-globalreklam'] !== 'cms' || req.headers['sec-fetch-site'] === 'cross-site')
  )
    fail('Sorğu təsdiqlənmədi.', 403);
  const key = sessionKey(req);
  if (method === 'POST' && pathname === '/api/auth/login') {
    const rate = limit(req, 'login', LOGIN_MAX_ATTEMPTS);
    const { email, password } = await readJson(req);
    checkText(email, 254);
    checkText(password, 512);
    if (email.trim().toLowerCase() !== ADMIN_EMAIL || !verifyAdminPassword(password))
      fail('İstifadəçi adı və ya şifrə yanlışdır.', 401);
    rates.delete(rate);
    const token = crypto.randomBytes(32).toString('base64url'),
      ttl = 8 * 3600;
    db.prepare('DELETE FROM sessions WHERE token=?').run(key);
    db.prepare('INSERT INTO sessions VALUES(?,?)').run(digest(token), Date.now() + ttl * 1000);
    return json(res, 200, user, { 'Set-Cookie': cookie(token, ttl) });
  }
  if (method === 'POST' && pathname === '/api/auth/logout') {
    db.prepare('DELETE FROM sessions WHERE token=?').run(key);
    return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
  }
  const active = db.prepare('SELECT 1 FROM sessions WHERE token=? AND expires>?').get(key, Date.now());
  if (method === 'GET' && pathname === '/api/auth/me') return json(res, 200, active ? user : {});
  if (!active) fail('Sessiya bitib. Yenidən daxil olun.', 401);

  if (method === 'GET' && pathname === '/api/admin/snapshot') return json(res, 200, store.snapshot(true));
  if (method === 'POST' && pathname === '/api/admin/upload') return json(res, 201, await upload(req));
  const match = pathname.match(/^\/api\/admin\/([a-z_]+)(?:\/([\w-]+))?$/);
  if (!match) fail('API tapılmadı.', 404);
  const [, kind, id = ''] = match;
  const body = method === 'DELETE' ? {} : await readJson(req);
  // Never hold a transaction or an old copy of the database while receiving a request.
  const result =
    kind === 'contact_submissions' ? store.inbox(id, method) : store.edit(kind, id, method, body);
  return json(res, 200, result);
}
const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
const publicHtml = html
  .replace(/<link[^>]+href="\/admin\.css[^>]*>/, '')
  .replace(/<script src="\/admin\.js[^<]+<\/script>/, '')
  .replace(
    /<section class="admin-app"[\s\S]+?(?=<script src="\/routes\.js)/,
    '<section id="adminApp" hidden></section>',
  );
const escape = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const staticFiles = new Set([
  '/admin.js',
  '/main.js',
  '/i18n.js',
  '/routes.js',
  '/media.js',
  '/admin.css',
  '/site.css',
  '/icons.svg',
]);
function sendFile(req, res, file, asset) {
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  const base = file.startsWith(UPLOAD_DIR + path.sep) ? UPLOAD_DIR : asset ? ASSET_DIR : PUBLIC_DIR;
  if (
    !stat?.isFile() ||
    fs.realpathSync(file) !== path.join(fs.realpathSync(base), path.relative(base, file))
  )
    fail('Fayl tapılmadı.', 404);
  const headers = securityHeaders({
    'Content-Type': MIME_TYPES[path.extname(file).toLowerCase()],
    'Content-Length': stat.size,
    'Cache-Control': asset ? 'public, max-age=3600' : 'no-cache',
    'Accept-Ranges': 'bytes',
  });
  const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  let start = 0,
    end = stat.size - 1;
  if (range) {
    start = Number(range[1]);
    if (range[2]) end = Math.min(end, Number(range[2]));
    if (start > end) fail('Yanlış diapazon.', 416);
    headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + stat.size;
    headers['Content-Length'] = end - start + 1;
  }
  res.writeHead(range ? 206 : 200, headers);
  if (req.method === 'HEAD' || !stat.size) return res.end();
  fs.createReadStream(file, { start, end })
    .on('error', () => res.destroy())
    .pipe(res);
}
function serve(req, res, url) {
  if (!['GET', 'HEAD'].includes(req.method)) fail('Metod dəstəklənmir.', 405);
  const p = url.pathname;
  if (staticFiles.has(p)) return sendFile(req, res, path.join(PUBLIC_DIR, p), false);
  if (
    /^\/(assets|uploads)\/(?:[\w-]+\/)*[\w.-]+\.(?:png|webp|jpe?g|gif|webm|mp4|mp3|wav|ogg|pdf)$/i.test(p)
  ) {
    const [, , ...parts] = p.split('/');
    return sendFile(
      req,
      res,
      path.join(p.startsWith('/uploads/') ? UPLOAD_DIR : ASSET_DIR, ...parts),
      true,
    );
  }
  const { data, body: snapshot, etag } = getPublic();
  if (p === '/robots.txt') {
    res.writeHead(200, securityHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
    return res.end('User-agent: *\nAllow: /\nSitemap: ' + site + '/sitemap.xml\n');
  }
  if (p === '/sitemap.xml') {
    const urls = [
      '/',
      ...data.sections.map(sectionPath),
      ...data.projects.filter((x) => !x.metadata?.section_content).map((x) => '/' + x.slug + '/'),
    ];
    res.writeHead(200, securityHeaders({ 'Content-Type': 'application/xml', 'Cache-Control': 'no-cache' }));
    return res.end(
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        urls
          .flatMap((path) =>
            ['', '?lang=en'].map((q) => '<url><loc>' + escape(site + path + q) + '</loc></url>'),
          )
          .join('') +
        '</urlset>',
    );
  }
  const admin = /^\/admin\/?$/.test(p),
    target = admin ? null : resolve(p, data);
  const missing = target?.type === 'missing';
  if (target?.canonical && p !== target.canonical) {
    res.writeHead(301, securityHeaders({ Location: target.canonical + url.search }));
    return res.end();
  }
  const en = url.searchParams.get('lang') === 'en',
    lang = en ? 'en' : 'az';
  const settings = Object.fromEntries(data.settings.map((s) => [s.key, s.value]));
  const item = target?.project || target?.section || settings.seo || {};
  const local = (k) => (en ? item.en?.[k] || i18n.t(item[k], 'en') : item[k]);
  const title = admin
    ? 'CMS | Global Reklam'
    : missing
      ? '404 | Global Reklam'
      : local('seo_title') || (local('title') || 'Global Reklam') + (target ? ' | Global Reklam' : '');
  const description = local('seo_description') || local('description') || local('summary') || '';
  const base = site + (target?.canonical || '/'),
    canonical = base + (en ? '?lang=en' : '');
  let body = (admin ? html : publicHtml)
    .replace('lang="az"', 'lang="' + lang + '"')
    .replace(/<title>.*?<\/title>/, () => '<title>' + escape(title) + '</title>')
    .replace(
      /(<meta (?:name|property)="(?:og:title|twitter:title|description|og:description|twitter:description|og:url|og:locale)" content=")[^"]*/g,
      (_, tag) =>
        tag +
        escape(
          tag.includes('description')
            ? description
            : tag.includes('og:url')
              ? canonical
              : tag.includes('og:locale')
                ? en
                  ? 'en_US'
                  : 'az_AZ'
                : title,
        ),
    )
    .replace(/<link rel="canonical"[^>]+>/, () =>
      admin || missing
        ? ''
        : '<link rel="canonical" href="' +
          escape(canonical) +
          '"><link rel="alternate" hreflang="az" href="' +
          escape(base) +
          '"><link rel="alternate" hreflang="en" href="' +
          escape(base) +
          '?lang=en">',
    )
    .replace(
      /(<meta name="tracking:([\w-]+)" content=")[^"]*/g,
      (_, tag, key) => tag + escape(process.env[key.toUpperCase().replaceAll('-', '_')] || ''),
    );
  if (!admin) {
    // Keep CMS text (including closing script tags) inside the JSON data block.
    const initialData = snapshot.replaceAll('<', '\\u003c');
    body = body.replace('</body>', () =>
      `<script type="application/json" id="publicSnapshot" data-etag="${escape(etag)}">${initialData}</script></body>`,
    );
  }
  if (admin || missing) body = body.replace('index,follow,max-image-preview:large', 'noindex,nofollow');
  res.writeHead(
    missing ? 404 : 200,
    securityHeaders({
      'Cache-Control': 'no-store',
      'Content-Type': 'text/html; charset=utf-8',
      ...(admin || missing ? { 'X-Robots-Tag': 'noindex' } : {}),
    }),
  );
  res.end(body);
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else serve(req, res, url);
  } catch (e) {
    if (e.status === undefined) console.error(e);
    if (!res.headersSent) json(res, e.status || 500, { error: e.status ? e.message : 'Server xətası.' });
  }
});
if (process.argv.includes('--hash-password')) {
  if (!ADMIN_PASSWORD) {
    console.error('Hash yaratmaq üçün ADMIN_PASSWORD env verin.');
    process.exit(1);
  }
  console.log(passwordHash(ADMIN_PASSWORD));
  process.exit(0);
}

validateSecurityConfig();
store = openStore(DATA_DIR, process.env.CMS_SEED || path.join(ROOT, 'data/cms-db.json'));
setInterval(() => {
  store.db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
  for (const [key, row] of rates) if (row.until <= Date.now()) rates.delete(key);
}, 60000).unref();
server.listen(PORT, HOST, () =>
  console.log('Global Reklam Node backend ready: http://' + HOST + ':' + server.address().port),
);
