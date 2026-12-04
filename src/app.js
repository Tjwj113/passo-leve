(() => {
  'use strict';

  /* Coleção ilustrativa: nomes e preços fictícios para o trabalho escolar. */
  const products = [
    { id: 1, type: 'ecobag', name: 'Ecobag Patchwork Raiz', note: 'Retalhos de linho, xadrez e veludo cotelê', price: 59.9, image: 'ecobag-patchwork.webp', badge: 'Peça única', alt: 'Ecobag de patchwork em tons de marrom e bege com coroa bordada, pendurada numa escada de madeira' },
    { id: 2, type: 'ecobag', name: 'Ecobag Essência Cru', note: 'Lona crua reaproveitada', price: 39.9, image: 'ecobag-cru.webp', badge: 'Mais vendida', alt: 'Ecobag de lona cor cru com a coroa Montier estampada em marrom' },
    { id: 3, type: 'camiseta', name: 'Camiseta Coroa Cacau Feminina', note: 'Modelagem feminina · PP ao G4', price: 69.9, image: 'camiseta-coroa-feminina.webp', badge: 'Lote limitado', alt: 'Mulher vestindo camiseta marrom cacau com coroa bordada no peito' },
    { id: 4, type: 'camiseta', name: 'Camiseta Coroa Cacau Unissex', note: 'Modelagem unissex · PP ao G4', price: 69.9, image: 'camiseta-coroa-masculina.webp', badge: 'Lote limitado', alt: 'Homem vestindo camiseta marrom cacau com coroa bordada no peito' },
  ];
  const COMBO_OFF = 0.1;
  const FREE_SHIPPING = 99;
  const $ = (s) => document.querySelector(s);
  const money = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const byId = (id) => products.find((p) => p.id === id);
  let bag = [];
  let toastTimer;
  let lastFocus;

  try {
    const saved = JSON.parse(localStorage.getItem('montier-sacola') || '[]');
    if (Array.isArray(saved)) bag = saved.filter((id) => byId(id)).slice(0, 50);
  } catch { /* sem armazenamento: sacola só nesta visita */ }
  const persist = () => { try { localStorage.setItem('montier-sacola', JSON.stringify(bag)); } catch { /* ignora */ } };

  function renderProducts() {
    $('#product-grid').innerHTML = products.map((p) => `
      <article class="product">
        <div class="product-photo">
          <img src="./assets/${p.image}" alt="${p.alt}" loading="lazy" width="800" height="875" />
          <span class="product-badge">${p.badge}</span>
        </div>
        <div class="product-info">
          <h3>${p.name}</h3>
          <p>${p.note}</p>
          <div class="product-buy">
            <strong>${money(p.price)}</strong>
            <button type="button" class="btn btn-dark btn-small" data-add="${p.id}" aria-label="Adicionar ${p.name} à sacola, ${money(p.price)}">Adicionar</button>
          </div>
        </div>
      </article>`).join('');
  }

  function totals() {
    const sum = bag.reduce((t, id) => t + byId(id).price, 0);
    const hasBag = bag.some((id) => byId(id).type === 'ecobag');
    const hasShirt = bag.some((id) => byId(id).type === 'camiseta');
    const discount = hasBag && hasShirt ? sum * COMBO_OFF : 0;
    return { sum, discount, total: sum - discount, hasBag, hasShirt };
  }

  function renderBag() {
    $('#bag-count').textContent = String(bag.length);
    const root = $('#drawer-items');
    const { discount, total, hasBag, hasShirt } = totals();
    if (!bag.length) {
      root.innerHTML = '<p class="drawer-empty">Sua sacola está vazia. Que tal começar pela ecobag que é peça única?</p>';
    } else {
      root.innerHTML = bag.map((id, i) => {
        const p = byId(id);
        return `<div class="drawer-item"><img src="./assets/${p.image}" alt="" width="64" height="70" /><div><b>${p.name}</b><small>${p.note}</small><span>${money(p.price)}</span></div><button type="button" data-remove="${i}" aria-label="Remover ${p.name} da sacola">×</button></div>`;
      }).join('') + (discount ? `<div class="drawer-combo">Combo Essência aplicado: −${money(discount)}</div>` : '');
    }
    // Sugestão para "sempre querer mais": completa o combo ecobag + camiseta.
    let tip = '';
    if (bag.length && hasBag && !hasShirt) tip = 'Leve uma camiseta junto e ganhe 10% no Combo Essência.';
    else if (bag.length && hasShirt && !hasBag) tip = 'Leve uma ecobag junto e ganhe 10% no Combo Essência.';
    else if (bag.length) tip = `Com esta sacola você tira ${bag.length} ${bag.length === 1 ? 'peça' : 'peças'} de retalho do lixo. ♻`;
    $('#drawer-eco').textContent = tip;
    const ship = $('#drawer-ship');
    if (!bag.length) ship.innerHTML = '';
    else if (total >= FREE_SHIPPING) ship.innerHTML = '<b>Frete grátis garantido!</b><div class="ship-bar"><i style="width:100%"></i></div>';
    else ship.innerHTML = `Faltam <b>${money(FREE_SHIPPING - total)}</b> para o frete grátis.<div class="ship-bar"><i style="width:${Math.round(total / FREE_SHIPPING * 100)}%"></i></div>`;
    $('#drawer-total').textContent = money(total);
    persist();
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function openDrawer() {
    lastFocus = document.activeElement;
    renderBag();
    $('#overlay').hidden = false;
    $('#drawer').hidden = false;
    document.body.classList.add('locked');
    for (const el of document.querySelectorAll('header, main, footer, .skip-link')) el.inert = true;
    $('#drawer-close').focus();
  }
  function closeDrawer() {
    $('#overlay').hidden = true;
    $('#drawer').hidden = true;
    document.body.classList.remove('locked');
    for (const el of document.querySelectorAll('header, main, footer, .skip-link')) el.inert = false;
    lastFocus?.focus();
  }

  $('#product-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    const p = byId(Number(btn.dataset.add));
    bag.push(p.id);
    renderBag();
    const { hasBag, hasShirt } = totals();
    toast(hasBag && hasShirt ? `${p.name} na sacola · Combo Essência −10%!` : `${p.name} na sacola ✓`);
  });
  $('#drawer-items').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove]');
    if (!btn) return;
    bag.splice(Number(btn.dataset.remove), 1);
    renderBag();
    $('#drawer-close').focus();
  });
  $('#bag-button').addEventListener('click', openDrawer);
  $('#drawer-close').addEventListener('click', closeDrawer);
  $('#drawer-continue').addEventListener('click', closeDrawer);
  $('#overlay').addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (e) => {
    if ($('#drawer').hidden) return;
    if (e.key === 'Escape') closeDrawer();
    if (e.key === 'Tab') {
      const f = [...$('#drawer').querySelectorAll('a,button')];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  $('#waitlist-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#waitlist-name');
    const name = input.value.trim().split(/\s+/)[0] || '';
    input.value = '';
    toast(name ? `Prontinho, ${name}! Você vai saber do próximo drop primeiro. (demonstração)` : 'Você está na lista! (demonstração)');
  });

  /* Vídeo: toca sozinho só quando aparece na tela e se a pessoa não pediu menos movimento
     nem economia de dados. O botão sempre permite tocar ou pausar. */
  const video = $('#hero-video');
  const toggle = $('#video-toggle');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
  let userPaused = Boolean(calm);
  const syncToggle = () => {
    const paused = video.paused;
    toggle.textContent = paused ? '▶' : '❚❚';
    toggle.setAttribute('aria-label', paused ? 'Tocar vídeo' : 'Pausar vídeo');
    toggle.setAttribute('aria-pressed', String(paused));
  };
  video.addEventListener('play', syncToggle);
  video.addEventListener('pause', syncToggle);
  toggle.addEventListener('click', () => {
    if (video.paused) { userPaused = false; video.play().catch(() => {}); }
    else { userPaused = true; video.pause(); }
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !userPaused) video.play().catch(() => {});
      else if (!entry.isIntersecting) video.pause();
    }, { threshold: 0.35 }).observe(video);
  } else if (!userPaused) video.play().catch(() => {});

  renderProducts();
  renderBag();
})();
