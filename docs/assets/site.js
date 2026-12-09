/* PEN DOWN website — motion effects recreated in plain JavaScript from ideas in React Bits (reactbits.dev, by David Haz).
   No framework, no build step. Everything respects "reduce motion" and pauses when off screen. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(pointer: fine)').matches;
  const root = document.documentElement;

  /* ---------- Theme toggle (dark by default) ---------- */
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const setTheme = (t) => { root.dataset.theme = t; store.set('pd-theme', t); const b = $('#themeBtn'); if (b) b.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'); };
  setTheme(store.get('pd-theme') || 'dark');
  document.addEventListener('click', (e) => { if (e.target.closest('#themeBtn')) setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'); });

  /* ---------- Pill Nav: a sliding pill under the hovered link ---------- */
  const nav = $('.pill-nav');
  if (nav) {
    const pill = document.createElement('span'); pill.className = 'pill'; nav.prepend(pill);
    const cur = $('[aria-current]', nav);
    const move = (a) => { if (!a) { pill.style.opacity = 0; return; } pill.style.opacity = 1; pill.style.width = a.offsetWidth + 'px'; pill.style.transform = `translateX(${a.offsetLeft}px)`; };
    requestAnimationFrame(() => move(cur));
    nav.addEventListener('pointerover', (e) => { const a = e.target.closest('a'); if (a) move(a); });
    nav.addEventListener('pointerleave', () => move(cur));
  }
  // header gets a glass background after scrolling
  const top = $('.top');
  const onScroll = () => top && top.classList.toggle('scrolled', scrollY > 10);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- Blur Text (headline words blur in one by one) ---------- */
  $$('[data-blur]').forEach((el) => {
    const walk = (node) => [...node.childNodes].forEach((ch) => {
      if (ch.nodeType === 3) {
        const f = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) f.append(w); else { const s = document.createElement('span'); s.className = 'bw'; s.textContent = w; f.append(s); } });
        ch.replaceWith(f);
      } else if (ch.nodeType === 1 && !ch.hasAttribute('data-rotate')) walk(ch);
    });
    walk(el);
    $$('.bw', el).forEach((s, i) => s.style.setProperty('--i', i));
    requestAnimationFrame(() => el.classList.add('in'));
  });

  /* ---------- Rotating Text ---------- */
  $$('[data-rotate]').forEach((el) => {
    const words = el.dataset.rotate.split('|'); let i = 0;
    el.textContent = words[0];
    if (REDUCED) return;
    setInterval(() => {
      el.classList.add('out');
      setTimeout(() => { i = (i + 1) % words.length; el.textContent = words[i]; el.classList.remove('out'); el.classList.add('in'); setTimeout(() => el.classList.remove('in'), 450); }, 320);
    }, 2400);
  });

  /* ---------- Scroll Reveal + Count Up ---------- */
  const countUp = (el) => {
    const target = +el.dataset.count, suffix = el.dataset.suffix || '';
    if (REDUCED) { el.textContent = target.toLocaleString() + suffix; return; }
    const t0 = performance.now(), dur = 1400, ease = (x) => 1 - Math.pow(1 - x, 4);
    const tick = (now) => { const p = Math.min(1, (now - t0) / dur); el.textContent = Math.round(target * ease(p)).toLocaleString() + suffix; if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (!en.isIntersecting) return;
    en.target.classList.add('on');
    $$('[data-count]', en.target).concat(en.target.matches('[data-count]') ? [en.target] : []).forEach(countUp);
    io.unobserve(en.target);
  }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.rv').forEach((el, i) => { el.style.setProperty('--d', (el.dataset.delay || 0) + 'ms'); io.observe(el); });
  $$('.stats').forEach((el) => io.observe(el));

  /* ---------- Spotlight Card / Magic Bento: a glow follows the pointer ---------- */
  if (FINE) document.addEventListener('pointermove', (e) => {
    const c = e.target.closest && e.target.closest('.spot');
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px');
  }, { passive: true });
  // Magic Bento: cards near the pointer light their borders too
  const bento = $('.bento');
  if (bento && FINE) bento.addEventListener('pointermove', (e) => {
    $$('.spot', bento).forEach((c) => { const r = c.getBoundingClientRect(); c.style.setProperty('--bx', e.clientX - r.left + 'px'); c.style.setProperty('--by', e.clientY - r.top + 'px'); });
  }, { passive: true });

  /* ---------- Tilted Card + Glare Hover ---------- */
  if (FINE && !REDUCED) $$('.tilt').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.transform = `perspective(1000px) rotateX(${(0.5 - y) * 9}deg) rotateY(${(x - 0.5) * 11}deg) scale(1.02)`;
      c.style.setProperty('--gx', x * 100 + '%'); c.style.setProperty('--gy', y * 100 + '%');
    });
    c.addEventListener('pointerleave', () => { c.style.transform = ''; });
  });

  /* ---------- Magnet buttons ---------- */
  if (FINE && !REDUCED) $$('.magnet').forEach((b) => {
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.28}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });

  /* ---------- Click Spark ---------- */
  if (!REDUCED) document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const w = document.createElement('div'); w.className = 'spark'; w.style.left = e.clientX + 'px'; w.style.top = e.clientY + 'px';
    for (let i = 0; i < 8; i++) { const s = document.createElement('i'); s.style.setProperty('--a', i * 45 + 'deg'); w.append(s); }
    document.body.append(w); setTimeout(() => w.remove(), 560);
  }, { passive: true });

  /* ---------- Showcase tabs (screenshots) ---------- */
  $$('.showcase').forEach((sc) => {
    const tabs = $$('[role=tab]', sc), panes = $$('[role=tabpanel]', sc);
    let timer = null, idx = 0;
    const show = (i, user) => {
      idx = i;
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', j === i); t.tabIndex = j === i ? 0 : -1; });
      panes.forEach((p, j) => p.classList.toggle('show', j === i));
      if (user) clearInterval(timer);
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(i, true));
      t.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length; show(n, true); tabs[n].focus(); } });
    });
    if (!REDUCED) timer = setInterval(() => show((idx + 1) % tabs.length), 4500);
  });

  /* ---------- Copy buttons on code blocks ---------- */
  $$('pre').forEach((pre) => {
    const b = document.createElement('button'); b.className = 'copy'; b.type = 'button'; b.textContent = 'Copy'; b.setAttribute('aria-label', 'Copy code');
    b.onclick = async () => { try { await navigator.clipboard.writeText(pre.innerText.replace(/\nCopy$/, '')); b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1300); } catch {} };
    pre.append(b);
  });

  /* ---------- Animated canvas backgrounds: Aurora + Galaxy, and an interactive Dot Grid ---------- */
  const css = (v) => getComputedStyle(root).getPropertyValue(v).trim();
  const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a))})`;
  function canvasFx(cv, draw) {
    const ctx = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, raf = 0, vis = true, t0 = performance.now(), mx = -9999, my = -9999, state = {};
    const size = () => { dpr = Math.min(1.5, devicePixelRatio || 1); const r = cv.getBoundingClientRect(); W = cv.width = Math.max(1, r.width * dpr); H = cv.height = Math.max(1, r.height * dpr); state = {}; };
    const frame = (now) => {
      raf = 0; if (!vis || document.hidden) return;
      ctx.clearRect(0, 0, W, H);
      draw(ctx, W, H, (now - t0) / 1000, dpr, mx, my, state, root.dataset.theme === 'dark');
      if (!REDUCED) raf = requestAnimationFrame(frame);
    };
    const go = () => { if (!raf) raf = requestAnimationFrame(frame); };
    new ResizeObserver(() => { size(); go(); }).observe(cv);
    new IntersectionObserver(([en]) => { vis = en.isIntersecting; go(); }).observe(cv);
    document.addEventListener('visibilitychange', go);
    new MutationObserver(go).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    const host = cv.parentElement;
    host.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) * dpr; my = (e.clientY - r.top) * dpr; }, { passive: true });
    host.addEventListener('pointerleave', () => { mx = my = -9999; });
    host.addEventListener('pointerdown', (e) => { const r = cv.getBoundingClientRect(); (state.clicks = state.clicks || []).push({ x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr, t: (performance.now() - t0) / 1000 }); }, { passive: true });
  }
  const rnd = (a, b) => a + Math.random() * (b - a);

  $$('canvas[data-fx=aurora]').forEach((cv) => canvasFx(cv, (ctx, W, H, t, dpr, mx, my, st, dark) => {
    const cols = [hex(css('--a1')), hex(css('--a2')), hex(css('--a3')), hex(css('--a1'))];
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    cols.forEach((c, i) => {
      const x = W * (0.5 + 0.42 * Math.sin(t * 0.12 + i * 1.7)) + (mx > 0 ? (mx - W / 2) * 0.04 : 0), y = H * (0.3 + 0.28 * Math.cos(t * 0.1 + i * 2.3));
      const rad = Math.max(W, H) * (0.42 + 0.08 * Math.sin(t * 0.2 + i));
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, rgba(c, dark ? 0.34 : 0.22)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    });
    ctx.globalCompositeOperation = 'source-over';
    // Galaxy: a slow field of twinkling stars
    if (!st.stars) st.stars = Array.from({ length: Math.min(220, Math.round(W * H / (9000 * dpr * dpr))) }, () => ({ x: rnd(0, W), y: rnd(0, H), s: rnd(0.4, 1.5) * dpr, tw: rnd(0, 6), v: rnd(0.02, 0.12) * dpr }));
    const star = dark ? [255, 255, 255] : hex(css('--a1'));
    for (const s of st.stars) {
      s.y -= s.v; if (s.y < 0) { s.y = H; s.x = rnd(0, W); }
      const d = Math.hypot(s.x - mx, s.y - my), near = d < 140 * dpr ? 1 - d / (140 * dpr) : 0;
      ctx.fillStyle = rgba(star, (0.25 + 0.6 * Math.sin(t * 1.6 + s.tw) ** 2) * (dark ? 0.9 : 0.45) + near * 0.5);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.s + near * 1.5 * dpr, 0, 6.283); ctx.fill();
    }
  }));

  $$('canvas[data-fx=dotgrid]').forEach((cv) => canvasFx(cv, (ctx, W, H, t, dpr, mx, my, st, dark) => {
    const gap = 28 * dpr, R = 180 * dpr, acc = hex(css('--a1')), mute = dark ? [120, 128, 170] : [150, 156, 190];
    const clicks = (st.clicks || []).filter((c) => t - c.t < 1.5); st.clicks = clicks;
    for (let y = gap / 2; y < H; y += gap) for (let x = gap / 2; x < W; x += gap) {
      const d = Math.hypot(x - mx, y - my), near = d < R ? 1 - d / R : 0;
      let rip = 0;
      for (const c of clicks) { const age = t - c.t; rip = Math.max(rip, Math.max(0, 1 - Math.abs(Math.hypot(x - c.x, y - c.y) - age * 520 * dpr) / (42 * dpr)) * (1 - age / 1.5)); }
      const k = Math.max(near, rip), wave = 0.5 + 0.5 * Math.sin(t * 1.2 + x / (90 * dpr) + y / (130 * dpr));
      ctx.fillStyle = k ? rgba(acc, 0.35 + 0.65 * k) : rgba(mute, 0.16 + 0.14 * wave);
      ctx.beginPath(); ctx.arc(x, y, (1.2 + k * 2.8) * dpr, 0, 6.283); ctx.fill();
    }
  }));

  /* ---------- Docs page: search, scroll spy, prev/next, mobile menu ---------- */
  const docs = $('.docs');
  if (docs) {
    const input = $('#docSearch'), side = $('.dside'), links = $$('.dside a[href^="#"]'), secs = $$('.dsec'), items = $$('.ditem'), empty = $('#noHits');
    const norm = (s) => s.toLowerCase();
    const filter = () => {
      const q = norm(input.value.trim());
      let hits = 0;
      items.forEach((it) => { const ok = !q || norm(it.textContent).includes(q); it.hidden = !ok; if (ok) hits++; });
      secs.forEach((s) => { s.hidden = !!q && !$$('.ditem', s).some((i) => !i.hidden) && !norm($('h2', s).textContent).includes(q); });
      links.forEach((a) => { const t = $(a.getAttribute('href')); a.parentElement.hidden = !!(t && t.hidden); });
      empty.hidden = hits > 0 || !q;
      $$('mark.hit').forEach((m) => m.replaceWith(m.textContent));
      if (q.length > 1) items.filter((it) => !it.hidden).forEach((it) => { const h = $('h3', it); const i = norm(h.textContent).indexOf(q); if (i >= 0) { const t = h.textContent; h.innerHTML = ''; h.append(t.slice(0, i)); const m = document.createElement('mark'); m.className = 'hit'; m.textContent = t.slice(i, i + q.length); h.append(m, t.slice(i + q.length)); } });
    };
    input.addEventListener('input', filter);
    addEventListener('keydown', (e) => { if ((e.key === '/' || (e.key === 'k' && (e.ctrlKey || e.metaKey))) && document.activeElement !== input) { e.preventDefault(); input.focus(); input.select(); } if (e.key === 'Escape' && document.activeElement === input) { input.value = ''; filter(); input.blur(); } });
    // scroll spy
    const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    let active = null;
    const spy = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting) return;
      const a = map.get(en.target.id); if (!a || a === active) return;
      if (active) active.classList.remove('act'); active = a; a.classList.add('act');
      const sec = a.closest('li.top-li'); $$('.dside li.top-li').forEach((li) => li.classList.toggle('open', li === sec));
      if (side && side.scrollHeight > side.clientHeight) { const r = a.getBoundingClientRect(), sr = side.getBoundingClientRect(); if (r.top < sr.top + 40 || r.bottom > sr.bottom - 40) side.scrollTop += r.top - sr.top - sr.height / 3; }
    }), { rootMargin: '-80px 0px -70% 0px' });
    [...secs, ...items].forEach((el) => spy.observe(el));
    // copy a link to a heading
    $$('.anchor').forEach((a) => a.addEventListener('click', (e) => { try { navigator.clipboard.writeText(location.origin + location.pathname + a.getAttribute('href')); a.classList.add('ok'); setTimeout(() => a.classList.remove('ok'), 1200); } catch {} }));
    // mobile drawer
    const tog = $('#docMenu');
    if (tog) tog.addEventListener('click', () => { const open = docs.classList.toggle('menu-open'); tog.setAttribute('aria-expanded', open); });
    side && side.addEventListener('click', (e) => { if (e.target.closest('a')) docs.classList.remove('menu-open'); });
    // reading progress
    const bar = $('.progress');
    if (bar) addEventListener('scroll', () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`; }, { passive: true });
  }
})();
