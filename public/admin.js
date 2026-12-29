(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  let searchInput;
  let searchHint;
  let selectedService = '';
  let selectedContent = '';

  function injectCommandSearch() {
    const topbar = $('.admin-topbar');
    if (!topbar || $('.admin-command-search', topbar)) return;

    const search = document.createElement('label');
    search.className = 'admin-command-search';
    search.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="m16 16 4 4"></path></svg>
      <input id="adminGlobalSearch" type="search" autocomplete="off" placeholder="Aktiv səhifədə axtar…" aria-label="Admin paneldə axtarış">
      <kbd id="adminSearchHint">⌘ K</kbd>`;

    const actions = $('.admin-top-actions', topbar);
    topbar.insertBefore(search, actions || null);
    searchInput = $('#adminGlobalSearch');
    searchHint = $('#adminSearchHint');
    searchInput.addEventListener('input', runPanelSearch);
  }

  function activePanel() {
    return $('.admin-panel.active');
  }

  function searchableNodes(panel) {
    if (!panel) return [];
    return $$(
      [
        '.admin-master-card',
        '.admin-list-item:not(.admin-master-card)',
        '.admin-entity-card',
        '.section-manager-card',
        '.inbox-item',
      ].join(','),
      panel,
    );
  }

  function runPanelSearch() {
    const panel = activePanel();
    if (!panel || !searchInput) return;
    const query = searchInput.value.trim().toLocaleLowerCase('az');
    let visible = 0;

    const nodes = searchableNodes(panel);
    $('#adminContentSections')?.classList.toggle('is-searching', !!query);
    if (!query) {
      clearPanelSearch();
      return;
    }
    for (const group of $$('[data-service-group]', panel)) group.dataset.active = 'true';
    for (const item of $$('[data-content-item]', panel)) item.hidden = false;
    for (const item of $$('.premium-selection-empty', panel)) item.remove();

    nodes.forEach((node) => {
      const match = !query || node.textContent.toLocaleLowerCase('az').includes(query);
      node.classList.toggle('admin-search-hidden', !match);
      if (match) visible += 1;
    });

    for (const group of $$('[data-service-group]', panel)) {
      if (!group.querySelector('.service-content-row:not(.admin-search-hidden)'))
        group.removeAttribute('data-active');
    }
    if (searchHint) searchHint.textContent = query ? `${visible}` : '⌘ K';
    let empty = $('.admin-filter-empty', panel);
    if (query && visible === 0) {
      if (!empty) {
        empty = document.createElement('div');
        empty.className = 'admin-filter-empty';
        empty.textContent = 'Bu axtarışa uyğun nəticə tapılmadı.';
        panel.appendChild(empty);
      }
    } else {
      empty?.remove();
    }
  }

  function clearPanelSearch() {
    $('#adminContentSections')?.classList.remove('is-searching');
    if (!searchInput) return;
    searchInput.value = '';
    if (searchHint) searchHint.textContent = '⌘ K';
    $$('.admin-search-hidden').forEach((node) => node.classList.remove('admin-search-hidden'));
    $$('.admin-filter-empty').forEach((node) => node.remove());
    activateService(selectedService);
    activateContent(selectedContent);
  }

  function activateService(id, focus = false) {
    const cards = $$('#adminServiceSections [data-service-section]');
    const groups = $$('#adminServices [data-service-group]');
    if (!cards.length || !groups.length) return;

    if (!id || !cards.some((card) => card.dataset.serviceSection === id)) {
      id = cards[0].dataset.serviceSection;
    }
    selectedService = id;

    cards.forEach((card) => {
      const active = card.dataset.serviceSection === id;
      card.classList.toggle('is-selected', active);
      card.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    groups.forEach((group) => {
      if (group.dataset.serviceGroup === id) group.setAttribute('data-active', 'true');
      else group.removeAttribute('data-active');
    });

    if (focus && window.innerWidth < 1120) {
      $('#adminServices')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function bindServiceMasterDetail() {
    const cards = $$('#adminServiceSections [data-service-section]');
    if (!cards.length) return;
    cards.forEach((card) => {
      if (card.dataset.masterBound) return;
      card.dataset.masterBound = '1';
      const choose = (event) => {
        if (event.target.closest('button,a')) return;
        if (searchInput?.value) clearPanelSearch();
        activateService(card.dataset.serviceSection, true);
      };
      card.addEventListener('click', choose);
      card.addEventListener('keydown', (event) => {
        if (event.target === card && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          activateService(card.dataset.serviceSection, true);
        }
      });
    });
    activateService(selectedService || cards[0].dataset.serviceSection);
  }

  function activateContent(id) {
    const cards = $$('#adminContentSections [data-content-section]');
    const items = $$('#adminContentItems [data-content-item]');
    if (!cards.length) return;
    if (!id || !cards.some((card) => card.dataset.contentSection === id))
      id = cards[0].dataset.contentSection;
    selectedContent = id;
    const select = $('#collectionSelect');
    if (select) select.value = id;

    cards.forEach((card) => {
      const active = card.dataset.contentSection === id;
      card.classList.toggle('is-selected', active);
      card.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    items.forEach((item) => (item.hidden = item.dataset.contentItem !== id));

    let empty = $('#adminContentItems .premium-selection-empty');
    const hasVisible = items.some((item) => !item.hidden);
    if (!hasVisible) {
      if (!empty) {
        empty = document.createElement('div');
        empty.className = 'project-empty premium-empty premium-selection-empty';
        empty.textContent = 'Bu kolleksiyada hələ material yoxdur.';
        $('#adminContentItems')?.appendChild(empty);
      }
    } else {
      empty?.remove();
    }
  }

  document.addEventListener('admin:collection', (event) => {
    clearPanelSearch();
    activateContent(event.detail);
    const card = $('#adminContentSections .is-selected');
    if (card && innerWidth > 1120) card.scrollIntoView({ block: 'nearest' });
  });
  function bindContentMasterDetail() {
    const cards = $$('#adminContentSections [data-content-section]');
    if (!cards.length) return;
    cards.forEach((card) => {
      if (card.dataset.masterBound) return;
      card.dataset.masterBound = '1';
      const choose = (event) => {
        if (event.target.closest('button,a')) return;
        if (searchInput?.value) clearPanelSearch();
        activateContent(card.dataset.contentSection);
      };
      card.addEventListener('click', choose);
      card.addEventListener('keydown', (event) => {
        if (event.target === card && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          activateContent(card.dataset.contentSection);
        }
      });
    });
    activateContent(selectedContent || cards[0].dataset.contentSection);
  }

  function bindPanelTransitions() {
    $$('.admin-nav').forEach((button) => {
      if (button.dataset.premiumBound) return;
      button.dataset.premiumBound = '1';
      button.addEventListener('click', () => {
        clearPanelSearch();
        requestAnimationFrame(() => {
          const panel = activePanel();
          if (!panel) return;
          panel.scrollIntoView({ block: 'start' });
          if (!matchMedia('(prefers-reduced-motion:reduce)').matches)
            panel.animate(
              [
                { opacity: 0, transform: 'translateY(16px) scale(.992)' },
                { opacity: 1, transform: 'translateY(0) scale(1)' },
              ],
              { duration: 500, easing: 'cubic-bezier(.16,1,.3,1)' },
            );
          if (button.dataset.panel === 'servicesPanel') bindServiceMasterDetail();
          if (button.dataset.panel === 'contentPanel') bindContentMasterDetail();
        });
      });
    });
  }

  function bindCardTilt() {
    if (!matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)').matches)
      return;
    $$('.premium-entity-card').forEach((card) => {
      if (card.dataset.tiltBound) return;
      card.dataset.tiltBound = '1';
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-y * 3.5).toFixed(2)}deg) rotateY(${(x * 4.5).toFixed(2)}deg) translateY(-7px)`;
      });
      card.addEventListener('pointerleave', () => (card.style.transform = ''));
    });
  }

  function enhanceAdmin() {
    injectCommandSearch();
    bindPanelTransitions();
    bindServiceMasterDetail();
    bindContentMasterDetail();
    bindCardTilt();
    if (searchInput?.value) runPanelSearch();
  }

  document.addEventListener('keydown', (event) => {
    if (
      (event.metaKey || event.ctrlKey) &&
      event.key.toLowerCase() === 'k' &&
      document.body.classList.contains('admin-mode')
    ) {
      event.preventDefault();
      injectCommandSearch();
      searchInput?.focus();
      searchInput?.select();
    }
    if (event.key === 'Escape' && document.activeElement === searchInput) {
      clearPanelSearch();
      searchInput.blur();
    }
  });

  let enhanceFrame = 0;
  const scheduleEnhance = () => {
    cancelAnimationFrame(enhanceFrame);
    enhanceFrame = requestAnimationFrame(enhanceAdmin);
  };

  document.addEventListener('admin:rendered', scheduleEnhance);
  document.addEventListener('admin:panel-changed', scheduleEnhance);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleEnhance, { once: true });
  } else {
    scheduleEnhance();
  }
})();
