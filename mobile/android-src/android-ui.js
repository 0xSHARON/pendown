/* PEN DOWN for Android — phone layout for the full app: top bar, slide-out sidebar, note list as its own
   screen, bottom bar, Android back button, and Android versions of the PDF reader, web clipper and file viewer. */
'use strict';
(() => {
  const Cap = window.Capacitor || null;
  const Plug = (n) => (Cap && Cap.Plugins && Cap.Plugins[n]) || null;
  const B = document.body;
  B.classList.add('mobile', 'android');

  /* ---------- Vault files are blob URLs on the phone ---------- */
  window.fileUrlOf = (rel) => window.PD_fileUrl(rel);

  /* ---------- Bars ---------- */
  const IC = {
    menu: 'M4 6h16M4 12h16M4 18h16', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5', plus: 'M12 5v14M5 12h14', sync: 'M21 12a9 9 0 0 1-15 6.7L3 16M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M3 21v-5h5',
    more: 'M12 6h.01M12 12h.01M12 18h.01', home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z', notes: 'M3 6h6l2 2h10v11H3z', today: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M9 15l2 2 4-4',
    tasks: 'M9 11l3 3 8-8M4 6h2M4 12h2M4 18h2', grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z', back: 'M15 18l-6-6 6-6', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', side: 'M3 4h18v16H3zM15 4v16'
  };
  const ic = (n, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
  const bar = document.createElement('header'); bar.id = 'mbar';
  bar.innerHTML = `<button data-m="drawer" aria-label="Notebooks and pages">${ic('menu')}</button><div id="mtitle">PEN DOWN</div><span id="msync"></span><button data-m="search" aria-label="Search">${ic('search')}</button><button data-m="new" aria-label="New note">${ic('plus')}</button><button data-m="more" aria-label="More">${ic('more')}</button>`;
  const nav = document.createElement('nav'); nav.id = 'mnav';
  nav.innerHTML = [['home', 'Home', 'home'], ['notes', 'Notes', 'notes'], ['today', 'Today', 'today'], ['tasks', 'Tasks', 'tasks'], ['pages', 'More', 'grid']].map(([k, l, i]) => `<button data-m="${k}">${ic(i)}<span>${l}</span></button>`).join('');
  const back = document.createElement('div'); back.id = 'mback';
  document.body.prepend(bar); document.body.appendChild(nav); document.body.appendChild(back);

  const close = () => B.classList.remove('drawer-open', 'list-open', 'right-open');
  const openDrawer = () => { B.classList.remove('list-open', 'right-open'); B.classList.add('drawer-open'); };
  back.onclick = close;

  function title() {
    if (S.view === 'note' && S.current && S.notes.get(S.current)) return S.notes.get(S.current).name;
    const names = { dashboard: 'Dashboard', calendar: 'Calendar', tasks: 'Tasks', graph: 'Graph', cards: 'Flashcards', pdfs: 'PDFs', pdf: S.pdf ? S.pdf.path.split('/').pop() : 'PDF', ask: 'Ask your notes', files: 'Files', canvases: 'Canvas', canvas: 'Canvas', features: 'Features', settings: 'Settings', themes: 'Themes', docs: 'Docs', mindmap: 'Mind map' };
    return names[S.view] || 'PEN DOWN';
  }
  function updateBars() {
    $('#mtitle').textContent = title();
    const v = S.view, on = v === 'dashboard' ? 'home' : v === 'tasks' ? 'tasks' : v === 'note' && S.current && /^\d{4}-\d{2}-\d{2}/.test((S.notes.get(S.current) || {}).name || '') ? 'today' : '';
    $$('#mnav button').forEach((b) => b.classList.toggle('on', b.dataset.m === on || (b.dataset.m === 'notes' && B.classList.contains('drawer-open'))));
  }

  /* ---------- Taps on the bars ---------- */
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const m = b.dataset.m;
    if (m === 'drawer' || m === 'notes') { B.classList.contains('drawer-open') ? close() : openDrawer(); updateBars(); return; }
    close();
    if (m === 'home') go('dashboard');
    if (m === 'today') actions['open-today']();
    if (m === 'tasks') go('tasks');
    if (m === 'search') palette(true);
    if (m === 'new') newNote();
    if (m === 'more') palette();
    if (m === 'pages') pagesSheet();
    updateBars();
  });
  // Every page the PC's icon strip has, as a grid
  function pagesSheet() {
    const items = [...document.querySelectorAll('#sidebar .ribbon .nav-item, #sidebar .nav.pages .nav-item')].map((n) => ({ act: n.dataset.act, label: n.getAttribute('title') || n.textContent.trim(), icon: n.querySelector('svg') ? n.querySelector('svg').outerHTML : '' }));
    const wrap = document.createElement('div'); wrap.className = 'msheet-wrap';
    wrap.innerHTML = `<div class="msheet"><div class="msheet-h">All pages</div><div class="mgrid">${items.map((it) => `<button data-act="${esc(it.act)}">${it.icon}<span>${esc(it.label.replace(/ · .*/, ''))}</span></button>`).join('')}
      <button data-mx="right">${ic('side')}<span>Connections</span></button><button data-mx="list">${ic('list')}<span>Note list</span></button><button data-mx="sync">${ic('sync')}<span>Sync now</span></button></div></div>`;
    wrap.onclick = (e) => { const x = e.target.closest('[data-mx]'); if (x) { const k = x.dataset.mx; if (k === 'right') { B.classList.add('right-open'); } if (k === 'list') B.classList.add('list-open'); if (k === 'sync') gitSyncNow(); } if (e.target === wrap || e.target.closest('button')) wrap.remove(); };
    document.body.appendChild(wrap);
  }

  /* ---------- Sidebar drawer and note list screen ---------- */
  // Anything in the sidebar that filters notes shows the note list; anything that opens a page closes the drawer.
  document.addEventListener('click', (e) => {
    const t = e.target.closest('#sidebar [data-act], #sidebar .t-file, #sidebar .t-folder, #sidebar [data-open]'); if (!t) return;
    const a = t.dataset.act || '';
    setTimeout(() => {
      if (/^filter-/.test(a)) { B.classList.remove('drawer-open'); B.classList.add('list-open'); }
      else if (t.classList.contains('t-folder')) return; // opening a folder in the tree keeps the drawer open
      else if (a !== 'toggle-dark' && a !== 'new-folder' && !t.closest('.t-tools')) close();
      updateBars();
    }, 0);
  }, true);
  document.addEventListener('click', (e) => { if (e.target.closest('#list .note-card')) setTimeout(() => { B.classList.remove('list-open'); updateBars(); }, 0); }, true);

  /* ---------- Hooks into rendering ---------- */
  const wrapFn = (name, after) => { const o = window[name]; if (typeof o !== 'function') return; window[name] = function (...a) { const r = o.apply(this, a); try { after(...a); } catch (err) { console.warn(err); } return r; }; };
  wrapFn('renderAll', () => { updateBars(); });
  wrapFn('openNote', () => { B.classList.remove('drawer-open', 'list-open'); updateBars(); });
  wrapFn('go', () => { B.classList.remove('drawer-open', 'list-open', 'right-open'); updateBars(); });

  /* ---------- Sync state in the top bar ---------- */
  window.PD_syncStep = (s) => { const el = $('#msync'); if (!el) return; el.innerHTML = s ? `<span class="mspin">${ic('sync', 16)}</span>` : ''; el.title = s || ''; };

  /* ---------- Android back button ---------- */
  function onBack() {
    const sheet = document.querySelector('.msheet-wrap, .fx-viewer'); if (sheet) { sheet.remove(); return; }
    const ov = $('#overlay'); if (ov && !ov.classList.contains('hidden')) { closeModal(); return; }
    const ctx = document.querySelector('.ctx-menu'); if (ctx && typeof hideMenu === 'function') { hideMenu(); return; }
    if (B.classList.contains('drawer-open') || B.classList.contains('list-open') || B.classList.contains('right-open')) { close(); updateBars(); return; }
    const br = $('#browser'); if (br && !br.classList.contains('hidden')) { br.classList.add('hidden'); br.innerHTML = ''; return; }
    if (typeof histGo === 'function' && typeof HIST !== 'undefined' && HIST.i > 0) { histGo(-1); return; }
    if (S.view !== 'dashboard') { go('dashboard'); return; }
    const A = Plug('App'); if (A) (A.minimizeApp || A.exitApp).call(A);
  }
  const A = Plug('App');
  if (A) {
    A.addListener('backButton', onBack);
    A.addListener('pause', async () => { try { const cur = S.current && S.notes.get(S.current); if (S.dirty && cur && typeof saveNow === 'function') await saveNow(cur.path, cur.content); const g = S.settings.git || {}; if (g.connected && g.onClose !== false) api.gitSync(); } catch {} });
  }
  window.PD_back = onBack;

  /* ---------- In-app browser: open the page, or clip it into a note ---------- */
  window.openUrl = function (url) {
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    const wrap = document.createElement('div'); wrap.className = 'msheet-wrap';
    wrap.innerHTML = `<div class="msheet"><div class="msheet-h">${esc(url.replace(/^https?:\/\//, '').slice(0, 60))}</div>
      <div class="mlist"><button data-u="open">Open the page</button>${featureOn('web') ? '<button data-u="clip">Save page as note (Clippings)</button>' : ''}<button data-u="copy">Copy link</button></div></div>`;
    wrap.onclick = async (e) => {
      const b = e.target.closest('[data-u]'); if (e.target === wrap || b) wrap.remove(); if (!b) return;
      if (b.dataset.u === 'open') api.openExternal(url);
      if (b.dataset.u === 'copy') { try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch {} }
      if (b.dataset.u === 'clip') clip(url);
    };
    document.body.appendChild(wrap);
  };
  async function clip(url) {
    toast('Saving the page…');
    try {
      const H = Plug('CapacitorHttp');
      const html = H ? (await H.get({ url, headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android) PEN DOWN' }, responseType: 'text' })).data : await (await fetch(url)).text();
      const doc = new DOMParser().parseFromString(String(html), 'text/html');
      doc.querySelectorAll('script,style,noscript,nav,footer,header,aside,form,iframe,svg').forEach((x) => x.remove());
      const t = (doc.querySelector('meta[property="og:title"]') || {}).content || doc.title || 'Web clip';
      const desc = (doc.querySelector('meta[name=description]') || doc.querySelector('meta[property="og:description"]') || {}).content || '';
      const root = doc.querySelector('article') || doc.querySelector('main') || doc.body;
      const lines = []; root.querySelectorAll('h1,h2,h3,p,li,blockquote,pre').forEach((el) => { const s = el.textContent.replace(/\s+/g, ' ').trim(); if (s.length < 2) return; const tag = el.tagName; lines.push(tag === 'H1' ? '# ' + s : tag === 'H2' ? '## ' + s : tag === 'H3' ? '### ' + s : tag === 'LI' ? '- ' + s : tag === 'BLOCKQUOTE' ? '> ' + s : s); });
      const title = cleanName(t.trim().slice(0, 90) || 'Web clip'), p = await uniquePath('Clippings', title);
      await writeNote(p, `---\nsource: ${url}\nclipped: ${today()}\ntags: clipping\n---\n# ${title}\n\n[Open original](${url})\n\n${desc ? '> ' + desc.replace(/\n/g, ' ') + '\n\n' : ''}${lines.slice(0, 400).join('\n\n')}\n\n## My notes\n\n`);
      toast('Saved to Clippings/' + title); openNote(p, 'preview');
    } catch (e) { toast('Could not save that page: ' + (e.message || e)); }
  }

  /* ---------- Files that are not notes: images, audio, video ---------- */
  window.PD_showFile = (rel) => {
    const url = fileUrlOf(rel), name = rel.split('/').pop();
    let inner = `<div class="fxv-msg">“${esc(name)}” opens on your PC.<br><span>The phone keeps a copy so it stays in sync.</span></div>`;
    if (IMG_RE.test(rel)) inner = `<img src="${esc(url)}" alt="${esc(name)}">`;
    else if (/\.(mp3|wav|m4a|ogg|flac)$/i.test(rel)) inner = `<audio controls src="${esc(url)}"></audio>`;
    else if (/\.(mp4|webm|mov)$/i.test(rel)) inner = `<video controls playsinline src="${esc(url)}"></video>`;
    const v = document.createElement('div'); v.className = 'fx-viewer'; v.innerHTML = `<div class="fxv-top"><b>${esc(name)}</b><button aria-label="Close">✕</button></div><div class="fxv-body">${inner}</div>`;
    v.onclick = (e) => { if (e.target.closest('button') || e.target === v) v.remove(); };
    document.body.appendChild(v);
  };

  /* ---------- PDF reader (pdf.js), with the same notes panel as the PC ---------- */
  let pdfjs = null;
  const loadPdfJs = async () => { if (pdfjs) return pdfjs; pdfjs = await import('./vendor/pdfjs/pdf.min.js'); pdfjs.GlobalWorkerOptions.workerSrc = './vendor/pdfjs/pdf.worker.min.js'; return pdfjs; };
  window.renderPdfView = async function (m) {
    const { path, page } = S.pdf || {};
    if (!path) { S.view = 'pdfs'; return renderAll(); }
    const np = pdfNotePath(path), note = S.notes.get(np);
    m.innerHTML = `<div class="toolbar"><button class="btn sm" data-act="go-pdfs">${icon('back', 14)}PDFs</button><div class="crumb"><b>${esc(pdfName(path))}</b></div>
      <label class="pdf-pg">Page <input id="pdfPage" type="number" min="1" value="${page || 1}"> <span id="pdfOf"></span></label><button class="btn sm" id="pdfLink">Copy page link</button><button class="btn sm" id="pdfNotesBtn">Notes</button></div>
      <div class="pdf-wrap"><div id="pdfPages" class="pdf-pages"><div class="empty">Opening…</div></div>
        <div id="pdfSide" class="pdf-side"><div class="pdf-side-h"><b>Notes</b><button class="btn sm" id="pdfAddPage">+ Note for page</button></div>
        <textarea class="editor" id="pdfNotes" placeholder="Write notes while you read.">${esc(note ? note.content : `# Notes on ${pdfName(path)}\n\n`)}</textarea></div></div>`;
    const ta = $('#pdfNotes'), host = $('#pdfPages'), pg = $('#pdfPage');
    let timer = null; ta.oninput = () => { clearTimeout(timer); timer = setTimeout(() => writeNote(np, ta.value), 600); };
    const cur = () => Math.max(1, +pg.value || 1), link = () => `[[${pdfName(path)}#page=${cur()}]]`;
    $('#pdfLink').onclick = async () => { try { await navigator.clipboard.writeText(link()); } catch {} toast('Copied ' + link() + ' — paste it in any note'); };
    $('#pdfAddPage').onclick = () => { ta.value += (ta.value && !ta.value.endsWith('\n') ? '\n' : '') + `- p.${cur()} ${link()} `; ta.oninput(); ta.focus(); };
    $('#pdfNotesBtn').onclick = () => $('#pdfSide').classList.toggle('open');
    try {
      const lib = await loadPdfJs(), bytes = window.PD_fileBytes(path);
      if (!bytes) { host.innerHTML = '<div class="empty">This PDF is not on the phone yet. Sync to download it.</div>'; return; }
      const doc = await lib.getDocument({ data: new Uint8Array(bytes.slice(0)) }).promise;
      $('#pdfOf').textContent = 'of ' + doc.numPages; host.innerHTML = '';
      const width = Math.min(host.clientWidth - 16, 1000), dpr = Math.min(2, devicePixelRatio || 1), slots = [];
      for (let i = 1; i <= doc.numPages; i++) { const d = document.createElement('div'); d.className = 'pdf-page'; d.dataset.page = i; d.style.minHeight = Math.round(width * 1.3) + 'px'; host.appendChild(d); slots.push(d); }
      const drawn = new Set();
      const draw = async (i) => {
        if (drawn.has(i)) return; drawn.add(i);
        const pgObj = await doc.getPage(i), vp0 = pgObj.getViewport({ scale: 1 }), scale = width / vp0.width, vp = pgObj.getViewport({ scale: scale * dpr });
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = width + 'px'; c.style.height = (vp.height / dpr) + 'px';
        await pgObj.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        const slot = slots[i - 1]; slot.style.minHeight = ''; slot.innerHTML = ''; slot.appendChild(c);
      };
      const io = new IntersectionObserver((ents) => ents.forEach((en) => { const i = +en.target.dataset.page; if (en.isIntersecting) { draw(i); if (en.intersectionRatio > 0.3) { pg.value = i; S.pdf.page = i; } } }), { root: host, rootMargin: '600px 0px', threshold: [0, 0.3] });
      slots.forEach((s) => io.observe(s));
      const jump = (n) => { n = Math.min(doc.numPages, Math.max(1, n)); draw(n).then(() => slots[n - 1].scrollIntoView({ block: 'start' })); };
      pg.onchange = () => jump(cur()); pg.onkeydown = (e) => { if (e.key === 'Enter') jump(cur()); };
      if ((page || 1) > 1) jump(page);
    } catch (e) { host.innerHTML = `<div class="empty">Could not open this PDF (${esc(e.message || e)}).</div>`; }
  };

  /* ---------- First run and helpful defaults ---------- */
  document.addEventListener('DOMContentLoaded', () => setTimeout(updateBars, 600));
  window.addEventListener('online', () => { const g = S.settings && S.settings.git; if (g && g.connected) gitSyncNow(true); });
})();
