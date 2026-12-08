/* PEN DOWN phone app — your vault on Android, synced through GitHub with PEN DOWN on your PC. */
'use strict';

/* ---------- Native bits (Capacitor) — all optional so the app also runs in a browser for testing ---------- */
const Cap = window.Capacitor || null;
const Plug = (n) => (Cap && Cap.Plugins && Cap.Plugins[n]) || null;
function openExternal(url) { const B = Plug('Browser'); if (B) B.open({ url }); else window.open(url, '_blank', 'noopener'); }

/* ---------- Storage: every note is kept on the phone in IndexedDB ---------- */
const DB = {
  db: null,
  open() { return new Promise((res, rej) => { const r = indexedDB.open('pendown', 1); r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'path' }); r.onsuccess = () => { this.db = r.result; res(); }; r.onerror = () => rej(r.error); }); },
  tx(mode) { return this.db.transaction('files', mode).objectStore('files'); },
  all() { return new Promise((res, rej) => { const r = this.tx('readonly').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  put(rec) { return new Promise((res, rej) => { const r = this.tx('readwrite').put(rec); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); },
  del(path) { return new Promise((res, rej) => { const r = this.tx('readwrite').delete(path); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); },
  clear() { return new Promise((res, rej) => { const r = this.tx('readwrite').clear(); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); }
};
const store = {
  all: async () => [...S.notes.values()],
  put: async (rec) => { S.notes.set(rec.path, rec); await DB.put(rec); },
  del: async (path) => { S.notes.delete(path); await DB.del(path); }
};

/* ---------- Notes ---------- */
const nameOf = (p) => p.split('/').pop().replace(/\.md$/i, '');
const folderOf = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const live = () => [...S.notes.values()].filter((r) => !r.deleted);
const isTemplate = (r) => /^templates(\/|$)/i.test(folderOf(r.path));
const realNotes = () => live().filter((r) => !isTemplate(r));
const byName = (n) => live().find((r) => nameOf(r.path).toLowerCase() === String(n).toLowerCase());
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (s) => { const d = new Date(s + 'T12:00:00'); return WEEKDAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); };
const DUE_RE = /(?:📅|due:|@due\(?)\s*(\d{4}-\d{2}-\d{2})\)?/;
const TASK_RE = /^(\s*[-*+]\s+)\[( |x|X)\]\s?(.*)$/;
function tasksOf(rec) {
  const out = []; let fence = false;
  rec.content.split('\n').forEach((l, i) => { if (/^\s*```/.test(l)) fence = !fence; if (fence) return; const m = l.match(TASK_RE); if (m) { const due = (m[3].match(DUE_RE) || [])[1] || ''; out.push({ line: i, done: m[2] !== ' ', text: m[3].replace(DUE_RE, '').trim(), due, rec }); } });
  return out;
}
const allTasks = () => realNotes().flatMap(tasksOf);
const words = (s) => (s.replace(/^---[\s\S]*?---/, '').match(/\S+/g) || []).length;
function snippet(s) {
  return s.replace(/^---[\s\S]*?---/, '').replace(/```[\s\S]*?```/g, '').replace(/^#.*$/gm, '').replace(/^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]*$/gm, '')
    .replace(/^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]*/gm, '☐ ').replace(/^[ \t]*[-*+][ \t]+/gm, '• ').replace(DUE_RE, '').replace(/\s::\s/g, ' → ')
    .replace(/!?\[\[([^\]|#]+)(?:[^\]]*)\]\]/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^>\s*\[![^\]]+\]/gm, '').replace(/==/g, '').replace(/[#>*_`[\]~]/g, '').replace(/\s+/g, ' ').trim().slice(0, 140);
}
async function writeNote(path, content) {
  const old = S.notes.get(path);
  if (old && old.content === content && !old.deleted) return;
  await store.put({ path, content, base: old ? old.base : null, deleted: false, dirty: true, mtime: Date.now() });
  markDirty();
}
async function uniquePath(folder, name) {
  const clean = String(name || '').replace(/[\\/:*?"<>|#^[\]]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Untitled';
  let p = (folder ? folder + '/' : '') + clean + '.md', i = 2;
  while (S.notes.has(p) && !S.notes.get(p).deleted) p = (folder ? folder + '/' : '') + clean + ' ' + i++ + '.md';
  return p;
}
async function removeNote(path) {
  const rec = S.notes.get(path); if (!rec) return;
  if (rec.base) await store.put({ ...rec, deleted: true, mtime: Date.now() }); else await store.del(path);
  markDirty();
}
async function renameNote(path, newName) {
  const rec = S.notes.get(path); if (!rec) return path;
  const to = await uniquePath(folderOf(path), newName);
  if (to === path) return path;
  await store.put({ path: to, content: rec.content, base: null, deleted: false, mtime: Date.now() });
  await removeNote(path);
  return to;
}

/* ---------- Daily notes: same rules as the PC (finds yours wherever they are, follows your folder pattern) ---------- */
function findDaily(date) {
  const plain = `Daily notes/${date}.md`;
  if (S.notes.has(plain) && !S.notes.get(plain).deleted) return plain;
  let best = null;
  for (const r of live()) { if (isTemplate(r)) continue; const n = nameOf(r.path); if (n === date || (n.startsWith(date) && !/^\d/.test(n.slice(date.length)))) if (!best || r.path.length < best.length) best = r.path; }
  return best;
}
function dailyPathFor(date) {
  const found = findDaily(date); if (found) return found;
  const dated = live().filter((r) => /^\d{4}-\d{2}-\d{2}/.test(nameOf(r.path)) && !isTemplate(r)).sort((a, b) => nameOf(b.path).localeCompare(nameOf(a.path)));
  const ex = dated[0]; if (!ex) return `Daily notes/${date}.md`;
  const exName = nameOf(ex.path), exDate = exName.slice(0, 10), d0 = new Date(exDate + 'T12:00:00'), d1 = new Date(date + 'T12:00:00');
  const swap = (str) => str.split(WEEKDAYS[d0.getDay()]).join(WEEKDAYS[d1.getDay()]).split(WEEKDAYS[d0.getDay()].slice(0, 3)).join(WEEKDAYS[d1.getDay()].slice(0, 3))
    .split(MONTHS[d0.getMonth()]).join(MONTHS[d1.getMonth()]).split(MONTHS[d0.getMonth()].slice(0, 3)).join(MONTHS[d1.getMonth()].slice(0, 3));
  const folder = folderOf(ex.path).split('/').map((seg) => swap(seg.split(exDate).join(date)).replace(new RegExp('(^|\\D)' + exDate.slice(0, 4) + '(?=\\D|$)'), '$1' + date.slice(0, 4)).replace(new RegExp('(^|\\D)' + exDate.slice(5, 7) + '(?=\\D|$)'), '$1' + date.slice(5, 7))).join('/');
  return (folder ? folder + '/' : '') + swap(date + exName.slice(10)) + '.md';
}
function fillTemplate(text, title, date) {
  const d = new Date(date + 'T12:00:00');
  return text.replace(/\{\{\s*date\s*\}\}/g, date).replace(/\{\{\s*title\s*\}\}/g, title).replace(/\{\{\s*time\s*\}\}/g, new Date().toTimeString().slice(0, 5))
    .replace(/\{\{\s*weekday\s*\}\}/g, WEEKDAYS[d.getDay()]).replace(/\{\{\s*longdate\s*\}\}/g, longDate(date)).replace(/\{\{\s*yesterday\s*\}\}/g, addDays(date, -1)).replace(/\{\{\s*tomorrow\s*\}\}/g, addDays(date, 1));
}
async function ensureDaily(date) {
  const p = dailyPathFor(date);
  if (S.notes.has(p) && !S.notes.get(p).deleted) return p;
  const tpl = live().find((r) => isTemplate(r) && /daily/i.test(nameOf(r.path)));
  await writeNote(p, tpl ? fillTemplate(tpl.content, date, date) : `# ${longDate(date)}\n\n## Tasks\n- [ ] \n\n## Notes\n\n`);
  return p;
}
async function capture(text) {
  const p = await ensureDaily(today()), rec = S.notes.get(p);
  const isTask = /^\[\s?\]\s*/.test(text) || /^todo[:\s]/i.test(text);
  const line = isTask ? '- [ ] ' + text.replace(/^\[\s?\]\s*|^todo[:\s]\s*/i, '') : '- ' + text;
  const body = rec.content.replace(/\n*$/, '\n');
  await writeNote(p, body.replace(/^- \[ \] $/m, '').replace(/\n{3,}/g, '\n\n') + line + '\n');
  return p;
}

/* ---------- Sync with GitHub ---------- */
const SYNC = { busy: false, timer: 0, step: '', error: '' };
const syncCfg = () => S.settings.sync || null;
function dirtyCount() { let n = 0; for (const r of S.notes.values()) if (r.deleted || !r.base || r.dirty) n++; return n; }
function markDirty() {
  if (syncCfg() && S.settings.autoSync !== false) { clearTimeout(SYNC.timer); SYNC.timer = setTimeout(() => syncNow(true), 20000); }
  updateSyncChip();
}
async function syncNow(quiet) {
  const cfg = syncCfg(); if (!cfg || SYNC.busy) return;
  if (navigator.onLine === false) { SYNC.error = 'Offline — will sync when you are back online.'; updateSyncChip(); return; }
  SYNC.busy = true; SYNC.error = ''; updateSyncChip();
  try {
    const r = await syncVault(cfg, store, (s) => { SYNC.step = s; updateSyncChip(); });
    for (const rec of [...S.notes.values()]) if (rec.dirty && rec.base && !rec.deleted) { rec.dirty = false; await DB.put(rec); }
    await saveSettings({ lastSync: Date.now(), lastSyncSummary: r });
    if (!quiet || r.pulled || r.conflicts.length) {
      const parts = []; if (r.pulled) parts.push(`${r.pulled} from GitHub`); if (r.pushed) parts.push(`${r.pushed} sent`);
      toast(r.conflicts.length ? `Synced. ${r.conflicts.length} note changed in both places — kept both versions.` : parts.length ? 'Synced: ' + parts.join(', ') : 'Everything is up to date');
    }
    if (r.pulled || r.removed || r.conflicts.length) render();
  } catch (e) { SYNC.error = e.message || String(e); if (!quiet) toast(SYNC.error); }
  SYNC.busy = false; SYNC.step = ''; updateSyncChip();
}
function ago(ms) { const s = Math.round((Date.now() - ms) / 1000); return s < 50 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; }
function syncChipHtml() {
  if (!syncCfg()) return `<button class="chip" data-go="settings">${ic('cloudoff', 14)}Not syncing</button>`;
  if (SYNC.busy) return `<span class="chip busy">${ic('sync', 14)}${esc(SYNC.step || 'Syncing…')}</span>`;
  if (SYNC.error) return `<button class="chip err" data-act="sync">${ic('alert', 14)}Sync problem · tap to retry</button>`;
  const d = dirtyCount();
  return `<button class="chip" data-act="sync">${ic('sync', 14)}${d ? d + ' change' + (d === 1 ? '' : 's') + ' to sync' : S.settings.lastSync ? 'Synced ' + ago(S.settings.lastSync) : 'Sync now'}</button>`;
}
function updateSyncChip() { $$('.sync-slot').forEach((el) => (el.innerHTML = syncChipHtml())); }

/* ---------- Icons ---------- */
const ICONS = {
  home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z', notes: 'M3 6h6l2 2h10v11H3z', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5',
  tasks: 'M9 11l3 3 8-8M4 6h2M4 12h2M4 18h2', settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.1 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  back: 'M15 18l-6-6 6-6', plus: 'M12 5v14M5 12h14', note: 'M14 3H6v18h12V7zM14 3v4h4', folder: 'M3 6h6l2 2h10v11H3z', edit: 'M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4z',
  read: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', more: 'M12 6h.01M12 12h.01M12 18h.01', sync: 'M21 12a9 9 0 0 1-15 6.7L3 16M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M3 21v-5h5',
  cloudoff: 'M2 2l20 20M5.8 8.2A6 6 0 0 0 7 20h11a4 4 0 0 0 1.5-.3M21 15.5A4 4 0 0 0 18 10h-1.3A8 8 0 0 0 9 4.2', alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  today: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M9 15l2 2 4-4', trash: 'M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15', chev: 'M9 6l6 6-6 6', star: 'M12 2l3 7h7l-5.5 4 2 7-6.5-4.5L5.5 20l2-7L2 9h7z'
};
const ic = (n, s = 20) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || n}"/></svg>`;

/* ---------- Markdown ---------- */
function renderMd(rec) {
  let md = rec.content.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const parts = md.split(/(```[\s\S]*?```)/g);
  md = parts.map((p, i) => i % 2 ? p : p
    .replace(/!?\[\[([^\]|#]+)(#[^\]|]+)?(?:\|([^\]]+))?\]\]/g, (_, n, h, label) => `<a class="wikilink${byName(n.trim()) ? '' : ' missing'}" data-link="${esc(n.trim())}">${esc(label || n.trim() + (h ? ' › ' + h.slice(1) : ''))}</a>`)
    .replace(/==([^=\n]+)==/g, '<mark>$1</mark>')
    .replace(/(^|[\s(])#([\p{L}\p{N}_/-]+)/gu, (m, a, t) => /^\d+$/.test(t) ? m : `${a}<a class="tag" data-tag="${esc(t)}">#${esc(t)}</a>`)
    .replace(/^(\s*.+?)\s+::\s+(.+)$/gm, (m, q, a) => (/^\s*[-*+>|#]/.test(q) ? m : `<div class="fc"><span class="fq">${q}</span><span class="fa">${a}</span></div>`))).join('');
  const box = document.createElement('div'); box.className = 'md';
  box.innerHTML = marked.parse(md, { gfm: true, breaks: false });
  box.querySelectorAll('script,iframe,object,embed,style,link,meta,form').forEach((x) => x.remove());
  box.querySelectorAll('*').forEach((el) => [...el.attributes].forEach((a) => { if (/^on/i.test(a.name) || (/^(href|src)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name); }));
  box.querySelectorAll('blockquote').forEach((bq) => {
    const p = bq.firstElementChild; if (!p) return;
    const m = p.innerHTML.match(/^\[!(\w+)\][-+]?\s*([^<\n]*)/); if (!m) return;
    const div = document.createElement('div'); div.className = 'callout ' + m[1].toLowerCase();
    p.innerHTML = p.innerHTML.slice(m[0].length).replace(/^<br>\s*/, '');
    div.innerHTML = `<div class="ct">${esc(m[2].trim() || m[1][0].toUpperCase() + m[1].slice(1))}</div>` + bq.innerHTML; bq.replaceWith(div);
  });
  const tasks = tasksOf(rec);
  box.querySelectorAll('li > input[type=checkbox]').forEach((cb, i) => { cb.disabled = false; cb.dataset.task = i; cb.dataset.line = tasks[i] ? tasks[i].line : -1; const li = cb.parentElement; li.classList.add('task'); if (cb.checked) li.classList.add('done'); });
  box.querySelectorAll('a[href]').forEach((a) => { const h = a.getAttribute('href'); if (/^https?:/i.test(h)) { a.classList.add('ext'); a.dataset.url = h; a.removeAttribute('href'); } });
  box.querySelectorAll('img').forEach((img) => { if (!/^https?:|^data:/i.test(img.getAttribute('src') || '')) img.replaceWith(Object.assign(document.createElement('span'), { className: 'pill', textContent: '🖼 ' + (img.alt || 'image (open on PC)') })); });
  return box;
}
async function toggleTask(path, line) {
  const rec = S.notes.get(path); if (!rec || line < 0) return;
  const lines = rec.content.split('\n'), m = lines[line] && lines[line].match(TASK_RE); if (!m) return;
  lines[line] = m[1] + '[' + (m[2] === ' ' ? 'x' : ' ') + '] ' + m[3];
  await writeNote(path, lines.join('\n'));
}

/* ---------- Navigation ---------- */
const NAV = { stack: [], view: 'home', p: {} };
function go(view, p = {}, push = true) {
  if (push && !(NAV.view === view && JSON.stringify(NAV.p) === JSON.stringify(p))) NAV.stack.push({ view: NAV.view, p: NAV.p, y: ($('#view') || {}).scrollTop || 0 });
  if (NAV.stack.length > 60) NAV.stack.shift();
  NAV.view = view; NAV.p = p; render(); const v = $('#view'); if (v) v.scrollTop = 0;
}
function back() {
  if ($('.sheet-wrap')) return closeSheet();
  const prev = NAV.stack.pop();
  if (!prev) { const A = Plug('App'); if (A) A.minimizeApp ? A.minimizeApp() : A.exitApp(); return; }
  NAV.view = prev.view; NAV.p = prev.p; render(); const v = $('#view'); if (v) v.scrollTop = prev.y || 0;
}
const TABS = [['home', 'Home', 'home'], ['folder', 'Notes', 'notes'], ['search', 'Search', 'search'], ['tasks', 'Tasks', 'tasks'], ['settings', 'Settings', 'settings']];

/* ---------- Sheets (pop-up dialogs) ---------- */
function sheet(html, onReady) {
  closeSheet();
  const w = document.createElement('div'); w.className = 'sheet-wrap'; w.innerHTML = `<div class="sheet" role="dialog">${html}</div>`;
  w.addEventListener('click', (e) => { if (e.target === w) closeSheet(); });
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add('open'));
  if (onReady) onReady($('.sheet', w));
}
function closeSheet() { const w = $('.sheet-wrap'); if (w) w.remove(); }
function askText(title, value = '', placeholder = '') {
  return new Promise((res) => sheet(`<h3>${esc(title)}</h3><input class="field" id="askIn" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off"><div class="row end"><button class="btn" id="askNo">Cancel</button><button class="btn primary" id="askYes">OK</button></div>`, (s) => {
    const i = $('#askIn', s); setTimeout(() => { i.focus(); i.select(); }, 60);
    const done = (v) => { closeSheet(); res(v); };
    $('#askNo', s).onclick = () => done(null); $('#askYes', s).onclick = () => done(i.value.trim() || null);
    i.onkeydown = (e) => { if (e.key === 'Enter') done(i.value.trim() || null); };
  }));
}
function confirmSheet(title, text, yes = 'OK', danger) {
  return new Promise((res) => sheet(`<h3>${esc(title)}</h3><p class="muted">${text}</p><div class="row end"><button class="btn" id="cNo">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" id="cYes">${esc(yes)}</button></div>`, (s) => {
    $('#cNo', s).onclick = () => { closeSheet(); res(false); }; $('#cYes', s).onclick = () => { closeSheet(); res(true); };
  }));
}
function menuSheet(items) {
  return new Promise((res) => sheet(`<div class="menu">${items.map((it, i) => `<button data-i="${i}" class="${it.danger ? 'danger' : ''}">${it.icon ? ic(it.icon, 18) : ''}${esc(it.label)}</button>`).join('')}</div>`, (s) => {
    $$('[data-i]', s).forEach((b) => (b.onclick = () => { closeSheet(); res(items[+b.dataset.i].value); }));
  }));
}

/* ---------- Views ---------- */
function topBar(title, { backBtn = true, actions = '' } = {}) {
  return `<header class="top">${backBtn && NAV.stack.length ? `<button class="icon-btn" data-act="back" aria-label="Back">${ic('back', 22)}</button>` : ''}<h1 class="top-title">${title}</h1><div class="top-act">${actions}</div></header>`;
}
const noteRow = (r, sub) => `<button class="row-item" data-open="${esc(r.path)}"><span class="ri-ic">${ic('note', 18)}</span><span class="ri-main"><b>${esc(nameOf(r.path))}</b><span>${esc(sub ?? snippet(r.content) ?? '')}</span></span></button>`;
function dueLabel(d) {
  const t = today(), diff = Math.round((new Date(d + 'T12:00:00') - new Date(t + 'T12:00:00')) / 864e5);
  return diff < 0 ? ['Overdue · ' + -diff + ' day' + (diff === -1 ? '' : 's'), 'r'] : diff === 0 ? ['Today', 'o'] : diff === 1 ? ['Tomorrow', ''] : diff < 7 ? [WEEKDAYS[new Date(d + 'T12:00:00').getDay()], ''] : [d.slice(8) + ' ' + MONTHS[+d.slice(5, 7) - 1].slice(0, 3), ''];
}
const taskRow = (t, showSrc = true) => { const [lab, cls] = t.due ? dueLabel(t.due) : ['', '']; return `<label class="task-row"><input type="checkbox" ${t.done ? 'checked' : ''} data-tpath="${esc(t.rec.path)}" data-tline="${t.line}"><span class="tt${t.done ? ' done' : ''}">${esc(t.text) || '<i>empty task</i>'}${showSrc ? `<small data-open="${esc(t.rec.path)}">${esc(nameOf(t.rec.path))}</small>` : ''}</span>${lab ? `<span class="pill ${cls}">${esc(lab)}</span>` : ''}</label>`; };

function viewHome() {
  const t = today(), h = new Date().getHours(), greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const dp = findDaily(t), daily = dp && S.notes.get(dp);
  const open = allTasks().filter((x) => !x.done);
  const soon = open.filter((x) => x.due && x.due <= addDays(t, 7)).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 8);
  const recent = realNotes().sort((a, b) => b.mtime - a.mtime).slice(0, 6);
  return `${topBar('PEN DOWN', { backBtn: false, actions: '<span class="sync-slot"></span>' })}
  <div class="pad">
    <div class="muted small">${esc(longDate(t))}</div><h2 class="greet">${greet}</h2>
    <form class="capture" id="capForm"><input id="capIn" placeholder="Quick capture to today’s note…" autocomplete="off" enterkeyhint="send"><button class="btn primary" aria-label="Save">${ic('plus', 18)}</button></form>
    <div class="card today-card"><div class="tc-k">TODAY'S DAILY NOTE</div>
      ${daily ? `<div class="tc-meta">${words(daily.content)} words · ${tasksOf(daily).filter((x) => !x.done).length} open tasks</div>${tasksOf(daily).slice(0, 6).map((x) => taskRow(x, false)).join('')}` : '<div class="tc-meta">Not started yet.</div>'}
      <button class="btn primary" data-act="today">${daily ? 'Open' : 'Start'} today’s note</button></div>
    ${calendarHtml()}
    <div class="card"><div class="card-h">Due soon <button class="link" data-go="tasks">All tasks</button></div>${soon.map((x) => taskRow(x)).join('') || '<div class="muted small">Nothing due this week.</div>'}</div>
    <div class="card"><div class="card-h">Recently edited</div>${recent.map((r) => noteRow(r, (folderOf(r.path).split('/').pop() || 'Vault') + ' · ' + ago(r.mtime))).join('') || '<div class="muted small">No notes yet. Connect GitHub in Settings to bring your vault over, or start writing.</div>'}</div>
  </div>`;
}
function calendarHtml() {
  const m = S.calMonth || (S.calMonth = { y: new Date().getFullYear(), m: new Date().getMonth() });
  const first = new Date(m.y, m.m, 1), lead = (first.getDay() + 6) % 7, days = new Date(m.y, m.m + 1, 0).getDate(), t = today();
  const has = new Set(live().map((r) => (nameOf(r.path).match(/^(\d{4}-\d{2}-\d{2})/) || [])[1]).filter(Boolean));
  let cells = ''; for (let i = 0; i < lead; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) { const k = `${m.y}-${pad(m.m + 1)}-${pad(d)}`; cells += `<button class="cal-d${k === t ? ' today' : ''}${has.has(k) ? ' has' : ''}" data-day="${k}">${d}</button>`; }
  return `<div class="card cal"><div class="card-h"><button class="icon-btn sm" data-cal="-1" aria-label="Previous month">${ic('back', 18)}</button><span>${MONTHS[m.m]} ${m.y}</span><button class="icon-btn sm" data-cal="1" aria-label="Next month" style="transform:scaleX(-1)">${ic('back', 18)}</button></div>
    <div class="cal-grid">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<span class="cal-h">${d}</span>`).join('')}${cells}</div></div>`;
}
function viewFolder() {
  const f = NAV.p.folder || '', depth = f ? f.split('/').length : 0;
  const sub = new Map(); const here = [];
  for (const r of live()) {
    const fo = folderOf(r.path);
    if (fo === f) here.push(r);
    else if (!f || fo.startsWith(f + '/')) { const name = fo.slice(f ? f.length + 1 : 0).split('/')[0]; if (name) sub.set(name, (sub.get(name) || 0) + 1); }
  }
  const sortBy = S.settings.sortBy || 'name';
  here.sort(sortBy === 'name' ? (a, b) => nameOf(a.path).localeCompare(nameOf(b.path), undefined, { numeric: true }) : (a, b) => b.mtime - a.mtime);
  const folders = [...sub.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  const crumbs = f ? `<div class="crumbs"><button data-folder="">Vault</button>${f.split('/').map((p, i, a) => `<span>›</span><button data-folder="${esc(a.slice(0, i + 1).join('/'))}">${esc(p)}</button>`).join('')}</div>` : '';
  return `${topBar(f ? esc(f.split('/').pop()) : 'Notebooks', { backBtn: !!f, actions: `<button class="icon-btn" data-act="folder-menu" aria-label="More">${ic('more', 22)}</button>` })}
  <div class="pad">${crumbs}
    ${folders.map(([name, n], i) => `<button class="folder-row" data-folder="${esc((f ? f + '/' : '') + name)}" style="--h:var(--t${(depth ? (S.topIdx || 0) : i) % 8})"><span class="fr-ic">${ic('folder', 20)}</span><b>${esc(name)}</b><span class="muted small">${n}</span>${ic('chev', 18)}</button>`).join('')}
    ${here.map((r) => noteRow(r, ago(r.mtime))).join('')}
    ${!folders.length && !here.length ? `<div class="empty">${f ? 'This notebook is empty.' : 'No notes yet.'}<br>Tap + to write one.</div>` : ''}
  </div><button class="fab" data-act="new-note" aria-label="New note">${ic('plus', 26)}</button>`;
}
function viewNote() {
  const rec = S.notes.get(NAV.p.path);
  if (!rec || rec.deleted) return `${topBar('Note')}<div class="pad empty">This note is gone. It may have been deleted on another device.</div>`;
  const editing = NAV.p.edit;
  const crumbs = folderOf(rec.path) ? `<div class="crumbs small">${folderOf(rec.path).split('/').map((p, i, a) => `<button data-folder="${esc(a.slice(0, i + 1).join('/'))}">${esc(p)}</button>`).join('<span>›</span>')}</div>` : '';
  return `${topBar('', { actions: `<span class="sync-slot"></span><button class="icon-btn" data-act="toggle-edit" aria-label="${editing ? 'Read' : 'Edit'}">${ic(editing ? 'read' : 'edit', 22)}</button><button class="icon-btn" data-act="note-menu" aria-label="More">${ic('more', 22)}</button>` })}
  <div class="pad note">${crumbs}
    <input class="title-input" id="noteTitle" value="${esc(nameOf(rec.path))}" aria-label="Title" ${editing ? '' : 'readonly'}>
    ${editing ? `<div class="fmt-bar">${[['H', '# '], ['B', '**'], ['I', '*'], ['☐', '- [ ] '], ['•', '- '], ['[[ ]]', '[['], ['#', '#'], ['“', '> '], ['📅', 'due']].map(([l, v]) => `<button data-fmt="${esc(v)}">${l}</button>`).join('')}</div>
      <textarea id="editor" class="editor" spellcheck="true" autocapitalize="sentences">${esc(rec.content)}</textarea>` : `<div id="mdOut"></div>`}
  </div>`;
}
function viewSearch() {
  const q = (S.q || '').trim().toLowerCase();
  let res = [];
  if (q) res = realNotes().map((r) => { const n = nameOf(r.path).toLowerCase(), c = r.content.toLowerCase(); const score = n === q ? 3 : n.includes(q) ? 2 : c.includes(q) ? 1 : 0; return { r, score, i: c.indexOf(q) }; }).filter((x) => x.score).sort((a, b) => b.score - a.score || b.r.mtime - a.r.mtime).slice(0, 60);
  const ctx = (x) => { if (x.i < 0) return snippet(x.r.content); const s = x.r.content.slice(Math.max(0, x.i - 40), x.i + 80).replace(/\s+/g, ' '); return (x.i > 40 ? '…' : '') + s; };
  return `${topBar('Search', { backBtn: false })}<div class="pad"><input class="field big" id="searchIn" placeholder="Search all notes" value="${esc(S.q || '')}" autocomplete="off" enterkeyhint="search">
    ${q ? res.map((x) => noteRow(x.r, ctx(x))).join('') || '<div class="empty">No notes match.</div>' : `<div class="muted small" style="margin-top:14px">${realNotes().length} notes on this phone.</div>`}
    ${S.tag ? '' : ''}</div>`;
}
function viewTasks() {
  const t = today(), open = allTasks().filter((x) => !x.done && x.text);
  const groups = [['Overdue', open.filter((x) => x.due && x.due < t)], ['Today', open.filter((x) => x.due === t)], ['Upcoming', open.filter((x) => x.due > t).sort((a, b) => a.due.localeCompare(b.due))], ['No date', open.filter((x) => !x.due)]];
  return `${topBar('Tasks', { backBtn: false })}<div class="pad">${groups.filter((g) => g[1].length).map(([h, l]) => `<div class="card"><div class="card-h">${h} <span class="muted small">${l.length}</span></div>${l.slice(0, 80).map((x) => taskRow(x)).join('')}</div>`).join('') || '<div class="empty">No open tasks. Write <code>- [ ] something</code> in any note.</div>'}</div>`;
}
function viewTag() {
  const tag = NAV.p.tag.toLowerCase(), list = realNotes().filter((r) => new RegExp('(^|[\\s(])#' + tag.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '(?![\\p{L}\\p{N}_/-])', 'iu').test(r.content)).sort((a, b) => b.mtime - a.mtime);
  return `${topBar('#' + esc(NAV.p.tag))}<div class="pad">${list.map((r) => noteRow(r)).join('') || '<div class="empty">No notes with this tag.</div>'}</div>`;
}
function viewSettings() {
  const cfg = syncCfg(), sum = S.settings.lastSyncSummary;
  const themes = typeof THEMES !== 'undefined' ? THEMES : [];
  const cur = S.settings.theme || 'pendown', mode = S.settings.themeAuto === 'system' ? 'system' : S.settings.dark ? 'dark' : 'light';
  return `${topBar('Settings', { backBtn: false })}<div class="pad">
    <div class="card"><div class="card-h">Sync with your PC</div>
      ${cfg ? `<div class="kv"><span>Repository</span><b>${esc(cfg.owner + '/' + cfg.repo)}</b></div><div class="kv"><span>Branch</span><b>${esc(cfg.branch || 'main')}</b></div>
        <div class="kv"><span>Last sync</span><b>${S.settings.lastSync ? ago(S.settings.lastSync) : 'never'}</b></div>
        ${sum ? `<div class="muted small">Last time: ${sum.pulled} from GitHub, ${sum.pushed} sent${sum.conflicts && sum.conflicts.length ? `, ${sum.conflicts.length} kept as copies` : ''}.</div>` : ''}
        ${SYNC.error ? `<div class="err-box">${esc(SYNC.error)}</div>` : ''}
        <label class="switch-row"><span>Sync automatically<small>On opening, every change, and when you leave the app</small></span><input type="checkbox" id="autoSync" ${S.settings.autoSync !== false ? 'checked' : ''}></label>
        <div class="row"><button class="btn primary" data-act="sync">${ic('sync', 16)}Sync now</button><button class="btn" data-act="sync-setup">Change</button></div>`
      : `<p class="muted">Your notes stay on this phone. Connect the same GitHub repository your PC uses to keep both in step.</p><button class="btn primary" data-act="sync-setup">Connect GitHub</button>`}
    </div>
    <div class="card"><div class="card-h">Look</div>
      <div class="seg">${[['light', 'Light'], ['dark', 'Dark'], ['system', 'Phone setting']].map(([v, l]) => `<button class="${mode === v ? 'on' : ''}" data-mode="${v}">${l}</button>`).join('')}</div>
      <div class="theme-list">${themes.map((t) => { const pal = paletteFor(t, { accent: (t.def && t.def.accent) || '', scheme: 'analogous' }); const p = pal ? pal[S.settings.dark ? 'dark' : 'light'] : null; const bg = p ? p.bg : S.settings.dark ? '#1B1B1F' : '#F6F6F3', ac = p ? p.accent : S.settings.dark ? '#8B80FF' : '#4F46E5', tx = p ? p.text : S.settings.dark ? '#ECECF0' : '#1C1C1A';
        return `<button class="theme-chip${t.id === cur ? ' on' : ''}" data-theme="${t.id}" style="background:${bg};color:${tx}"><i style="background:${ac}"></i>${esc(t.name)}</button>`; }).join('')}</div>
      <label class="switch-row"><span>Bigger text in notes</span><input type="checkbox" id="bigText" ${S.settings.bigText ? 'checked' : ''}></label>
    </div>
    <div class="card"><div class="card-h">On this phone</div>
      <div class="kv"><span>Notes</span><b>${realNotes().length}</b></div><div class="kv"><span>Waiting to sync</span><b>${dirtyCount()}</b></div>
      ${cfg ? `<button class="btn danger" data-act="reset-phone">Download everything again</button><div class="muted small" style="margin-top:6px">Clears the phone copy and downloads your vault fresh from GitHub. Changes not yet synced are lost.</div>` : ''}
    </div>
    <div class="card about"><img src="icon.png" alt="" width="52" height="52"><div><b>PEN DOWN</b> <span class="pill">v1.0.0</span><div class="small">PEN DOWN made by <b>0xSHARON</b></div><div class="muted small">Your notes are plain Markdown files in your vault folder.</div>
      <div class="row"><button class="btn" data-url="https://github.com/0xSHARON/pendown">GitHub</button><button class="btn" data-url="https://github.com/0xSHARON/pendown/issues">Report a problem</button></div><div class="muted small">Open source under the MIT License.</div></div></div>
  </div>`;
}
function viewSetup() {
  const cfg = syncCfg() || {};
  return `${topBar('Connect GitHub')}<div class="pad">
    <p>Your PC already syncs your vault with a <b>private GitHub repository</b> (PEN DOWN on PC → Settings → GitHub sync). The phone uses the same one.</p>
    <ol class="steps">
      <li>On GitHub, make a <b>fine-grained token</b>: <button class="link" data-url="https://github.com/settings/personal-access-tokens/new">github.com → Settings → Developer settings → Fine-grained tokens</button>.</li>
      <li>Under <b>Repository access</b> pick <b>Only select repositories</b> → your vault repository.</li>
      <li>Under <b>Permissions → Repository permissions</b> set <b>Contents</b> to <b>Read and write</b>. Generate, then copy the token.</li>
      <li>Paste it below with the repository name and tap <b>Connect</b>.</li>
    </ol>
    <label class="lbl">Repository<input class="field" id="sRepo" placeholder="yourname/my-vault  or  https://github.com/yourname/my-vault" value="${esc(cfg.owner ? cfg.owner + '/' + cfg.repo : '')}" autocapitalize="off" autocomplete="off"></label>
    <label class="lbl">Token<input class="field" id="sToken" type="password" placeholder="github_pat_…" value="${esc(cfg.token || '')}" autocapitalize="off" autocomplete="off"></label>
    <label class="lbl">Branch <span class="muted small">(leave empty for the usual one)</span><input class="field" id="sBranch" placeholder="main" value="${esc(cfg.branch || '')}" autocapitalize="off"></label>
    <div id="setupMsg"></div>
    <div class="row"><button class="btn primary" id="sGo">Connect</button>${cfg.owner ? '<button class="btn danger" id="sOff">Stop syncing</button>' : '<button class="btn" id="sSkip">Use without sync</button>'}</div>
    <p class="muted small">The token is kept only on this phone and is sent only to GitHub. Anyone with your unlocked phone could use it, so give it access to this one repository only.</p>
  </div>`;
}

function render() {
  if (typeof applyTheme === 'function') applyTheme();
  document.body.classList.toggle('dark', !!S.settings.dark);
  document.body.classList.toggle('big-text', !!S.settings.bigText);
  const v = NAV.view;
  const html = v === 'home' ? viewHome() : v === 'folder' ? viewFolder() : v === 'note' ? viewNote() : v === 'search' ? viewSearch() : v === 'tasks' ? viewTasks() : v === 'settings' ? viewSettings() : v === 'setup' ? viewSetup() : v === 'tag' ? viewTag() : viewHome();
  $('#view').innerHTML = html;
  const tab = v === 'note' || v === 'tag' ? '' : v === 'setup' ? 'settings' : v;
  $('#nav').innerHTML = TABS.map(([id, l, i]) => `<button class="${tab === id ? 'on' : ''}" data-tab="${id}">${ic(i, 22)}<span>${l}</span></button>`).join('');
  document.body.classList.toggle('editing', v === 'note' && !!NAV.p.edit);
  updateSyncChip();
  after();
}
function after() {
  const v = NAV.view;
  if (v === 'note') {
    const rec = S.notes.get(NAV.p.path); if (!rec) return;
    const out = $('#mdOut'); if (out) out.appendChild(renderMd(rec));
    const ed = $('#editor');
    if (ed) {
      let t = 0; ed.oninput = () => { clearTimeout(t); t = setTimeout(() => writeNote(rec.path, ed.value), 400); };
      ed.onblur = () => { clearTimeout(t); if (ed.value !== (S.notes.get(rec.path) || {}).content) writeNote(rec.path, ed.value); };
      if (NAV.p.focus) { setTimeout(() => { ed.focus(); ed.setSelectionRange(ed.value.length, ed.value.length); }, 80); NAV.p.focus = false; }
    }
    const ti = $('#noteTitle');
    if (ti && NAV.p.edit) ti.onchange = async () => { const to = await renameNote(rec.path, ti.value); if (to !== rec.path) { NAV.p = { ...NAV.p, path: to }; render(); } };
  }
  if (v === 'search') { const si = $('#searchIn'); si.oninput = () => { S.q = si.value; const pos = si.selectionStart; render(); const n = $('#searchIn'); n.focus(); n.setSelectionRange(pos, pos); }; if (!S.q) setTimeout(() => si.focus(), 50); }
  if (v === 'home') { const f = $('#capForm'); f.onsubmit = async (e) => { e.preventDefault(); const i = $('#capIn'); const val = i.value.trim(); if (!val) return; await capture(val); i.value = ''; toast('Saved to today’s note'); render(); }; }
  if (v === 'settings') {
    const a = $('#autoSync'); if (a) a.onchange = () => saveSettings({ autoSync: a.checked });
    const b = $('#bigText'); if (b) b.onchange = () => { saveSettings({ bigText: b.checked }); render(); };
  }
  if (v === 'setup') {
    $('#sGo').onclick = async () => {
      const repo = parseRepo($('#sRepo').value), token = $('#sToken').value.trim(), branch = $('#sBranch').value.trim();
      const msg = $('#setupMsg');
      if (!repo) { msg.innerHTML = '<div class="err-box">Type the repository as yourname/repo-name, or paste its GitHub address.</div>'; return; }
      if (!token) { msg.innerHTML = '<div class="err-box">Paste your token.</div>'; return; }
      msg.innerHTML = '<div class="muted">Checking…</div>';
      try {
        const cfg = { ...repo, token, branch, api: S.settings.apiBase || (syncCfg() || {}).api };
        const info = await new GitHubSync(cfg).check();
        if (!info.private) msg.innerHTML = '<div class="warn-box">Heads up: this repository is public, so anyone can read your notes. You can make it private on GitHub.</div>';
        await saveSettings({ sync: { ...cfg, branch: info.branch } });
        NAV.stack = []; go('home', {}, false);
        await syncNow();
      } catch (e) { msg.innerHTML = `<div class="err-box">${esc(e.message)}</div>`; }
    };
    const off = $('#sOff'); if (off) off.onclick = async () => { if (await confirmSheet('Stop syncing?', 'Your notes stay on this phone. You can connect again any time.', 'Stop syncing')) { await saveSettings({ sync: null, lastSync: 0 }); go('settings', {}, false); } };
    const skip = $('#sSkip'); if (skip) skip.onclick = async () => { await saveSettings({ skippedSetup: true }); NAV.stack = []; go('home', {}, false); };
  }
}

/* ---------- Taps ---------- */
document.addEventListener('click', async (e) => {
  const el = (s) => e.target.closest(s);
  let b;
  if ((b = el('[data-tab]'))) { NAV.stack = []; const t = b.dataset.tab; NAV.view = t; NAV.p = t === 'folder' ? { folder: '' } : {}; render(); $('#view').scrollTop = 0; return; }
  if ((b = el('[data-tpath]'))) { e.preventDefault(); await toggleTask(b.dataset.tpath, +b.dataset.tline); render(); return; }
  if ((b = el('#mdOut input[type=checkbox]'))) { e.preventDefault(); await toggleTask(NAV.p.path, +b.dataset.line); render(); return; }
  if ((b = el('[data-open]'))) { e.preventDefault(); go('note', { path: b.dataset.open }); return; }
  if ((b = el('[data-folder]'))) { const f = b.dataset.folder; if (!f.includes('/')) { const tops = [...new Set(live().map((r) => folderOf(r.path).split('/')[0]).filter(Boolean))].sort((x, y) => x.localeCompare(y, undefined, { numeric: true })); S.topIdx = tops.indexOf(f); } go('folder', { folder: f }); return; }
  if ((b = el('[data-go]'))) { go(b.dataset.go); return; }
  if ((b = el('[data-url]'))) { openExternal(b.dataset.url); return; }
  if ((b = el('a.wikilink'))) { const name = b.dataset.link; let r = byName(name); if (!r) { if (!(await confirmSheet('Create note?', `“${esc(name)}” doesn’t exist yet.`, 'Create'))) return; const p = await uniquePath(folderOf(NAV.p.path || ''), name); await writeNote(p, ''); r = S.notes.get(p); go('note', { path: p, edit: true, focus: true }); return; } go('note', { path: r.path }); return; }
  if ((b = el('a.tag'))) { go('tag', { tag: b.dataset.tag }); return; }
  if ((b = el('[data-day]'))) { const p = findDaily(b.dataset.day) || await ensureDaily(b.dataset.day); go('note', { path: p }); return; }
  if ((b = el('[data-cal]'))) { const m = S.calMonth, d = new Date(m.y, m.m + +b.dataset.cal, 1); S.calMonth = { y: d.getFullYear(), m: d.getMonth() }; render(); return; }
  if ((b = el('[data-theme]'))) { await setTheme(b.dataset.theme); return; }
  if ((b = el('[data-mode]'))) { const m = b.dataset.mode; if (m === 'system') { await saveSettings({ themeAuto: 'system', dark: matchMedia('(prefers-color-scheme: dark)').matches }); } else await saveSettings({ themeAuto: 'off', dark: m === 'dark' }); render(); return; }
  if ((b = el('[data-fmt]'))) { fmt(b.dataset.fmt); return; }
  if ((b = el('[data-act]'))) {
    const a = b.dataset.act;
    if (a === 'back') return back();
    if (a === 'sync') return syncNow();
    if (a === 'sync-setup') return go('setup');
    if (a === 'today') { const p = await ensureDaily(today()); return go('note', { path: p }); }
    if (a === 'toggle-edit') { const ed = $('#editor'); if (ed) await writeNote(NAV.p.path, ed.value); NAV.p = { ...NAV.p, edit: !NAV.p.edit }; return render(); }
    if (a === 'new-note') { const name = await askText('New note', '', 'Note name'); if (!name) return; const p = await uniquePath(NAV.p.folder || '', name); await writeNote(p, ''); return go('note', { path: p, edit: true, focus: true }); }
    if (a === 'folder-menu') {
      const v = await menuSheet([{ label: 'New note here', value: 'note', icon: 'note' }, { label: 'New notebook here', value: 'nb', icon: 'folder' }, { label: (S.settings.sortBy || 'name') === 'name' ? 'Sort by last edited' : 'Sort by name', value: 'sort', icon: 'sync' }]);
      if (v === 'note') return document.querySelector('[data-act=new-note]').click();
      if (v === 'nb') { const nb = await askText('New notebook', '', 'Notebook name'); if (!nb) return; const first = await askText('First note in “' + nb + '”', '', 'Note name'); if (!first) return; const p = await uniquePath((NAV.p.folder ? NAV.p.folder + '/' : '') + nb.replace(/[\\/:*?"<>|]/g, '-'), first); await writeNote(p, ''); return go('note', { path: p, edit: true, focus: true }); }
      if (v === 'sort') { await saveSettings({ sortBy: (S.settings.sortBy || 'name') === 'name' ? 'modified' : 'name' }); return render(); }
      return;
    }
    if (a === 'note-menu') {
      const path = NAV.p.path;
      const v = await menuSheet([{ label: 'Rename', value: 'rename', icon: 'edit' }, { label: 'Move to notebook', value: 'move', icon: 'folder' }, { label: 'Delete', value: 'delete', icon: 'trash', danger: true }]);
      if (v === 'rename') { const n = await askText('Rename note', nameOf(path)); if (n) { const to = await renameNote(path, n); NAV.p = { ...NAV.p, path: to }; render(); } }
      if (v === 'move') {
        const folders = [...new Set(live().map((r) => folderOf(r.path)))].filter((f) => f !== folderOf(path)).sort();
        const to = await menuSheet([{ label: 'Top of the vault', value: '', icon: 'home' }, ...folders.slice(0, 60).map((f) => ({ label: f, value: f, icon: 'folder' }))]);
        if (to !== undefined && to !== null) { const rec = S.notes.get(path), np = await uniquePath(to, nameOf(path)); await writeNote(np, rec.content); await removeNote(path); NAV.p = { ...NAV.p, path: np }; toast('Moved'); render(); }
      }
      if (v === 'delete' && (await confirmSheet('Delete this note?', `“${esc(nameOf(path))}” will be deleted here and, after syncing, on your PC too.`, 'Delete', true))) { await removeNote(path); back(); toast('Note deleted'); }
      return;
    }
    if (a === 'reset-phone' && (await confirmSheet('Download everything again?', 'This clears the phone copy and downloads your vault fresh from GitHub. Changes that are not synced yet will be lost.', 'Download again', true))) {
      await DB.clear(); S.notes.clear(); await saveSettings({ lastSync: 0 }); render(); await syncNow();
    }
  }
  if ((b = el('.md .ext'))) openExternal(b.dataset.url);
});
function fmt(kind) {
  const ed = $('#editor'); if (!ed) return;
  const s = ed.selectionStart, e2 = ed.selectionEnd, sel = ed.value.slice(s, e2), line0 = ed.value.lastIndexOf('\n', s - 1) + 1;
  const ins = (text, a, b) => { ed.setRangeText(text, a, b, 'end'); ed.dispatchEvent(new Event('input')); ed.focus(); };
  if (kind === '**' || kind === '*') { ins(kind + (sel || 'text') + kind, s, e2); if (!sel) ed.setSelectionRange(s + kind.length, s + kind.length + 4); return; }
  if (kind === '[[') { ins('[[' + sel + ']]', s, e2); ed.setSelectionRange(s + 2 + sel.length, s + 2 + sel.length); return; }
  if (kind === '#') return ins('#', s, e2);
  if (kind === 'due') return ins(' 📅 ' + addDays(today(), 1), s, e2);
  ins(kind, line0, line0);
}

/* ---------- Start ---------- */
async function start() {
  await DB.open();
  for (const r of await DB.all()) S.notes.set(r.path, r);
  if (!S.settings.theme) await saveSettings({ theme: 'pendown', themeAuto: 'system', dark: matchMedia('(prefers-color-scheme: dark)').matches });
  if (S.settings.themeAuto === 'system') S.settings.dark = matchMedia('(prefers-color-scheme: dark)').matches;
  NAV.view = !syncCfg() && !S.settings.skippedSetup && !S.notes.size ? 'setup' : 'home';
  render();
  if (syncCfg()) syncNow(true);
  const A = Plug('App');
  if (A) {
    A.addListener('backButton', () => back());
    A.addListener('resume', () => { if (syncCfg() && S.settings.autoSync !== false) syncNow(true); });
    A.addListener('pause', () => { const ed = $('#editor'); if (ed) writeNote(NAV.p.path, ed.value); if (syncCfg() && S.settings.autoSync !== false && dirtyCount()) syncNow(true); });
  }
  addEventListener('online', () => { if (syncCfg()) syncNow(true); });
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (m) => { if (S.settings.themeAuto === 'system') { S.settings.dark = m.matches; render(); } }); } catch {}
}
start().catch((e) => { document.body.innerHTML = '<pre style="padding:20px;white-space:pre-wrap">PEN DOWN could not start: ' + esc(e && e.stack || e) + '</pre>'; });
