(() => {
  'use strict';
  const products = [...(window.PASSO_LEVE_PRODUCTS || [])];
  const $ = (selector) => document.querySelector(selector);
  const grid = $('#product-grid');
  const filters = Array.from(document.querySelectorAll('.filter'));
  const asset = (filename) => `./assets/${filename}`;
  const escapeText = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const money = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  const state = { category: 'Todos', term: '', price: 'all', onlyFavorites: false, favorites: new Set(), cart: [] };

  function loadPersisted() {
    try {
      const raw = localStorage.getItem('passo-leve-v1');
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (Array.isArray(saved.favorites)) state.favorites = new Set(saved.favorites.filter(Number.isSafeInteger));
      if (Array.isArray(saved.cart)) state.cart = saved.cart.filter(Number.isSafeInteger).slice(0, 99);
    } catch { /* armazenamento indisponível: mantém sessão em memória */ }
  }
  function persist() {
    try {
      localStorage.setItem('passo-leve-v1', JSON.stringify({ favorites: [...state.favorites], cart: state.cart }));
    } catch { /* modo privado ou file:// restrito: ignora */ }
  }
  let toastTimer;
  let lastFocusedElement;

  function getFiltered() {
    return products.filter((product) => {
      const matchesCategory = window.PASSO_LEVE_MATCHES_CATEGORY
        ? window.PASSO_LEVE_MATCHES_CATEGORY(product, state.category)
        : (state.category === 'Todos' || [product.category, product.group].includes(state.category));
      const matchesText = `${product.title} ${product.category} ${product.group}`.toLocaleLowerCase('pt-BR').includes(state.term.toLocaleLowerCase('pt-BR'));
      const matchesPrice = state.price === 'all' ? true
        : state.price === 'upto60' ? product.price <= 60
        : state.price === 'upto90' ? product.price <= 90
        : state.price === 'above90' ? product.price > 90
        : true;
      return matchesCategory && matchesText && matchesPrice && (!state.onlyFavorites || state.favorites.has(product.id));
    });
  }

  function iconHeart() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 5.8a5.1 5.1 0 0 0-7.2 0L12 7.1l-1.3-1.3a5.1 5.1 0 0 0-7.2 7.2L12 21l8.5-8a5.1 5.1 0 0 0 0-7.2Z"/></svg>';
  }

  function productCard(product) {
    const favorite = state.favorites.has(product.id);
    const name = escapeText(product.title);
    const group = escapeText(product.group);
    const label = escapeText(product.label);
    const visual = `<img src="${escapeText(asset(product.image))}" alt="Ilustração de ${name}" loading="lazy" />`;
    return `<article class="product-card">
      <div class="product-image-wrap tone-${escapeText(product.tone)}">
        ${label ? `<span class="product-badge">${label}</span>` : ''}
        <button type="button" class="product-favorite ${favorite ? 'is-favorite' : ''}" data-favorite="${product.id}" aria-label="${favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}: ${name}" aria-pressed="${favorite}">${iconHeart()}</button>
        ${visual}
        <button type="button" class="product-quick" data-add="${product.id}">Adicionar à sacola +</button>
      </div>
      <div class="product-details"><span class="product-group">${group}</span><h3 class="product-name">${name}</h3><div class="product-price">${money(product.price)} <small>preço ilustrativo</small></div></div>
    </article>`;
  }

  function renderProducts() {
    const shown = getFiltered();
    grid.innerHTML = shown.map(productCard).join('');
    $('#results-count').textContent = `${shown.length} ${shown.length === 1 ? 'produto' : 'produtos'} ilustrativos`;
    const emptyBox = $('#empty-products');
    emptyBox.hidden = shown.length > 0;
    grid.hidden = shown.length === 0;
    const emptyTitle = $('#empty-title');
    const emptyText = $('#empty-text');
    if (shown.length === 0 && emptyTitle && emptyText) {
      if (state.onlyFavorites && state.favorites.size === 0) {
        emptyTitle.textContent = 'Você ainda não favoritou nada.';
        emptyText.textContent = 'Toque no coração de um produto para guardá-lo aqui. Fica salvo neste navegador.';
      } else if (state.term) {
        emptyTitle.textContent = `Nada ilustrativo para “${state.term}”.`;
        emptyText.textContent = 'Experimente outro termo ou veja os oito itens do catálogo.';
      } else {
        emptyTitle.textContent = 'Nenhum resultado por aqui.';
        emptyText.textContent = 'Experimente outro termo ou volte a ver todos os produtos.';
      }
    }
    filters.forEach((button) => {
      const active = button.dataset.filter === state.category && !state.onlyFavorites;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('#price-filters .price-chip').forEach((button) => {
      const active = button.dataset.price === state.price && !state.onlyFavorites;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function syncHashToCollection(replace = true) {
    try {
      if (replace) history.replaceState(null, '', '#colecao');
      else location.hash = '#colecao';
    } catch { /* file:// ou sandbox: ignora */ }
  }

  function setCategory(category) {
    state.category = category;
    state.onlyFavorites = false;
    state.term = '';
    const desktop = $('#search-field');
    const mobile = $('#search-mobile-field');
    if (desktop) desktop.value = '';
    if (mobile) mobile.value = '';
    renderProducts();
    syncHashToCollection(true);
  }

  function showToast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  function updateCounters() {
    $('#cart-count').textContent = String(state.cart.length);
    const count = $('#favorites-count');
    count.textContent = String(state.favorites.size);
    count.classList.toggle('counter-hidden', state.favorites.size === 0);
    persist();
  }

  function addToCart(id) {
    const product = products.find((item) => item.id === id);
    if (!product) return;
    state.cart.push(id);
    updateCounters();
    showToast(`${product.title} adicionado à sacola de teste`);
    if (!$('#side-drawer').hidden) renderDrawer();
  }

  function renderDrawer() {
    const root = $('#drawer-items');
    const total = state.cart.reduce((sum, id) => sum + (products.find((p) => p.id === id)?.price || 0), 0);
    $('#drawer-total').textContent = money(total);
    if (!state.cart.length) {
      root.innerHTML = '<div class="drawer-empty"><div class="drawer-empty-icon">♡</div><b>Sua sacola está vazia.</b>Explore a coleção e teste a experiência de adicionar produtos.</div>';
      return;
    }
    root.innerHTML = state.cart.map((id, index) => {
      const product = products.find((p) => p.id === id);
      if (!product) return '';
      const thumb = `<img src="${escapeText(asset(product.image))}" alt="Ilustração de ${escapeText(product.title)}" loading="lazy" />`;
      return `<div class="drawer-item">${thumb}<div class="drawer-item-details"><b>${escapeText(product.title)}</b><small>Produto de demonstração</small><span>${money(product.price)}</span></div><button type="button" data-remove="${index}" aria-label="Remover ${escapeText(product.title)} da sacola">×</button></div>`;
    }).join('');
  }

  function openDrawer() {
    lastFocusedElement = document.activeElement;
    renderDrawer();
    $('#drawer-overlay').hidden = false;
    $('#side-drawer').hidden = false;
    document.body.classList.add('body-locked');
    $('#close-drawer').focus();
  }
  function closeDrawer() {
    $('#drawer-overlay').hidden = true;
    $('#side-drawer').hidden = true;
    document.body.classList.remove('body-locked');
    lastFocusedElement?.focus();
  }

  function doSearch(value) {
    state.term = String(value || '').trim();
    state.category = 'Todos';
    state.price = 'all';
    state.onlyFavorites = false;
    renderProducts();
    syncHashToCollection(true);
    const target = $('#colecao');
    if (target) target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  const priceFilters = $('#price-filters');
  if (priceFilters) {
    priceFilters.addEventListener('click', (event) => {
      const button = event.target.closest('[data-price]');
      if (!button) return;
      state.price = button.dataset.price || 'all';
      state.onlyFavorites = false;
      renderProducts();
      syncHashToCollection(true);
    });
  }
  const popularBox = $('#popular-searches');
  if (popularBox) {
    popularBox.addEventListener('click', (event) => {
      const button = event.target.closest('[data-search]');
      if (!button) return;
      doSearch(button.dataset.search || '');
    });
  }
  $('#product-filters').addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    setCategory(button.dataset.filter);
  });
  document.querySelectorAll('.category-card').forEach((card) => {
    card.addEventListener('click', () => {
      setCategory(card.dataset.category);
      const target = $('#colecao');
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  });
  // Links do menu usam href="#colecao" nativo: mantém histórico/voltar funcionando.
  // O JS só aplica o filtro; a rolagem é do navegador.
  document.querySelectorAll('[data-category-link]').forEach((link) => {
    link.addEventListener('click', () => {
      state.category = link.dataset.categoryLink || 'Todos';
      state.onlyFavorites = false;
      state.term = '';
      const desktop = $('#search-field');
      const mobile = $('#search-mobile-field');
      if (desktop) desktop.value = '';
      if (mobile) mobile.value = '';
      renderProducts();
      closeMenu();
    });
  });
  grid.addEventListener('click', (event) => {
    const fav = event.target.closest('[data-favorite]');
    const add = event.target.closest('[data-add]');
    if (fav) {
      const id = Number(fav.dataset.favorite);
      if (state.favorites.has(id)) state.favorites.delete(id);
      else state.favorites.add(id);
      updateCounters();
      renderProducts();
    } else if (add) addToCart(Number(add.dataset.add));
  });
  $('#favorites-button').addEventListener('click', () => {
    state.onlyFavorites = !state.onlyFavorites;
    state.category = 'Todos';
    state.price = 'all';
    state.term = '';
    const desktop = $('#search-field');
    const mobile = $('#search-mobile-field');
    if (desktop) desktop.value = '';
    if (mobile) mobile.value = '';
    renderProducts();
    syncHashToCollection(true);
    const target = $('#colecao');
    if (target) target.scrollIntoView({ behavior: 'smooth' });
    showToast(state.onlyFavorites ? 'Exibindo seus favoritos' : 'Exibindo a coleção completa');
  });
  $('#cart-button').addEventListener('click', openDrawer);
  $('#close-drawer').addEventListener('click', closeDrawer);
  $('.drawer-visit').addEventListener('click', closeDrawer);
  $('#drawer-overlay').addEventListener('click', closeDrawer);
  $('#drawer-items').addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove]');
    if (!button) return;
    state.cart.splice(Number(button.dataset.remove), 1);
    renderDrawer();
    updateCounters();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('#side-drawer').hidden) closeDrawer();
    if (event.key === 'Tab' && !$('#side-drawer').hidden) {
      const focusables = [...$('#side-drawer').querySelectorAll('a,button,[tabindex]:not([tabindex="-1"])')].filter(el => !el.disabled);
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  ['#search-desktop','#search-mobile'].forEach((selector) => {
    $(selector).addEventListener('submit', (event) => {
      event.preventDefault();
      const value = $(selector).querySelector('input').value;
      doSearch(value);
    });
  });
  $('#clear-filters').addEventListener('click', () => {
    state.price = 'all';
    setCategory('Todos');
  });
  function closeMenu() {
    $('#mobile-menu').hidden = true;
    $('#mobile-menu-button').setAttribute('aria-expanded', 'false');
    $('#mobile-menu-button').setAttribute('aria-label', 'Abrir menu');
  }
  $('#mobile-menu-button').addEventListener('click', () => {
    const open = $('#mobile-menu').hidden;
    $('#mobile-menu').hidden = !open;
    $('#mobile-menu-button').setAttribute('aria-expanded', String(open));
    $('#mobile-menu-button').setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  });
  $('#mobile-menu').addEventListener('click', (event) => { if (event.target.closest('a')) closeMenu(); });
  grid.addEventListener('error', (event) => {
    // Imagens do hero/categorias têm dono próprio (featured-catalog.js): não interferir.
    if (!(event.target instanceof HTMLImageElement)) return;
    if (event.target.dataset.fallbackSrc) return;
    if (!event.target.dataset.imageFallback) {
      event.target.dataset.imageFallback = 'true';
      event.target.src = asset('tenis-creme.svg');
      event.target.alt = 'Foto indisponível no domínio de origem — ilustração substituta';
    }
  }, true);
  loadPersisted();
  renderProducts();
  updateCounters();
})();

