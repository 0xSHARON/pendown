/* PEN DOWN — motion & effects, recreated in plain JavaScript from ideas in React Bits (reactbits.dev, by David Haz).
   Text: Split/Blur Text, Shiny Text, Decrypted Text, Count Up, Scroll Reveal.
   Components: Dock, Animated List, Spotlight Card + Magic Bento border glow, Glare Hover, Tilted Card, Pill Nav, Glass Surface.
   Micro: Click Spark, Spring Check, Swipe Toast.
   Backgrounds: Aurora, Particles, Silk, Waves, Dot Grid, Galaxy, Lightfall, Iridescence, Retro Grid. */
'use strict';

const REDUCED = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
const FX_DEFAULTS = { on: !REDUCED, bg: 'theme', where: 'dashboard', amount: 60, countUp: true, snake: true, spotlight: true, dock: true, text: true, list: true, reveal: true, spark: false, glare: true, tilt: true, spring: true, pill: true, toast: true };
const FX_TOGGLES = [
  ['text', 'Text animations', 'Titles and headings blur in word by word (Arcade CRT decrypts them); the greeting shines.'],
  ['countUp', 'Count Up numbers', 'Dashboard numbers count up when you open it.'],
  ['list', 'Animated lists', 'Notes, folders and cards slide in when they appear.'],
  ['reveal', 'Scroll Reveal', 'In Read mode, paragraphs fade up as you scroll to them.'],
  ['spotlight', 'Spotlight & glowing borders', 'Cards light up under the mouse, with a glowing edge (Magic Bento).'],
  ['glare', 'Glare hover', 'A light sweep across note cards when you point at them.'],
  ['tilt', 'Tilted cards', 'Theme and recent-note cards tilt toward the mouse.'],
  ['dock', 'Dock icons', 'Icons in the left strip grow as the mouse passes, like a dock.'],
  ['pill', 'Sliding pill', 'The Edit / Split / Read / Map switch slides between options.'],
  ['spring', 'Spring checkboxes', 'Ticking a task gives a springy pop.'],
  ['toast', 'Swipe toasts', 'Messages bounce up from the bottom.'],
  ['snake', 'Activity snake', 'A snake slithers over the dashboard’s activity grid and eats your busy days.'],
  ['spark', 'Click Spark', 'Little sparks wherever you click.']
];
const BACKGROUNDS = [['none', 'None'], ['aurora', 'Aurora'], ['particles', 'Particles'], ['silk', 'Silk'], ['waves', 'Waves'], ['dotgrid', 'Dot Grid'], ['galaxy', 'Galaxy'], ['lightfall', 'Lightfall'], ['iridescence', 'Iridescence'], ['retrogrid', 'Retro Grid']];
const THEME_BG = { pendown: 'aurora', retroma: 'dotgrid', arcade: 'particles', minimal: 'none', things: 'none', bluetopaz: 'silk', nord: 'aurora', dracula: 'galaxy', gruvbox: 'waves', solarized: 'silk', catppuccin: 'aurora', rosepine: 'silk', tokyonight: 'galaxy', everforest: 'particles', typewriter: 'none', obsidian: 'particles', atom: 'dotgrid', monokai: 'waves', github: 'none', notation: 'none', kanagawa: 'waves', ayu: 'silk', synthwave: 'retrogrid', sanctum: 'none', border: 'dotgrid', material: 'particles', sakura: 'lightfall', cyberpunk: 'lightfall' };

const fx = () => ({ ...FX_DEFAULTS, ...(S.settings.fx || {}) });
const fxOn = (k) => featureOn('bits') && fx().on && fx()[k];
async function setFx(patch) { await saveSettings({ fx: { ...(S.settings.fx || {}), ...patch } }); applyFxClasses(); startBackground(); renderAll(); }

function applyFxClasses() {
  const b = document.body.classList, f = fx(), on = featureOn('bits') && f.on;
  for (const [k] of FX_TOGGLES) b.toggle('fx-' + k, on && !!f[k]);
  b.toggle('fx-bg-app', on && bgName() !== 'none' && f.where === 'app');
  b.toggle('fx-bg-dash', on && bgName() !== 'none' && f.where !== 'app');
}
function bgName() { const f = fx(); if (!featureOn('bits') || !f.on) return 'none'; return f.bg === 'theme' ? THEME_BG[S.settings.theme || 'pendown'] || 'none' : f.bg; }

/* ---------- Colours from the theme (as rgb arrays the canvas can use) ---------- */
const _probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
function rgbOf(css) {
  _probe.clearRect(0, 0, 1, 1); _probe.fillStyle = '#000'; _probe.fillStyle = css || '#888'; _probe.fillRect(0, 0, 1, 1);
  const d = _probe.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
}
let PAL = null;
function readPalette() {
  const cs = getComputedStyle(document.body), v = (n) => cs.getPropertyValue(n).trim();
  PAL = { accent: rgbOf(v('--accent')), text: rgbOf(v('--text')), bg: rgbOf(v('--bg')), muted: rgbOf(v('--muted')), dark: document.body.classList.contains('dark'), hues: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => rgbOf(v('--t' + i))) };
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a))})`;

/* ---------- Animated backgrounds ---------- */
let BG = { canvas: null, ctx: null, name: '', raf: 0, t0: 0, last: 0, state: null, mouse: { x: -9999, y: -9999 }, clicks: [] };
function bgCanvas() {
  if (!BG.canvas) {
    BG.canvas = document.createElement('canvas'); BG.canvas.id = 'fxbg'; BG.canvas.setAttribute('aria-hidden', 'true');
    BG.ctx = BG.canvas.getContext('2d');
  }
  return BG.canvas;
}
function placeBackground() {
  const name = bgName(), f = fx(), c = bgCanvas();
  if (name === 'none') { c.remove(); return; }
  if (f.where === 'app') { if (c.parentNode !== document.body) document.body.prepend(c); c.className = 'fxbg-app'; }
  else {
    const m = document.getElementById('main');
    if (S.view === 'dashboard' && m) { if (c.parentNode !== m) m.prepend(c); c.className = 'fxbg-dash'; } else c.remove();
  }
}
function startBackground() {
  readPalette(); placeBackground();
  const name = bgName();
  if (BG.name !== name) { BG.name = name; BG.state = null; }
  if (name !== 'none' && !BG.raf) { BG.t0 = performance.now(); BG.raf = requestAnimationFrame(bgFrame); }
}
function bgFrame(now) {
  BG.raf = 0;
  const c = BG.canvas, name = BG.name;
  if (!c || !c.isConnected || name === 'none') return;
  if (document.hidden) { BG.raf = requestAnimationFrame(bgFrame); return; }
  if (now - BG.last < 33) { BG.raf = requestAnimationFrame(bgFrame); return; } // ~30 fps is plenty
  BG.last = now;
  const dpr = Math.min(1.5, devicePixelRatio || 1), r = c.getBoundingClientRect();
  const W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; BG.state = null; }
  const ctx = BG.ctx, t = (now - BG.t0) / 1000, k = fx().amount / 100;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  const mx = (BG.mouse.x - r.left) * dpr, my = (BG.mouse.y - r.top) * dpr;
  try { (BG_DRAW[name] || (() => {}))(ctx, W, H, t, k, dpr, mx, my); } catch (e) { console.warn(e); }
  BG.raf = requestAnimationFrame(bgFrame);
}
const rnd = (a, b) => a + Math.random() * (b - a);
const BG_DRAW = {
  aurora(ctx, W, H, t, k) {
    ctx.globalCompositeOperation = PAL.dark ? 'lighter' : 'source-over';
    const cols = [PAL.accent, PAL.hues[4], PAL.hues[5], PAL.hues[3]];
    cols.forEach((c, i) => {
      const x = W * (0.5 + 0.38 * Math.sin(t * 0.13 + i * 1.7)), y = H * (0.35 + 0.3 * Math.cos(t * 0.11 + i * 2.3));
      const rad = Math.max(W, H) * (0.45 + 0.1 * Math.sin(t * 0.2 + i));
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, rgba(c, (PAL.dark ? 0.42 : 0.42) * k)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    });
  },
  particles(ctx, W, H, t, k, dpr, mx, my) {
    if (!BG.state) { const n = Math.round((W * H) / (16000 * dpr * dpr)) + 30; BG.state = Array.from({ length: Math.min(n, 140) }, () => ({ x: rnd(0, W), y: rnd(0, H), vx: rnd(-.25, .25) * dpr, vy: rnd(-.25, .25) * dpr, r: rnd(1, 2.4) * dpr })); }
    const P = BG.state, link = 120 * dpr;
    for (const p of P) {
      const dx = mx - p.x, dy = my - p.y, d = Math.hypot(dx, dy);
      if (d < 160 * dpr) { p.vx -= dx / d * 0.02; p.vy -= dy / d * 0.02; }
      p.vx *= 0.995; p.vy *= 0.995; p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1;
    }
    ctx.lineWidth = 1 * dpr;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < link) { ctx.strokeStyle = rgba(PAL.accent, (1 - d / link) * 0.35 * k); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    for (const p of P) { ctx.fillStyle = rgba(PAL.accent, 0.75 * k); ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
  },
  silk(ctx, W, H, t, k) {
    const cols = [PAL.accent, PAL.hues[5], PAL.hues[4], PAL.hues[1]];
    for (let i = 0; i < 5; i++) {
      const c = cols[i % cols.length], base = H * (0.25 + i * 0.14), amp = H * 0.08;
      const g = ctx.createLinearGradient(0, base - amp, 0, base + amp * 3);
      g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.4, rgba(c, 0.16 * k)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 12) ctx.lineTo(x, base + Math.sin(x / W * 5 + t * 0.35 + i * 1.3) * amp + Math.sin(x / W * 13 - t * 0.5 + i) * amp * 0.3);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }
  },
  waves(ctx, W, H, t, k, dpr, mx, my) {
    const lines = 22, gap = H / lines;
    ctx.lineWidth = 1.2 * dpr;
    for (let i = 0; i < lines; i++) {
      const y0 = gap * (i + 0.5), c = PAL.hues[i % 8];
      ctx.strokeStyle = rgba(i % 3 ? PAL.accent : c, (0.12 + 0.18 * Math.sin(i * 0.5 + t * 0.3) ** 2) * k);
      ctx.beginPath();
      for (let x = 0; x <= W; x += 10) {
        const d = Math.hypot(x - mx, y0 - my), push = d < 140 * dpr ? (1 - d / (140 * dpr)) * 22 * dpr : 0;
        const y = y0 + Math.sin(x / 140 / dpr + t * 0.8 + i * 0.6) * 8 * dpr + Math.sin(x / 61 / dpr - t * 0.6 + i) * 4 * dpr - push;
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  },
  dotgrid(ctx, W, H, t, k, dpr, mx, my) {
    const gap = 26 * dpr, R = 170 * dpr;
    for (let y = gap / 2; y < H; y += gap) for (let x = gap / 2; x < W; x += gap) {
      const d = Math.hypot(x - mx, y - my), near = d < R ? 1 - d / R : 0;
      let ripple = 0;
      for (const c of BG.clicks) { const age = t - c.t, rd = age * 500 * dpr; if (age < 1.4) ripple = Math.max(ripple, Math.max(0, 1 - Math.abs(Math.hypot(x - c.x, y - c.y) - rd) / (40 * dpr)) * (1 - age / 1.4)); }
      const s = 1.3 * dpr + (near * 2.6 + ripple * 3) * dpr;
      ctx.fillStyle = near || ripple ? rgba(PAL.accent, (0.35 + 0.6 * Math.max(near, ripple)) * k) : rgba(PAL.muted, 0.28 * k);
      ctx.beginPath(); ctx.arc(x, y, s, 0, 6.283); ctx.fill();
    }
    BG.clicks = BG.clicks.filter((c) => t - c.t < 1.4);
  },
  galaxy(ctx, W, H, t, k, dpr) {
    if (!BG.state) BG.state = Array.from({ length: 260 }, () => ({ a: rnd(0, 6.283), r: Math.sqrt(Math.random()) * Math.hypot(W, H) * 0.6, s: rnd(.4, 1.8) * dpr, tw: rnd(0, 6), c: Math.random() < .2 ? Math.floor(rnd(0, 8)) : -1 }));
    const cx = W * 0.5, cy = H * 0.45;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.5);
    g.addColorStop(0, rgba(PAL.accent, 0.14 * k)); g.addColorStop(1, rgba(PAL.accent, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (const s of BG.state) {
      const a = s.a + t * (0.02 + 18 / (s.r / dpr + 60)) * 0.3, x = cx + Math.cos(a) * s.r, y = cy + Math.sin(a) * s.r * 0.62;
      const tw = 0.45 + 0.55 * Math.sin(t * 2 + s.tw) ** 2;
      ctx.fillStyle = rgba(s.c >= 0 ? PAL.hues[s.c] : PAL.dark ? [255, 255, 255] : PAL.text, tw * 0.85 * k);
      ctx.beginPath(); ctx.arc(x, y, s.s, 0, 6.283); ctx.fill();
    }
  },
  lightfall(ctx, W, H, t, k, dpr) {
    if (!BG.state) BG.state = Array.from({ length: 70 }, () => ({ x: rnd(0, W), y: rnd(-H, H), v: rnd(1.5, 4) * dpr, l: rnd(40, 140) * dpr, c: Math.floor(rnd(0, 8)), w: rnd(1, 2.4) * dpr }));
    for (const p of BG.state) {
      p.y += p.v; if (p.y - p.l > H) { p.y = -rnd(0, H * 0.3); p.x = rnd(0, W); }
      const col = Math.random() < 0 ? PAL.accent : (p.c % 3 ? PAL.accent : PAL.hues[p.c]);
      const g = ctx.createLinearGradient(p.x, p.y - p.l, p.x, p.y);
      g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, 0.55 * k));
      ctx.strokeStyle = g; ctx.lineWidth = p.w; ctx.beginPath(); ctx.moveTo(p.x, p.y - p.l); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
  },
  iridescence(ctx, W, H, t, k) {
    const g = ctx.createConicGradient(t * 0.15, W * (0.5 + 0.2 * Math.sin(t * 0.1)), H * (0.5 + 0.2 * Math.cos(t * 0.13)));
    const cols = [PAL.hues[0], PAL.hues[2], PAL.hues[4], PAL.hues[5], PAL.accent, PAL.hues[0]];
    cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), rgba(c, (PAL.dark ? 0.2 : 0.16) * k)));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const v = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
    v.addColorStop(0, rgba(PAL.bg, 0)); v.addColorStop(1, rgba(PAL.bg, 0.6)); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  },
  retrogrid(ctx, W, H, t, k, dpr) {
    const hor = H * 0.42, sun = Math.min(W, H) * 0.2;
    const sg = ctx.createLinearGradient(0, hor - sun * 2, 0, hor);
    sg.addColorStop(0, rgba(PAL.hues[2], 0.55 * k)); sg.addColorStop(1, rgba(PAL.accent, 0.55 * k));
    ctx.save(); ctx.beginPath(); ctx.arc(W / 2, hor, sun, Math.PI, 0); ctx.closePath(); ctx.clip(); ctx.fillStyle = sg; ctx.fillRect(0, hor - sun, W, sun);
    ctx.fillStyle = rgba(PAL.bg, 1); for (let i = 1; i < 6; i++) ctx.fillRect(0, hor - i * sun / 6, W, i * 1.4 * dpr); ctx.restore();
    ctx.strokeStyle = rgba(PAL.accent, 0.45 * k); ctx.lineWidth = 1.2 * dpr;
    for (let i = -20; i <= 20; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 30 * dpr, hor); ctx.lineTo(W / 2 + i * W * 0.18, H); ctx.stroke(); }
    const off = (t * 0.35) % 1;
    for (let j = 0; j < 14; j++) { const p = (j + off) / 14, y = hor + (H - hor) * p * p; ctx.strokeStyle = rgba(PAL.accent, 0.45 * k * p); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }
};
addEventListener('pointermove', (e) => { BG.mouse.x = e.clientX; BG.mouse.y = e.clientY; }, { passive: true });
addEventListener('pointerdown', (e) => {
  if (BG.canvas && BG.canvas.isConnected) { const r = BG.canvas.getBoundingClientRect(), dpr = Math.min(1.5, devicePixelRatio || 1); BG.clicks.push({ x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr, t: (performance.now() - BG.t0) / 1000 }); }
  if (fxOn('spark')) clickSpark(e.clientX, e.clientY);
}, { passive: true });
document.addEventListener('pointerleave', () => { BG.mouse.x = BG.mouse.y = -9999; });

/* ---------- Click Spark ---------- */
function clickSpark(x, y) {
  const n = 8, wrap = document.createElement('div'); wrap.className = 'fx-spark'; wrap.style.left = x + 'px'; wrap.style.top = y + 'px';
  for (let i = 0; i < n; i++) { const s = document.createElement('i'); s.style.setProperty('--a', (i * 360) / n + 'deg'); wrap.appendChild(s); }
  document.body.appendChild(wrap); setTimeout(() => wrap.remove(), 520);
}

/* ---------- Spotlight Card / Magic Bento glow, Tilted Card ---------- */
const SPOT_SEL = '.box, .note-card, .th-card, .t-box, .minical, .feat, .tree.boxed .t-body';
document.addEventListener('pointermove', (e) => {
  if (fxOn('spotlight')) { const el = e.target.closest && e.target.closest(SPOT_SEL); if (el) { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', e.clientX - r.left + 'px'); el.style.setProperty('--my', e.clientY - r.top + 'px'); } }
  if (fxOn('tilt')) {
    const el = e.target.closest && e.target.closest('.th-card, .dash-recent .note-card');
    if (el) { const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5; el.style.transform = `perspective(700px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 8).toFixed(2)}deg) translateY(-2px)`; el.dataset.tilt = '1'; }
    document.querySelectorAll('[data-tilt="1"]').forEach((x) => { if (x !== el) { x.style.transform = ''; delete x.dataset.tilt; } });
  }
}, { passive: true });

/* ---------- Dock (left strip) ---------- */
document.addEventListener('pointermove', (e) => {
  const rib = document.querySelector('.ribbon'); if (!rib) return;
  const inside = fxOn('dock') && e.target.closest && e.target.closest('.ribbon');
  rib.querySelectorAll('.nav-item').forEach((b) => {
    if (!inside) { if (b.style.transform) { b.style.transform = ''; b.style.margin = ''; } return; }
    const r = b.getBoundingClientRect(), d = Math.abs(e.clientY - (r.top + r.height / 2)), s = 1 + 0.38 * Math.max(0, 1 - d / 95);
    b.style.transform = `scale(${s.toFixed(3)})`; b.style.margin = `${((s - 1) * 9).toFixed(1)}px 0`;
  });
}, { passive: true });

/* ---------- Text: Blur Text / Split Text / Decrypted Text / Shiny Text ---------- */
function splitWords(el, cls) {
  if (!el || el.dataset.split) return;
  el.dataset.split = '1';
  const walk = (node) => {
    for (const ch of [...node.childNodes]) {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) frag.append(w); else { const s = document.createElement('span'); s.className = cls; s.textContent = w; frag.append(s); } });
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1 && !/^(svg|img|input|code)$/i.test(ch.tagName)) walk(ch);
    }
  };
  walk(el);
  [...el.querySelectorAll('.' + cls)].forEach((s, i) => s.style.setProperty('--i', i));
}
function decrypt(el) {
  if (!el || el.dataset.dec) return; el.dataset.dec = '1';
  const final = el.textContent, chars = '!<>-_\\/[]{}=+*^?#01ABCDEF', start = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - start) / 700), n = Math.floor(final.length * p);
    el.textContent = final.slice(0, n) + [...final.slice(n)].map((c) => (c === ' ' ? ' ' : chars[(Math.random() * chars.length) | 0])).join('');
    if (p < 1) requestAnimationFrame(tick); else el.textContent = final;
  };
  requestAnimationFrame(tick);
}
function animateTitle(input) {
  if (!input) return;
  input.classList.remove('fx-title-in'); void input.offsetWidth; input.classList.add('fx-title-in');
}

/* ---------- Count Up ---------- */
function countUp(el) {
  const raw = el.textContent.trim(), m = raw.match(/^([\d,]+)(.*)$/); if (!m) return;
  const target = +m[1].replace(/,/g, ''), rest = m[2]; if (!target) return;
  const start = performance.now(), dur = Math.min(1400, 500 + target * 2), ease = (x) => 1 - Math.pow(1 - x, 3);
  const tick = (now) => { const p = Math.min(1, (now - start) / dur); el.textContent = Math.round(target * ease(p)).toLocaleString() + rest; if (p < 1) requestAnimationFrame(tick); };
  el.textContent = '0' + rest; requestAnimationFrame(tick);
}

/* ---------- Scroll Reveal ---------- */
let revealObs = null;
function scrollReveal(root) {
  if (revealObs) revealObs.disconnect();
  const sc = root.closest('.preview, .note-scroll, #main') || null;
  revealObs = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('fx-rv-on'); revealObs.unobserve(en.target); } }), { root: null, threshold: 0.08 });
  [...root.children].forEach((el, i) => { el.classList.add('fx-rv'); el.style.setProperty('--i', Math.min(i, 8)); revealObs.observe(el); });
  void sc;
}

/* ---------- Animated List ---------- */
let SEEN = new Set();
function animateList(nodes, keyFn) {
  const next = new Set(); let i = 0;
  nodes.forEach((el) => { const k = keyFn(el); next.add(k); if (!SEEN.has(k)) { el.classList.add('fx-in'); el.style.setProperty('--i', Math.min(i++, 14)); } });
  return next;
}
let SEEN_TREE = null, SEEN_LIST = null, LIST_KEY = '';

/* ---------- Pill Nav (mode switch) ---------- */
let PILL_LAST = null;
function pillNav() {
  const seg = document.querySelector('#main .toolbar .seg'); if (!seg) { PILL_LAST = null; return; }
  const on = seg.querySelector('button.on'); if (!on) return;
  const pill = document.createElement('span'); pill.className = 'seg-pill'; seg.prepend(pill); seg.classList.add('has-pill');
  const place = (b) => { pill.style.left = b.offsetLeft + 'px'; pill.style.width = b.offsetWidth + 'px'; };
  if (PILL_LAST) { pill.style.transition = 'none'; pill.style.left = PILL_LAST.left + 'px'; pill.style.width = PILL_LAST.width + 'px'; void pill.offsetWidth; pill.style.transition = ''; }
  requestAnimationFrame(() => { place(on); PILL_LAST = { left: on.offsetLeft, width: on.offsetWidth }; });
}

/* ---------- Spring Check ---------- */
let POP = null;
document.addEventListener('click', (e) => {
  const cb = e.target.closest && e.target.closest('input[type=checkbox]');
  if (!cb || !fxOn('spring')) return;
  POP = cb.dataset.task !== undefined ? '[data-task="' + cb.dataset.task + '"]' : cb.dataset.line !== undefined ? '[data-line="' + cb.dataset.line + '"][data-path="' + CSS.escape(cb.dataset.path || '') + '"]' : null;
  cb.classList.add('fx-pop'); setTimeout(() => { if (POP) { document.querySelectorAll('input[type=checkbox]' + POP).forEach((x) => x.classList.add('fx-pop')); POP = null; } }, 30);
}, true);

/* ---------- Activity snake (like the GitHub contribution snake) ---------- */
function startSnake() {
  const wrap = document.querySelector('#main .heat-wrap');
  if (!wrap || wrap.dataset.snake || !fxOn('snake')) return;
  wrap.dataset.snake = '1';
  const heat = wrap.querySelector('.heat'), cells = [...heat.children], ROWS = 7, COLS = Math.ceil(cells.length / ROWS);
  const cellAt = (p) => cells[p.c * ROWS + p.r];
  const usable = (p) => p.c >= 0 && p.c < COLS && p.r >= 0 && p.r < ROWS && cellAt(p) && cellAt(p).style.visibility !== 'hidden';
  const food = () => cells.map((el, i) => ({ el, c: Math.floor(i / ROWS), r: i % ROWS })).filter((x) => +x.el.dataset.l > 0 && !x.el.classList.contains('eaten'));
  const layer = document.createElement('div'); layer.className = 'snake'; wrap.appendChild(layer);
  const LEN = 6, segs = Array.from({ length: LEN }, (_, i) => { const d = document.createElement('i'); d.style.opacity = (1 - i / (LEN + 2)).toFixed(2); layer.appendChild(d); return d; });
  let body = Array.from({ length: LEN }, () => ({ c: 0, r: 0 })), resting = 0;
  const draw = () => {
    segs.forEach((seg, i) => {
      const el = cellAt(body[i]); if (!el) return;
      const w = el.offsetWidth, shrink = i ? Math.max(0.55, 1 - i * 0.07) : 1.08, sz = w * shrink, off = (w - sz) / 2;
      seg.style.width = seg.style.height = sz + 'px';
      seg.style.transform = `translate(${el.offsetLeft + off}px, ${el.offsetTop + off}px)`;
    });
  };
  // Route: 1) crawl through every empty square, steering around busy days; 2) then hunt and eat the busy days; 3) grid grows back, repeat
  const key = (p) => p.c * ROWS + p.r;
  const isFood = (p) => { const el = cellAt(p); return el && +el.dataset.l > 0 && !el.classList.contains('eaten'); };
  let visited = new Set(), phase = 'explore';
  const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  // Breadth-first search from the head to the nearest square that matches `goal`, only stepping on squares `canStep` allows
  const bfs = (goal, canStep) => {
    const head = body[0], blocked = new Set(body.slice(1, -1).map(key));
    const prev = new Map([[key(head), null]]), q = [head];
    while (q.length) {
      const cur = q.shift();
      if ((cur.c !== head.c || cur.r !== head.r) && goal(cur)) {
        let p = cur; while (prev.get(key(p)) && (prev.get(key(p)).c !== head.c || prev.get(key(p)).r !== head.r)) p = prev.get(key(p));
        return p;
      }
      for (const [dc, dr] of DIRS) {
        const n = { c: cur.c + dc, r: cur.r + dr }, k = key(n);
        if (prev.has(k) || !usable(n) || blocked.has(k) || !canStep(n)) continue;
        prev.set(k, cur); q.push(n);
      }
    }
    return null;
  };
  const step = () => {
    if (!wrap.isConnected || !fxOn('snake')) { layer.remove(); delete wrap.dataset.snake; return; }
    if (resting > 0) { resting--; return setTimeout(step, 130); }
    let next = null;
    const allSpots = cells.map((_, i) => ({ c: Math.floor(i / ROWS), r: i % ROWS })).filter(usable);
    if (phase === 'explore') {
      const unvisitedEmpty = (p) => !isFood(p) && !visited.has(key(p));
      if (!allSpots.some(unvisitedEmpty)) phase = 'eat';
      else next = bfs(unvisitedEmpty, (p) => !isFood(p)) || bfs(unvisitedEmpty, () => true);
    }
    if (phase === 'eat') {
      if (!allSpots.some(isFood)) {
        cells.filter((x) => x.classList.contains('eaten')).forEach((x, i) => setTimeout(() => { x.classList.remove('eaten'); x.classList.add('regrow'); setTimeout(() => x.classList.remove('regrow'), 600); }, 40 * i));
        cells.forEach((x) => x.classList.remove('seen'));
        visited = new Set([key(body[0])]); phase = 'explore'; resting = 16;
        return setTimeout(step, 130);
      }
      next = bfs(isFood, () => true);
    }
    if (!next) { // boxed in by its own body: wiggle to a free square, or slide over itself if it must
      const around = DIRS.map(([dc, dr]) => ({ c: body[0].c + dc, r: body[0].r + dr })).filter(usable);
      next = around.find((p) => !body.slice(0, -1).some((b) => b.c === p.c && b.r === p.r)) || around[Math.floor(Math.random() * around.length)];
    }
    if (next) { body.unshift(next); body.pop(); }
    const here = cellAt(body[0]);
    visited.add(key(body[0]));
    if (here) {
      if (phase === 'eat' && +here.dataset.l > 0 && !here.classList.contains('eaten')) here.classList.add('eaten');
      else if (!(+here.dataset.l > 0)) here.classList.add('seen');
    }
    draw();
    setTimeout(step, phase === 'explore' ? 70 : 125);
  };
  draw(); setTimeout(step, 600);
}

/* ---------- Hooks into rendering ---------- */
let LAST_MAIN = '', LAST_DASH = 0;
function afterMain() {
  placeBackground(); if (BG.name !== 'none' && !BG.raf && BG.canvas && BG.canvas.isConnected) BG.raf = requestAnimationFrame(bgFrame);
  if (!featureOn('bits') || !fx().on) return;
  const key = S.view + '|' + (S.view === 'note' ? S.current + '|' + S.mode : '');
  const fresh = key !== LAST_MAIN; LAST_MAIN = key;
  const m = document.getElementById('main');
  if (fxOn('pill') && S.view === 'note') pillNav();
  if (S.view === 'dashboard') startSnake();
  if (!fresh) return;
  if (S.view === 'dashboard') {
    const h = m.querySelector('.page h1');
    if (fxOn('text') && h) { splitWords(h, 'fx-w'); setTimeout(() => { if (h.isConnected) { h.textContent = h.textContent; h.classList.add('fx-shiny'); } }, 1400); }
    if (fxOn('countUp') && Date.now() - LAST_DASH > 4000) m.querySelectorAll('.stat .v').forEach(countUp);
    LAST_DASH = Date.now();
    m.querySelectorAll('.note-card').forEach((c) => c.parentElement.classList.add('dash-recent'));
    startSnake();
    if (fxOn('list')) [...m.querySelectorAll('.page-in > *, .grid4 > .box, .row2 > .box')].forEach((el, i) => { el.classList.add('fx-in'); el.style.setProperty('--i', Math.min(i, 12)); });
  } else if (S.view === 'note') {
    if (fxOn('text')) {
      animateTitle(document.getElementById('title'));
      const arcade = (S.settings.theme || '') === 'arcade';
      m.querySelectorAll('.md h1, .md h2, .md h3').forEach((h, i) => { if (i > 7) return; if (arcade) decrypt(h); else splitWords(h, 'fx-w'); });
    }
    const md = m.querySelector('.preview .md, .md');
    if (fxOn('reveal') && S.mode === 'preview' && md) scrollReveal(md);
  } else if (fxOn('list')) {
    [...m.querySelectorAll('.th-card, .feat, .page-in > .box, .file-row, .cv-card')].slice(0, 40).forEach((el, i) => { el.classList.add('fx-in'); el.style.setProperty('--i', Math.min(i, 14)); });
    if (fxOn('text')) { const h = m.querySelector('.page h1'); if (h) splitWords(h, 'fx-w'); }
  }
}
function afterSidebar() {
  if (!fxOn('list')) { SEEN_TREE = null; return; }
  const rows = [...document.querySelectorAll('#sidebar .t-row, #sidebar .t-box')];
  const keyOf = (el) => (el.dataset.tpath || el.dataset.tfolder || (el.querySelector('[data-tfolder]') || {}).dataset?.tfolder + '#box');
  if (SEEN_TREE) SEEN = SEEN_TREE; else SEEN = new Set();
  SEEN_TREE = animateList(rows, keyOf);
}
function afterList() {
  if (!fxOn('list')) { SEEN_LIST = null; return; }
  const k = JSON.stringify(S.filter) + '|' + S.search;
  const cards = [...document.querySelectorAll('#list .note-card')];
  if (k !== LIST_KEY) { SEEN_LIST = null; LIST_KEY = k; }
  SEEN = SEEN_LIST || new Set();
  SEEN_LIST = animateList(cards, (el) => el.dataset.path || el.textContent.slice(0, 40));
}
function wrapRender(name, after) {
  const orig = window[name]; if (typeof orig !== 'function') return;
  window[name] = function (...a) { const r = orig.apply(this, a); try { after(); } catch (e) { console.warn('fx', e); } return r; };
}
wrapRender('renderMain', afterMain);
wrapRender('renderSidebar', afterSidebar);
wrapRender('renderList', afterList);
wrapRender('applyTheme', () => { applyFxClasses(); startBackground(); });

// Swipe Toast: replay the bounce each time a message shows
(() => {
  const t = document.getElementById('toast'); if (!t) return;
  let busy = false;
  new MutationObserver(() => {
    if (busy || t.classList.contains('hidden') || !fxOn('toast')) return;
    busy = true; t.classList.remove('fx-toast'); void t.offsetWidth; t.classList.add('fx-toast');
    setTimeout(() => { busy = false; }, 0);
  }).observe(t, { childList: true, characterData: true, subtree: true });
})();

/* ---------- Settings box (on the Themes page) ---------- */
function fxSettingsHtml() {
  const f = fx();
  const seg = (name, val, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(val) === String(v) ? 'on' : ''}" data-fx="${name}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const themeBg = (BACKGROUNDS.find((b) => b[0] === (THEME_BG[S.settings.theme || 'pendown'] || 'none')) || [, 'None'])[1];
  return `<div class="box" id="fxBox"><h2>Motion & effects <span style="font-weight:400;font-size:12px;color:var(--muted)">ideas from React Bits</span></h2>
    <div class="mention"><span><b>Animations and effects</b><br><span style="color:var(--muted);font-size:12px">${REDUCED ? 'Windows asks apps to reduce motion, so these start off. ' : ''}Turn everything off for a calm, still app.</span></span><button class="switch" role="switch" aria-checked="${f.on}" data-fxsw="on" aria-label="Animations and effects"></button></div>
    <div class="th-row"><span>Animated background</span><select data-fxsel="bg">${[['theme', 'Theme default (' + themeBg + ')'], ...BACKGROUNDS].map(([v, l]) => `<option value="${v}" ${f.bg === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="th-row"><span>Show the background</span>${seg('where', f.where, [['dashboard', 'On the dashboard'], ['app', 'Behind the whole app (glass panels)']])}</div>
    <div class="th-row"><span>Background strength</span><span style="display:flex;align-items:center;gap:10px"><input type="range" min="15" max="100" value="${f.amount}" data-fxrange="amount"><b class="fx-amt">${f.amount}%</b></span></div>
    <div class="fx-grid">${FX_TOGGLES.map(([k, l, d]) => `<div class="mention"><span>${l}<br><span style="color:var(--muted);font-size:12px">${d}</span></span><button class="switch" role="switch" aria-checked="${!!f[k]}" data-fxsw="${k}" aria-label="${l}"></button></div>`).join('')}</div>
  </div>`;
}
function bindFxSettings(m) {
  $$('[data-fxsw]', m).forEach((b) => (b.onclick = () => setFx({ [b.dataset.fxsw]: b.getAttribute('aria-checked') !== 'true' })));
  $$('[data-fx]', m).forEach((b) => (b.onclick = () => setFx({ [b.dataset.fx]: b.dataset.v })));
  $$('[data-fxsel]', m).forEach((s) => (s.onchange = () => setFx({ [s.dataset.fxsel]: s.value })));
  const r = $('[data-fxrange]', m);
  if (r) { r.oninput = () => { $('.fx-amt', m).textContent = r.value + '%'; S.settings.fx = { ...(S.settings.fx || {}), amount: +r.value }; }; r.onchange = () => setFx({ amount: +r.value }); }
}
if (typeof renderThemes === 'function') {
  const orig = renderThemes;
  window.renderThemes = function (m) { orig(m); if (!featureOn('bits')) return; const inner = m.querySelector('.page-in'); if (inner) { inner.insertAdjacentHTML('beforeend', fxSettingsHtml()); bindFxSettings(m); } };
  EXTRA_VIEWS.themes = (m) => window.renderThemes(m);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && BG.name !== 'none' && !BG.raf) BG.raf = requestAnimationFrame(bgFrame); });
