/* PEN DOWN — navigation and status bar features */
'use strict';

/* =================== NAVIGATION =================== */

// Back / forward through the notes and pages you visited (Alt+← / Alt+→).
const HIST = { list: [], i: -1, moving: false };
function histPush() {
  if (HIST.moving || !featureOn('history')) return;
  const here = S.view === 'note' ? 'note:' + S.current : S.view === 'canvas' ? 'canvas:' + (S.canvasPath || '') : 'view:' + S.view;
  if (HIST.list[HIST.i] === here) return;
  HIST.list = HIST.list.slice(0, HIST.i + 1); HIST.list.push(here);
  if (HIST.list.length > 100) HIST.list.shift();
  HIST.i = HIST.list.length - 1;
}
function histGo(step) {
  if (!featureOn('history')) return;
  let j = HIST.i + step;
  while (j >= 0 && j < HIST.list.length) {
    const [kind, ...rest] = HIST.list[j].split(':'), key = rest.join(':');
    if (kind === 'note' && !S.notes.has(key)) { j += step; continue; }
    HIST.moving = true; HIST.i = j;
    if (kind === 'note') openNote(key); else if (kind === 'canvas' && typeof openCanvas === 'function') openCanvas(key); else go(key);
    HIST.moving = false;
    return;
  }
}

// Clickable breadcrumb trail: notebook › sub-notebook › note › current heading
function breadcrumbHtml(n) {
  if (!featureOn('crumbs')) return null;
  const parts = n.folder ? n.folder.split('/') : [];
  const trail = parts.map((p, i) => { const f = parts.slice(0, i + 1).join('/'); return `<button class="crumb-link" data-crumb="${esc(f)}">${esc(p)}</button>`; }).join('<span class="crumb-sep">›</span>');
  return `${trail}${trail ? '<span class="crumb-sep">›</span>' : ''}${typeof noteIcon === 'function' ? noteIcon(n.path, 13) + ' ' : ''}<b style="${typeof nameStyle === 'function' ? nameStyle('note', n.path) : ''}">${esc(n.name)}</b><span id="crumbHead"></span>`;
}
// Keep the last part of the trail on the heading you are reading or typing under.
function updateCrumbHeading() {
  const el = $('#crumbHead'); if (!el || !featureOn('crumbs')) return;
  let head = '';
  const sc = $('#previewScroll');
  if (S.mode === 'preview' && sc) {
    const top = sc.getBoundingClientRect().top + 80;
    for (const h of $$('#preview h1, #preview h2, #preview h3, #preview h4')) { if (h.getBoundingClientRect().top <= top) head = h.textContent; else break; }
  } else {
    const ed = $('#editor');
    if (ed) { const before = ed.value.slice(0, ed.selectionStart).split('\n').reverse().find((l) => /^#{1,6}\s/.test(l)); if (before) head = before.replace(/^#+\s*/, ''); }
  }
  el.innerHTML = head ? `<span class="crumb-sep">›</span><span style="color:var(--muted)">${esc(head)}</span>` : '';
}

// Homepage: what opens when the app starts.
async function openHomepage() {
  const h = featureOn('homepage') ? (S.settings.homepage || 'dashboard') : 'dashboard';
  if (h === 'today' && featureOn('journal')) return openDaily();
  if (h === 'last' && (S.settings.recent || []).find((p) => S.notes.has(p))) return openNote(S.settings.recent.find((p) => S.notes.has(p)));
  if (h.startsWith('note:') && S.notes.has(h.slice(5))) return openNote(h.slice(5));
  go('dashboard');
}

// Heading search: in Ctrl+O, start with # to jump to any heading in any note.
function headingItems(q) {
  const out = [];
  for (const n of realNotes()) n.headings.forEach((h, i) => out.push({ label: h.text, key: n.name, kind: 'note', path: n.path, run: () => { openNote(n.path, 'preview'); setTimeout(() => { const hs = $$('#preview h1, #preview h2, #preview h3, #preview h4, #preview h5, #preview h6'); if (hs[i]) hs[i].scrollIntoView({ block: 'start' }); }, 80); }, s: fuzzy(q, h.text) }));
  return out.filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 40);
}

/* =================== STATUS BAR =================== */
const SESSION = { start: null, words: 0 };
function sessionWords() {
  const total = realNotes().reduce((a, n) => a + n.words, 0);
  if (SESSION.start === null) SESSION.start = total;
  return total - SESSION.start;
}
function statusExtras() {
  const n = S.view === 'note' && S.current && S.notes.get(S.current);
  const bits = [];
  const ed = $('#editor');
  if (n && ed && featureOn('selwords') && ed.selectionEnd > ed.selectionStart) {
    const sel = ed.value.slice(ed.selectionStart, ed.selectionEnd);
    bits.push(`<span>${(sel.match(/[\p{L}\p{N}’']+/gu) || []).length} words selected</span>`);
  }
  if (n && ed && featureOn('cursor') && S.mode !== 'preview') {
    const before = ed.value.slice(0, ed.selectionStart).split('\n');
    bits.push(`<span>Ln ${before.length}, Col ${before[before.length - 1].length + 1}</span>`);
  }
  if (n && featureOn('readprogress') && S.mode === 'preview') {
    const sc = $('#previewScroll');
    if (sc && sc.scrollHeight > sc.clientHeight + 20) {
      const pct = Math.min(100, Math.round((sc.scrollTop / (sc.scrollHeight - sc.clientHeight)) * 100));
      const left = Math.max(0, Math.round((n.words / 230) * (1 - pct / 100)));
      bits.push(`<span>${pct}% read · ${left ? left + ' min left' : 'almost done'}</span>`);
    }
  }
  if (featureOn('session')) { const w = sessionWords(); bits.push(`<span title="Words added or removed since PEN DOWN opened">This session: ${w >= 0 ? '+' : '−'}${Math.abs(w).toLocaleString()} words</span>`); }
  if (n && featureOn('filepath')) bits.push(`<button data-act="copy-path" title="Click to copy the full path">${esc(n.path)}</button>`);
  if (featureOn('clock')) { const d = new Date(); bits.push(`<span>${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>`); }
  return bits.join('');
}
setInterval(() => { if (featureOn('clock')) renderStatus(); }, 30000);
document.addEventListener('selectionchange', () => { if (document.activeElement && document.activeElement.id === 'editor') { renderStatus(); updateCrumbHeading(); } });
document.addEventListener('scroll', (e) => { if (e.target && e.target.id === 'previewScroll') { renderStatus(); updateCrumbHeading(); } }, true);

/* =================== Hooks =================== */
Object.assign(actions, {
  'hist-back': () => histGo(-1),
  'hist-fwd': () => histGo(1),
  'copy-path': () => { const n = S.notes.get(S.current); if (n) { navigator.clipboard.writeText(S.root.replace(/[\\/]$/, '') + (S.root.includes('\\') ? '\\' : '/') + n.path.split('/').join(S.root.includes('\\') ? '\\' : '/')); toast('Copied the file path'); } }
});
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-crumb]');
  if (c) { S.filter = { type: 'folder', value: c.dataset.crumb }; S.view = 'note'; renderAll(); }
});
document.addEventListener('keydown', (e) => {
  if (e.altKey && !e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); histGo(e.key === 'ArrowLeft' ? -1 : 1); }
  // Ctrl+1 … Ctrl+9 open your starred notes in order.
  if (e.ctrlKey && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key) && featureOn('quickstar')) {
    const st = (S.settings.starred || []).filter((p) => S.notes.has(p));
    const p = st[+e.key - 1];
    if (p) { e.preventDefault(); openNote(p); } else if (st.length) { e.preventDefault(); toast(`You have ${st.length} starred note${st.length > 1 ? 's' : ''}. Ctrl+1 to Ctrl+${Math.min(9, st.length)} open them.`); }
  }
});
