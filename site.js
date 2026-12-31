(() => {
  document.documentElement.dataset.theme = 'light';

  // Global mobile menu toggle + close on outside click, Escape, link click, or desktop resize
  const menu = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.navigation');

  function setMenuOpen(open) {
    if (!menu || !nav) return;
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    menu.textContent = open ? '×' : '☰';
  }

  function closeMenu() {
    if (!nav?.classList.contains('open')) return;
    setMenuOpen(false);
  }

  menu?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = nav?.classList.contains('open');
    setMenuOpen(!isOpen);
  });

  nav?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => closeMenu());
  });

  document.addEventListener('pointerdown', (e) => {
    if (!nav?.classList.contains('open')) return;
    const target = e.target;
    if (nav.contains(target) || menu?.contains(target)) return;
    closeMenu();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav?.classList.contains('open')) {
      closeMenu();
      menu?.focus();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 860 && nav?.classList.contains('open')) {
      closeMenu();
    }
  });

  // Scroll-driven sticky product tour (one pinned frame swaps slides smoothly as you scroll)
  const tabs = [...document.querySelectorAll('.tour-tabs [role=tab]')];
  const slides = [...document.querySelectorAll('.tour-slide')];
  const track = document.getElementById('tourTrack');
  const progressBar = document.getElementById('tourProgress');
  let activeStep = -1;

  function showStep(index) {
    if (!tabs.length) return;
    const clamped = Math.max(0, Math.min(tabs.length - 1, index));
    if (clamped === activeStep) return;
    activeStep = clamped;
    tabs.forEach((t, i) => {
      const selected = i === clamped;
      t.setAttribute('aria-selected', String(selected));
      t.tabIndex = selected ? 0 : -1;
      if (selected && t.scrollIntoView) {
        const bar = t.parentElement;
        if (bar && bar.scrollWidth > bar.clientWidth) {
          bar.scrollTo({ left: t.offsetLeft - (bar.clientWidth - t.offsetWidth) / 2, behavior: 'smooth' });
        }
      }
    });
    slides.forEach((img, i) => {
      img.classList.toggle('is-active', i === clamped);
      img.classList.toggle('is-past', i < clamped);
    });
    const tab = tabs[clamped];
    const title = document.getElementById('tour-title');
    const copy = document.getElementById('tour-copy');
    const panel = document.getElementById('tour-panel');
    if (title) title.textContent = tab.dataset.title || '';
    if (copy) copy.textContent = tab.dataset.copy || '';
    if (panel) panel.setAttribute('aria-labelledby', tab.id);
    if (progressBar) {
      progressBar.style.transform = `scaleX(${((clamped + 1) / tabs.length).toFixed(4)})`;
    }
  }

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let scrollTick = false;
  function syncTourScroll() {
    scrollTick = false;
    if (!track || reducedMotion || !tabs.length) return;
    const rect = track.getBoundingClientRect();
    const scrollable = Math.max(1, track.offsetHeight - window.innerHeight + 76);
    const passed = Math.max(0, Math.min(scrollable, -rect.top + 76));
    const ratio = passed / scrollable;
    if (progressBar) {
      progressBar.style.transform = `scaleX(${Math.max(1 / tabs.length, ratio).toFixed(4)})`;
    }
    const idx = Math.min(tabs.length - 1, Math.floor(ratio * tabs.length));
    showStep(idx);
  }

  function jumpToStep(index) {
    showStep(index);
    if (!track || reducedMotion || !tabs.length) return;
    const scrollable = Math.max(1, track.offsetHeight - window.innerHeight + 76);
    const targetTop = track.getBoundingClientRect().top + window.scrollY - 76 + ((index + 0.35) / tabs.length) * scrollable;
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  }

  tabs.forEach((tab, i) => {
    tab.tabIndex = i === 0 ? 0 : -1;
    tab.addEventListener('click', () => jumpToStep(i));
    tab.addEventListener('keydown', (e) => {
      const map = {
        ArrowRight: (i + 1) % tabs.length,
        ArrowLeft: (i - 1 + tabs.length) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      const next = map[e.key];
      if (next !== undefined) {
        e.preventDefault();
        jumpToStep(next);
        tabs[next].focus();
      }
    });
  });

  if (tabs.length) {
    showStep(0);
    if (track && !reducedMotion) {
      window.addEventListener('scroll', () => {
        if (scrollTick) return;
        scrollTick = true;
        requestAnimationFrame(syncTourScroll);
      }, { passive: true });
      window.addEventListener('resize', () => requestAnimationFrame(syncTourScroll), { passive: true });
      syncTourScroll();
    }
  }

  // Reveal sections smoothly on scroll
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const nodes = [...document.querySelectorAll('.section-intro,.feature-card,.tour-panel,.final-cta,.contact-grid .doc-paper')];
    const observer = new IntersectionObserver((items) => {
      items.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) {
          target.classList.remove('reveal-pending');
          target.classList.add('reveal-visible');
          observer.unobserve(target);
        }
      });
    }, { threshold: 0.08 });
    nodes.forEach((node) => {
      if (node.getBoundingClientRect().top > window.innerHeight) {
        node.classList.add('reveal-pending');
        observer.observe(node);
      }
    });
  }

  // Header subtle scrolled state
  const header = document.querySelector('.site-header');
  if (header) {
    const syncScroll = () => header.classList.toggle('scrolled', window.scrollY > 36);
    window.addEventListener('scroll', syncScroll, { passive: true });
    syncScroll();
  }

  // Flowing wave wordmark behind hero
  const container = document.getElementById('heroTextPath');
  if (container) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = null;
    function renderWave() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      const rect = container.getBoundingClientRect();
      const w = Math.round(rect.width) || window.innerWidth || 1200;
      const fontSize = Math.round(Math.max(44, Math.min(126, w * 0.09)));
      const h = Math.round(rect.height) || Math.round(fontSize * 1.55);
      const cy = h / 2;
      const amp = Math.max(8, Math.min(h * 0.18, 26));
      const unit = 'ThinkAttic\u00A0·\u00A0Notes\u00A0·\u00A0Projects\u00A0·\u00A0Vault\u00A0·\u00A0Chat\u00A0·\u00A0';
      const d = `M -200,${cy} Q ${w * 0.15},${cy - amp} ${w * 0.35},${cy} T ${w * 0.85},${cy} T ${w + 400},${cy}`;
      container.innerHTML = `<svg class="hero-textpath-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs><path id="taWave" d="${d}" fill="none"/></defs><text fill="currentColor" fill-opacity="0.065" font-size="${fontSize}px" font-weight="600" letter-spacing="-0.02em" dy="0.33em"><textPath id="taWaveText" href="#taWave" startOffset="0%">${unit.repeat(4)}</textPath></text></svg>`;
      if (reduced) return;
      const tp = document.getElementById('taWaveText');
      if (!tp) return;
      let offset = 0;
      let last = performance.now();
      function tick(now) {
        const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
        last = now;
        offset = ((offset + dt * 1.8) % 25 + 25) % 25;
        tp.setAttribute('startOffset', `-${offset.toFixed(2)}%`);
        rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
    }
    renderWave();
    let rt;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(renderWave, 180);
    });
  }

  // Direction-hover headline animation (adapted from PDFistic)
  document.querySelectorAll('.direction-hover').forEach((el) => {
    const trackEl = el.querySelector('.dh-track');
    if (!trackEl || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.addEventListener('mouseenter', (e) => {
      if (window.innerWidth <= 860) return;
      const rect = el.getBoundingClientRect();
      const fromTop = (e.clientY - rect.top) < rect.height / 2;
      trackEl.style.transform = fromTop ? 'translateY(0em)' : 'translateY(-3.00em)';
    });
    el.addEventListener('mouseleave', () => {
      if (window.innerWidth <= 860) return;
      trackEl.style.transform = 'translateY(-1.50em)';
    });
  });

  // 360° Interactive Orbit Ring Carousel for Features
  const orbitWrap = document.getElementById('featuresOrbit');
  const orbitRing = document.getElementById('orbitRing');
  const orbitCards = orbitRing ? [...orbitRing.querySelectorAll('.orbit-card')] : [];
  const orbitPrev = document.getElementById('orbitPrev');
  const orbitNext = document.getElementById('orbitNext');
  const orbitStatus = document.getElementById('orbitStatus');
  if (orbitWrap && orbitRing && orbitCards.length > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const count = orbitCards.length;
    const stepDeg = 360 / count;
    let angle = 0;
    let activeIdx = 0;
    let paused = false;
    let dragging = false;
    let dragStartX = 0;
    let dragStartAngle = 0;

    function getRadius() {
      const val = getComputedStyle(orbitWrap).getPropertyValue('--orbit-z').trim();
      return parseFloat(val) || 340;
    }

    function layoutOrbitCards() {
      const r = getRadius();
      orbitCards.forEach((card, i) => {
        card.style.transform = `rotateY(${i * stepDeg}deg) translateZ(${r}px)`;
      });
    }

    function applyOrbitAngle() {
      orbitRing.style.transform = `rotateY(${angle}deg)`;
      const norm = ((-angle % 360) + 360) % 360;
      activeIdx = Math.round(norm / stepDeg) % count;
      orbitCards.forEach((card, i) => {
        const diff = Math.abs((((i * stepDeg + angle) % 360) + 540) % 360 - 180);
        const frontness = Math.max(0, 1 - diff / 160);
        card.classList.toggle('is-front', i === activeIdx);
        card.style.opacity = String(0.28 + frontness * 0.72);
      });
      if (orbitStatus) {
        orbitStatus.textContent = `${String(activeIdx + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')} · Drag or tap to rotate`;
      }
    }

    function spinBy(deltaSteps) {
      angle += deltaSteps * stepDeg;
      applyOrbitAngle();
    }

    layoutOrbitCards();
    applyOrbitAngle();
    window.addEventListener('resize', () => { layoutOrbitCards(); applyOrbitAngle(); }, { passive: true });

    orbitPrev?.addEventListener('click', () => spinBy(1));
    orbitNext?.addEventListener('click', () => spinBy(-1));

    orbitWrap.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      paused = true;
      dragStartX = e.clientX;
      dragStartAngle = angle;
      orbitWrap.classList.add('is-dragging');
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - dragStartX;
      angle = dragStartAngle + dx * 0.35;
      applyOrbitAngle();
    }, { passive: true });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      orbitWrap.classList.remove('is-dragging');
      angle = Math.round(angle / stepDeg) * stepDeg;
      applyOrbitAngle();
      paused = false;
    }

    window.addEventListener('pointerup', endDrag, { passive: true });
    window.addEventListener('pointercancel', endDrag, { passive: true });

    orbitWrap.addEventListener('mouseenter', () => { paused = true; });
    orbitWrap.addEventListener('mouseleave', () => { if (!dragging) paused = false; });
    orbitWrap.addEventListener('focusin', () => { paused = true; });
    orbitWrap.addEventListener('focusout', () => { paused = false; });
    orbitWrap.setAttribute('tabindex', '0');
    orbitWrap.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); spinBy(1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); spinBy(-1); }
    });

    setInterval(() => {
      if (paused || dragging || document.hidden) return;
      spinBy(-1);
    }, 4200);
  }

  // Smooth jump + spotlight pulse when clicking Explore workspace
  const exploreBtn = document.getElementById('exploreWorkspaceBtn');
  const workspacePreview = document.getElementById('workspace-preview');
  exploreBtn?.addEventListener('click', (e) => {
    if (!workspacePreview) return;
    e.preventDefault();
    workspacePreview.scrollIntoView({ behavior: 'smooth', block: 'center' });
    workspacePreview.classList.remove('is-spotlight');
    void workspacePreview.offsetWidth;
    workspacePreview.classList.add('is-spotlight');
    setTimeout(() => workspacePreview.classList.remove('is-spotlight'), 1800);
  });

  // Register installable PWA service worker on secure origins / localhost
  if ('serviceWorker' in navigator) {
    const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (location.protocol === 'https:' || isLocal) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch((err) => {
          console.warn('Service worker registration skipped:', err);
        });
      });
    }
  }
})();
