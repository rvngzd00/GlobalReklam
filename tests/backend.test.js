'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const { openStore } = require('../server/store');

test('SQLite, public pages, CMS and contact lifecycle', async (t) => {
  const root = path.join(__dirname, '..'),
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'globalreklam-test-'));
  const email = 'editor@example.test',
    password = randomUUID();
  const seed = path.join(dir, 'seed.json');
  fs.writeFileSync(
    seed,
    JSON.stringify({
      site_settings: [],
      cms_sections: [],
      cms_projects: [],
      cms_partners: [],
      cms_products: [],
      contact_submissions: [],
    }),
  );
  let origin,
    child,
    cookie = '';
  async function start() {
    child = spawn(process.execPath, ['backend.js'], {
      cwd: root,
      env: {
        ...process.env,
        PORT: '0',
        HOST: '127.0.0.1',
        NODE_ENV: 'test',
        RELEASE_SHA: 'a'.repeat(40),
        ADMIN_EMAIL: email,
        ADMIN_PASSWORD: password,
        ADMIN_PASSWORD_HASH: '',
        CMS_SEED: seed,
        DATA_DIR: dir,
        UPLOAD_DIR: path.join(dir, 'uploads'),
      },
    });
    const [msg] = await Promise.race([
      once(child.stdout, 'data'),
      once(child, 'exit').then(() => {
        throw Error('startup failed');
      }),
    ]);
    origin = msg.toString().match(/http:\S+/)[0];
  }
  async function stop() {
    if (child?.exitCode === null && !child.killed) {
      child.kill();
      await once(child, 'exit');
    }
  }
  t.after(async () => {
    await stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await start();
  async function api(route, method = 'GET', body, status = 200) {
    const files = body instanceof FormData;
    const r = await fetch(origin + '/api/' + route, {
      method,
      headers: {
        'X-GlobalReklam': 'cms',
        Cookie: cookie,
        ...(!files ? { 'content-type': 'application/json' } : {}),
      },
      body: files ? body : JSON.stringify(body),
    });
    const data = await r.json();
    assert.equal(r.status, status, route + ' ' + JSON.stringify(data).slice(0, 100));
    if (route === 'auth/login' && status === 200) {
      assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
      cookie = r.headers.get('set-cookie').split(';')[0];
    }
    return data;
  }
  assert.deepEqual(await api('health'), { ok: true, release: 'a'.repeat(40) });
  await api('admin/snapshot', 'GET', undefined, 401);
  await api('auth/login', 'POST', { email, password });
  const snapshot = () => api('admin/snapshot'),
    live = () => api('public/snapshot');
  for (const url of ['/missing-page/', '/data/cms-db.json', '/backend.js', '/assets/missing.webp'])
    assert.equal((await fetch(origin + url)).status, 404);
  for (const url of ['/main.js', '/site.css', '/icons.svg', '/assets/globalreklam.png'])
    assert.equal((await fetch(origin + url)).status, 200, url);
  assert.match(await (await fetch(origin + '/robots.txt')).text(), /Sitemap: .*\/sitemap\.xml/);
  assert.equal((await fetch(origin + '/admin')).headers.get('x-robots-tag'), 'noindex');
  const etag = (await fetch(origin + '/api/public/snapshot')).headers.get('etag');
  assert.equal(
    (await fetch(origin + '/api/public/snapshot', { headers: { 'If-None-Match': etag } })).status,
    304,
  );
  const [section] = await api('admin/cms_sections', 'POST', {
    title: 'Example',
    slug: 'example',
    section_type: 'services',
  });
  const add = (slug, extra = {}) => ({
    slug,
    title: slug,
    media_type: 'text',
    section_id: section.id,
    ...extra,
  });
  const [first] = await api('admin/cms_projects', 'POST', add('one'));
  const [second] = await api('admin/cms_projects', 'POST', add('two'));
  await api('admin/cms_projects', 'POST', add('example'), 409);
  await api('admin/cms_projects', 'POST', add('blog'), 400);
  const [childRow] = await api('admin/cms_projects', 'POST', add('detail', { parent_id: first.id }));
  const edit = 'admin/cms_projects/' + first.id;
  await api(edit, 'PATCH', { parent_id: childRow.id }, 400);
  await api(edit, 'DELETE', undefined, 409);
  await api('admin/cms_sections/' + section.id, 'DELETE', undefined, 409);
  await api(edit, 'POST', { direction: 'down' });
  assert.deepEqual(
    (await live()).projects.filter((x) => !x.parent_id).map((x) => x.id),
    [second.id, first.id],
  );
  await api(edit, 'PATCH', { is_published: false });
  assert.deepEqual(
    (await live()).projects.map((x) => x.id),
    [second.id],
  );
  assert.equal((await fetch(origin + '/detail/')).status, 404);
  await api('admin/cms_sections/' + section.id, 'PATCH', { is_published: false });
  assert.equal((await live()).projects.length, 0);
  assert.equal((await snapshot()).projects.length, 3);
  assert.equal((await fetch(origin + '/xidmetler/example/')).status, 404);
  await api('admin/cms_sections/' + section.id, 'PATCH', { is_published: true });
  assert.match(await (await fetch(origin + '/sitemap.xml')).text(), /two\/\?lang=en/);
  assert.equal((await fetch(origin + '/two/')).status, 200);
  await api(
    'admin/site_settings/upsert',
    'POST',
    {
      rows: [
        { key: 'hero', value: { title: 'A' } },
        { key: 'brand', value: { contact_email: 'bad' } },
      ],
    },
    400,
  );
  assert.deepEqual((await live()).settings, []);
  await api('admin/site_settings/upsert', 'POST', {
    rows: [{ key: 'brand', value: { contact_email: email, logo_url: '/assets/globalreklam.png' } }],
  });
  const upload = new FormData();
  upload.set(
    'file',
    new Blob([fs.readFileSync(path.join(root, 'public/assets/globalreklam.png'))], { type: 'image/png' }),
    'logo.png',
  );
  upload.set('kind', 'image');
  const { url } = await api('admin/upload', 'POST', upload, 201);
  assert.equal((await fetch(origin + url)).headers.get('content-type'), 'image/png');
  upload.set('file', new Blob(['not a picture'], { type: 'image/png' }), 'logo.png');
  await api('admin/upload', 'POST', upload, 400);
  for (const key of ['products', 'partners']) {
    const table = 'admin/cms_' + key;
    const [row] = await api(table, 'POST', {
      name: 'TVSHOP.AZ',
      slug: 'tvshop-az',
      logo_url: '/assets/tvshop.webp',
    });
    await api(table + '/' + row.id, 'PATCH', { is_published: false });
    assert.deepEqual((await live())[key], []);
    await api(table + '/' + row.id, 'DELETE');
    assert.deepEqual((await snapshot())[key], []);
    assert.deepEqual((await live())[key], []);
  }
  assert.notEqual((await fetch(origin + '/api/public/snapshot')).headers.get('etag'), etag);
  const msg = { email, name: 'Test', message: 'Test inquiry only' };
  await api('contact', 'POST', { ...msg, email: 'invalid@' }, 400);
  const sent = await Promise.all(
    Array.from({ length: 7 }, (_, i) => api('contact', 'POST', { ...msg, name: 'Test ' + i }, 201)),
  );
  await api('contact', 'POST', msg, 429);
  assert.equal((await snapshot()).contacts.length, 7);
  assert.equal((await live()).contacts, undefined);
  await api('admin/contact_submissions/' + sent[0].id, 'PATCH', { status: 'read' });
  assert.equal((await snapshot()).contacts.filter((x) => x.status === 'read').length, 1);
  await stop();
  await start();
  assert.equal((await snapshot()).contacts.length, 7);
  await api('auth/logout', 'POST');
  await api('admin/snapshot', 'GET', undefined, 401);
  await stop();
  const local = openStore(dir, seed);
  assert.equal(local.db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  local.db.close();
});
