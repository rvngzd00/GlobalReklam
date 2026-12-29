// Fixed probes installed outside the release. Never log response bodies.
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const [base, sha] = process.argv.slice(2);
const dir = '/var/lib/globalreklam';
async function ok(path, status = 200) {
  const res = await fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(7000) });
  assert.equal(res.status, status, path);
  return res;
}
async function run() {
  const db = new DatabaseSync(dir + '/data/globalreklam.sqlite', { readOnly: true });
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  db.close();
  assert.deepEqual(await (await ok('/api/health')).json(), { ok: true, release: sha });
  const data = await (await ok('/api/public/snapshot')).json();
  for (const key of ['sections', 'projects', 'products', 'partners']) assert(Array.isArray(data[key]));
  for (const path of ['/', '/?lang=en', '/admin', '/robots.txt', '/sitemap.xml',
    '/main.js', '/site.css', '/admin.js', '/icons.svg', '/assets/globalreklam.png']) {
    const res = await ok(path);
    assert((await res.arrayBuffer()).byteLength > 0, path);
  }
  for (const section of [data.sections.find(s => s.section_type === 'services'),
                         data.sections.find(s => s.section_type !== 'services')]) {
    if (!section) continue;
    const prefix = section.section_type === 'services' ? '/xidmetler/' : '/';
    await (await ok(prefix + encodeURIComponent(section.slug) + '/')).body.cancel();
  }
  await (await ok('/api/admin/snapshot', 401)).body.cancel();
  const uploads = dir + '/uploads/admin';
  if (fs.existsSync(uploads)) {
    const file = fs.readdirSync(uploads, { withFileTypes: true })
      .find(f => f.isFile() && /^[\w-]+\.\w+$/.test(f.name));
    if (file) await (await ok('/uploads/admin/' + file.name)).body.cancel();
  }
  if (base.startsWith('https:')) {
    const redirect = await fetch('http://globalreklam.az/', { redirect: 'manual', signal: AbortSignal.timeout(7000) });
    assert.equal(redirect.status, 301);
    assert.equal(redirect.headers.get('location'), base + '/');
  }
  console.log('Verified', base, sha);
}
run().catch(e => { console.error(e.message); process.exitCode = 1; });
