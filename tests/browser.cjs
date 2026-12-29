// Playwright is a development tool. All writes are made in an isolated database.
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const playwright = require('playwright');
async function run(engine) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'globalreklam-browser-'));
  const root = path.join(__dirname, '..'),
    email = 'review@example.test',
    password = randomUUID();
  const seed = JSON.parse(fs.readFileSync(path.join(root, 'data/cms-db.json')));
  seed.contact_submissions = [];
  const heroText = 'Yeni CMS mətni </script> & test';
  seed.site_settings.find((row) => row.key === 'hero').value.description = heroText;
  fs.writeFileSync(path.join(dir, 'seed.json'), JSON.stringify(seed));
  const server = spawn(process.execPath, ['backend.js'], {
    cwd: root,
    env: {
      PATH: process.env.PATH,
      PORT: '0',
      ADMIN_EMAIL: email,
      ADMIN_PASSWORD: password,
      DATA_DIR: dir,
      UPLOAD_DIR: path.join(dir, 'uploads'),
      CMS_SEED: path.join(dir, 'seed.json'),
    },
  });
  let browser;
  try {
    server.stderr.pipe(process.stderr);
    const [msg] = await Promise.race([
      once(server.stdout, 'data'),
      once(server, 'exit').then(() => {
        throw Error('startup failed');
      }),
    ]);
    const origin = msg.toString().match(/http:\S+/)[0];
    if (engine === 'chromium') {
      const urls = [
        ...(await (await fetch(origin + '/sitemap.xml')).text()).matchAll(/<loc>([^<]+)<\/loc>/g),
      ].map((m) => m[1]);
      assert.equal(new Set(urls).size, urls.length);
      for (const url of urls) {
        const { pathname, search } = new URL(url);
        const res = await fetch(origin + pathname + search, { redirect: 'manual' });
        assert.equal(res.status, 200, url);
        const html = await res.text();
        assert.ok(html.includes('rel="canonical" href="' + url + '"'), url);
        assert.ok(html.includes('property="og:url" content="' + url + '"'), url);
      }
      console.log('Valid canonical and Open Graph URLs:', urls.length);
    }
    browser = await playwright[engine].launch();
    const p = await browser.newPage({ baseURL: origin, viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    const snap = () => p.evaluate(async () => await (await fetch('/api/admin/snapshot')).json());
    const shot = async (name) => {
      if (process.env.QA_SHOTS)
        await p.screenshot({ path: path.join(process.env.QA_SHOTS, engine + '-' + name + '.jpg') });
    };
    const open = async (url) => {
      await p.goto(url);
      await p.waitForSelector('body.ready');
      await p.waitForTimeout(300);
    };
    const panel = async (name) => {
      await p.click('[data-panel="' + name + 'Panel"]');
      await p.waitForTimeout(400);
    };
    const save = async () => {
      await p.click('#adminModal [type=submit]');
      await p.waitForFunction(
        () => document.querySelector('#adminModal').hidden || document.querySelector('#modalStatus.error'),
      );
      assert.ok(
        !(await p.isVisible('#adminModal')),
        (await p.locator('#modalStatus').count()) ? await p.innerText('#modalStatus') : 'save failed',
      );
      await p.waitForSelector('body:not(.admin-data-loading)');
    };
    // Hold the renderer back to check what a slow first paint can expose.
    let resume;
    const pending = new Promise((resolve) => { resume = resolve; });
    await p.route('**/main.js*', async (route) => {
      await pending;
      await route.continue();
    }, { times: 1 });
    await p.route('**/api/public/snapshot', (route) => route.abort());
    await p.goto('/', { waitUntil: 'commit' });
    await p.waitForSelector('#publicSnapshot', { state: 'attached' });
    await p.waitForFunction(() => [...document.styleSheets].some((s) => s.href?.includes('/site.css')));
    assert.equal(await p.isVisible('#heroDescription'), false);
    resume();
    await p.waitForSelector('body.ready');
    assert.equal(await p.innerText('#heroDescription'), heroText);
    await p.reload();
    await p.waitForSelector('body.ready');
    assert.equal(await p.innerText('#heroDescription'), heroText);
    await p.unroute('**/api/public/snapshot');
    await open('/?utm_source=sample&utm_campaign=summer');
    await p.setViewportSize({ width: 1920, height: 1080 });
    const explore = await p.locator('.explore-link').boundingBox();
    assert.ok(explore.y + explore.height <= 1080);
    assert.equal(await p.getAttribute('.explore-link', 'href'), '/#about');
    assert.equal(await p.locator('.trust-grid article>span').count(), 0);
    assert.equal(await p.locator('#trust .experience-icon use').count(), 4);
    assert.equal(await p.locator('#paketler .package-copy .ui-icon').count(), 3);
    assert.equal(await p.locator('.blog-categories .topic-icon').count(), 6);
    assert.doesNotMatch(await p.innerText('#publicApp'), / [—–] /);
    assert.equal(await p.innerText('.footer-credit'), 'CRAFTED BY RVNGZD®');
    const checkLabels = async () => {
      const labels = await p.locator(
        '.section-kicker,.service-index,.number,.label-number,.mega-category>span,.platform-label',
      ).allTextContents();
      for (const label of labels) assert.doesNotMatch(label, /\b0\d|\s\/\s/);
    };
    await checkLabels();
    for (const width of [320, 390, 768, 1024, 1100, 1211, 1280, 1440]) {
      await p.setViewportSize({ width, height: width < 500 ? 844 : 900 });
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
      assert.ok(
        await p.evaluate(() => {
          const a = document.querySelector('.desktop-nav a:last-child');
          return (
            !a.offsetWidth || a.getBoundingClientRect().right <= searchToggle.getBoundingClientRect().left
          );
        }),
        String(width),
      );
      if ([320, 1100, 1440].includes(width)) await shot('home' + width);
    }
    await p.click('.hero-actions .primary-btn');
    assert.equal(await p.inputValue('#formSource'), 'sample');
    assert.equal(await p.inputValue('#formCampaign'), 'summer');
    const fill = async () => {
      await p.fill('#contactForm [name=name]', 'Test Lead');
      await p.fill('#contactForm [name=email]', email);
      await p.fill('#contactForm textarea', 'Example inquiry only');
      await p.click('#contactForm button');
    };
    await fill();
    await p.waitForSelector('#formStatus.success');
    await p.route(origin + '/api/contact', (r) =>
      r.fulfill({ status: 200, contentType: 'text/html', body: '<html>Site</html>' }),
    );
    await fill();
    await p.waitForSelector('#formStatus.error');
    await p.unroute(origin + '/api/contact');
    await open('/paketler/');
    await p.waitForTimeout(900);
    assert.equal(await p.locator('#routePage .dynamic-card.visible').count(), 3);
    assert.equal(await p.locator('#routePage .package-body .dynamic-link').count(), 3);
    await shot('packages');
    await open('/xidmetler/strategiya/');
    await p.waitForTimeout(900);
    assert.equal(await p.locator('#routePage .service-card.visible').count(), 3);
    await p.click('#searchToggle');
    await p.fill('#siteSearchInput', 'SEO');
    await p.keyboard.press('Enter');
    await p.waitForURL(origin + '/seo-ve-reqemsal-movcudluq/');
    assert.equal(await p.locator('#routePage .service-points a').count(), 0);
    await p.selectOption('#languageSelect', 'en');
    await checkLabels();
    assert.doesNotMatch(await p.locator('#serviceSections').textContent(), /[əƏ]/);
    assert.match(p.url(), /lang=en/);
    assert.equal(await p.locator('#routePage h1').innerText(), 'SEO and Digital Presence');
    assert.equal(await p.locator('meta[property="og:title"]').getAttribute('content'), await p.title());
    await p.setViewportSize({ width: 390, height: 844 });
    await shot('english');
    await p.click('#menuToggle');
    await p.waitForTimeout(300);
    await p.keyboard.press('Shift+Tab');
    assert.ok(await p.evaluate(() => !!document.activeElement.closest('#mobileMenu')));
    await p.keyboard.press('Escape');
    await open('/?lang=az');
    await p.click('.explore-link');
    await p.waitForFunction(
      () => location.hash === '#about' && document.querySelector('#about').getBoundingClientRect().top < 120,
    );
    await p.click('.faq-list details:nth-child(2) summary');
    await p.waitForSelector('.faq-list details:nth-child(2)[open] .faq-answer');
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.goto('/admin');
    await p.fill('[name=username]', email);
    await p.fill('[name=password]', password);
    await p.click('#loginForm button');
    await p.waitForSelector('#adminProducts article', { state: 'attached' });
    await p.reload();
    await p.waitForSelector('#adminProducts article', { state: 'attached' });
    await p.waitForTimeout(900);
    assert.equal(await p.innerText('#statProjects'), '35');
    assert.equal(await p.innerText('#statProducts'), '5');
    await panel('settings');
    assert.ok(await p.evaluate(() => settingsForm.checkValidity()));
    await p.fill('[name=hero_title]', 'Test title');
    await p.fill('[name=contact_phone]', '+994 50 000 0000');
    const networks = ['instagram','facebook','linkedin','tiktok','x','whatsapp','telegram','pinterest','youtube'];
    for (const network of networks)
      await p.fill('[name=social_' + network + ']', 'https://example.test/' + network);
    await p.setInputFiles('[name=brand_logo_file]', path.join(root, 'public/assets/tvshop.webp'));
    await p.click('#settingsForm [type=submit]');
    await p.waitForSelector('#settingsStatus.success');
    assert.equal((await snap()).settings.find((s) => s.key === 'hero').value.title, 'Test title');
    const brand = (await snap()).settings.find((x) => x.key === 'brand').value;
    assert.equal(brand.contact_phone, '+994 50 000 0000');
    assert.match(brand.logo_url, /^\/uploads\//);
    await panel('partners');
    await p.locator('#partnersPanel [data-edit]').first().click();
    await p.fill('#partnerForm [name=name]', 'Partner name');
    await save();
    assert.equal((await snap()).partners[0].name, 'Partner name');
    await panel('services');
    await p.fill('#adminGlobalSearch', 'SEO və Rəqəmsal Mövcudluq');
    assert.equal(await p.locator('.service-content-row:visible').count(), 1);
    await p.fill('#adminGlobalSearch', '');
    await p.click('#newServiceSectionBtn');
    await p.fill('#sectionForm [name=title]', 'Test Service');
    await save();
    const category = p.locator('#adminServiceSections article').filter({ hasText: 'Test Service' });
    for (const show of [false, true]) {
      await category.locator('[data-edit]').click();
      await p.setChecked('#sectionForm [name=is_published]', show);
      await save();
      assert.equal((await p.request.get(origin + '/xidmetler/test-service/')).status(), show ? 200 : 404);
    }
    await panel('content');
    await p.click('[data-content-section="mag"]');
    await p.click('#newContentBtn');
    assert.equal(await p.inputValue('#projectForm [name=section_id]'), 'mag');
    await p.keyboard.press('Escape');
    assert.ok(!(await p.isVisible('#adminModal')));
    await p.click('[data-content-section="mag"] [data-edit]');
    assert.equal(await p.inputValue('#sectionForm [name=section_type]'), 'pdf');
    await save();
    await p.selectOption('#collectionSelect', 'page-blog-seo');
    await p.click('[data-content-section="page-blog-seo"] [data-edit]');
    await p.click('#sectionForm .en-fields summary');
    await p.fill('#sectionForm [name=en_title]', 'SEO Articles');
    await save();
    await p.click('[data-content-section="page-blog-seo"]');
    await p.click('#newContentBtn');
    await p.fill('#projectForm [name=title]', 'Example Article');
    await p.fill('#projectForm [name=content]', 'Full text');
    await p.selectOption('#projectForm [name=media_type]', 'image');
    await p.setInputFiles('#projectForm [name=media_file]', path.join(root, 'public/assets/tvshop.webp'));
    await save();
    const article = (await snap()).projects.find((x) => x.slug === 'example-article');
    assert.match(article.media_url, /^\/uploads/);
    await p.click('#adminContentItems [data-id="' + article.id + '"][data-edit]');
    await p.fill('#projectForm [name=summary]', 'Updated');
    await save();
    await p.click('#adminContentItems [data-id="' + article.id + '"][data-edit]');
    await p.click('#projectForm .media-clear');
    await save();
    assert.equal((await snap()).projects.find((x) => x.id === article.id).media_url, null);
    await panel('inbox');
    await p.waitForSelector('[data-read]');
    assert.match(await p.innerText('#adminInbox'), /summer/);
    await p.click('[data-read]');
    await p.waitForSelector('[data-read]', { state: 'detached' });
    await panel('services');
    await p.setViewportSize({ width: 320, height: 720 });
    await p.waitForTimeout(400);
    await shot('cms-mobile');
    await p
      .locator('#adminServiceSections article')
      .first()
      .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await shot('cms-controls');
    await p.locator('#adminServiceSections [data-edit]').first().click();
    await p.waitForTimeout(500);
    assert.ok(await p.evaluate(() => document.querySelector('.modal-card').scrollTop === 0));
    await shot('cms-edit');
    await p.keyboard.press('Escape');
    assert.ok(
      await p
        .locator('#adminServiceSections [data-delete]')
        .first()
        .evaluate((el) => el.getBoundingClientRect().right <= innerWidth),
    );
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.click('#logoutBtn');
    await p.waitForSelector('#adminLogin:visible');
    assert.equal(await p.inputValue('[name=password]'), '');
    assert.equal((await p.request.get(origin + '/api/admin/snapshot')).status(), 401);
    await open('/blog/seo/?lang=en');
    assert.equal(await p.innerText('#routePage h1'), 'SEO Articles');
    assert.equal(await p.locator('#routePage .dynamic-card').count(), 1);
    assert.equal(await p.getAttribute('.brand img', 'src'), brand.logo_url);
    for (const selector of ['.header-phone', '.mobile-phone', '.quick-phone', '.contact-phone', '.footer-links [data-contact-phone]']) {
      const link = p.locator(selector);
      assert.match(await link.textContent(), /\+994 50 000 00 00/);
      assert.equal(await link.getAttribute('href'), 'tel:+994500000000');
    }
    await p.locator('#footerSocials').scrollIntoViewIfNeeded();
    assert.equal(await p.locator('#footerSocials a').count(), networks.length);
    for (const network of networks) {
      const logo = p.locator('#footerSocials a[href="https://example.test/' + network + '"] svg');
      assert.equal(await logo.locator('use').getAttribute('href'), '/icons.svg#social-' + network);
      assert.ok(await logo.evaluate((el) => el.getBBox().width > 0 && getComputedStyle(el).fill === 'rgb(255, 255, 255)'));
    }
    await shot('socials');
    assert.deepEqual(errors, []);
    console.log(engine, 'passed');
  } finally {
    await browser?.close();
    if (server.exitCode === null) {
      server.kill();
      await once(server, 'exit');
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
Promise.all((process.argv.slice(2).length ? process.argv.slice(2) : ['chromium', 'webkit']).map(run)).catch(
  (e) => {
    console.error(e);
    process.exitCode = 1;
  },
);
