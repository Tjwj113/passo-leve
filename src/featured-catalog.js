/**
 * Complemento visual do catálogo público (somente leitura).
 * Mantém SEMPRE o hero e os cards de categorias no HTML. Quando houver
 * imagens públicas legíveis, usa-as como destaque e volta aos SVGs locais
 * automaticamente se o host externo bloquear o carregamento.
 */
(() => {
  'use strict';
  const normal = (value) => String(value ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const publicText = (product) => normal([product.title, product.category, product.group].join(' '));
  const regex = {
    'Tênis': /\b(tenis|sneaker|sapateni[s]?|esportivo[s]?)\b/,
    'Feminino': /\b(feminin[oa]|mulher|mulheres|sandalia[s]?|rasteir[ao]|sapatilha[s]?|scarpin[s]?|mule[s]?|salto[s]?|tamanco[s]?|papete[s]?)\b/,
    'Masculino': /\b(masculin[oa]|homem|homens|mocassim|mocassins|social masculino)\b/,
    'Infantil': /\b(infantil|infantis|juvenil|juvenis|crianca[s]?|menina[s]?|menino[s]?|bebe[s]?|baby|kids?|kid)\b/
  };
  window.PASSO_LEVE_MATCHES_CATEGORY = (product, category) => {
    if (category === 'Todos') return true;
    const txt = publicText(product);
    return Boolean(regex[category]?.test(txt)) || product.category === category || product.group === category;
  };

  // Esta função nunca remove as duas seções enviadas como referência.
  function replaceImage(img, product, owner, extraClass) {
    if (!img || !product || !/^https?:\/\//i.test(product.image)) return;
    if (!img.dataset.fallbackSrc) {
      img.dataset.fallbackSrc = img.getAttribute('src');
      img.dataset.fallbackAlt = img.getAttribute('alt') || '';
    }
    if (!img.dataset.fallbackHandlerAttached) {
      img.dataset.fallbackHandlerAttached = 'true';
      img.addEventListener('error', () => {
        if (img.getAttribute('src') === img.dataset.fallbackSrc) return;
        img.src = img.dataset.fallbackSrc;
        img.alt = img.dataset.fallbackAlt;
        owner.classList.remove(extraClass);
      });
    }
    img.referrerPolicy = 'no-referrer';
    img.alt = `Fotografia do catálogo público: ${product.title}`;
    owner.classList.add(extraClass);
    img.src = product.image;
  }

  /* Destaques: fotos sem moldura e monograma quando não há imagem. */
  const HERO_COUNT = 5;
  let heroList = [];
  let heroIndex = 0;
  let heroTimer = null;
  let userPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = document.querySelector('.hero-stage');
  const img = hero?.querySelector('.hero-shoe');
  const status = document.querySelector('#hero-loading-text');
  const pauseButton = document.querySelector('#hero-pause');
  const failedPhotos = new Set();
  let photoTimeout = null;

  function paintHero(index) {
    const product = heroList[index];
    if (!hero || !img || !product) return;
    heroIndex = index;
    const isLive = /^https?:\/\//i.test(product.image);
    const failed = isLive && failedPhotos.has(product.image);
    const name = document.querySelector('#hero-product-name');
    const meta = document.querySelector('#hero-product-meta');
    const counter = document.querySelector('#hero-counter');
    const price = Number.isFinite(product.price)
      ? product.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '';
    const title = product.title || 'Calçado em destaque';
    if (name) name.textContent = title.replace(/^Foto do produto:\s*/i, 'Calçado · ref. ');
    if (meta) meta.textContent = failed ? 'Foto externa indisponível'
      : [price, isLive ? 'Preço no catálogo público' : 'Preço ilustrativo'].filter(Boolean).join(' · ');
    if (counter) counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(heroList.length).padStart(2, '0')}`;
    clearTimeout(photoTimeout);
    hero.classList.remove('hero-live-photo');
    hero.classList.remove('hero-local-photo');
    hero.classList.toggle('hero-photo-loading', isLive && !failed);
    const monogram = document.querySelector('#hero-monogram');
    if (monogram) monogram.textContent = title.replace(/^Foto do produto:\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase() || 'PL';
    img.hidden = true;
    img.removeAttribute('src');
    img.referrerPolicy = 'no-referrer';
    img.alt = `Fotografia: ${title}`;
    if (status) status.textContent = failed ? 'Foto indisponível' : isLive ? 'Carregando foto…' : 'Vitrine ilustrativa';
    if (!isLive && product.image) {
      img.src = `./assets/${product.image}`;
      img.alt = `Ilustração: ${title}`;
      img.hidden = false;
      hero.classList.add('hero-local-photo');
    } else if (isLive && !failed) {
      img.src = product.image;
      photoTimeout = setTimeout(() => {
        if (heroList[heroIndex] !== product || !hero.classList.contains('hero-photo-loading')) return;
        failedPhotos.add(product.image);
        paintHero(heroIndex);
      }, 12000);
      if (img.complete && img.naturalWidth) showLoadedPhoto();
    }
  }
  function showLoadedPhoto() {
    const product = heroList[heroIndex];
    if (!product || img.getAttribute('src') !== product.image || !img.naturalWidth) return;
    clearTimeout(photoTimeout);
    hero.classList.remove('hero-photo-loading');
    hero.classList.add('hero-live-photo');
    img.hidden = false;
    if (status) status.textContent = 'Catálogo público';
  }
  function stopHeroRotation() {
    if (heroTimer) clearInterval(heroTimer);
    heroTimer = null;
  }
  function resumeHeroRotation() {
    stopHeroRotation();
    if (userPaused || document.hidden || heroList.length < 2 || hero?.matches(':hover, :focus-within')) return;
    heroTimer = setInterval(() => paintHero((heroIndex + 1) % heroList.length), 5000);
  }
  function startHeroRotation(products) {
    if (!hero || !Array.isArray(products) || !products.length) return;
    stopHeroRotation();
    const pool = [...products];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    heroList = pool.slice(0, HERO_COUNT);
    paintHero(0);
    for (const selector of ['#hero-prev', '#hero-next', '#hero-pause']) {
      const button = document.querySelector(selector);
      if (button) button.disabled = heroList.length < 2;
    }
    resumeHeroRotation();
  }
  if (img) {
    img.addEventListener('load', showLoadedPhoto);
    img.addEventListener('error', () => {
      const product = heroList[heroIndex];
      if (!product || !/^https?:\/\//i.test(img.getAttribute('src') || '')) return;
      failedPhotos.add(product.image);
      paintHero(heroIndex);
    });
  }
  for (const [selector, step] of [['#hero-prev', -1], ['#hero-next', 1]]) {
    document.querySelector(selector)?.addEventListener('click', () => {
      paintHero((heroIndex + step + heroList.length) % heroList.length);
      resumeHeroRotation();
    });
  }
  pauseButton?.addEventListener('click', () => {
    userPaused = !userPaused;
    pauseButton.setAttribute('aria-pressed', String(userPaused));
    pauseButton.setAttribute('aria-label', userPaused ? 'Retomar troca automática' : 'Pausar troca automática');
    pauseButton.innerHTML = userPaused
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 10 7-10 7Z"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>';
    resumeHeroRotation();
  });
  if (userPaused && pauseButton) {
    pauseButton.setAttribute('aria-pressed', 'true');
    pauseButton.setAttribute('aria-label', 'Retomar troca automática');
    pauseButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 10 7-10 7Z"/></svg>';
  }
  hero?.addEventListener('mouseenter', stopHeroRotation);
  hero?.addEventListener('mouseleave', resumeHeroRotation);
  hero?.addEventListener('focusin', stopHeroRotation);
  hero?.addEventListener('focusout', () => setTimeout(resumeHeroRotation, 0));
  document.addEventListener('visibilitychange', resumeHeroRotation);

  window.PASSO_LEVE_SYNC_FEATURED = (products) => {
    if (!Array.isArray(products) || !products.length) return;
    startHeroRotation(products);

    const used = new Set();
    for (const card of document.querySelectorAll('.category-card[data-category]')) {
      const matchingProduct = products.find(p => !used.has(p.id) && window.PASSO_LEVE_MATCHES_CATEGORY(p, card.dataset.category));
      if (!matchingProduct) continue; // se não há categoria identificável, mantém SVG original
      used.add(matchingProduct.id);
      replaceImage(card.querySelector('img'), matchingProduct, card, 'category-live-photo');
    }

    const story = document.querySelector('.story-visual');
    if (story) {
      const storyProduct = products.find(p => !used.has(p.id)) || products[0];
      replaceImage(story.querySelector('img'), storyProduct, story, 'story-live-photo');
    }
  };

  // Giro inicial com a vitrine ilustrativa (8 itens locais -> 5 aleatórios).
  // Quando o catálogo ao vivo carregar, SYNC_FEATURED re-sorteia com fotos reais.
  if (Array.isArray(window.PASSO_LEVE_PRODUCTS) && window.PASSO_LEVE_PRODUCTS.length) {
    startHeroRotation(window.PASSO_LEVE_PRODUCTS);
  }
})();

