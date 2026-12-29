'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { randomUUID } = require('node:crypto');
const { aliases, service } = require('../public/routes');
const pages = require('./pages');
const tables = ['cms_sections', 'cms_projects', 'cms_products', 'cms_partners'];
const reserved = new Set([
  'admin',
  'api',
  'assets',
  'uploads',
  'xidmetler',
  'data',
  'server',
  'tests',
  'products',
  'projects',
  'services',
  'contact',
  'partners',
  'ecosystem',
  'main',
  'about',
  'trust',
  'case-studies',
  'why-globalreklam',
  'ai-readiness',
  ...Object.keys(aliases),
]);
function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
function checkText(v, max = 4000) {
  if (typeof v !== 'string' || v.length > max || v.includes('\0'))
    fail('Mətn formatı və ya uzunluğu yanlışdır.');
}
function checkURL(v, media = false) {
  if (!v) return;
  checkText(v, 2048);
  if (media && /^\/(?:assets|uploads)\/[\w./-]+$/.test(v) && !v.includes('..')) return;
  if (!URL.canParse(v) || !/^https?:\/\//i.test(v) || new URL(v).username) fail('Keçid düzgün deyil.');
}
function checkEmail(email) {
  checkText(email, 254);
  if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) fail('E-mail ünvanını yoxlayın.');
}
function checkPhone(phone) {
  if (!phone) return;
  checkText(phone, 40);
  if (!/^\+?[\d ().-]+$/.test(phone) || phone.replace(/\D/g, '').length < 6)
    fail('Telefon nömrəsini yoxlayın.');
}
const fields = {
  cms_sections: [
    'title',
    'eyebrow',
    'description',
    'section_type',
    'layout',
    'accent',
    'seo_title',
    'seo_description',
    'items',
  ],
  cms_projects: [
    'title',
    'section_id',
    'parent_id',
    'summary',
    'content',
    'media_type',
    'media_url',
    'thumbnail_url',
    'external_url',
    'metadata',
    'seo_title',
    'seo_description',
  ],
  cms_products: ['name', 'description', 'logo_key', 'logo_url', 'link_url', 'accent'],
  cms_partners: ['name', 'description', 'logo_url', 'link_url'],
};
function validateTranslations(en, keys) {
  if (!en) return;
  if (!isObject(en)) fail('Tərcümə formatı yanlışdır.');
  for (const [key, v] of Object.entries(en)) {
    if (!keys.includes(key)) fail('Tərcümə sahəsi yanlışdır.');
    checkText(v, key === 'content' ? 60000 : 4000);
  }
}
function validate(table, row, systemPage = false) {
  const keys = ['slug', 'sort_order', 'is_published', 'en', ...fields[table]];
  for (const [key, v] of Object.entries(row)) {
    if (['id', 'updated_at', 'created_at'].includes(key)) continue;
    if (!keys.includes(key)) fail('Naməlum sahə: ' + key);
    if (v != null && !['sort_order', 'is_published', 'metadata', 'items', 'en'].includes(key))
      checkText(v, key === 'content' ? 60000 : 4000);
  }
  validateTranslations(row.en, [
    'title',
    'name',
    'eyebrow',
    'description',
    'summary',
    'content',
    'seo_title',
    'seo_description',
    'cards',
  ]);
  const name = row[table === 'cms_products' || table === 'cms_partners' ? 'name' : 'title'];
  if (!name?.trim() || name.length > 220) fail('Ad və ya başlıq daxil edin.');
  if (!Number.isSafeInteger(row.sort_order) || typeof row.is_published !== 'boolean')
    fail('Sıra və ya status yanlışdır.');
  if (
    !systemPage &&
    (!row.slug ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug) ||
      row.slug.length > 180 ||
      reserved.has(row.slug) ||
      Object.hasOwn(pages, row.slug))
  )
    fail('Slug uyğun deyil və ya ayrılıb.');
  if (
    row.accent &&
    !['blue', 'cyan', 'orange', 'pink', 'purple', 'green', 'yellow', 'magenta'].includes(row.accent)
  )
    fail('Rəng yanlışdır.');
  for (const k of ['logo_url', 'media_url', 'thumbnail_url']) checkURL(row[k], true);
  for (const k of ['link_url', 'external_url']) checkURL(row[k]);
  if (
    table === 'cms_sections' &&
    !systemPage &&
    !['services', 'gallery', 'podcast', 'video', 'text', 'team', 'pdf'].includes(row.section_type)
  )
    fail('Bölmə tipi yanlışdır.');
  if (table === 'cms_projects') {
    if (!['text', 'image', 'video', 'audio', 'youtube', 'link', 'pdf'].includes(row.media_type))
      fail('Media tipi yanlışdır.');
    if (row.metadata != null && !isObject(row.metadata)) fail('Metadata yanlışdır.');
    if (row.metadata?.section_content && !row.parent_id) fail('Material üçün üst səhifə seçin.');
  }
}
const settingFields = {
  hero: ['eyebrow', 'title', 'description'],
  about: ['title', 'body', 'mission', 'vision'],
  trust_stats: [
    'experience_value',
    'experience_label',
    'projects_value',
    'projects_label',
    'campaigns_value',
    'campaigns_label',
    'system_value',
    'system_label',
  ],
  brand: ['contact_email', 'contact_phone', 'logo_url', 'socials'],
  seo: ['title', 'description'],
};
function validateSetting(input) {
  if (!isObject(input)) fail('Ayar formatını yoxlayın.');
  const { key, value } = input;
  if (!Object.hasOwn(settingFields, key) || !isObject(value)) fail('Ayar yanlışdır.');
  for (const [field, v] of Object.entries(value)) {
    if (field === 'en') {
      if (key === 'brand') fail('Brend məlumatları hər iki dil üçün eynidir.');
      validateTranslations(v, settingFields[key]);
      continue;
    }
    if (!settingFields[key].includes(field)) fail('Ayar sahəsi yanlışdır.');
    if (field === 'socials') {
      if (!isObject(v)) fail('Sosial şəbəkələri yoxlayın.');
      Object.values(v).forEach((url) => checkURL(url));
    } else checkText(v);
  }
  if (key === 'brand') {
    checkEmail(value.contact_email);
    checkPhone(value.contact_phone);
    checkURL(value.logo_url, true);
  }
}
function openStore(dir, seed) {
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'globalreklam.sqlite'));
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS content (
  kind TEXT NOT NULL, id TEXT NOT NULL UNIQUE, json TEXT NOT NULL CHECK(json_valid(json)),
  slug TEXT GENERATED ALWAYS AS (json_extract(json,'$.slug')),
  section_id TEXT GENERATED ALWAYS AS (json_extract(json,'$.section_id')) REFERENCES content(id) ON DELETE RESTRICT,
  parent_id TEXT GENERATED ALWAYS AS (json_extract(json,'$.parent_id')) REFERENCES content(id) ON DELETE RESTRICT,
  PRIMARY KEY(kind,id), UNIQUE(kind,slug)
 );
 CREATE UNIQUE INDEX IF NOT EXISTS public_routes ON content(slug) WHERE kind IN ('cms_sections','cms_projects');
 CREATE INDEX IF NOT EXISTS parents ON content(parent_id);
 CREATE INDEX IF NOT EXISTS sections ON content(section_id);
 CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,json TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS contacts(id TEXT PRIMARY KEY,json TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS revision(id INTEGER PRIMARY KEY CHECK(id=1),version INTEGER NOT NULL);`);
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = fn();
      db.exec('COMMIT');
      return value;
    } catch (e) {
      db.exec('ROLLBACK');
      if (e.code === 'ERR_SQLITE_ERROR' && /UNIQUE/.test(e.message))
        fail('Bu slug artıq istifadə olunur.', 409);
      throw e;
    }
  }
  const put = db.prepare(
    'INSERT INTO content(kind,id,json) VALUES(?,?,?) ON CONFLICT(kind,id) DO UPDATE SET json=excluded.json',
  );
  const setting = db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)');
  const contact = db.prepare('INSERT INTO contacts VALUES(?,?)');
  const decode = (row) => row && JSON.parse(row.json);
  const get = (kind, id) =>
    decode(db.prepare('SELECT json FROM content WHERE kind=? AND id=?').get(kind, id));
  const list = (kind) =>
    db
      .prepare("SELECT json FROM content WHERE kind=? ORDER BY json_extract(json,'$.sort_order'),rowid")
      .all(kind)
      .map(decode);
  // Import once, preserving existing IDs and references even for out-of-order children.
  transaction(() => {
    if (db.prepare('SELECT 1 FROM revision').get()) return;
    const legacy = JSON.parse(fs.readFileSync(seed, 'utf8'));
    db.exec('PRAGMA defer_foreign_keys=ON');
    for (const kind of tables)
      for (const row of legacy[kind]) {
        if (!row.id || !/^[\w-]+$/.test(row.id) || !row.slug || !/^[a-z0-9-]+$/.test(row.slug))
          fail('İdxal zamanı ID və slug sahələrini yoxlayın.');
        if (kind === 'cms_sections' && row.slug === 'paketler')
          row.description = row.description?.replace(
            ' Yeni paketlər hazır olduqca admin paneldən əlavə ediləcək.',
            '',
          );
        if (get(kind, row.id)) fail('İdxal zamanı eyni ID tapıldı. JSON faylını yoxlayın.');
        put.run(kind, row.id, JSON.stringify(row));
      }
    for (const [slug, page] of Object.entries(pages)) {
      const row = {
        ...page,
        slug,
        id: 'page-' + slug.replaceAll('/', '-'),
        section_type: 'page',
        is_published: true,
        sort_order: 1000,
        accent: 'blue',
      };
      if (get('cms_sections', row.id)) fail('Sistem səhifəsi üçün ID artıq istifadə olunur.');
      put.run('cms_sections', row.id, JSON.stringify(row));
    }
    for (const row of legacy.site_settings) {
      if (row.key === 'trust_stats')
        for (const [k, v] of Object.entries(row.value)) if (/^X+\+$/i.test(v)) row.value[k] = '';
      setting.run(row.key, JSON.stringify(row.value));
    }
    for (const row of legacy.contact_submissions) contact.run(row.id, JSON.stringify(row));
    db.exec('INSERT INTO revision VALUES(1,1)');
  });
  function snapshot(admin = false) {
    const sections = list('cms_sections'),
      projects = list('cms_projects');
    const visible = (rows) => (admin ? rows : rows.filter((r) => r.is_published !== false));
    const live = visible(sections),
      ids = new Set(live.map((s) => s.id));
    const map = new Map(visible(projects).map((p) => [p.id, p]));
    function allowed(p) {
      const seen = new Set();
      while (p && ids.has(p.section_id) && map.has(p.id) && !seen.has(p.id)) {
        if (!p.parent_id) return true;
        seen.add(p.id);
        p = map.get(p.parent_id);
      }
      return false;
    }
    return {
      settings: db
        .prepare('SELECT * FROM settings')
        .all()
        .map((row) => ({ key: row.key, value: decode(row) })),
      sections: live,
      projects: admin ? projects : projects.filter(allowed),
      products: visible(list('cms_products')),
      partners: visible(list('cms_partners')),
      ...(admin
        ? {
            contacts: db
              .prepare('SELECT json FROM contacts ORDER BY rowid DESC')
              .all()
              .map(decode)
              .sort((a, b) => b.created_at.localeCompare(a.created_at)),
          }
        : {}),
    };
  }
  function write(kind, id, input) {
    const old = id ? get(kind, id) : null;
    if (id && !old) fail('Element tapılmadı.', 404);
    if (!isObject(input) || 'id' in input || 'created_at' in input) fail('Yanlış məlumat.');
    const row = {
      is_published: true,
      sort_order: 0,
      ...old,
      ...input,
      id: id || randomUUID(),
      updated_at: new Date().toISOString(),
    };
    if (old?.section_type === 'page') {
      if (row.slug !== old.slug || row.section_type !== 'page')
        fail('Sistem səhifəsinin ünvanı dəyişdirilə bilməz.');
      if (
        !Array.isArray(row.items) ||
        row.items.some(
          (item) =>
            !Array.isArray(item) ||
            item.length < 2 ||
            item.length > 3 ||
            item.some((v) => typeof v !== 'string') ||
            (item[2] && !/^\/[a-z0-9/#-]*$/.test(item[2])) ||
            item[2]?.startsWith('//'),
        )
      )
        fail('Səhifə kartlarını yoxlayın.');
      validate(kind, row, true);
    } else {
      if (
        kind === 'cms_sections' &&
        ['platformalarimiz', 'layiheler', 'paketler', 'jurnal', 'podcast'].includes(old?.slug) &&
        row.slug !== old.slug
      )
        fail('Sistem bölməsinin ünvanı sabitdir.');
      if (kind === 'cms_sections' && row.slug === 'platformalarimiz')
        fail('Platforma bölməsi sistem tərəfindən idarə olunur.');
      if (kind === 'cms_sections' && row.items != null) fail('Kartlar yalnız səhifələrdə istifadə olunur.');
      validate(kind, row);
    }
    if (kind === 'cms_projects') {
      if (!get('cms_sections', row.section_id || '')) fail('Bölmə tapılmadı.');
      if (
        old &&
        old.section_id !== row.section_id &&
        db.prepare('SELECT 1 FROM content WHERE parent_id=?').get(id)
      )
        fail('Əvvəl alt materialları köçürün.');
      const seen = new Set([row.id]);
      for (let pid = row.parent_id; pid; ) {
        const parent = get(kind, pid);
        if (
          !parent ||
          parent.section_id !== row.section_id ||
          seen.has(pid) ||
          parent.metadata?.section_content
        )
          fail('Üst qrup düzgün deyil.');
        seen.add(pid);
        pid = parent.parent_id;
      }
    }
    put.run(kind, row.id, JSON.stringify(row));
    return row;
  }
  function mutate(fn) {
    return transaction(() => {
      const result = fn();
      db.exec('UPDATE revision SET version=version+1');
      return result;
    });
  }
  function edit(kind, id, method, body) {
    if (kind === 'site_settings' && id === 'upsert' && method === 'POST')
      return mutate(() => {
        if (!Array.isArray(body.rows) || !body.rows.length) fail('Ayarlar boşdur.');
        for (const row of body.rows) {
          validateSetting(row);
          setting.run(row.key, JSON.stringify(row.value));
        }
        return body.rows;
      });
    if (!tables.includes(kind)) fail('Cədvəl tapılmadı.', 404);
    return mutate(() => {
      if (method === 'POST' && !id) return [write(kind, null, body)];
      const row = get(kind, id);
      if (!row) fail('Element tapılmadı.', 404);
      if (method === 'PATCH') return [write(kind, id, body)];
      if (method === 'DELETE') {
        if (kind === 'cms_sections' && (row.section_type === 'page' || row.slug === 'platformalarimiz'))
          fail('Sistem səhifəsini gizlədə bilərsiniz.');
        if (db.prepare('SELECT 1 FROM content WHERE section_id=? OR parent_id=?').get(id, id))
          fail('Əvvəl əlaqəli materialları köçürün və ya silin.', 409);
        db.prepare('DELETE FROM content WHERE id=?').run(id);
        return [row];
      }
      if (method === 'POST' && ['up', 'down'].includes(body.direction)) {
        if (kind === 'cms_sections' && row.slug === 'platformalarimiz') fail('Bu bölmənin yeri sabitdir.');
        const group = list(kind).filter((r) =>
          kind === 'cms_projects'
            ? r.section_id === row.section_id && (r.parent_id || null) === (row.parent_id || null)
            : kind !== 'cms_sections' || (service(r) === service(row) && r.slug !== 'platformalarimiz'),
        );
        const i = group.findIndex((r) => r.id === id),
          j = i + (body.direction === 'up' ? -1 : 1);
        if (group[j]) {
          [group[i], group[j]] = [group[j], group[i]];
          group.forEach((v, n) => put.run(kind, v.id, JSON.stringify({ ...v, sort_order: (n + 1) * 10 })));
        }
        return { ok: true };
      }
      fail('Metod dəstəklənmir.', 405);
    });
  }
  return {
    db,
    snapshot,
    edit,
    addContact: (row) => contact.run(row.id, JSON.stringify(row)),
    version: () => db.prepare('SELECT version FROM revision').get().version,
    inbox(id, method) {
      return transaction(() => {
        const row = decode(db.prepare('SELECT json FROM contacts WHERE id=?').get(id));
        if (!row) fail('Sorğu tapılmadı.', 404);
        if (method === 'DELETE') db.prepare('DELETE FROM contacts WHERE id=?').run(id);
        else if (method === 'PATCH') {
          row.status = 'read';
          row.read_at = new Date().toISOString();
          db.prepare('UPDATE contacts SET json=? WHERE id=?').run(JSON.stringify(row), id);
        } else fail('Metod dəstəklənmir.', 405);
        return [row];
      });
    },
  };
}
module.exports = { openStore, fail, checkEmail, checkPhone, checkText };
