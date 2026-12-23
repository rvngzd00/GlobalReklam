(() => {
  'use strict';
  const API_BASE = '/api';
  const { service, resolve, sectionPath } = window.GlobalReklamRoutes;
  const TRACKING_PLACEHOLDERS = new Set([
    '',
    'GTM-XXXXXXX',
    'G-XXXXXXXXXX',
    '000000000000000',
    'AW-XXXXXXXXX',
    '0000000',
  ]);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const I18N = window.GLOBAL_REKLAM_I18N || null;
  const currentLanguage = () => I18N?.getLanguage?.() || 'az';
  const tr = (value) => I18N?.t?.(value, currentLanguage()) ?? String(value ?? '');
  const esc = (v = '') =>
    String(v).replace(
      /[&<>'"]/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c],
    );
  const uiIcon = (name) =>
    `<svg class="ui-icon" aria-hidden="true"><use href="/icons.svg#${name}"></use></svg>`;
  // Translate the original CMS label first. Retain the stored value for editing.
  const displayNumber = (value) => String(value).replace(/(^|\.)0+(?=\d)/g, '$1');
  function sectionLabel(value) {
    return tr(value || '').split(/\s+\/\s+/).map(displayNumber).join(' · ');
  }
  const slugify = (v = '') =>
    String(v)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/ə/g, 'e')
      .replace(/ı/g, 'i')
      .replace(/ş/g, 's')
      .replace(/ç/g, 'c')
      .replace(/ö/g, 'o')
      .replace(/ü/g, 'u')
      .replace(/ğ/g, 'g')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `item-${Date.now()}`;
  const safeURL = (v = '') => {
    const raw = String(v || '').trim();
    if (!raw || raw === '#' || /^https?:\/\/?$/i.test(raw)) return '';
    try {
      const u = new URL(raw, location.origin);
      if (!['https:', 'http:'].includes(u.protocol)) return '';
      return u.href === location.href && raw !== location.href ? '' : u.href;
    } catch {
      return '';
    }
  };
  const safeMediaURL = (v = '') => {
    const raw = String(v || '').trim();
    if (raw.startsWith('data:image/')) return raw;
    if (/^\.\/?[a-z0-9_\-./]+$/i.test(raw) || /^\/[a-z0-9_\-./]+$/i.test(raw)) return raw;
    const u = safeURL(raw);
    return u && u.startsWith('https://') ? u : '';
  };
  const points = (v) =>
    String(v || '')
      .split(/[\n•]+/)
      .map((x) => x.trim())
      .filter(Boolean);
  const published = (items) =>
    (items || [])
      .filter((x) => x.is_published !== false)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  const meta = (item) => (item && typeof item.metadata === 'object' && item.metadata ? item.metadata : {});
  const accentSoft = (a) =>
    ({
      blue: 'rgba(8,117,245,.12)',
      cyan: 'rgba(0,191,232,.13)',
      orange: 'rgba(255,122,0,.14)',
      pink: 'rgba(255,47,131,.13)',
      purple: 'rgba(123,44,255,.13)',
      green: 'rgba(41,186,89,.13)',
      yellow: 'rgba(255,194,28,.16)',
      magenta: 'rgba(255,47,131,.13)',
    })[a] || 'rgba(8,117,245,.11)';
  const formatDate = (v) => {
    try {
      return new Intl.DateTimeFormat('az-AZ', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(v));
    } catch {
      return '';
    }
  };
  const LOCAL_ASSETS = window.GLOBAL_REKLAM_ASSETS || {};
  const youtubeId = (url) => {
    try {
      const u = new URL(url);
      if (u.hostname.includes('youtu.be')) return u.pathname.slice(1);
      if (u.searchParams.get('v')) return u.searchParams.get('v');
      const m = u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/);
      return m?.[1] || '';
    } catch {
      return '';
    }
  };
  const SOCIALS = [
    ['instagram', 'Instagram'],
    ['facebook', 'Facebook'],
    ['linkedin', 'LinkedIn'],
    ['tiktok', 'TikTok'],
    ['x', 'X'],
    ['whatsapp', 'WhatsApp'],
    ['telegram', 'Telegram'],
    ['pinterest', 'Pinterest'],
    ['youtube', 'YouTube'],
  ];
  const itemHref = (item) => '/' + encodeURIComponent(item.slug) + '/';
  function socialLinksHTML(cls = 'social-links') {
    const socials = (state.settings.brand || fallback.settings.brand).socials || {};
    const links = SOCIALS.map(([key, label]) => {
      const url = safeURL(socials[key]);
      return url
        ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${uiIcon('social-' + key)}${esc(label)}</a>`
        : '';
    })
      .filter(Boolean)
      .join('');
    return links ? `<div class="${cls}">${links}</div>` : '';
  }
  function menuPointLinks(item) {
    return points(item.content)
      .map((p) => `<li>${esc(p)}</li>`)
      .join('');
  }
  document.addEventListener(
    'error',
    (event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement)) return;
      const fallbackSrc = img.dataset.fallbackSrc;
      if (fallbackSrc && !img.dataset.fallbackTried) {
        img.dataset.fallbackTried = '1';
        img.removeAttribute('data-fallback-src');
        img.src = fallbackSrc;
        return;
      }
      img.style.display = 'none';
      const label = img.nextElementSibling;
      if (label?.classList?.contains('image-fallback-label')) label.style.display = 'grid';
    },
    true,
  );
  const fallback = {
    settings: {
      hero: {
        eyebrow: 'GLOBAL REKLAM MMC',
        title: 'Biznesləri görünən, seçilən və satılan edirik.',
        description:
          'Strategiya, reklam, media, satış kanalları və rəqəmsal infrastruktur · bir komandada, bir sistemdə.',
      },
      brand: {
        contact_email: 'info@globalreklam.az',
        contact_phone: '+994 50 264 54 00',
        logo_url: LOCAL_ASSETS.globalreklam || '',
        socials: {
          instagram: '',
          facebook: '',
          linkedin: '',
          tiktok: '',
          x: '',
          whatsapp: '',
          telegram: '',
          pinterest: '',
          youtube: '',
        },
      },
      about: {
        title: 'Reklamdan daha böyük bir sistem.',
        body: 'Global Reklam MMC reklam, media, rəqəmsal inkişaf və satış ekosistemləri yaradan strateji tərəfdaşdır.',
        mission: 'Biznesləri daha görünən, ölçülə bilən və satışa hazır sistemlərlə böyütmək.',
        vision:
          'Yerli gücü beynəlxalq düşüncə və texnologiya ilə birləşdirən aparıcı inkişaf ekosistemi olmaq.',
      },
      trust_stats: {
        experience_value: '',
        experience_label: 'il təcrübə',
        projects_value: '',
        projects_label: 'layihə',
        campaigns_value: '',
        campaigns_label: 'reklam kampaniyası',
        system_value: '360°',
        system_label: 'reklam, media, satış və AI sistemi',
      },
      seo: {
        title: 'Global Reklam',
        description:
          'Global Reklam MMC · reklam, media, rəqəmsal inkişaf və satış ekosistemləri yaradan strateji tərəfdaş.',
      },
    },
  };
  const normalizeSiteTitle = (value) => String(value || '').trim() || fallback.settings.seo.title;
  const state = {
    settings: {},
    sections: [],
    projects: [],
    products: [],
    partners: [],
    contacts: [],
    activeMegaId: null,
    publicBound: false,
    languageBound: false,
    adminBound: false,
    publicLoading: false,
    publicRefreshTimer: null,
    publicSyncBusy: false,
  };

  async function api(path, { method = 'GET', body = null } = {}) {
    const upload = body instanceof FormData;
    const response = await fetch(API_BASE + path, {
      method,
      headers: { 'X-GlobalReklam': 'cms', ...(!upload && body ? { 'Content-Type': 'application/json' } : {}) },
      body: body && !upload ? JSON.stringify(body) : body,
      cache: 'no-store',
    });
    const data = await response.json().catch(() => null);
    if (response.status === 401 && path.startsWith('/admin/')) {
      closeModal();
      showLogin('Sessiya bitib. Yenidən daxil olun.');
    }
    if (!response.ok || !data) throw Error(data?.error || 'Server cavabı düzgün deyil.');
    return data;
  }

  async function restInsert(table, row) {
    const result = await api(`/admin/${encodeURIComponent(table)}`, { method: 'POST', body: row });
    if (!Array.isArray(result) || !result.length)
      throw new Error('Məlumat yadda saxlanmadı. Admin icazələrini yoxlayın.');
    return result;
  }
  async function restUpdate(table, id, row) {
    const result = await api(`/admin/${encodeURIComponent(table)}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: row,
    });
    if (!Array.isArray(result) || !result.length)
      throw new Error('Dəyişiklik yadda saxlanmadı. Admin icazələrini yoxlayın.');
    return result;
  }
  async function restDelete(table, id) {
    const result = await api(`/admin/${encodeURIComponent(table)}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!Array.isArray(result) || !result.length)
      throw new Error('Element silinmədi. Admin icazələrini yoxlayın.');
    return result;
  }
  async function restUpsert(table, rows, onConflict = '') {
    const result = await api(`/admin/${encodeURIComponent(table)}/upsert`, {
      method: 'POST',
      body: { rows, onConflict },
    });
    if (!Array.isArray(result) || result.length < (Array.isArray(rows) ? rows.length : 1))
      throw new Error('Bütün dəyişikliklər yadda saxlanmadı.');
    return result;
  }
  function serviceSections() {
    return published(state.sections).filter((s) => service(s));
  }
  function allServiceSections() {
    return state.sections.filter((s) => service(s)).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  }
  function platformSection() {
    return state.sections.find((s) => s.slug === 'platformalarimiz');
  }
  function projectsFor(sectionId, all = false) {
    const rows = state.projects.filter((x) => x.section_id === sectionId);
    return (all ? rows : published(rows)).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  }
  function childrenFor(id, all = false) {
    const rows = state.projects.filter((x) => x.parent_id === id && !meta(x).section_content);
    return (all ? rows : published(rows)).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  }
  function topProjects(sectionId, all = false) {
    return projectsFor(sectionId, all).filter((x) => !x.parent_id);
  }
  function localLogoFor(item) {
    const key = String(item?.logo_key || '').toLowerCase();
    const slug = String(item?.slug || '').toLowerCase();
    const name = String(item?.name || item?.title || '').toLowerCase();
    if (key === 'tvshop' || slug.includes('tvshop') || name.includes('tvshop'))
      return LOCAL_ASSETS.tvshop || LOCAL_ASSETS.tvshop_round || '';
    if (
      key === 'dailybaku' ||
      slug.includes('dailybaku') ||
      slug.includes('gundelik-baki') ||
      name.includes('daily b') ||
      name.includes('gündəlİk baki') ||
      name.includes('gündəlik bakı')
    )
      return LOCAL_ASSETS.dailybaku || '';
    if (
      slug.includes('dailyazerbaijan') ||
      slug.includes('daily-azerbaijan') ||
      name.includes('daily azerbaijan') ||
      name.includes('dailyazerbaijan')
    )
      return LOCAL_ASSETS.dailyazerbaijan || '';
    if (
      slug.includes('discoveryazerbaijan') ||
      slug.includes('discovery-azerbaijan') ||
      name.includes('discovery azerbaijan') ||
      name.includes('discoveryazerbaijan')
    )
      return LOCAL_ASSETS.discoveryazerbaijan || '';
    return '';
  }
  function robustImg(primary, fallbackSrc, alt, cls = '') {
    const first = safeMediaURL(primary) || fallbackSrc || '';
    const fallback = fallbackSrc && fallbackSrc !== first ? fallbackSrc : '';
    if (!first) return `<div class="product-wordmark">${esc(alt || 'GLOBAL REKLAM')}</div>`;
    return `<img ${cls ? `class="${cls}"` : ''} loading="lazy" decoding="async" src="${esc(first)}" ${fallback ? `data-fallback-src="${esc(fallback)}"` : ''} alt="${esc(alt || 'Loqo')}"><div class="product-wordmark image-fallback-label" style="display:none">${esc(alt || 'GLOBAL REKLAM')}</div>`;
  }
  function logoVisual(item) {
    return robustImg(item.logo_url, localLogoFor(item), item.name || item.title || 'Loqo', 'local-logo');
  }
  function applyBrandLogo() {
    const logo = state.settings.brand?.logo_url;
    $$('[data-brand-logo]').forEach((el) => {
      el.style.backgroundImage = 'none';
      el.innerHTML = robustImg(logo, LOCAL_ASSETS.globalreklam, 'Global Reklam', 'remote-brand-logo');
    });
  }

  let sourceData, etag;
  function applyPublicData(data, localize = true) {
    const translate = (row) => {
      if (!localize || currentLanguage() !== 'en') return row;
      const translated = { ...row, ...row.en };
      if (row.items && row.en?.cards) {
        const cards = row.en.cards.split('\n').map((line) => line.split('|').map((v) => v.trim()));
        translated.items = row.items.map(([title, text, href], i) => [
          cards[i]?.[0] || title,
          cards[i]?.[1] || text,
          href,
        ]);
      }
      return translated;
    };
    state.settings = Object.fromEntries(data.settings.map((r) => [r.key, translate(r.value)]));
    for (const key of ['sections', 'projects', 'products', 'partners']) state[key] = data[key].map(translate);
  }
  async function loadPublic({ silent = false } = {}) {
    if (state.publicLoading) return;
    state.publicLoading = true;
    try {
      const initial = $('#publicSnapshot');
      let data, nextEtag;
      if (initial) {
        initial.remove();
        data = JSON.parse(initial.textContent);
        nextEtag = initial.dataset.etag;
      } else {
        const response = await fetch('/api/public/snapshot', {
          headers: etag ? { 'If-None-Match': etag } : {},
          cache: 'no-store',
        });
        if (response.status === 304) return;
        if (!response.ok) throw Error('Məlumat alınmadı.');
        data = await response.json();
        nextEtag = response.headers.get('etag');
      }
      if (!Array.isArray(data.sections)) throw Error('Məlumat yanlışdır.');
      sourceData = data;
      const y = window.scrollY;
      applyPublicData(data);
      renderPublic();
      $('#loadError')?.remove();
      etag = nextEtag;
      if (silent) scrollTo({ top: y, behavior: 'instant' });
    } catch (e) {
      console.warn(e);
      if (!document.body.classList.contains('ready') && !$('#loadError')) {
        $('#publicApp').insertAdjacentHTML(
          'afterbegin',
          '<div id="loadError" role="alert">Məlumat yüklənmədi. <button>Yenidən yoxla</button></div>',
        );
        $('#loadError button').onclick = () => loadPublic();
      }
    } finally {
      state.publicLoading = false;
    }
  }

  async function syncPublicNow() {
    if (document.hidden || isAdminRoute() || state.publicSyncBusy) return;
    state.publicSyncBusy = true;
    try {
      await loadPublic({ silent: true });
    } finally {
      state.publicSyncBusy = false;
    }
  }
  function startPublicSync() {
    if (state.publicRefreshTimer) return;
    state.publicRefreshTimer = setInterval(syncPublicNow, 120000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncPublicNow();
    });
    window.addEventListener('focus', syncPublicNow);
  }
  function displayBrandPhone(value) {
    const phone = value || fallback.settings.brand.contact_phone;
    const digits = phone.replace(/\s+/g, '');
    return /^\+994\d{9}$/.test(digits)
      ? digits.replace(/^(\+994)(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5')
      : phone;
  }
  function applySettings() {
    const hero = state.settings.hero || fallback.settings.hero,
      about = state.settings.about || fallback.settings.about,
      brand = state.settings.brand || fallback.settings.brand,
      trust = state.settings.trust_stats || fallback.settings.trust_stats;
    $('#heroEyebrow').innerHTML = `<span></span>${esc(sectionLabel(hero.eyebrow || fallback.settings.hero.eyebrow))}`;
    $('#heroTitle').innerHTML = formatHeroTitle(tr(hero.title || fallback.settings.hero.title));
    $('#heroDescription').textContent = tr(hero.description || fallback.settings.hero.description);
    $('#aboutTitle').textContent = tr(about.title || fallback.settings.about.title);
    $('#aboutBody').textContent = tr(about.body || fallback.settings.about.body);
    $('#aboutMission').textContent = tr(about.mission || fallback.settings.about.mission);
    $('#aboutVision').textContent = tr(about.vision || fallback.settings.about.vision);
    const trustFields = [
      ['trustExperienceValue', trust.experience_value],
      ['trustExperienceLabel', trust.experience_label],
      ['trustProjectsValue', trust.projects_value],
      ['trustProjectsLabel', trust.projects_label],
      ['trustCampaignsValue', trust.campaigns_value],
      ['trustCampaignsLabel', trust.campaigns_label],
      ['trustSystemValue', trust.system_value],
      ['trustSystemLabel', trust.system_label],
    ];
    trustFields.forEach(([id, value]) => {
      const el = $(`#${id}`);
      if (el)
        el.textContent = tr(
          value ||
            fallback.settings.trust_stats[
              id
                .replace(/^trust/, '')
                .replace(/([A-Z])/g, '_$1')
                .toLowerCase()
            ] ||
            '',
        );
    });
    const email = brand.contact_email || 'info@globalreklam.az',
      phone = displayBrandPhone(brand.contact_phone);
    $('#contactEmailLink').textContent = email;
    $('#contactEmailLink').href = `mailto:${email}`;
    $$('.footer-links a[href^="mailto:"]').forEach((a) => {
      a.href = `mailto:${email}`;
      a.textContent = email;
    });
    $$('[data-contact-phone],.header-phone,.mobile-phone,.quick-phone').forEach((a) => {
      a.href = `tel:${phone.replace(/[^+\d]/g, '')}`;
      if (!a.classList.contains('quick-phone')) a.textContent = phone;
      const strong = a.querySelector('strong');
      if (strong) strong.textContent = phone;
    });
    $('meta[property="og:locale"]')?.setAttribute('content', currentLanguage() === 'en' ? 'en_US' : 'az_AZ');
    $('#serviceMetric').textContent =
      `${published(state.projects).filter((x) => service(state.sections.find((s) => s.id === x.section_id)) && !meta(x).section_content).length}+`;
    $('#productMetric').textContent = String(published(state.products).length);
    applyBrandLogo();
    $$('#trustStats>div').forEach(
      (x) => (x.hidden = !$('b', x).textContent.trim() || /^X+\+/.test($('b', x).textContent)),
    );
    $('#trustStats').hidden = !$('#trustStats>div:not([hidden])');
  }
  function formatHeroTitle(t) {
    const title = String(t || '').trim();
    if (title === 'Biznesləri görünən, seçilən və satılan edirik.')
      return 'Biznesləri <em>görünən,</em><br>seçilən və <strong>satılan</strong>&nbsp;edirik.';
    if (title === 'We make businesses visible, preferred and built to sell.')
      return 'We make businesses <em>visible,</em><br>preferred and <strong>built to sell.</strong>';
    const w = title.split(/\s+/);
    if (w.length < 5) return esc(title);
    return `${esc(w.slice(0, 2).join(' '))} <em>${esc(w.slice(2, 4).join(' '))}</em><br>${esc(w.slice(4).join(' '))}`;
  }
  function normalizeSearch(value) {
    return String(value || '')
      .toLocaleLowerCase(currentLanguage() === 'en' ? 'en-US' : 'az')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[ə]/g, 'e')
      .replace(/[ı]/g, 'i')
      .replace(/[ğ]/g, 'g')
      .replace(/[ş]/g, 's')
      .replace(/[ç]/g, 'c')
      .replace(/[ö]/g, 'o')
      .replace(/[ü]/g, 'u')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function searchEntries() {
    const rows = [
      { title: 'Ana səhifə', description: 'Global Reklam MMC', category: 'Səhifə', href: '/' },
      {
        title: 'Xidmətlərimiz',
        description: 'Bütün xidmət kateqoriyaları və alt xidmətlər',
        category: 'Naviqasiya',
        href: '/#services',
      },
      {
        title: 'Məhsullarımız',
        description: 'Global Reklam məhsulları və platformaları',
        category: 'Naviqasiya',
        href: '/#products',
      },
      { title: 'Paketlər', description: 'Xidmət paketləri', category: 'Naviqasiya', href: '/paketler/' },
      {
        title: 'Jurnal (PDF)',
        description: 'Jurnal və PDF materialları',
        category: 'Naviqasiya',
        href: '/jurnal/',
      },
      {
        title: 'Platformalarımız',
        description: 'Media və satış platformaları',
        category: 'Naviqasiya',
        href: '/#ecosystem',
      },
      {
        title: 'Layihələrimiz',
        description: 'Global Reklam layihələri',
        category: 'Naviqasiya',
        href: '/layiheler/',
      },
      {
        title: 'Haqqımızda',
        description: 'Global Reklam MMC haqqında',
        category: 'Naviqasiya',
        href: '/haqqimizda/',
      },
      {
        title: 'Sorğu göndər',
        description: 'Yeni layihə üçün müraciət forması',
        category: 'Əlaqə',
        href: '/#contact',
      },
    ];
    state.sections.forEach((section) =>
      rows.push({
        title: section.title,
        description: [sectionLabel(section.eyebrow), section.description].filter(Boolean).map(tr).join(' '),
        category: service(section) ? 'Xidmət kateqoriyası' : 'Səhifə',
        href: sectionPath(section),
      }),
    );
    published(state.projects)
      .filter((x) => !meta(x).section_content)
      .forEach((item) => {
        const section = state.sections.find((x) => x.id === item.section_id);
        rows.push({
          commercial: service(section),
          title: item.title,
          description: [item.summary, item.content].filter(Boolean).map(tr).join(' '),
          category: section?.title || 'Xidmət',
          href: itemHref(item),
        });
      });
    published(state.products).forEach((item) =>
      rows.push({
        title: item.name,
        description: item.description || '',
        category: 'Məhsul',
        href: safeURL(item.link_url) || '/#products',
        external: !!safeURL(item.link_url),
      }),
    );
    published(state.partners).forEach((item) =>
      rows.push({
        title: item.name,
        description: item.description || '',
        category: 'Tərəfdaş',
        href: safeURL(item.link_url) || '/#partners',
        external: !!safeURL(item.link_url),
      }),
    );
    const unique = new Map();
    rows.forEach((item) => {
      if (!item.external) {
        const u = new URL(item.href, location.origin);
        if (u.pathname !== '/' && resolve(u.pathname, state)?.type === 'missing') return;
        if (u.hash && document.getElementById(u.hash.slice(1))?.hidden) return;
      }
      const key = item.href;
      if (item.title && item.href && !unique.has(key)) unique.set(key, item);
    });
    return [...unique.values()].map((item) => ({
      ...item,
      title: tr(item.title),
      description: tr(item.description),
      category: tr(item.category),
    }));
  }
  function renderSearchResults(query = '') {
    const host = $('#searchResults'),
      metaEl = $('#searchMeta');
    if (!host || !metaEl) return;
    const q = normalizeSearch(query);
    if (!q) {
      metaEl.textContent = tr('Axtarmaq üçün yazmağa başlayın');
      host.innerHTML = '';
      return;
    }
    const tokens = q.split(' ').filter(Boolean);
    const matches = searchEntries()
      .map((item) => {
        const title = normalizeSearch(item.title),
          description = normalizeSearch(item.description),
          category = normalizeSearch(item.category),
          haystack = `${title} ${description} ${category}`;
        if (!tokens.every((token) => haystack.includes(token))) return null;
        let score = item.commercial && title.startsWith(q) ? 42 : 0;
        if (title === q) score += 30;
        if (title.startsWith(q)) score += 18;
        if (title.includes(q)) score += 10;
        tokens.forEach((token) => {
          if (title.startsWith(token)) score += 6;
          else if (title.includes(token)) score += 4;
          if (category.includes(token)) score += 2;
          if (description.includes(token)) score += 1;
        });
        return { ...item, score };
      })
      .filter(Boolean)
      .sort(
        (a, b) =>
          b.score - a.score || a.title.localeCompare(b.title, currentLanguage() === 'en' ? 'en' : 'az'),
      )
      .slice(0, 14);
    metaEl.textContent = matches.length
      ? `${matches.length} ${currentLanguage() === 'en' ? 'results found' : 'nəticə tapıldı'}`
      : tr('Nəticə tapılmadı');
    host.innerHTML = matches
      .map(
        (item) =>
          `<a class="search-result" href="${esc(item.href)}" ${item.external ? 'target="_blank" rel="noopener noreferrer"' : ''}><span>${esc(item.category)}</span><strong>${esc(item.title)}</strong><p>${esc(item.description || '')}</p><b>${uiIcon(item.external ? 'external' : 'next')}</b></a>`,
      )
      .join('');
  }
  function openSearch() {
    const panel = $('#searchPanel'),
      input = $('#siteSearchInput'),
      toggle = $('#searchToggle');
    if (!panel) return;
    closeMobile();
    panel.hidden = false;
    panel.inert = false;
    panel.setAttribute('aria-hidden', 'false');
    document.body.classList.add('search-open');
    // Establish the starting position after removing the hidden attribute.
    panel.getBoundingClientRect();
    panel.classList.add('is-open');
    toggle?.setAttribute('aria-expanded', 'true');
    input?.focus({ preventScroll: true });
  }
  function closeSearch() {
    const panel = $('#searchPanel'),
      toggle = $('#searchToggle');
    if (!panel || panel.hidden) return;
    panel.classList.remove('is-open');
    toggle.focus({ preventScroll: true });
    panel.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('search-open');
    toggle?.setAttribute('aria-expanded', 'false');
    panel.inert = true;
    Promise.allSettled(panel.getAnimations().map((effect) => effect.finished)).then(() => {
      if (!panel.classList.contains('is-open')) panel.hidden = true;
    });
  }
  function bindSearch() {
    const input = $('#siteSearchInput'),
      panel = $('#searchPanel');
    $('#searchToggle')?.addEventListener('click', openSearch);
    $('#mobileSearchToggle')?.addEventListener('click', openSearch);
    $('#searchClose')?.addEventListener('click', closeSearch);
    input?.addEventListener('input', () => renderSearchResults(input.value));
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const first = $('.search-result', $('#searchResults'));
        if (first) {
          e.preventDefault();
          first.click();
        }
      }
    });
    panel?.addEventListener('click', (e) => {
      if (e.target === panel) closeSearch();
    });
    $('#searchResults')?.addEventListener('click', (e) => {
      if (e.target.closest('a')) closeSearch();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName || '')) {
        e.preventDefault();
        openSearch();
      }
    });
  }
  function renderMega() {
    const secs = serviceSections(),
      accordion = $('#mobileAccordion');
    if (!secs.length) {
      $('#megaContent').replaceChildren();
      $('#megaCategories').replaceChildren();
      if (accordion) accordion.innerHTML = '';
      return;
    }
    const openIds = new Set(
      accordion
        ? [...accordion.querySelectorAll('.mobile-service.is-expanded')].map((x) => x.dataset.serviceId)
        : [],
    );
    state.activeMegaId = secs.some((s) => s.id === state.activeMegaId) ? state.activeMegaId : secs[0].id;
    $('#megaCategories').innerHTML = secs
      .map(
        (s, i) =>
          `<button class="mega-category ${s.id === state.activeMegaId ? 'active' : ''}" data-mega-id="${esc(s.id)}"><span>${i + 1}</span><b>${esc(s.title)}</b><i>${uiIcon('eye')}</i></button>`,
      )
      .join('');
    $$('[data-mega-id]', $('#megaCategories')).forEach((b) => {
      b.addEventListener('mouseenter', () => selectMega(b.dataset.megaId), { passive: true });
      b.addEventListener('focus', () => selectMega(b.dataset.megaId));
    });
    selectMega(state.activeMegaId);
    if (accordion)
      accordion.innerHTML = secs
        .map((s, i) => {
          const open = openIds.has(String(s.id));
          return `<div class="mobile-service${open ? ' is-expanded' : ''}" data-service-id="${esc(s.id)}"><button type="button" aria-expanded="${open}"><span>${i + 1} · ${esc(s.title)}</span><b aria-hidden="true">${open ? '−' : '+'}</b></button><div class="mobile-service-body"><div class="mobile-service-inner">${topProjects(
            s.id,
          )
            .map((item) => mobileGroup(item))
            .join('')}</div></div></div>`;
        })
        .join('');
  }
  function mobileGroup(item) {
    const children = childrenFor(item.id);
    return `<a class="mobile-group-title" href="${itemHref(item)}">${esc(item.title)} <span>${uiIcon('next')}</span></a><ul>${menuPointLinks(item)}</ul>${children.map((c) => `<a class="mobile-child" href="${itemHref(c)}">${esc(c.title)} <span>${uiIcon('next')}</span></a><ul>${menuPointLinks(c)}</ul>`).join('')}`;
  }
  function selectMega(id) {
    const s = state.sections.find((x) => x.id === id);
    if (!s) return;
    state.activeMegaId = id;
    $$('.mega-category').forEach((b) => b.classList.toggle('active', b.dataset.megaId === id));
    const host = $('#megaContent');
    host.innerHTML = `<div class="mega-content-head"><div><h3><a href="/xidmetler/${esc(s.slug)}/">${esc(s.title)}</a></h3><p>${esc(s.description || '')}</p></div></div><div class="mega-groups">${topProjects(
      id,
    )
      .map((item) => megaGroup(item))
      .join('')}</div>`;
    I18N?.apply?.(host, currentLanguage());
  }
  function megaGroup(item) {
    const children = childrenFor(item.id);
    return `<article class="mega-group"><a class="mega-group-title" href="${itemHref(item)}">${esc(item.title)} <span>${uiIcon('next')}</span></a><ul>${menuPointLinks(item)}</ul>${
      children.length
        ? `<div class="mega-child-list">${children
            .map(
              (c) =>
                `<div class="mega-child"><a href="${itemHref(c)}"><b>${esc(c.title)}</b> <span>${uiIcon('next')}</span></a><ul>${menuPointLinks(c)}</ul>${childrenFor(
                  c.id,
                )
                  .map(
                    (g) =>
                      `<a class="mega-grandchild" href="${itemHref(g)}">${esc(g.title)} ${uiIcon('next')}</a>`,
                  )
                  .join('')}</div>`,
            )
            .join('')}</div>`
        : ''
    }</article>`;
  }
  function renderProducts() {
    const rows = published(state.products);
    $('#productsGrid').innerHTML = rows
      .map((item, i) => {
        const link = safeURL(item.link_url),
          body = `<div class="product-top"><span><b class="label-number">${i + 1}</b> GLOBAL REKLAM PRODUCT</span><span class="product-arrow">${link ? uiIcon('external') : ''}</span></div><div class="product-visual">${logoVisual(item)}</div><div class="product-info"><h3>${esc(item.name)}</h3><p>${esc(item.description || '')}</p></div>`,
          cls = i === 0 ? 'product-card wide' : i === 1 ? 'product-card tall' : 'product-card',
          style = `--product-soft:${accentSoft(item.accent)}`;
        return link
          ? `<a class="${cls} reveal" style="${style}" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${body}</a>`
          : `<article class="${cls} reveal" style="${style}">${body}</article>`;
      })
      .join('');
  }
  function renderServices() {
    const secs = serviceSections();
    $('#serviceSections').innerHTML = secs
      .map(
        (s, i) =>
          `<article class="service-section reveal" id="service-${esc(s.slug)}/"><div class="service-section-side"><span class="service-index">${esc(sectionLabel(s.eyebrow) || `${i + 1} · ${tr('XİDMƏT')}`)}</span><h3>${esc(s.title)}</h3><p>${esc(s.description || '')}</p><a class="section-permalink" href="/xidmetler/${esc(s.slug)}/">Ayrıca səhifə ${uiIcon('document')}</a></div><div class="service-grid">${topProjects(
            s.id,
          )
            .map((item, j) => serviceCard(item, s, j))
            .join('')}</div></article>`,
      )
      .join('');
  }
  function serviceCard(item, s, j) {
    const children = childrenFor(item.id);
    return `<article class="service-card reveal" style="--service-soft:${accentSoft(s.accent)}"><div class="service-card-head"><h4><a href="${itemHref(item)}">${esc(item.title)}</a></h4><span class="number">${esc(displayNumber(meta(item).number || j + 1))}</span></div><p>${esc(item.summary || '')}</p><ul class="service-points">${menuPointLinks(item)}</ul>${
      children.length
        ? `<div class="service-children">${children
            .map(
              (c) =>
                `<div class="service-child"><a href="${itemHref(c)}"><strong>${esc(c.title)}</strong> ${uiIcon('next')}</a><p>${esc(points(c.content).join(' · '))}</p>${childrenFor(
                  c.id,
                )
                  .map(
                    (g) =>
                      `<div class="service-child"><a href="${itemHref(g)}"><strong>${esc(g.title)}</strong> ${uiIcon('next')}</a><p>${esc(points(g.content).join(' · '))}</p></div>`,
                  )
                  .join('')}</div>`,
            )
            .join('')}</div>`
        : ''
    }</article>`;
  }
  function renderPlatforms() {
    const s = platformSection();
    const rows = s ? topProjects(s.id) : [];
    $('#platformRail').innerHTML = rows
      .map((item, i) => {
        const link = safeURL(item.external_url),
          body = `<span class="platform-label">${esc(sectionLabel(meta(item).label) || `GLOBAL REKLAM · ${i + 1}`)}</span><h3>${esc(item.title)}</h3><p>${esc(item.summary || '')}</p><ul>${points(
            item.content,
          )
            .map((p) => `<li>${esc(p)}</li>`)
            .join(
              '',
            )}</ul><div class="platform-symbol">${esc(item.title.replace(/\..*/, '').slice(0, 12))}</div>`;
        return link
          ? `<a class="platform-card reveal" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${body}</a>`
          : `<article class="platform-card reveal">${body}</article>`;
      })
      .join('');
  }
  function mediaVisual(item) {
    const type = item.media_type || 'text',
      media = safeMediaURL(item.thumbnail_url || item.media_url),
      ext = safeURL(item.external_url);
    if (type === 'youtube') {
      const id = youtubeId(ext || item.media_url);
      return id
        ? `<iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/${esc(id)}" title="${esc(item.title)}" allowfullscreen></iframe>`
        : '';
    }
    if (type === 'video' && media)
      return `<video controls playsinline preload="metadata" src="${esc(media)}"></video>`;
    if (type === 'audio' && media) return `<div class="project-fallback">♫</div>`;
    if (type === 'pdf') return `<div class="pdf-visual"><b>PDF</b><span>OXU VƏ YA YÜKLƏ</span></div>`;
    if (media) return `<img loading="lazy" decoding="async" src="${esc(media)}" alt="${esc(item.title)}">`;
    return `<div class="project-fallback">${esc(item.title.slice(0, 1))}</div>`;
  }
  function renderProjects() {
    const s = state.sections.find((x) => x.slug === 'layiheler'),
      rows = s ? topProjects(s.id) : [];
    $('#projectGrid').innerHTML = rows
      .map((item) => {
        const link = safeURL(item.external_url) || itemHref(item),
          body = `<div class="project-media">${mediaVisual(item)}</div><div class="project-overlay"><div><h3>${esc(item.title)}</h3><p>${esc(item.summary || '')}</p></div><span>${link ? uiIcon(item.external_url ? 'external' : 'next') : ''}</span></div>`;
        return link
          ? `<a class="project-card reveal" href="${esc(link)}" ${item.external_url ? 'target="_blank" rel="noopener noreferrer"' : ''}>${body}</a>`
          : `<article class="project-card reveal">${body}</article>`;
      })
      .join('');
    $('#projects').hidden = !rows.length;
  }
  function renderDynamic() {
    const secs = state.sections.filter(
      (s) => !service(s) && s.section_type !== 'page' && !['platformalarimiz', 'layiheler'].includes(s.slug),
    );
    $('#dynamicSections').innerHTML = secs
      .map((s) => {
        const rows = topProjects(s.id);
        if (!rows.length) return '';
        return `<section class="dynamic-section" id="${esc(s.slug)}"><div class="section-heading reveal"><div><a class="section-kicker section-kicker-link" href="/${esc(s.slug)}/">${esc(sectionLabel(s.eyebrow || s.title))}</a><h2><a href="/${esc(s.slug)}/">${esc(s.title)}</a></h2></div><p>${esc(s.description || '')}</p></div><div class="dynamic-grid">${rows.map((item) => dynamicCard(item, s)).join('')}</div></section>`;
      })
      .join('');
  }
  const packageIcons = new Map([
    ['smm-paketleri', 'engagement'],
    ['reklam-paketleri', 'campaign'],
    ['xidmet-paketleri', 'parcel'],
  ]);
  function dynamicCard(item, s) {
    const type = item.media_type || s.section_type || 'text',
      media = safeMediaURL(item.media_url),
      external = type === 'pdf' ? media : safeURL(item.external_url),
      internal = item.slug ? itemHref(item) : '',
      link = external || internal,
      cls =
        type === 'text'
          ? 'dynamic-card text-card reveal'
          : s.section_type === 'team'
            ? 'dynamic-card team-card reveal'
            : 'dynamic-card reveal';
    const audio =
      type === 'audio' && media ? `<audio controls preload="none" src="${esc(media)}"></audio>` : '';
    const linkLabel = type === 'pdf'
      ? `PDF-i aç və ya yüklə ${uiIcon('download')}`
      : `Aç ${uiIcon(external ? 'external' : 'next')}`;
    const isPackage = s.slug === 'paketler' && type === 'text';
    const copy = `<h3>${esc(item.title)}</h3><p>${esc(item.summary || item.content || '')}</p>`;
    const content = isPackage
      ? `<div class="package-copy"><div>${copy}</div>${uiIcon(packageIcons.get(item.slug) || 'parcel')}</div>`
      : copy;
    const body = `<div class="dynamic-media">${mediaVisual(item)}</div><div class="dynamic-body${isPackage ? ' package-body' : ''}">${content}${audio}${link ? `<span class="dynamic-link">${linkLabel}</span>` : ''}</div>`;
    return link
      ? `<a class="${cls}" href="${esc(link)}" ${external ? 'target="_blank" rel="noopener noreferrer"' : ''}>${body}</a>`
      : `<article class="${cls}">${body}</article>`;
  }
  let partnerObserver;
  function renderPartners() {
    partnerObserver?.disconnect();
    const rows = published(state.partners),
      sec = $('#partners');
    if (!rows.length) {
      sec.hidden = true;
      return;
    }
    sec.hidden = false;
    const cards = rows
      .map((item) => {
        const link = safeURL(item.link_url),
          body = `${logoVisual(item, 'partner')}${link ? `<span>${uiIcon('external')}</span>` : ''}`;
        return link
          ? `<a class="partner-card" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${body}</a>`
          : `<div class="partner-card">${body}</div>`;
      })
      .join('');
    const track = $('#partnerTrack');
    track.innerHTML = cards;
    // Scroll by one set of logos and keep the remaining width filled on resize.
    const fillTrack = () => {
      const width = track.parentElement.clientWidth;
      if (!width || !track.offsetWidth) return;
      const cycles = track.childElementCount / rows.length;
      const setWidth = track.offsetWidth / cycles;
      const required = 1 + Math.ceil(width / setWidth);
      if (required === cycles) return;
      for (const clone of [...track.children].slice(rows.length)) clone.remove();
      track.insertAdjacentHTML('beforeend', cards.repeat(required - 1));
      for (const clone of [...track.children].slice(rows.length)) {
        clone.setAttribute('aria-hidden', 'true');
        if (clone.matches('a')) clone.tabIndex = -1;
      }
      track.style.setProperty('--cycles', required);
    };
    partnerObserver = new ResizeObserver(fillTrack);
    partnerObserver.observe(track.parentElement);
    partnerObserver.observe(track.firstElementChild);
    fillTrack();
  }
  function populateServiceSelect() {
    const s = $('#serviceSelect'),
      cur = s.value;
    s.innerHTML =
      '<option value="">İstiqaməti seçin</option>' +
      serviceSections()
        .map((x) => `<option value="${esc(x.title)}">${esc(x.title)}</option>`)
        .join('') +
      '<option value="Digər">Digər</option>';
    s.value = cur;
  }
  function renderFooterSocials() {
    const host = $('#footerSocials');
    if (!host) return;
    const markup = socialLinksHTML('footer-social-links');
    host.innerHTML = markup;
    host.hidden = !markup;
  }
  function renderPublic() {
    const integrations = ['crm-ready-formalar', 'analitika-bazasi', 'ai-agent-hazirligi', 'tehlukesizlik']
      .map((slug) => state.sections.find((x) => x.slug === slug))
      .filter(Boolean);
    $('#integrationLinks').innerHTML = integrations
      .map(
        (x) =>
          `<a href="${esc(sectionPath(x))}"><article><h3>${esc(x.title)}</h3><p>${esc(x.description)}</p><b class="card-route-arrow">${uiIcon('next')}</b></article></a>`,
      )
      .join('');
    $('#ai-readiness').hidden = !integrations.length;
    applySettings();
    renderMega();
    renderProducts();
    renderServices();
    renderPlatforms();
    renderDynamic();
    renderProjects();
    renderPartners();
    renderFooterSocials();
    populateServiceSelect();
    bindLanguagePicker();
    bindPublic();
    installTracking();
    $('#products').hidden = !state.products.length;
    $('#services').hidden = !serviceSections().length;
    $('#megaTrigger').hidden = $('#mobileServicesRoot').hidden = $('#services').hidden;
    $('#ecosystem').hidden = !$('#platformRail').children.length;
    renderRoutePage();
    updateLeadContext();
    document.body.classList.add('ready');
    if (location.pathname === '/' && location.hash)
      requestAnimationFrame(() => scrollHomeAnchor(location.hash, 'auto'));
  }
  function bindLanguagePicker() {
    const picker = $('#languageSelect');
    if (!picker || !I18N) return;
    picker.value = currentLanguage();
    const value = $('#languagePickerValue'),
      syncValue = () => {
        if (value)
          value.textContent = picker.options[picker.selectedIndex]?.textContent || picker.value.toUpperCase();
      };
    syncValue();
    if (!picker.dataset.languageBound) {
      picker.dataset.languageBound = 'true';
      picker.addEventListener('change', () => {
        syncValue();
        I18N.setLanguage(picker.value);
      });
    }
    if (state.languageBound) return;
    state.languageBound = true;
    document.addEventListener('globalreklam:languagechange', () => {
      if (isAdminRoute()) return;
      const u = new URL(location.href);
      u.searchParams.set('lang', currentLanguage());
      history.replaceState({}, '', u);
      applyPublicData(sourceData);
      renderPublic();
      const input = $('#siteSearchInput');
      if (input?.value) renderSearchResults(input.value);
    });
  }

  function attribution() {
    const params = new URLSearchParams(location.search);
    const source = params.get('utm_source'),
      campaign = params.get('utm_campaign') || params.get('campaign');
    let saved;
    try {
      saved = JSON.parse(sessionStorage.getItem('globalreklam_lead'));
    } catch {}
    if (!source && !campaign && saved) return saved;
    const result = { source: source || document.referrer || 'direct', campaign: campaign || '' };
    try {
      sessionStorage.setItem('globalreklam_lead', JSON.stringify(result));
    } catch {}
    return result;
  }
  const lead = attribution();
  function updateLeadContext() {
    const set = (id, v) => {
      const el = $(id);
      if (el) el.value = v || '';
    };
    set('#formPageUrl', location.href);
    set('#formPagePath', location.pathname);
    set('#formSource', lead.source.slice(0, 2048));
    set('#formCampaign', lead.campaign.slice(0, 512));
    const started = $('#formStartedAt');
    if (started && !started.value) started.value = String(Date.now());
  }
  function trackingValue(name) {
    return document.querySelector(`meta[name="tracking:${name}"]`)?.content?.trim() || '';
  }
  function installTracking() {
    if (window.__GLOBAL_REKLAM_TRACKING_READY) return;
    window.__GLOBAL_REKLAM_TRACKING_READY = true;
    const gtm = trackingValue('google-tag-manager'),
      ga4 = trackingValue('google-analytics-4'),
      meta = trackingValue('meta-pixel'),
      ads = trackingValue('google-ads-conversion'),
      li = trackingValue('linkedin-pixel');
    window.dataLayer = window.dataLayer || [];
    if (!TRACKING_PLACEHOLDERS.has(gtm)) {
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`;
      document.head.appendChild(s);
    }
    if (!TRACKING_PLACEHOLDERS.has(ga4)) {
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`;
      document.head.appendChild(s);
      window.gtag = function () {
        dataLayer.push(arguments);
      };
      gtag('js', new Date());
      gtag('config', ga4);
    }
    if (!TRACKING_PLACEHOLDERS.has(ads) && window.gtag) gtag('config', ads);
    if (!TRACKING_PLACEHOLDERS.has(meta)) {
      window.fbq =
        window.fbq ||
        function () {
          (fbq.callMethod ? fbq.callMethod : fbq.queue.push).apply(fbq, arguments);
        };
      fbq.queue = fbq.queue || [];
      fbq('init', meta);
      fbq('track', 'PageView');
      const s = document.createElement('script');
      s.async = true;
      s.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(s);
    }
    if (!TRACKING_PLACEHOLDERS.has(li)) {
      window._linkedin_partner_id = li;
      window._linkedin_data_partner_ids = window._linkedin_data_partner_ids || [];
      window._linkedin_data_partner_ids.push(li);
      const s = document.createElement('script');
      s.async = true;
      s.src = 'https://snap.licdn.com/li.lms-analytics/insight.min.js';
      document.head.appendChild(s);
    }
  }

  const routeSlug = () => location.pathname.replace(/^\/+|\/+$/g, '');
  const siteOrigin = new URL($('link[rel=canonical]')?.href || $('meta[property="og:url"]').content).origin;
  function updateMeta(target) {
    const item = target?.project || target?.section || state.settings.seo || fallback.settings.seo;
    const title =
      target?.type === 'missing'
        ? '404 | Global Reklam'
        : tr(item.seo_title) || tr(item.title) + (target ? ' | Global Reklam' : '');
    const desc = tr(item.seo_description || item.summary || item.description || '');
    const base = siteOrigin + (target?.canonical || '/'),
      url = base + (currentLanguage() === 'en' ? '?lang=en' : '');
    document.title = title;
    if (!target || target.type !== 'missing') {
      if (!$('link[rel=canonical]'))
        document.head.insertAdjacentHTML(
          'beforeend',
          '<link rel="canonical"><link rel="alternate" hreflang="az"><link rel="alternate" hreflang="en">',
        );
    }
    $('meta[name=robots]').content =
      target?.type === 'missing' ? 'noindex,nofollow' : 'index,follow,max-image-preview:large';
    $$('meta[property="og:title"],meta[name="twitter:title"]').forEach((m) => (m.content = title));
    $$('meta[name=description],meta[property="og:description"],meta[name="twitter:description"]').forEach(
      (m) => (m.content = desc),
    );
    $('meta[property="og:url"]').content = url;
    for (const link of $$('link[rel=canonical],link[hreflang]'))
      link.href = link.hreflang ? base + (link.hreflang === 'en' ? '?lang=en' : '') : url;
    const graph = [
      {
        '@type': 'Organization',
        name: 'Global Reklam MMC',
        url: siteOrigin,
        email: state.settings.brand?.contact_email,
      },
    ];
    if (target && target.type !== 'missing')
      graph.push({
        '@type': service(target.section) ? 'Service' : 'WebPage',
        name: tr(item.title),
        description: desc,
        url,
      });
    if (!target)
      graph.push({
        '@type': 'FAQPage',
        mainEntity: $$('#faq details').map((d) => ({
          '@type': 'Question',
          name: $('summary', d).textContent,
          acceptedAnswer: { '@type': 'Answer', text: $('p', d).textContent },
        })),
      });
    $('#schemaData').textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
  }

  function scrollHomeAnchor(hash, behavior = 'smooth') {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) behavior = 'instant';
    if (target) target.scrollIntoView({ behavior, block: 'start' });
  }
  function navigateInternal(href) {
    const u = new URL(href, location.origin);
    if (currentLanguage() === 'en') u.searchParams.set('lang', 'en');
    history.pushState({}, '', `${u.pathname}${u.search}${u.hash}`);
    renderRoutePage();
    updateLeadContext();
    closeMobile();
    const mega = $('#megaMenu'),
      trigger = $('#megaTrigger');
    mega?.classList.remove('is-open');
    if (mega) mega.hidden = true;
    trigger?.setAttribute('aria-expanded', 'false');
    if (u.pathname === '/' && u.hash) requestAnimationFrame(() => scrollHomeAnchor(u.hash));
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function bindFaq() {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    $$('.faq-list details').forEach((item) => {
      const summary = $('summary', item);
      const answer = $('.faq-answer', item);
      let motion;
      summary.addEventListener('click', (event) => {
        if (reduced.matches || !answer.animate) return;
        event.preventDefault();
        const opening = item.classList.contains('closing') || !item.open;
        const height = item.open ? answer.getBoundingClientRect().height : 0;
        const opacity = item.open ? getComputedStyle(answer).opacity : 0;
        motion?.cancel();
        item.open = true;
        item.classList.toggle('closing', !opening);
        motion = answer.animate(
          [
            { height: height + 'px', opacity },
            { height: (opening ? answer.scrollHeight : 0) + 'px', opacity: opening ? 1 : 0 },
          ],
          { duration: opening ? 360 : 240, easing: 'cubic-bezier(.22,.75,.22,1)' },
        );
        motion.onfinish = () => {
          item.open = opening;
          item.classList.remove('closing');
          motion = null;
        };
      });
    });
  }
  function bindPublic() {
    if (state.publicBound) return;
    state.publicBound = true;
    startPublicSync();
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        !a ||
        a.hasAttribute('download') ||
        a.target === '_blank'
      )
        return;
      const href = a.getAttribute('href') || '';
      if (href.startsWith('/') && !href.startsWith('//') && !href.startsWith('/admin')) {
        e.preventDefault();
        navigateInternal(href);
        return;
      }
      if (href.startsWith('#')) {
        e.preventDefault();
        if (routeSlug()) navigateInternal(`/${href}`);
        else {
          history.pushState({}, '', href);
          closeMobile();
          closeMega();
          scrollHomeAnchor(href);
        }
      }
    });
    const header = $('#siteHeader'),
      mega = $('#megaMenu'),
      trigger = $('#megaTrigger'),
      toggle = $('#menuToggle'),
      mobile = $('#mobileMenu'),
      accordion = $('#mobileAccordion'),
      servicesRoot = $('#mobileServicesRoot'),
      servicesToggle = $('#mobileServicesToggle');
    if (mobile && mobile.parentElement !== document.body) document.body.appendChild(mobile);
    bindSearch();
    bindFaq();
    const syncHeader = () => header?.classList.toggle('scrolled', scrollY > 24);
    syncHeader();
    addEventListener('scroll', syncHeader, { passive: true });
    const closeMega = () => {
      if (!mega) return;
      mega.classList.remove('is-open');
      trigger?.setAttribute('aria-expanded', 'false');
      window.setTimeout(() => {
        if (!mega.classList.contains('is-open')) mega.hidden = true;
      }, 180);
    };
    const openMega = () => {
      if (!mega) return;
      mega.hidden = false;
      requestAnimationFrame(() => mega.classList.add('is-open'));
      trigger?.setAttribute('aria-expanded', 'true');
    };
    trigger?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      mega?.classList.contains('is-open') ? closeMega() : openMega();
    });
    header?.addEventListener('mouseleave', () => {
      if (innerWidth > 1210 && mega?.classList.contains('is-open')) closeMega();
    });
    toggle?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openMobile();
    });
    $('#mobileClose')?.addEventListener('click', closeMobile);
    mobile?.addEventListener('click', (e) => {
      if (e.target === mobile) closeMobile();
    });
    mobile?.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });
    servicesToggle?.addEventListener('click', (e) => {
      e.preventDefault();
      const open = servicesRoot.classList.toggle('is-expanded');
      servicesToggle.setAttribute('aria-expanded', String(open));
      const icon = servicesToggle.querySelector('b');
      if (icon) icon.textContent = open ? '−' : '+';
    });
    accordion?.addEventListener('click', (e) => {
      const button = e.target.closest('.mobile-service>button');
      if (!button || !accordion.contains(button)) return;
      e.preventDefault();
      e.stopPropagation();
      const item = button.closest('.mobile-service'),
        open = item.classList.toggle('is-expanded');
      button.setAttribute('aria-expanded', String(open));
      const icon = button.querySelector('b');
      if (icon) icon.textContent = open ? '−' : '+';
    });
    $$('#mobileMenu a').forEach((a) => a.addEventListener('click', closeMobile));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMega();
    });
    document.addEventListener('click', (e) => {
      if (mega?.classList.contains('is-open') && !mega.contains(e.target) && !trigger?.contains(e.target))
        closeMega();
    });
    $('#contactForm').addEventListener('submit', submitContact);
    updateLeadContext();
    addEventListener('popstate', () => {
      renderRoutePage();
      updateLeadContext();
      if (location.pathname === '/' && location.hash)
        requestAnimationFrame(() => scrollHomeAnchor(location.hash, 'auto'));
    });
  }
  function openMobile() {
    const m = $('#mobileMenu'),
      t = $('#menuToggle'),
      root = $('#mobileServicesRoot'),
      rootToggle = $('#mobileServicesToggle');
    if (!m || m.classList.contains('is-open')) return;
    root?.classList.remove('is-expanded');
    rootToggle?.setAttribute('aria-expanded', 'false');
    const rootIcon = rootToggle?.querySelector('b');
    if (rootIcon) rootIcon.textContent = '+';
    const y = window.scrollY;
    document.body.dataset.menuScroll = String(y);
    m.hidden = false;
    document.body.classList.add('menu-open');
    document.body.style.top = `-${y}px`;
    requestAnimationFrame(() => {
      m.classList.add('is-open');
      m.setAttribute('aria-hidden', 'false');
    });
    t?.setAttribute('aria-expanded', 'true');
    t?.setAttribute('aria-label', tr('Menyunu bağla'));
    window.setTimeout(() => $('#mobileClose')?.focus({ preventScroll: true }), 180);
  }
  function closeMobile() {
    const m = $('#mobileMenu'),
      t = $('#menuToggle');
    if (!m || m.hidden) return;
    m.classList.remove('is-open');
    t.focus({ preventScroll: true });
    m.setAttribute('aria-hidden', 'true');
    const y = Number(document.body.dataset.menuScroll || 0);
    document.body.classList.remove('menu-open');
    document.body.style.top = '';
    window.scrollTo(0, y);
    window.setTimeout(() => {
      if (!m.classList.contains('is-open')) m.hidden = true;
    }, 220);
    t?.setAttribute('aria-expanded', 'false');
    t?.setAttribute('aria-label', tr('Menyunu aç'));
  }
  let revealObserver;
  function initReveal() {
    revealObserver?.disconnect();
    const n = $$('.reveal:not(.visible)');
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) {
      n.forEach((x) => x.classList.add('visible'));
      return;
    }
    const o = (revealObserver = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('visible');
            o.unobserve(e.target);
          }
        }),
      { threshold: 0.08, rootMargin: '0px 0px -35px' },
    ));
    n.forEach((x) => o.observe(x));
  }
  async function postContact(payload) {
    const r = await fetch(`${API_BASE}/contact`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const text = await r.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = {};
    }
    if (!r.ok) {
      const err = new Error(
        data.error || data.message || `${tr('Sorğunu göndərmək mümkün olmadı')} (${r.status}).`,
      );
      err.status = r.status;
      throw err;
    }
    if (r.status !== 201 || data?.ok !== true || !data.id) throw Error(tr('Sorğunu göndərmək mümkün olmadı'));
    return data;
  }
  async function submitContact(e) {
    e.preventDefault();
    updateLeadContext();
    const f = e.currentTarget,
      status = $('#formStatus'),
      b = f.querySelector('button[type=submit]'),
      label = b?.querySelector('span');
    if (!f.reportValidity()) return;
    const p = Object.fromEntries(new FormData(f));
    if (p.website) return;
    if (b.disabled) return;
    b.disabled = true;
    if (label) label.textContent = tr('Göndərilir…');
    setStatus(status, tr('Sorğu təhlükəsiz şəkildə göndərilir…'));
    try {
      await postContact(p);
      f.reset();
      $('#formStartedAt').value = String(Date.now());
      updateLeadContext();
      setStatus(status, tr('Sorğunuz qəbul edildi. Komandamız sizinlə əlaqə saxlayacaq.'), 'success');
    } catch (err) {
      console.error('Contact form error:', err);
      setStatus(status, tr(err?.message || 'Bağlantı xətası yarandı. Yenidən cəhd edin.'), 'error');
    } finally {
      b.disabled = false;
      if (label) label.textContent = tr('Sorğunu göndər');
    }
  }
  function setStatus(el, msg, type = '') {
    if (el) {
      el.textContent = msg;
      el.className = `form-status ${type}`;
    }
  }
  function routeMediaHTML(item) {
    const url = safeURL(item.media_url || item.external_url);
    if (!url) return '';
    const t = (item.media_type || '').toLowerCase();
    if (t === 'image') return `<img src="${esc(url)}" alt="${esc(item.title || '')}" loading="lazy">`;
    if (t === 'video') return `<video controls playsinline src="${esc(url)}"></video>`;
    if (t === 'audio') return `<audio controls src="${esc(url)}"></audio>`;
    if (t === 'youtube') {
      const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^?&/]+)/);
      return m
        ? `<iframe src="https://www.youtube.com/embed/${esc(m[1])}" title="${esc(item.title || 'YouTube video')}" loading="lazy" allowfullscreen></iframe>`
        : `<a class="content-link" href="${esc(url)}" target="_blank" rel="noopener">Videonu aç ${uiIcon('external')}</a>`;
    }
    if (t === 'pdf' || t === 'link')
      return `<a class="content-link" href="${esc(url)}" target="_blank" rel="noopener">${t === 'pdf' ? 'PDF-i aç' : 'Keçidi aç'} ${uiIcon(t === 'pdf' ? 'download' : 'external')}</a>`;
    return '';
  }
  function routeChildBlocks(parentId) {
    const rows = state.projects
      .filter((x) => x.parent_id === parentId && meta(x).section_content && x.is_published !== false)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    if (!rows.length) return '';
    return `<div class="route-content-blocks">${rows.map((x) => `<article class="route-content-block"><h3>${esc(x.title)}</h3>${x.summary ? `<p>${esc(x.summary)}</p>` : ''}${x.content ? `<div class="route-rich-text">${esc(x.content)}</div>` : ''}${routeMediaHTML(x)}</article>`).join('')}</div>`;
  }
  const cardIcons = new Map([
    ['/blog/reqemsal-marketinq/', 'audience'],
    ['/blog/seo/', 'seo'],
    ['/blog/ai/', 'chip'],
    ['/blog/reklam-trendleri/', 'campaign'],
    ['/blog/biznes-inkisafi/', 'growth'],
    ['/blog/case-study/', 'study'],
    ['/dovlet-layiheleri/', 'civic'],
    ['/korporativ-layiheler/', 'business'],
    ['/media-layiheleri/', 'broadcast'],
    ['/brendler/', 'brands'],
  ]);
  function staticRouteCards(page) {
    const rows = page.items || [];
    if (!rows.length) return '';
    const about = page.slug === 'haqqimizda';
    const numbered = !['niye-globalreklam', 'etibar'].includes(page.slug);
    return `<div class="static-route-grid${about ? ' about-links' : ''}">${rows
      .map((item, i) => {
        const [title, text, href] = item;
        const symbol = cardIcons.get(href);
        const marker = about
          ? '<i class="click-indicator" aria-hidden="true"></i>'
          : symbol
            ? `<b class="experience-icon">${uiIcon(symbol)}</b>`
            : `<b class="card-route-arrow">${uiIcon('next')}</b>`;
        const body = `${numbered ? `<span>${i + 1}</span>` : ''}<h3>${esc(title)}</h3><p>${esc(text || '')}</p>${href ? marker : ''}`;
        return href ? `<a href="${esc(href)}">${body}</a>` : `<article>${body}</article>`;
      })
      .join('')}</div>`;
  }

  function renderRoutePage() {
    const target = resolve(location.pathname, state);
    $('#routePage')?.remove();
    $$('.route-hidden').forEach((el) => el.classList.remove('route-hidden'));
    if (target) {
      const page = document.createElement('section');
      page.id = 'routePage';
      page.className = 'dynamic-section route-page';
      const s = target.section,
        p = target.project,
        item = p || s;
      const heading = item
        ? `<div class="section-heading"><div><span class="section-kicker">${esc(sectionLabel(p ? s.title : s.eyebrow || 'GLOBAL REKLAM'))}</span><h1>${esc(item.title)}</h1></div><p>${esc(p ? p.summary || '' : s.description || '')}</p></div>`
        : '<h1>404</h1><p>Səhifə tapılmadı.</p>';
      const cta = `<aside class="route-cta wide"><h3>Layihənizi müzakirə edək</h3><a class="primary-btn" href="/#contact"><span>Sorğu göndər</span><b>${uiIcon('send')}</b></a></aside>`;
      let body = '';
      if (p) {
        const text = service(s)
          ? `<ul class="service-points">${menuPointLinks(p)}</ul>`
          : `<div class="route-rich-text">${esc(p.content || '')}</div>`;
        const children = childrenFor(p.id);
        body = `<article class="route-service-card">${text}${routeMediaHTML(p)}</article>${routeChildBlocks(p.id)}<div class="dynamic-grid">${children.map((c) => dynamicCard(c, s)).join('')}</div>`;
      } else if (s) {
        const rows = topProjects(s.id);
        if (s.items) body = staticRouteCards(s);
        if (rows.length)
          body += service(s)
            ? `<div class="service-grid">${rows.map((x, i) => serviceCard(x, s, i)).join('')}</div>`
            : `<div class="dynamic-grid">${rows.map((x) => dynamicCard(x, s)).join('')}</div>`;
      }
      page.innerHTML =
        heading +
        body +
        (item ? cta : '') +
        `<p class="route-back"><a href="/">${uiIcon('home')} Ana səhifəyə qayıt</a></p>`;
      $$('#publicApp > :not(#contact)').forEach((el) => el.classList.add('route-hidden'));
      $('#publicApp').prepend(page);
    }
    $$('a[href^="/"]').forEach((link) => {
      const u = new URL(link.href);
      if (u.pathname === '/admin' || link.target === '_blank') return;
      if (u.pathname === '/') {
        const el = document.getElementById(u.hash.slice(1));
        link.hidden = !!u.hash && (!el || el.hidden);
      } else link.hidden = resolve(u.pathname, state)?.type === 'missing';
      if (currentLanguage() === 'en') u.searchParams.set('lang', 'en');
      else u.searchParams.delete('lang');
      link.href = u.pathname + u.search + u.hash;
    });
    I18N.apply(document.body, currentLanguage());
    updateMeta(target);
    initReveal();
  }

  function isAdminRoute() {
    return location.pathname.replace(/\/+$/, '') === '/admin' || location.hash.startsWith('#/admin');
  }
  async function route() {
    const admin = isAdminRoute();
    document.documentElement.lang = admin ? 'az' : currentLanguage();
    document.body.classList.toggle('admin-mode', admin);
    $('#publicApp').hidden = admin;
    $('#siteHeader').hidden = admin;
    $('.site-footer').hidden = admin;
    $('#adminApp').hidden = !admin;
    if (admin) await initAdmin();
    else {
      if (!state.sections.length) await loadPublic();
      else renderPublic();
    }
  }

  async function currentUser() {
    try {
      return await api('/auth/me');
    } catch {
      return null;
    }
  }
  async function initAdmin() {
    try {
      localStorage.removeItem('globalreklam_admin_session_node_v1');
      localStorage.removeItem('globalreklam_admin_snapshot_node_v1');
    } catch {}
    bindAdmin();
    applyBrandLogo();
    if ((await currentUser())?.id) await showDashboard();
    else showLogin();
  }
  function showLogin(msg = '') {
    $('#loginForm').reset();
    $('#adminLogin').hidden = false;
    $('#dashboard').hidden = true;
    setStatus($('#loginStatus'), msg, msg ? 'error' : '');
  }
  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
      location.replace('/admin');
    } catch (e) {
      alert('Çıxış alınmadı. ' + e.message);
    }
  }
  async function login(e) {
    e.preventDefault();
    const f = e.currentTarget,
      b = f.querySelector('button'),
      status = $('#loginStatus');
    b.disabled = true;
    setStatus(status, 'Yoxlanılır…');
    try {
      await api('/auth/login', {
        method: 'POST',
        body: { email: f.elements.username.value, password: f.elements.password.value },
      });
      await showDashboard();
    } catch (err) {
      setStatus(status, err.message, 'error');
    } finally {
      f.elements.password.value = '';
      b.disabled = false;
    }
  }
  async function showDashboard() {
    $('#adminLogin').hidden = true;
    $('#dashboard').hidden = false;
    await loadAdminData();
  }

  function setAdminLoadWarning(message, mode = 'error') {
    let status = document.querySelector('#adminLoadStatus');
    if (!status) {
      status = document.createElement('div');
      status.id = 'adminLoadStatus';
      status.className = 'admin-load-warning';
      document.querySelector('.admin-main')?.prepend(status);
    }
    status.dataset.mode = mode;
    status.innerHTML = `<strong>${mode === 'cache' ? 'Son saxlanmış məlumat göstərilir.' : 'Məlumat bağlantısı alınmadı.'}</strong><span>${esc(message || 'Yenidən cəhd edin.')}</span><button type="button" id="retryAdminLoad">Yenidən yoxla</button>`;
    document.querySelector('#retryAdminLoad')?.addEventListener('click', loadAdminData, { once: true });
  }

  async function loadAdminData() {
    document.body.classList.add('admin-data-loading');
    try {
      const snapshot = await api('/admin/snapshot');
      if (!Array.isArray(snapshot.sections) || !Array.isArray(snapshot.contacts))
        throw Error('Məlumat paketi düzgün deyil.');
      applyPublicData(snapshot, false);
      state.contacts = snapshot.contacts;
      renderAdmin();
      $('#adminLoadStatus')?.remove();
    } catch (err) {
      setAdminLoadWarning(err.message);
    } finally {
      document.body.classList.remove('admin-data-loading');
    }
  }

  function renderAdmin() {
    renderStats();
    renderAdminServiceSections();
    renderAdminServices();
    renderAdminSectionsManager();
    renderAdminPlatforms();
    renderAdminProducts();
    renderAdminPartners();
    renderAdminContentSections();
    renderAdminContentItems();
    renderInbox();
    fillSettings();
    applyBrandLogo();
    document.dispatchEvent(new CustomEvent('admin:rendered'));
  }
  function renderStats() {
    $('#statSections').textContent = state.sections.length;
    $('#statProjects').textContent = state.projects.length;
    $('#statProducts').textContent = state.products.length;
    $('#statPartners').textContent = state.partners.length;
    const n = state.contacts.filter((x) => x.status === 'new').length;
    $('#statContacts').textContent = n;
    $('#newCount').textContent = n;
  }
  function rowActions(table, id, canMove = true, canDelete = true) {
    return `<div class="entity-actions">${canMove ? `<button class="icon-btn" data-move="up" data-table="${table}" data-id="${id}" aria-label="Yuxarı daşı"><svg class="ui-icon" aria-hidden="true"><use href="/icons.svg#up"></use></svg></button><button class="icon-btn" data-move="down" data-table="${table}" data-id="${id}" aria-label="Aşağı daşı"><svg class="ui-icon" aria-hidden="true"><use href="/icons.svg#menu"></use></svg></button>` : ''}<button class="icon-btn" data-edit="${table}" data-id="${id}" aria-label="Redaktə et"><svg class="ui-icon" aria-hidden="true"><use href="/icons.svg#edit"></use></svg></button><button ${canDelete ? '' : 'hidden'} class="icon-btn danger" data-delete="${table}" data-id="${id}" aria-label="Sil"><svg class="ui-icon" aria-hidden="true"><use href="/icons.svg#trash"></use></svg></button></div>`;
  }
  function bindEntityActions(root) {
    $$('[data-edit]', root).forEach((b) =>
      b.addEventListener('click', () => openEntity(b.dataset.edit, b.dataset.id)),
    );
    $$('[data-delete]', root).forEach((b) =>
      b.addEventListener('click', () => deleteEntity(b.dataset.delete, b.dataset.id)),
    );
    $$('[data-move]', root).forEach((b) =>
      b.addEventListener('click', () => moveEntity(b.dataset.table, b.dataset.id, b.dataset.move)),
    );
  }
  function rowsForTable(t) {
    return t === 'cms_sections'
      ? state.sections
      : t === 'cms_projects'
        ? state.projects
        : t === 'cms_products'
          ? state.products
          : state.partners;
  }
  function projectMode(item) {
    if (!item) return 'content';
    const section = state.sections.find((s) => s.id === item.section_id);
    if (meta(item).section_content) return 'section-content';
    if (service(section)) return 'service';
    if (section?.slug === 'platformalarimiz') return 'platform';
    return 'content';
  }
  function openEntity(t, id) {
    if (t === 'cms_sections') openSectionModal(id);
    else if (t === 'cms_projects') {
      const item = state.projects.find((x) => x.id === id);
      openProjectModal(id, item?.section_id || '', projectMode(item));
    } else if (t === 'cms_products') openProductModal(id);
    else openPartnerModal(id);
  }
  async function deleteEntity(t, id) {
    const row = rowsForTable(t).find((x) => x.id === id);
    if (!confirm(`“${row?.title || row?.name || 'Element'}” silinsin?`)) return;
    try {
      await restDelete(t, id);
      await loadAdminData();
    } catch (e) {
      alert(e.message);
    }
  }
  async function moveEntity(t, id, direction) {
    try {
      await api('/admin/' + t + '/' + encodeURIComponent(id), { method: 'POST', body: { direction } });
      await loadAdminData();
    } catch (e) {
      alert(e.message);
    }
  }
  function openSectionModal(id = '', preset = 'content') {
    const s = state.sections.find((x) => x.id === id) || {},
      isService = service(s) || preset === 'service';
    $('#modalContent').innerHTML =
      `<h3>${id ? 'Bölməni redaktə et' : 'Yeni bölmə'}</h3><form class="modal-form" id="sectionForm"><input type="hidden" name="id" value="${esc(id)}"><label>Başlıq<input name="title" required value="${esc(s.title || '')}"></label><label>Slug<input name="slug" value="${esc(s.slug || '')}"></label><label class="full">Qısa açıqlama<textarea name="description" rows="3">${esc(s.description || '')}</textarea></label><label>Bölmə tipi<select name="section_type"><option value="services" ${isService ? 'selected' : ''}>Xidmətlər / Mega menu</option>${s.section_type === 'page' ? '<option value="page" selected>Səhifə</option>' : ''}<option value="pdf" ${s.section_type === 'pdf' ? 'selected' : ''}>PDF / Jurnal</option><option value="gallery" ${s.section_type === 'gallery' ? 'selected' : ''}>Foto qalereya</option><option value="podcast" ${s.section_type === 'podcast' ? 'selected' : ''}>Podcast / Audio</option><option value="video" ${s.section_type === 'video' ? 'selected' : ''}>Video</option><option value="text" ${s.section_type === 'text' ? 'selected' : ''}>Məqalə / Mətn</option><option value="team" ${s.section_type === 'team' ? 'selected' : ''}>Komanda</option></select></label><label>Rəng<select name="accent">${['blue', 'cyan', 'orange', 'pink', 'purple', 'green', 'yellow'].map((a) => `<option ${s.accent === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label><label>Üst yazı<input name="eyebrow" value="${esc(s.eyebrow || '')}"></label><label>Sıra<input name="sort_order" type="number" value="${s.sort_order ?? state.sections.length * 10}"></label><label class="full">SEO title<input name="seo_title" value="${esc(s.seo_title || '')}"></label><label class="full">SEO description<textarea name="seo_description" rows="3">${esc(s.seo_description || '')}</textarea></label><label class="check"><input name="is_published" type="checkbox" ${s.is_published !== false ? 'checked' : ''}> Saytda göstər</label><div class="actions full"><button type="button" class="admin-secondary" data-close-modal>Ləğv et</button><button class="admin-primary" type="submit">Yadda saxla</button></div><div class="form-status full" id="modalStatus"></div></form>`;
    const form = $('#sectionForm');
    if (!id) form.elements.section_type.value = isService ? 'services' : 'text';
    if (['layiheler', 'paketler', 'jurnal', 'podcast'].includes(s.slug)) form.elements.slug.readOnly = true;

    if (s.section_type === 'page') {
      form.elements.slug.readOnly = true;
      form.elements.section_type.disabled = true;
      form
        .querySelector('.actions')
        .insertAdjacentHTML(
          'beforebegin',
          '<label class="full">Kartlar · Hər sətirdə başlıq | mətn | keçid<textarea name="items" rows="6">' +
            esc((s.items || []).map((row) => row.join(' | ')).join('\n')) +
            '</textarea></label>',
        );
    }
    openModal();
    bindModalClose();
  }
  async function saveSection(e) {
    e.preventDefault();
    const f = e.currentTarget,
      d = new FormData(f),
      id = d.get('id'),
      title = d.get('title').trim(),
      row = {
        en: readEnglish(f),
        title,
        slug: (d.get('slug') || slugify(title)).trim(),
        description: d.get('description').trim() || null,
        section_type: d.get('section_type') || 'page',
        layout:
          d.get('section_type') === 'services'
            ? 'editorial-grid'
            : d.get('section_type') === 'podcast'
              ? 'featured-list'
              : 'masonry',
        accent: d.get('accent'),
        eyebrow: d.get('eyebrow').trim() || null,
        sort_order: Number(d.get('sort_order')) || 0,
        seo_title: d.get('seo_title').trim() || null,
        seo_description: d.get('seo_description').trim() || null,
        is_published: d.get('is_published') === 'on',
      };
    if (d.has('items'))
      row.items = d
        .get('items')
        .split('\n')
        .filter((v) => v.trim())
        .map((v) => v.split('|').map((x) => x.trim()));
    try {
      id ? await restUpdate('cms_sections', id, row) : await restInsert('cms_sections', row);
      closeModal();
      await loadAdminData();
    } catch (err) {
      setStatus($('#modalStatus'), err.message, 'error');
    }
  }
  function parentOptions(sectionId, currentId, selectedId = '') {
    return state.projects
      .filter(
        (q) =>
          q.section_id === sectionId &&
          q.id !== currentId &&
          q.parent_id !== currentId &&
          !meta(q).section_content,
      )
      .map((p) => `<option value="${p.id}" ${selectedId === p.id ? 'selected' : ''}>${esc(p.title)}</option>`)
      .join('');
  }
  function openProjectModal(id = '', preferredSection = '', mode = 'content', preferredParent = '') {
    const x = state.projects.find((q) => q.id === id) || {},
      sections =
        mode === 'service' || mode === 'section-content'
          ? allServiceSections()
          : mode === 'platform'
            ? [platformSection()].filter(Boolean)
            : contentSections();
    if (!sections.length) {
      $('#modalContent').innerHTML =
        '<h3>Əvvəlcə bölmə yaradın</h3><p>Bu məzmunu əlavə etmək üçün uyğun bölmə yoxdur.</p><div class="actions"><button type="button" class="admin-primary" data-close-modal>Bağla</button></div>';
      openModal();
      bindModalClose();
      return;
    }
    const sectionId = x.section_id || preferredSection || sections[0].id;
    const initialParent = x.parent_id || preferredParent || '';
    $('#modalContent').innerHTML =
      `<h3>${id ? 'Məzmunu redaktə et' : 'Yeni məzmun'}</h3><form class="modal-form" id="projectForm"><input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="content_mode" value="${mode === 'section-content' ? 'section-content' : ''}"><label>Bölmə<select name="section_id" required>${sections.map((s) => `<option value="${s.id}" ${sectionId === s.id ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}</select></label><label>Parent / üst qrup<select name="parent_id" ${mode === 'section-content' ? 'required' : ''}><option value="">Yoxdur</option>${parentOptions(sectionId, id, initialParent)}</select></label><label class="full">Başlıq<input name="title" required value="${esc(x.title || '')}"></label><label>Slug<input name="slug" value="${esc(x.slug || '')}"></label><label>Media tipi<select name="media_type">${['text', 'image', 'video', 'audio', 'youtube', 'link', 'pdf'].map((t) => `<option value="${t}" ${x.media_type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="full">Qısa açıqlama<textarea name="summary" rows="2">${esc(x.summary || '')}</textarea></label><label class="full">Maddələr / mətn<textarea name="content" rows="5" placeholder="Hər maddəni yeni sətirdə yazın">${esc(x.content || '')}</textarea></label><label class="full">Media URL<input name="media_url" type="text" placeholder="/uploads/… və ya https://…" value="${esc(x.media_url || '')}"></label><label>Media yüklə<input name="media_file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/mpeg,audio/wav,audio/ogg,application/pdf"><div class="progress"><span id="mediaProgress"></span></div></label><label>Xarici / YouTube linki<input name="external_url" type="url" value="${esc(x.external_url || '')}"></label><label>Sıra<input name="sort_order" type="number" value="${x.sort_order ?? state.projects.length * 10}"></label><label class="check"><input name="is_published" type="checkbox" ${x.is_published !== false ? 'checked' : ''}> Saytda göstər</label><label class="full">SEO title<input name="seo_title" value="${esc(x.seo_title || '')}"></label><label class="full">SEO description<textarea name="seo_description" rows="2">${esc(x.seo_description || '')}</textarea></label><div class="actions full"><button type="button" class="admin-secondary" data-close-modal>Ləğv et</button><button class="admin-primary" type="submit">Yadda saxla</button></div><div class="form-status full" id="modalStatus"></div></form>`;
    openModal();
    const form = $('#projectForm');
    form.elements.section_id.addEventListener('change', () => {
      form.elements.parent_id.innerHTML =
        '<option value="">Yoxdur</option>' + parentOptions(form.elements.section_id.value, id);
    });
    bindModalClose();
  }
  async function saveProject(e) {
    e.preventDefault();
    const f = e.currentTarget,
      d = new FormData(f),
      id = d.get('id'),
      existing = state.projects.find((x) => x.id === id) || {},
      status = $('#modalStatus');
    try {
      setStatus(status, 'Yüklənir…');
      let media = d.get('media_url').trim() || null;
      const file = f.elements.media_file.files[0];
      if (file) media = await uploadFile(file, $('#mediaProgress'));
      const title = d.get('title').trim(),
        row = {
          en: readEnglish(f),
          section_id: d.get('section_id'),
          parent_id: d.get('parent_id') || null,
          title,
          slug: (d.get('slug') || slugify(title)).trim(),
          summary: d.get('summary').trim() || null,
          content: d.get('content').trim() || null,
          media_type: d.get('media_type'),
          media_url: media,
          external_url: d.get('external_url').trim() || null,
          sort_order: Number(d.get('sort_order')) || 0,
          is_published: d.get('is_published') === 'on',
          seo_title: d.get('seo_title').trim() || null,
          seo_description: d.get('seo_description').trim() || null,
          metadata: {
            ...(existing.metadata || {}),
            ...(d.get('content_mode') === 'section-content' ? { section_content: true } : {}),
          },
        };
      id ? await restUpdate('cms_projects', id, row) : await restInsert('cms_projects', row);
      closeModal();
      await loadAdminData();
    } catch (err) {
      setStatus(status, err.message, 'error');
    }
  }
  function openProductModal(id = '') {
    const x = state.products.find((q) => q.id === id) || {};
    $('#modalContent').innerHTML =
      `<h3>${id ? 'Məhsulu redaktə et' : 'Yeni məhsul'}</h3><form class="modal-form" id="productForm"><input type="hidden" name="id" value="${esc(id)}"><label>Ad<input name="name" required value="${esc(x.name || '')}"></label><label>Slug<input name="slug" value="${esc(x.slug || '')}"></label><label class="full">Açıqlama<textarea name="description" rows="3">${esc(x.description || '')}</textarea></label><label>Hazır loqo<select name="logo_key"><option value="wordmark">Yalnız mətn</option><option value="tvshop" ${x.logo_key === 'tvshop' ? 'selected' : ''}>TVSHOP</option><option value="dailybaku" ${x.logo_key === 'dailybaku' ? 'selected' : ''}>Daily Baku Mail</option></select></label><label>Rəng<select name="accent">${['blue', 'cyan', 'orange', 'pink', 'purple', 'green', 'yellow'].map((a) => `<option ${x.accent === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label><label class="full">Loqo URL<input name="logo_url" type="text" placeholder="/uploads/… və ya https://…" value="${esc(x.logo_url || '')}"></label><label>Loqo yüklə<input name="logo_file" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><div class="progress"><span id="logoProgress"></span></div></label><label>Link<input name="link_url" type="url" value="${esc(x.link_url || '')}"></label><label>Sıra<input name="sort_order" type="number" value="${x.sort_order ?? state.products.length * 10}"></label><label class="check"><input name="is_published" type="checkbox" ${x.is_published !== false ? 'checked' : ''}> Saytda göstər</label><div class="actions full"><button type="button" class="admin-secondary" data-close-modal>Ləğv et</button><button class="admin-primary" type="submit">Yadda saxla</button></div><div class="form-status full" id="modalStatus"></div></form>`;
    openModal();
    bindModalClose();
  }
  async function saveProduct(e) {
    e.preventDefault();
    const f = e.currentTarget,
      d = new FormData(f),
      id = d.get('id'),
      status = $('#modalStatus');
    try {
      let logo = d.get('logo_url').trim() || null;
      const file = f.elements.logo_file.files[0];
      if (file) logo = await uploadFile(file, $('#logoProgress'), 'image');
      const name = d.get('name').trim(),
        row = {
          en: readEnglish(f),
          name,
          slug: (d.get('slug') || slugify(name)).trim(),
          description: d.get('description').trim() || null,
          logo_url: logo,
          logo_key: d.get('logo_key'),
          link_url: d.get('link_url').trim() || null,
          accent: d.get('accent'),
          sort_order: Number(d.get('sort_order')) || 0,
          is_published: d.get('is_published') === 'on',
        };
      id ? await restUpdate('cms_products', id, row) : await restInsert('cms_products', row);
      closeModal();
      await loadAdminData();
    } catch (err) {
      setStatus(status, err.message, 'error');
    }
  }
  function openPartnerModal(id = '') {
    const x = state.partners.find((q) => q.id === id) || {};
    $('#modalContent').innerHTML =
      `<h3>${id ? 'Tərəfdaşı redaktə et' : 'Yeni tərəfdaş'}</h3><form class="modal-form" id="partnerForm"><input type="hidden" name="id" value="${esc(id)}"><label>Ad<input name="name" required value="${esc(x.name || '')}"></label><label>Slug<input name="slug" value="${esc(x.slug || '')}"></label><label class="full">Açıqlama<textarea name="description" rows="2">${esc(x.description || '')}</textarea></label><label class="full">Loqo URL<input name="logo_url" type="text" placeholder="/uploads/… və ya https://…" value="${esc(x.logo_url || '')}"></label><label>Loqo yüklə<input name="logo_file" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><div class="progress"><span id="logoProgress"></span></div></label><label>Sayt / sosial link<input name="link_url" type="url" value="${esc(x.link_url || '')}"></label><label>Sıra<input name="sort_order" type="number" value="${x.sort_order ?? state.partners.length * 10}"></label><label class="check"><input name="is_published" type="checkbox" ${x.is_published !== false ? 'checked' : ''}> Saytda göstər</label><div class="actions full"><button type="button" class="admin-secondary" data-close-modal>Ləğv et</button><button class="admin-primary" type="submit">Yadda saxla</button></div><div class="form-status full" id="modalStatus"></div></form>`;
    openModal();
    bindModalClose();
  }
  async function savePartner(e) {
    e.preventDefault();
    const f = e.currentTarget,
      d = new FormData(f),
      id = d.get('id'),
      status = $('#modalStatus');
    try {
      let logo = d.get('logo_url').trim() || null;
      const file = f.elements.logo_file.files[0];
      if (file) logo = await uploadFile(file, $('#logoProgress'), 'image');
      const name = d.get('name').trim(),
        row = {
          en: readEnglish(f),
          name,
          slug: (d.get('slug') || slugify(name)).trim(),
          description: d.get('description').trim() || null,
          logo_url: logo,
          link_url: d.get('link_url').trim() || null,
          sort_order: Number(d.get('sort_order')) || 0,
          is_published: d.get('is_published') === 'on',
        };
      id ? await restUpdate('cms_partners', id, row) : await restInsert('cms_partners', row);
      closeModal();
      await loadAdminData();
    } catch (err) {
      setStatus(status, err.message, 'error');
    }
  }
  async function uploadFile(file, progress, kind = 'media') {
    if (!file) return '';
    const max = 25 * 1024 * 1024;
    if (file.size > max) throw new Error('Fayl 25 MB-dan böyük ola bilməz.');
    const images = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
      allowed =
        kind === 'image'
          ? images
          : [...images, 'video/mp4', 'video/webm', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'application/pdf'];
    if (!allowed.includes(file.type))
      throw new Error(
        kind === 'image'
          ? 'JPG, PNG, WEBP və ya GIF şəkil seçin.'
          : 'Şəkil, MP4, WebM, MP3, WAV, OGG və ya PDF faylı seçin.',
      );
    const user = await currentUser();
    if (!user?.id) throw new Error('Sessiya bitib. Yenidən daxil olun.');
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    if (progress) progress.style.width = '30%';
    const result = await api('/admin/upload', { method: 'POST', body: form });
    if (progress) progress.style.width = '100%';
    return result.url || '';
  }
  function renderAdminLogoPreview(src = '') {
    const box = $('#adminLogoPreview');
    if (!box) return;
    const url = safeMediaURL(src) || LOCAL_ASSETS.globalreklam || '';
    box.innerHTML = url
      ? robustImg(url, LOCAL_ASSETS.globalreklam || '', 'Global Reklam loqosu', 'admin-logo-preview-image')
      : '<span class="logo-preview-empty">Loqo seçilməyib</span>';
  }
  function bindInboxActions(root) {
    $$('[data-delete-contact]', root).forEach((button) => {
      button.addEventListener('click', async () => {
        const id = button.dataset.deleteContact;
        if (!id || !confirm('Bu sorğu silinsin?')) return;
        button.disabled = true;
        try {
          await restDelete('contact_submissions', id);
          state.contacts = state.contacts.filter((item) => String(item.id) !== String(id));
          renderStats();
          renderInbox();
        } catch (err) {
          alert(err.message || 'Sorğunu silmək mümkün olmadı.');
          button.disabled = false;
        }
      });
    });
  }
  function renderAdminServiceSections() {
    const rows = allServiceSections(),
      host = $('#adminServiceSections');
    host.innerHTML = rows
      .map((s, index) => {
        const count = state.projects.filter((x) => x.section_id === s.id).length;
        return `<article class="admin-list-item admin-section-card compact admin-master-card" data-service-section="${esc(s.id)}" tabindex="0"><div class="admin-order-badge">${index + 1}</div><div class="admin-list-copy"><div class="admin-card-kicker"><span>${esc(sectionLabel(s.eyebrow || 'XİDMƏT'))}</span><b>${s.is_published ? '' : 'GİZLİ · '}${count} material</b></div><h4>${esc(s.title)}</h4><p>${esc(s.description || 'Açıqlama əlavə edilməyib')}</p></div><div class="admin-card-controls"><button type="button" class="admin-inline-add" data-add-service-content="${esc(s.id)}">+ Məzmun</button>${rowActions('cms_sections', s.id)}</div></article>`;
      })
      .join('');
    bindEntityActions(host);
    $$('[data-add-service-content]', host).forEach((b) =>
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        openProjectModal('', b.dataset.addServiceContent, 'service');
      }),
    );
  }
  function projectDepth(item) {
    let d = 0,
      p = item;
    while (p?.parent_id && d < 3) {
      d++;
      p = state.projects.find((x) => x.id === p.parent_id);
    }
    return d;
  }
  function renderAdminServices() {
    const host = $('#adminServices'),
      sections = allServiceSections();
    host.innerHTML = sections
      .map((s, index) => {
        const rows = state.projects
          .filter((x) => x.section_id === s.id)
          .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
        return `<section class="admin-service-group premium-detail-group" data-service-group="${esc(s.id)}" ${index === 0 ? 'data-active="true"' : ''}><header class="admin-service-group-head"><div class="admin-order-badge">${index + 1}</div><div class="admin-list-copy"><small>XİDMƏT BÖLMƏSİ · ${rows.length} MƏZMUN</small><h4>${esc(s.title)}</h4></div><button type="button" class="admin-inline-add" data-add-service-content="${esc(s.id)}">+ Post əlavə et</button></header><div class="admin-service-group-body">${rows.length ? rows.map((x, rowIndex) => `<article class="admin-list-item service-content-row depth-${projectDepth(x)}"><div class="admin-order-mini">${esc(meta(x).number) || String(rowIndex + 1).padStart(2, '0')}</div><div class="admin-list-copy"><div class="admin-card-kicker"><span>${esc(x.media_type || 'text')}</span><b>${projectDepth(x) ? 'alt məzmun' : 'əsas məzmun'}</b></div><h4>${esc(x.title)}</h4><p>${esc(x.summary || 'Açıqlama əlavə edilməyib')}</p></div>${rowActions('cms_projects', x.id)}</article>`).join('') : '<div class="project-empty premium-empty">Bu bölmədə hələ post və ya media yoxdur.</div>'}</div></section>`;
      })
      .join('');
    bindEntityActions(host);
    $$('[data-add-service-content]', host).forEach((b) =>
      b.addEventListener('click', () => openProjectModal('', b.dataset.addServiceContent, 'service')),
    );
  }
  function sectionPageItems() {
    const ids = new Set(allServiceSections().map((x) => x.id));
    return state.projects
      .filter((x) => ids.has(x.section_id) && !meta(x).section_content)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  }
  function renderAdminSectionsManager() {
    const host = $('#adminSectionsManager');
    if (!host) return;
    const rows = sectionPageItems();
    host.innerHTML =
      rows
        .map((x) => {
          const section = state.sections.find((s) => s.id === x.section_id),
            children = state.projects
              .filter((c) => c.parent_id === x.id && meta(c).section_content)
              .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
          return `<article class="section-manager-card"><div class="section-manager-head"><div><small>${esc(section?.title || 'XİDMƏT')} · /${esc(x.slug || '')}</small><h4>${esc(x.title)}</h4><p>${esc(x.summary || 'Açıqlama əlavə edilməyib')}</p></div><div class="section-manager-actions"><button type="button" class="admin-inline-add" data-add-page-content="${esc(x.id)}" data-section-id="${esc(x.section_id)}">+ Material əlavə et</button>${rowActions('cms_projects', x.id)}</div></div><div class="section-manager-children">${children.length ? children.map((c) => `<div class="section-material-row"><div><h5>${esc(c.title)}</h5><p>${esc(c.media_type || 'text')} · ${esc(c.summary || '')}</p></div>${rowActions('cms_projects', c.id)}</div>`).join('') : '<div class="section-material-empty">Bu səhifəyə hələ foto, video, mətn və ya başqa material əlavə edilməyib.</div>'}</div></article>`;
        })
        .join('') || '<div class="project-empty">Section səhifəsi tapılmadı.</div>';
    bindEntityActions(host);
    $$('[data-add-page-content]', host).forEach((b) =>
      b.addEventListener('click', () =>
        openProjectModal('', b.dataset.sectionId, 'section-content', b.dataset.addPageContent),
      ),
    );
  }
  function renderAdminPlatforms() {
    const s = platformSection(),
      rows = s ? projectsFor(s.id, true) : [],
      host = $('#adminPlatforms');
    host.classList.add('admin-card-grid', 'platform-admin-grid');
    host.innerHTML =
      rows
        .map(
          (x, index) =>
            `<article class="admin-entity-card premium-entity-card"><div class="admin-entity-index">${index + 1}</div><div class="admin-entity-body"><div class="admin-card-kicker"><span>${esc(meta(x).label || 'PLATFORM')}</span><b>${x.is_published === false ? 'GİZLİ' : 'AKTİV'}</b></div><h4>${esc(x.title)}</h4><p>${esc(x.summary || 'Açıqlama əlavə edilməyib')}</p><div class="admin-entity-footer"><small>${x.external_url ? 'Keçid əlavə edilib' : 'Keçid yoxdur'}</small>${rowActions('cms_projects', x.id)}</div></div></article>`,
        )
        .join('') || '<div class="project-empty premium-empty">Platforma əlavə edilməyib.</div>';
    bindEntityActions(host);
  }
  function renderAdminProducts() {
    const host = $('#adminProducts');
    host.innerHTML = state.products
      .map(
        (x, index) =>
          `<article class="admin-entity-card premium-entity-card"><div class="admin-entity-visual"><span class="entity-index">${index + 1}</span>${logoVisual(x)}</div><div class="admin-entity-body"><div class="admin-card-kicker"><span>MƏHSUL</span><b>${x.is_published ? 'YAYIMDA' : 'GİZLİ'}</b></div><h4>${esc(x.name)}</h4><p>${esc(x.description || 'Açıqlama əlavə edilməyib')}</p><div class="admin-entity-footer"><small>${x.link_url ? 'Keçid aktivdir' : 'Keçid gözləyir'}</small>${rowActions('cms_products', x.id)}</div></div></article>`,
      )
      .join('');
    bindEntityActions(host);
  }
  function renderAdminPartners() {
    const host = $('#adminPartners');
    host.innerHTML =
      state.partners
        .map(
          (x, index) =>
            `<article class="admin-entity-card premium-entity-card"><div class="admin-entity-visual"><span class="entity-index">${index + 1}</span>${logoVisual(x, 'partner')}</div><div class="admin-entity-body"><div class="admin-card-kicker"><span>TƏRƏFDAŞ</span><b>${x.is_published ? 'YAYIMDA' : 'GİZLİ'}</b></div><h4>${esc(x.name)}</h4><p>${esc(x.description || x.link_url || 'Məlumat əlavə edilməyib')}</p><div class="admin-entity-footer"><small>${x.link_url ? 'Sayt keçidi aktivdir' : 'Keçid yoxdur'}</small>${rowActions('cms_partners', x.id)}</div></div></article>`,
        )
        .join('') || '<div class="project-empty premium-empty">Tərəfdaş əlavə edilməyib.</div>';
    bindEntityActions(host);
  }
  function contentSections() {
    return state.sections
      .filter((s) => !service(s) && s.slug !== 'platformalarimiz')
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  }
  function renderAdminContentSections() {
    const host = $('#adminContentSections');
    if (!$('#collectionSelect')) {
      const label = document.createElement('label');
      label.className = 'collection-select';
      label.innerHTML = 'Kolleksiyaya keç<select id="collectionSelect"></select>';
      host.before(label);
      $('#collectionSelect').onchange = (e) =>
        document.dispatchEvent(new CustomEvent('admin:collection', { detail: e.currentTarget.value }));
    }
    $('#collectionSelect').innerHTML = contentSections()
      .map(
        (s) =>
          `<option value="${esc(s.id)}">${s.slug.startsWith('blog/') ? 'Blog · ' : ''}${esc(s.title)}</option>`,
      )
      .join('');
    host.innerHTML = contentSections()
      .map((s, index) => {
        const count = state.projects.filter((x) => x.section_id === s.id).length;
        return `<article class="admin-list-item admin-master-card media-collection-card" data-content-section="${esc(s.id)}" tabindex="0"><div class="admin-order-badge">${index + 1}</div><div class="admin-list-copy"><div class="admin-card-kicker"><span>${s.is_published ? '' : 'GİZLİ · '}${esc(s.section_type === 'page' ? s.slug : s.section_type)}</span><b>${count} material</b></div><h4>${esc(s.title)}</h4><p>${esc(s.description || 'Açıqlama əlavə edilməyib')}</p></div>${rowActions('cms_sections', s.id, true, s.section_type !== 'page')}</article>`;
      })
      .join('');
    bindEntityActions(host);
  }
  function renderAdminContentItems() {
    const ids = new Set(contentSections().map((s) => s.id)),
      rows = state.projects.filter((x) => ids.has(x.section_id)),
      host = $('#adminContentItems');
    host.innerHTML =
      rows
        .map((x, index) => {
          const s = state.sections.find((q) => q.id === x.section_id);
          return `<article class="admin-list-item media-content-card" data-content-item="${esc(x.section_id)}"><div class="admin-order-mini">${index + 1}</div><div class="admin-list-copy"><div class="admin-card-kicker"><span>${esc(s?.title || 'BÖLMƏ')}</span><b>${x.is_published ? '' : 'GİZLİ · '}${esc(x.media_type || 'text')}</b></div><h4>${esc(x.title)}</h4><p>${esc(x.summary || 'Açıqlama əlavə edilməyib')}</p></div>${rowActions('cms_projects', x.id)}</article>`;
        })
        .join('') || '<div class="project-empty premium-empty">Məzmun əlavə edilməyib.</div>';
    bindEntityActions(host);
  }
  async function markInboxRead(id) {
    try {
      const [updated] = await restUpdate('contact_submissions', id, { status: 'read' });
      state.contacts = state.contacts.map((x) => (x.id === id ? updated : x));
      renderStats();
      renderInbox();
    } catch (e) {
      alert(e.message);
    }
  }
  function renderInbox() {
    const host = $('#adminInbox');
    host.innerHTML =
      state.contacts
        .map(
          (x) =>
            `<article class="inbox-item ${x.status === 'new' ? 'new' : ''}"><div class="inbox-status-dot"></div><div class="inbox-content"><header><div><div class="admin-card-kicker"><span>${esc(x.service || 'ÜMUMİ SORĞU')}</span><b>${formatDate(x.created_at)}</b></div><h4>${esc(x.name)}</h4><div class="inbox-meta"><span>${esc(x.email)}</span>${x.phone ? `<a href="tel:${esc(x.phone.replace(/[^+\d]/g, ''))}">${esc(x.phone)}</a>` : ''}${x.company ? `<span>${esc(x.company)}</span>` : ''}</div></div><span class="inbox-state state-${esc(x.status)}">${x.status === 'new' ? 'Yeni' : 'Oxundu'}</span></header><div class="inbox-message"><p>${esc(x.message)}</p><p>Mənbə · ${esc(x.source || '—')}<br>Kampaniya · ${esc(x.campaign || '—')}<br>Səhifə · ${esc(x.page_url || x.page_path || '—')}<br>Başlanğıc · ${esc(formatDate(Number(x.started_at) || x.created_at))}</p>${x.status === 'new' ? `<button class="admin-secondary" data-read="${esc(x.id)}">Oxundu kimi işarələ</button>` : ''}</div>${x.phone ? `<div class="inbox-actions"><a class="admin-secondary" href="tel:${esc(x.phone.replace(/[^+\d]/g, ''))}">Zəng et</a></div>` : ''}</div><button class="icon-btn danger inbox-delete" data-delete-contact="${esc(x.id)}" aria-label="Sorğunu sil">×</button></article>`,
        )
        .join('') || '<div class="project-empty premium-empty">Hələ sorğu yoxdur.</div>';
    bindInboxActions(host);
    $$('[data-read]', host).forEach((b) => (b.onclick = () => markInboxRead(b.dataset.read)));
  }
  function fillSettings() {
    const f = $('#settingsForm'),
      h = state.settings.hero || fallback.settings.hero,
      a = state.settings.about || fallback.settings.about,
      b = state.settings.brand || fallback.settings.brand,
      t = state.settings.trust_stats || fallback.settings.trust_stats,
      s = state.settings.seo || fallback.settings.seo;
    f.elements.hero_eyebrow.value = h.eyebrow || '';
    f.elements.hero_title.value = h.title || '';
    f.elements.hero_description.value = h.description || '';
    f.elements.about_title.value = a.title || '';
    f.elements.about_body.value = a.body || '';
    f.elements.about_mission.value = a.mission || '';
    f.elements.about_vision.value = a.vision || '';
    f.elements.trust_experience_value.value = t.experience_value || '';
    f.elements.trust_experience_label.value = t.experience_label || '';
    f.elements.trust_projects_value.value = t.projects_value || '';
    f.elements.trust_projects_label.value = t.projects_label || '';
    f.elements.trust_campaigns_value.value = t.campaigns_value || '';
    f.elements.trust_campaigns_label.value = t.campaigns_label || '';
    f.elements.trust_system_value.value = t.system_value || '';
    f.elements.trust_system_label.value = t.system_label || '';
    f.elements.contact_email.value = b.contact_email || 'info@globalreklam.az';
    f.elements.contact_phone.value = displayBrandPhone(b.contact_phone);
    f.elements.brand_logo_url.value = b.logo_url || '';
    renderAdminLogoPreview(b.logo_url || LOCAL_ASSETS.globalreklam || '');
    f.elements.seo_title.value = normalizeSiteTitle(s.title);
    f.elements.seo_description.value = s.description || '';
    const socials = b.socials || {};
    SOCIALS.forEach(([key]) => {
      if (f.elements[`social_${key}`]) f.elements[`social_${key}`].value = socials[key] || '';
    });
    addEnglish(f, null, state.settings);
    addClear(f);
  }
  async function saveSettings(e) {
    e.preventDefault();
    const f = e.currentTarget,
      status = $('#settingsStatus');
    try {
      setStatus(status, 'Yadda saxlanılır…');
      let logo = f.elements.brand_logo_url.value.trim();
      const file = f.elements.brand_logo_file.files[0];
      if (file) logo = await uploadFile(file, null, 'image');
      const rows = [
        {
          key: 'hero',
          value: {
            eyebrow: f.elements.hero_eyebrow.value.trim(),
            title: f.elements.hero_title.value.trim(),
            description: f.elements.hero_description.value.trim(),
          },
        },
        {
          key: 'about',
          value: {
            title: f.elements.about_title.value.trim(),
            body: f.elements.about_body.value.trim(),
            mission: f.elements.about_mission.value.trim(),
            vision: f.elements.about_vision.value.trim(),
          },
        },
        {
          key: 'trust_stats',
          value: {
            experience_value:
              f.elements.trust_experience_value.value.trim() ||
              fallback.settings.trust_stats.experience_value,
            experience_label:
              f.elements.trust_experience_label.value.trim() ||
              fallback.settings.trust_stats.experience_label,
            projects_value:
              f.elements.trust_projects_value.value.trim() || fallback.settings.trust_stats.projects_value,
            projects_label:
              f.elements.trust_projects_label.value.trim() || fallback.settings.trust_stats.projects_label,
            campaigns_value:
              f.elements.trust_campaigns_value.value.trim() || fallback.settings.trust_stats.campaigns_value,
            campaigns_label:
              f.elements.trust_campaigns_label.value.trim() || fallback.settings.trust_stats.campaigns_label,
            system_value:
              f.elements.trust_system_value.value.trim() || fallback.settings.trust_stats.system_value,
            system_label:
              f.elements.trust_system_label.value.trim() || fallback.settings.trust_stats.system_label,
          },
        },
        {
          key: 'brand',
          value: {
            contact_email: f.elements.contact_email.value.trim(),
            contact_phone: f.elements.contact_phone.value.trim() || fallback.settings.brand.contact_phone,
            logo_url: logo,
            socials: Object.fromEntries(
              SOCIALS.map(([key]) => [key, f.elements[`social_${key}`]?.value.trim() || '']),
            ),
          },
        },
        {
          key: 'seo',
          value: {
            title: normalizeSiteTitle(f.elements.seo_title.value),
            description: f.elements.seo_description.value.trim(),
          },
        },
      ];
      for (const { key, value } of rows) if (key !== 'brand') value.en = readEnglish(f, key);
      await restUpsert('site_settings', rows, 'key');
      f.elements.brand_logo_file.value = '';
      setStatus(status, 'Ayarlar yeniləndi.', 'success');
      await loadAdminData();
    } catch (err) {
      setStatus(status, err.message, 'error');
    }
  }

  const translatable = {
    title: 'Başlıq',
    name: 'Ad',
    description: 'Təsvir',
    summary: 'Xülasə',
    content: 'Mətn',
    eyebrow: 'Üst yazı',
    seo_title: 'SEO başlığı',
    seo_description: 'SEO təsviri',
    body: 'Haqqımızda',
    mission: 'Missiya',
    vision: 'Vizyon',
    experience_label: 'Təcrübə',
    projects_label: 'Layihələr',
    campaigns_label: 'Kampaniyalar',
    system_label: 'Sistem',
  };
  function addEnglish(form, row, settings) {
    $('.en-fields', form)?.remove();
    const box = document.createElement('details');
    box.className = 'full en-fields';
    box.innerHTML = '<summary>İngiliscə mətnlər · EN</summary>';
    for (const [group, source] of Object.entries(settings || { '': row || {} })) {
      if (group === 'brand') continue;
      for (const [field, label] of Object.entries(translatable)) {
        const prefix = group ? (group === 'trust_stats' ? 'trust' : group) + '_' : '';
        if (!form.elements[prefix + field] || (group && field.startsWith('seo_'))) continue;
        const control = document.createElement('label');
        control.textContent = (group ? group + ' · ' : '') + label;
        const area = document.createElement('textarea');
        area.rows = 2;
        area.name = 'en_' + prefix + field;
        area.dataset.key = field;
        area.dataset.group = group;
        area.value = source?.en?.[field] || '';
        control.append(area);
        box.append(control);
      }
    }
    if (form.elements.items) {
      const label = document.createElement('label');
      label.textContent = 'Kartlar · Hər sətirdə ingiliscə başlıq | mətn';
      const area = document.createElement('textarea');
      area.rows = 5;
      area.name = 'en_cards';
      area.dataset.group = '';
      area.dataset.key = 'cards';
      area.value = row?.en?.cards || '';
      label.append(area);
      box.append(label);
    }
    const before = $('.actions,.settings-actions', form) || $('button[type=submit]', form);
    if (before) before.before(box);
    else form.append(box);
  }
  function readEnglish(form, group = '') {
    return Object.fromEntries(
      $$('.en-fields textarea', form)
        .filter((x) => x.dataset.group === group && x.value.trim())
        .map((x) => [x.dataset.key, x.value.trim()]),
    );
  }
  function addClear(form) {
    const input = form.elements.media_url || form.elements.logo_url || form.elements.brand_logo_url;
    if (!input || input.dataset.clearable) return;
    input.dataset.clearable = '1';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'admin-secondary media-clear';
    button.textContent = 'Medianı təmizlə';
    input.closest('label').after(button);
    button.onclick = () => {
      input.value = '';
      const file = $('input[type=file]', form);
      if (file) file.value = '';
      input.dispatchEvent(new Event('input'));
    };
  }
  let modalReturn;
  function openModal() {
    modalReturn = document.activeElement;
    const modal = $('#adminModal'),
      form = $('form', modal);
    if (form) {
      const current = [...state.projects, ...state.sections, ...state.products, ...state.partners].find(
        (x) => x.id === form.elements.id.value,
      );
      addEnglish(form, current);
      addClear(form);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (form.dataset.busy) return;
        form.dataset.busy = '1';
        const submit = $('[type=submit]', form);
        submit.disabled = true;
        try {
          await {
            projectForm: saveProject,
            sectionForm: saveSection,
            productForm: saveProduct,
            partnerForm: savePartner,
          }[form.getAttribute('id')](e);
        } finally {
          delete form.dataset.busy;
          submit.disabled = false;
        }
      });
    }
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    $('.modal-card', modal).scrollTop = 0;
    $('.modal-close', modal).focus({ preventScroll: true });
  }

  function closeModal() {
    const m = $('#adminModal');
    if (!m || m.hidden) return;
    m.hidden = true;
    $('#modalContent').innerHTML = '';
    document.body.style.overflow = '';
    modalReturn?.focus();
  }
  function bindModalClose() {
    $$('[data-close-modal]', $('#adminModal')).forEach((b) => (b.onclick = closeModal));
  }
  function bindAdmin() {
    if (state.adminBound) return;
    state.adminBound = true;
    const sidebar = $('#adminSidebar'),
      toggle = $('#sidebarToggle'),
      close = $('#sidebarClose'),
      subtitles = {
        overviewPanel: 'Saytın ümumi vəziyyəti və sürətli əməliyyatlar',
        servicesPanel: 'Xidmət kateqoriyalarını və mega menyunu idarə edin',
        sectionsPanel: 'Hər kliklənən xidmət səhifəsinin məzmununu idarə edin',
        platformsPanel: 'Global Reklam ekosistemindəki platformaları idarə edin',
        productsPanel: 'Məhsul kartlarını, loqoları və keçidləri idarə edin',
        partnersPanel: 'Tərəfdaş loqolarını və bağlantılarını idarə edin',
        contentPanel: 'Sayt bölmələrini və bütün media materiallarını idarə edin',
        inboxPanel: 'Saytdan gələn müştəri müraciətlərini izləyin',
        settingsPanel: 'Hero, şirkət məlumatları, loqo və SEO ayarları',
      };
    toggle?.addEventListener('click', () => sidebar?.classList.add('open'));
    close?.addEventListener('click', () => sidebar?.classList.remove('open'));
    $('#loginForm').addEventListener('submit', login);
    $('#logoutBtn').addEventListener('click', logout);
    $$('.admin-nav').forEach((b) =>
      b.addEventListener('click', () => {
        $$('.admin-nav').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        $$('.admin-panel').forEach((x) => x.classList.remove('active'));
        $(`#${b.dataset.panel}`).classList.add('active');
        $('#adminTitle').textContent = b.querySelector('em')?.textContent || b.textContent.trim();
        const sub = $('#adminSubtitle');
        if (sub) sub.textContent = subtitles[b.dataset.panel] || '';
        if (b.dataset.panel === 'inboxPanel') loadAdminData();
        sidebar?.classList.remove('open');
      }),
    );
    $('#newServiceSectionBtn').addEventListener('click', () => openSectionModal('', 'service'));
    $('#newServiceBtn').addEventListener('click', () =>
      openProjectModal(
        '',
        $('#adminServiceSections .is-selected')?.dataset.serviceSection || allServiceSections()[0]?.id || '',
        'service',
      ),
    );
    $('#newSectionContentBtn')?.addEventListener('click', () =>
      openProjectModal('', allServiceSections()[0]?.id || '', 'section-content'),
    );
    $('#newPlatformBtn').addEventListener('click', () =>
      openProjectModal('', platformSection()?.id || '', 'platform'),
    );
    $('#newProductBtn').addEventListener('click', () => openProductModal());
    $('#newPartnerBtn').addEventListener('click', () => openPartnerModal());
    $('#newContentSectionBtn').addEventListener('click', () => openSectionModal('', 'content'));
    $('#newContentBtn').addEventListener('click', () =>
      openProjectModal(
        '',
        $('#adminContentSections .is-selected')?.dataset.contentSection || contentSections()[0]?.id || '',
        'content',
      ),
    );
    $('#settingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = $('button[type=submit]', e.currentTarget);
      if (button.disabled) return;
      button.disabled = true;
      try {
        await saveSettings(e);
      } finally {
        button.disabled = false;
      }
    });
    const settingsForm = $('#settingsForm');
    settingsForm?.elements.brand_logo_url?.addEventListener('input', (e) =>
      renderAdminLogoPreview(e.target.value),
    );
    settingsForm?.elements.brand_logo_file?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => renderAdminLogoPreview(String(reader.result || ''));
      reader.readAsDataURL(file);
    });
    $$('[data-quick]').forEach((b) =>
      b.addEventListener('click', () =>
        ({
          service: () =>
            openProjectModal(
              '',
              $('#adminServiceSections .is-selected')?.dataset.serviceSection ||
                allServiceSections()[0]?.id ||
                '',
              'service',
            ),
          product: () => openProductModal(),
          partner: () => openPartnerModal(),
          section: () => openSectionModal('', 'content'),
          content: () =>
            openProjectModal(
              '',
              $('#adminContentSections .is-selected')?.dataset.contentSection ||
                contentSections()[0]?.id ||
                '',
              'content',
            ),
        })[b.dataset.quick]?.(),
      ),
    );
  }

  window.addEventListener('pageshow', (event) => {
    if (event.persisted && isAdminRoute()) location.reload();
  });
  document.addEventListener('keydown', (e) => {
    const dialog = $(
      '#adminModal:not([hidden]),#searchPanel.is-open,#mobileMenu.is-open,.admin-sidebar.open',
    );
    if (!dialog) return;
    if (e.key === 'Escape') {
      closeModal();
      closeSearch();
      closeMobile();
      $('#adminSidebar')?.classList.remove('open');
      return;
    }
    if (e.key !== 'Tab') return;
    const nodes = $$(
      'a[href],button:not(:disabled),input:not(:disabled),textarea,select,summary,[tabindex="0"]',
      dialog,
    ).filter(
      (x) =>
        x.getClientRects().length &&
        !x.closest(
          '.mobile-services-root:not(.is-expanded) .mobile-services-body,.mobile-service:not(.is-expanded) .mobile-service-body',
        ),
    );
    if (!nodes.length) return;
    const i = nodes.indexOf(document.activeElement);
    if (i === -1 || (e.shiftKey && i === 0) || (!e.shiftKey && i === nodes.length - 1)) {
      e.preventDefault();
      nodes[e.shiftKey ? nodes.length - 1 : 0].focus();
    }
  });
  if (location.hash.startsWith('#/admin')) location.replace('/admin');
  else route();
})();
