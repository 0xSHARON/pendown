/* PEN DOWN — actions, commands, in-app browser, timer, keyboard, start-up */
'use strict';

function go(view) {
  S.view = view; hideSuggest();
  renderAll();
  if (typeof histPush === 'function') histPush();
}
function openNote(path, mode) {
  if (!S.notes.has(path)) return;
  if (S.dirty && S.current) { const cur = S.notes.get(S.current); if (cur) saveNow(cur.path, cur.content); }
  S.current = path; S.view = 'note';
  if (typeof revealInTree === 'function' && featureOn('tree')) revealInTree(path);
  if (mode) S.mode = mode;
  const recent = (S.settings.recent || []).filter((p) => p !== path); recent.unshift(path);
  S.settings.recent = recent.slice(0, 20);
  renderAll();
  const sc = $('#previewScroll'); if (sc) sc.scrollTop = 0;
  if (typeof histPush === 'function') histPush();
}
async function openLink(name) {
  const pdf = String(name).match(/^(.+\.pdf)(?:#page=(\d+))?$/i);
  if (pdf && featureOn('pdf')) return openPdfByName(pdf[1], pdf[2] ? +pdf[2] : 1);
  const att = !byName(name) && typeof attachmentByName === 'function' && attachmentByName(name);
  if (att) return openAttachment(att.path);
  const n = byName(name);
  if (n) return openNote(n.path);
  const folder = S.current && S.notes.get(S.current) ? S.notes.get(S.current).folder : '';
  const path = await uniquePath(folder, name);
  await writeNote(path, '');
  toast('Created “' + cleanName(name) + '”');
  openNote(path, 'edit');
  setTimeout(() => { const ed = $('#editor'); if (ed) ed.focus(); }, 30);
}

async function newNote(folder, name = 'Untitled', content = '') {
  if (folder === undefined) folder = S.filter.type === 'folder' ? S.filter.value : '';
  const path = await uniquePath(folder, name);
  await writeNote(path, content);
  if (S.filter.type === 'tag' || S.filter.type === 'starred' || S.filter.type === 'search') { S.filter = { type: 'all' }; S.search = ''; }
  openNote(path, 'edit');
  setTimeout(() => { const t = $('#title'); if (t) { t.focus(); t.select(); } }, 30);
}

async function newFromTemplate() {
  const tpls = allNotes().filter((n) => /^templates(\/|$)/i.test(n.folder));
  if (!tpls.length) return toast('Add notes to a “Templates” folder to use them as templates.');
  const pick = await choose('New note from template', tpls.map((t) => ({ label: t.name, value: t.path })));
  if (!pick) return;
  const name = await ask('Name for the new note', S.notes.get(pick).name.replace(/template/i, '').trim() || 'Untitled', '', 'Create');
  if (!name) return;
  await newNote(S.filter.type === 'folder' ? S.filter.value : '', name, fillTemplate(S.notes.get(pick).content, cleanName(name)));
}
function fillTemplate(text, title, date = today()) {
  const d = new Date(date + 'T12:00:00'), now = new Date();
  return text.replace(/\{\{\s*date\s*\}\}/g, date).replace(/\{\{\s*title\s*\}\}/g, title)
    .replace(/\{\{\s*time\s*\}\}/g, now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
    .replace(/\{\{\s*weekday\s*\}\}/g, WEEKDAYS[d.getDay()]).replace(/\{\{\s*longdate\s*\}\}/g, longDate(date))
    .replace(/\{\{\s*yesterday\s*\}\}/g, addDays(date, -1)).replace(/\{\{\s*tomorrow\s*\}\}/g, addDays(date, 1));
}

const DAILY_DIR = 'Daily notes', WEEKLY_DIR = 'Weekly notes';
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Find the daily note for a date wherever it lives: "Daily notes/2026-12-08.md" or "01 Daily/2026/12-December/2026-12-08-Tuesday.md"
function findDaily(date) {
  const plain = `${DAILY_DIR}/${date}.md`;
  if (S.notes.has(plain)) return plain;
  let best = null;
  for (const n of S.notes.values()) {
    if (/^templates(\/|$)/i.test(n.folder)) continue;
    if (n.name === date || (n.name.startsWith(date) && !/^\d/.test(n.name.slice(date.length)))) { if (!best || n.path.length < best.length) best = n.path; }
  }
  return best;
}
// Learn where your daily notes go from the newest one you already have, so new ones follow the same folders and naming
function dailyPath(date) {
  const found = findDaily(date); if (found) return found;
  const dated = [...S.notes.values()].filter((n) => /^\d{4}-\d{2}-\d{2}/.test(n.name) && !/^templates(\/|$)/i.test(n.folder)).sort((a, b) => b.name.localeCompare(a.name));
  const ex = dated[0];
  if (!ex) return `${DAILY_DIR}/${date}.md`;
  const exDate = ex.name.slice(0, 10), d0 = new Date(exDate + 'T12:00:00'), d1 = new Date(date + 'T12:00:00');
  const swapNames = (str) => str.split(DAY_NAMES[d0.getDay()]).join(DAY_NAMES[d1.getDay()]).split(DAY_NAMES[d0.getDay()].slice(0, 3)).join(DAY_NAMES[d1.getDay()].slice(0, 3))
    .split(MONTH_NAMES[d0.getMonth()]).join(MONTH_NAMES[d1.getMonth()]).split(MONTH_NAMES[d0.getMonth()].slice(0, 3)).join(MONTH_NAMES[d1.getMonth()].slice(0, 3));
  const folder = ex.folder.split('/').map((seg) => swapNames(seg.split(exDate).join(date))
    .replace(new RegExp('(^|\\D)' + exDate.slice(0, 4) + '(?=\\D|$)'), '$1' + date.slice(0, 4))
    .replace(new RegExp('(^|\\D)' + exDate.slice(5, 7) + '(?=\\D|$)'), '$1' + date.slice(5, 7))).join('/');
  const name = swapNames(date + ex.name.slice(10));
  return (folder ? folder + '/' : '') + name + '.md';
}
async function ensureDaily(date) {
  const p = dailyPath(date);
  if (S.notes.has(p)) return p;
  const tpl = allNotes().find((n) => /^templates/i.test(n.folder) && /daily/i.test(n.name));
  const content = tpl ? fillTemplate(tpl.content, date, date)
    : `# ${longDate(date)}\n\n## Tasks\n- [ ] \n\n## Notes\n\n## Focus log\n`;
  await writeNote(p, content);
  return p;
}
async function openDaily(date = today()) { const p = await ensureDaily(date); openNote(p, S.mode === 'preview' ? 'preview' : S.mode); }
async function openWeekly(year, week) {
  const p = `${WEEKLY_DIR}/${year}-W${pad(week)}.md`;
  if (!S.notes.has(p)) await writeNote(p, `# Week ${week}, ${year}\n\n## Goals\n- [ ] \n\n## Review\n\n`);
  openNote(p);
}
async function appendToDaily(text, section) {
  const p = await ensureDaily(today());
  let c = S.notes.get(p).content;
  if (section) {
    const re = new RegExp('^##[ \\t]+' + section + '[ \\t]*$', 'mi');
    const m = c.match(re);
    if (m) {
      const at = m.index + m[0].length;
      const nextH = c.slice(at).search(/\n#{1,2}\s/);
      const end = nextH < 0 ? c.length : at + nextH;
      const block = c.slice(at, end).replace(/\s+$/, '');
      c = c.slice(0, at) + block + '\n' + text + '\n' + c.slice(end).replace(/^\n*/, '\n');
    } else c = c.replace(/\s*$/, '') + `\n\n## ${section}\n${text}\n`;
  } else c = c.replace(/\s*$/, '') + '\n' + text + '\n';
  await writeNote(p, c);
  return p;
}

async function renameNote(path, newName) {
  const n = S.notes.get(path); if (!n) return;
  const to = (n.folder ? n.folder + '/' : '') + cleanName(newName) + '.md';
  if (to === path) return;
  try { await api.rename(path, to); } catch (e) { toast(e.message.replace(/^.*Error: /, '')); renderMain(); return; }
  S.notes.delete(path);
  setNote(to, n.content, Date.now(), n.ctime);
  moveIconKey(path, to);
  const oldName = n.name, re = new RegExp('\\[\\[' + oldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=[\\]|#])', 'gi');
  let changed = 0;
  for (const o of allNotes()) {
    if (o.path === to || !re.test(o.content)) continue;
    re.lastIndex = 0;
    await writeNote(o.path, o.content.replace(re, '[[' + cleanName(newName))); changed++;
  }
  S.settings.starred = (S.settings.starred || []).map((p) => (p === path ? to : p));
  if (S.current === path) S.current = to;
  toast(changed ? `Renamed and updated links in ${changed} note${changed > 1 ? 's' : ''}` : 'Renamed');
  renderAll();
}

async function toggleTaskLine(path, line) {
  const n = S.notes.get(path); if (!n) return;
  const lines = n.content.split(/\r?\n/);
  const m = (lines[line] || '').match(TASK_RE);
  if (!m) return;
  const done = m[2] === ' ';
  let text = m[4];
  if (done && /🔁|every (day|week|month)/i.test(text) && DUE_RE.test(text)) {
    // Recurring task: tick it and add the next one.
    const due = text.match(DUE_RE)[1];
    const step = /month/i.test(text) ? 30 : /week/i.test(text) ? 7 : 1;
    lines.splice(line + 1, 0, m[1] + ' ' + m[3] + text.replace(due, addDays(due, step)));
  }
  if (done && !/✅/.test(text)) text = text + ' ✅ ' + today();
  if (!done) text = text.replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/, '');
  lines[line] = m[1] + (done ? 'x' : ' ') + m[3] + text;
  await writeNote(path, lines.join('\n'));
}

async function setBanner() {
  const n = S.notes.get(S.current); if (!n) return;
  const v = await choose('Banner', [...Object.keys(BANNERS).map((k) => ({ label: k[0].toUpperCase() + k.slice(1), value: k })), { label: 'Image from a web address…', value: '__url' }]);
  if (v === undefined) return;
  let val = v;
  if (v === '__url') { val = await ask('Image address (https://…)', '', 'https://'); if (!val || !/^https?:\/\//i.test(val)) return; }
  await writeNote(n.path, setFrontmatter(n.content, 'banner', val));
  renderMain();
}

/* ---------- In-app browser ---------- */
function openUrl(url) {
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  if (!featureOn('web')) return api.openExternal(url);
  const b = $('#browser');
  b.classList.remove('hidden');
  b.innerHTML = `<div class="bh">
      <button class="icon-btn" data-b="back" aria-label="Back">${icon('back')}</button><button class="icon-btn" data-b="fwd" aria-label="Forward">${icon('fwd')}</button><button class="icon-btn" data-b="reload" aria-label="Reload">${icon('reload')}</button>
      <input id="bUrl" value="${esc(url)}" aria-label="Address" spellcheck="false">
      <button class="btn sm" data-b="external">${icon('ext', 14)}Open in browser</button><button class="icon-btn" data-b="close" aria-label="Close">${icon('x')}</button></div>
    <webview id="wv" src="${esc(url)}" partition="persist:jotter-web" allowpopups></webview>
    <div class="bf"><span id="bTitle">Loading…</span><button class="btn sm" data-b="clip-sel">Selection to note</button><button class="btn sm primary" data-b="clip">Save page as note</button></div>`;
  const wv = $('#wv'), addr = $('#bUrl');
  wv.addEventListener('did-navigate', (e) => (addr.value = e.url));
  wv.addEventListener('did-navigate-in-page', (e) => { if (e.isMainFrame) addr.value = e.url; });
  wv.addEventListener('page-title-updated', (e) => ($('#bTitle').textContent = e.title));
  wv.addEventListener('did-fail-load', (e) => { if (e.errorCode !== -3) $('#bTitle').textContent = 'Could not load this page (' + e.errorDescription + ')'; });
  addr.onkeydown = (e) => { if (e.key === 'Enter') { let u = addr.value.trim(); if (!/^https?:\/\//i.test(u)) u = /\s/.test(u) || !u.includes('.') ? 'https://duckduckgo.com/?q=' + encodeURIComponent(u) : 'https://' + u; wv.loadURL(u); } };
  b.onclick = async (e) => {
    const k = e.target.closest('[data-b]'); if (!k) return;
    const a = k.dataset.b;
    if (a === 'back' && wv.canGoBack()) wv.goBack();
    if (a === 'fwd' && wv.canGoForward()) wv.goForward();
    if (a === 'reload') wv.reload();
    if (a === 'external') api.openExternal(wv.getURL());
    if (a === 'close') { b.classList.add('hidden'); b.innerHTML = ''; }
    if (a === 'clip') {
      const title = cleanName(wv.getTitle() || 'Web clip');
      const p = await uniquePath('Clippings', title);
      let text = '';
      try { text = await wv.executeJavaScript('(document.querySelector("meta[name=description]")||{}).content||""'); } catch {}
      await writeNote(p, `---\nsource: ${wv.getURL()}\nclipped: ${today()}\ntags: clipping\n---\n# ${title}\n\n[Open original](${wv.getURL()})\n\n${text ? '> ' + text.replace(/\n/g, ' ') + '\n' : ''}\n## My notes\n\n`);
      toast('Saved to Clippings/' + title);
      renderSidebar(); renderList();
    }
    if (a === 'clip-sel') {
      let sel = '';
      try { sel = await wv.executeJavaScript('window.getSelection().toString()'); } catch {}
      if (!sel.trim()) return toast('Select some text on the page first.');
      const quote = '\n> ' + sel.trim().replace(/\n+/g, '\n> ') + '\n> — [' + (wv.getTitle() || 'source') + '](' + wv.getURL() + ')\n';
      const cur = S.current && S.notes.get(S.current);
      if (cur && S.view === 'note') { await writeNote(cur.path, cur.content.replace(/\s*$/, '') + '\n' + quote); renderMain(); toast('Added to “' + cur.name + '”'); }
      else { await appendToDaily(quote.trim(), 'Clippings'); toast('Added to today’s note'); }
    }
  };
}

/* ---------- Focus timer ---------- */
function timerToggle() {
  const t = S.timer;
  if (t.running) { clearInterval(t.handle); t.running = false; renderStatus(); return updateDashFocus(); }
  t.running = true;
  t.handle = setInterval(async () => {
    t.left--;
    if (t.left <= 0) {
      clearInterval(t.handle); t.running = false;
      if (t.phase === 'focus') {
        const at = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        await appendToDaily(`- Focus session · 25 min · finished ${at}`, 'Focus log');
        const fm = S.settings.focus || {}; fm[today()] = (fm[today()] || 0) + 25; saveSettings({ focus: fm });
        api.notify('Focus session done', 'Nice work. Take a 5 minute break.');
        t.phase = 'break'; t.left = 5 * 60;
      } else { api.notify('Break over', 'Ready for another focus session?'); t.phase = 'focus'; t.left = 25 * 60; }
    }
    renderStatus(); updateDashFocus();
  }, 1000);
  renderStatus(); updateDashFocus();
}
function timerReset() { const t = S.timer; clearInterval(t.handle); t.running = false; t.phase = 'focus'; t.left = 25 * 60; renderStatus(); updateDashFocus(); }

/* ---------- Command palette ---------- */
function commands() {
  const n = S.current && S.notes.get(S.current);
  const c = [
    ['New note', 'Ctrl+N', () => newNote()],
    ['New notebook', '', () => actions['new-folder']()],
    featureOn('templ') && ['New note from template', '', newFromTemplate],
    featureOn('journal') && ["Open today's daily note", 'Ctrl+Shift+D', () => openDaily()],
    featureOn('journal') && ["Open yesterday's daily note", '', () => openDaily(addDays(today(), -1))],
    ['Go to dashboard', '', () => go('dashboard')],
    featureOn('canvas') && ['New canvas', '', () => newCanvas()],
    featureOn('canvas') && ['Open canvases', '', () => go('canvases')],
    featureOn('history') && ['Go back', 'Alt+←', () => histGo(-1)],
    featureOn('history') && ['Go forward', 'Alt+→', () => histGo(1)],
    featureOn('kanban') && ['New Kanban board', '', () => newBoard()],
    featureOn('pdf') && ['Open PDFs', '', () => go('pdfs')],
    featureOn('ai') && ['Ask your notes', '', () => go('ask')],
    n && featureOn('draw') && ['Insert a sketch', '', () => { setMode('edit'); setTimeout(() => applyFormat('sketch'), 60); }],
    n && featureOn('kanban') && !n.fm.kanban && ['Turn this note into a Kanban board', '', async () => { await writeNote(n.path, setFrontmatter(n.content, 'kanban', 'board')); S.mode = 'preview'; renderMain(); }],
    featureOn('journal') && ['Go to calendar', '', () => go('calendar')],
    featureOn('tasks') && ['Go to tasks', '', () => go('tasks')],
    featureOn('flash') && ['Review flashcards', '', () => { cardSession = null; go('cards'); }],
    ['Open graph view', '', () => go('graph')],
    ['Features', '', () => go('features')],
    ['Settings', 'Ctrl+,', () => go('settings')],
    ['Themes', '', () => go('themes')],
    ['Docs & help', 'F1', () => go('docs')],
    n && ['Toggle edit / read', 'Ctrl+E', () => setMode(S.mode === 'preview' ? 'edit' : 'preview')],
    n && ['Split view', '', () => setMode('split')],
    n && ['Rename note', 'F2', () => { setMode('edit'); setTimeout(() => { const t = $('#title'); t.focus(); t.select(); }, 30); }],
    n && ['Move note to notebook', '', () => actions.move()],
    n && ['Star / unstar note', '', () => actions.star()],
    n && ['Add or change banner', '', setBanner],
    n && featureOn('tidy') && ['Tidy up this note', '', () => tidyNote()],
    n && featureOn('mindmap') && ['Show this note as a mind map', '', () => setMode('map')],
    featureOn('scratch') && ['Open scratchpad', 'Ctrl+Shift+J', () => toggleScratch(true)],
    featureOn('panels') && ['Hide / show left side', 'Ctrl+\\', () => togglePanel('left')],
    featureOn('panels') && ['Hide / show right panel', 'Ctrl+Shift+\\', () => togglePanel('right')],
    n && featureOn('icons') && ['Change icon of this note', '', () => actions['pick-icon-note']()],
    n && ['Delete note', '', () => actions.delete()],
    featureOn('typewriter') && ['Toggle focus mode', 'Ctrl+Shift+F', () => actions['focus-mode']()],
    ['Toggle dark mode', '', () => actions['toggle-dark']()],
    featureOn('focus') && [S.timer.running ? 'Pause focus timer' : 'Start focus timer', '', timerToggle],
    featureOn('git') && S.settings.git && S.settings.git.connected && ['Sync with GitHub now', '', () => gitSyncNow()],
    featureOn('git') && !(S.settings.git && S.settings.git.connected) && ['Set up GitHub sync', '', () => go('settings')],
    ['Open a web page', '', async () => { const u = await ask('Web address', 'https://', ''); if (u) openUrl(u); }],
    ['Open vault folder in Explorer', '', () => api.revealVault()],
    ['Change vault folder', '', () => actions['choose-vault']()],
    ['Reload notes from disk', '', async () => { await loadVault(); renderAll(); toast('Reloaded'); }]
  ].filter(Boolean);
  return c.map(([label, key, run]) => ({ label, key, run, kind: 'cmd' }));
}
function palette(notesOnly = false) {
  modal(`<div class="modal palette"><input id="pq" placeholder="${notesOnly ? 'Jump to a note… (start with # for headings)' : 'Type a command or a note name… (# for headings)'}" aria-label="Search"><div class="res" id="pr"></div></div>`, (o) => {
    const q = $('#pq', o), res = $('#pr', o);
    let items = [], sel = 0;
    const draw = () => {
      const t = q.value.trim();
      if (t.startsWith('#') && featureOn('headsearch') && typeof headingItems === 'function') {
        items = headingItems(t.slice(1).trim());
        sel = Math.min(sel, Math.max(0, items.length - 1));
        res.innerHTML = items.map((x, i) => `<button class="${i === sel ? 'sel' : ''}" data-i="${i}"><span style="color:var(--muted)">#</span><span>${esc(x.label)}</span><span class="k">${esc(x.key)}</span></button>`).join('') || '<div class="empty">No headings match</div>';
        $$('button', res).forEach((b) => (b.onclick = () => { closeModal(); items[+b.dataset.i].run(); }));
        return;
      }
      const noteItems = allNotes().map((n) => ({ label: n.name, key: n.folder, kind: 'note', path: n.path, run: () => openNote(n.path), s: fuzzy(t, n.name) + (t ? 0 : (S.settings.recent || []).indexOf(n.path) >= 0 ? 50 - (S.settings.recent || []).indexOf(n.path) : 0) }));
      const cmdItems = notesOnly ? [] : commands().map((c) => ({ ...c, s: fuzzy(t, c.label) + (t ? 0 : 60) }));
      items = [...cmdItems, ...noteItems].filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 40);
      if (t && !items.some((x) => x.kind === 'note' && x.label.toLowerCase() === t.toLowerCase())) items.push({ label: 'Create note “' + t + '”', key: '', kind: 'new', run: () => newNote(undefined, t) });
      sel = Math.min(sel, items.length - 1);
      res.innerHTML = items.map((x, i) => `<button class="${i === sel ? 'sel' : ''}" data-i="${i}">${x.kind === 'note' ? (x.path && noteIcon(x.path, 15)) || icon('note', 15) : x.kind === 'new' ? icon('plus', 15) : icon('M5 12h14', 15)}<span>${esc(x.label)}</span><span class="k">${esc(x.key || '')}</span></button>`).join('') || '<div class="empty">Nothing found</div>';
      $$('button', res).forEach((b) => (b.onclick = () => { closeModal(); items[+b.dataset.i].run(); }));
      const s = $('button.sel', res); if (s) s.scrollIntoView({ block: 'nearest' });
    };
    q.oninput = () => { sel = 0; draw(); };
    q.onkeydown = (e) => {
      if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); draw(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
      if (e.key === 'Enter' && items[sel]) { closeModal(); items[sel].run(); }
      if (e.key === 'Escape') closeModal();
    };
    draw(); q.focus();
  });
}

function setMode(mode) { S.mode = mode; S.settings.mode = mode; api.setSettings({ mode }); renderMain(); renderRight(); if (mode !== 'preview') setTimeout(() => { const ed = $('#editor'); if (ed) ed.focus(); }, 20); }

/* ---------- Click actions (event delegation) ---------- */
const actions = {
  open: (el) => openNote(el.dataset.path),
  link: (el) => openLink(el.dataset.link),
  'go-dashboard': () => go('dashboard'),
  'go-calendar': () => go('calendar'),
  'go-tasks': () => go('tasks'),
  'go-graph': () => go('graph'),
  'go-cards': () => { cardSession = null; go('cards'); },
  'go-features': () => go('features'),
  'go-settings': () => go('settings'),
  'go-themes': () => go('themes'),
  'go-docs': () => go('docs'),
  'open-today': () => openDaily(),
  'filter-all': () => { S.filter = { type: 'all' }; S.search = ''; S.view = 'note'; renderAll(); },
  'filter-starred': () => { S.filter = { type: 'starred' }; S.view = 'note'; renderAll(); },
  'filter-folder': (el) => { S.filter = { type: 'folder', value: el.dataset.folder }; S.search = ''; S.view = 'note'; renderAll(); },
  'filter-tag': (el) => { S.filter = { type: 'tag', value: el.dataset.tag }; S.search = ''; S.view = 'note'; renderAll(); },
  'new-note': () => newNote(),
  'new-folder': async () => {
    const name = await ask('New notebook', '', 'e.g. Study, Dev, Life', 'Create');
    if (!name) return;
    const f = cleanName(name);
    await api.mkdir(f); if (!S.folders.includes(f)) S.folders.push(f); S.folders.sort();
    S.filter = { type: 'folder', value: f }; S.view = 'note'; renderAll();
  },
  mode: (el) => setMode(el.dataset.mode),
  star: async () => {
    const st = new Set(S.settings.starred || []);
    st.has(S.current) ? st.delete(S.current) : st.add(S.current);
    await saveSettings({ starred: [...st] }); renderMain(); renderSidebar();
  },
  banner: setBanner,
  'banner-remove': async () => { const n = S.notes.get(S.current); await writeNote(n.path, setFrontmatter(n.content, 'banner', null)); renderMain(); },
  move: async () => {
    const n = S.notes.get(S.current); if (!n) return;
    const dest = await choose('Move “' + n.name + '” to…', [{ label: 'Vault (no notebook)', value: '' }, ...S.folders.map((f) => ({ label: f, value: f }))]);
    if (dest === undefined || dest === n.folder) return;
    const to = (dest ? dest + '/' : '') + n.name + '.md';
    try { await api.rename(n.path, to); } catch (e) { return toast(e.message.replace(/^.*Error: /, '')); }
    S.notes.delete(n.path); setNote(to, n.content, Date.now(), n.ctime); moveIconKey(n.path, to); S.current = to;
    toast('Moved to ' + (dest || 'Vault')); renderAll();
  },
  delete: async () => {
    const n = S.notes.get(S.current); if (!n) return;
    const bl = backlinks(n).length;
    if (!(await confirmBox('Delete “' + n.name + '”?', 'It goes to the Windows Recycle Bin, so you can restore it from there.' + (bl ? ` ${bl} note${bl > 1 ? 's link' : ' links'} to it; those links will show as not created.` : ''), 'Move to Recycle Bin', true))) return;
    await api.trash(n.path); if (ICONS.items['note:' + n.path]) { delete ICONS.items['note:' + n.path]; saveIcons(); } S.notes.delete(n.path); S.current = null; toast('Moved to Recycle Bin'); renderAll();
  },
  'link-mention': async (el) => {
    const n = S.notes.get(S.current), o = S.notes.get(el.dataset.path);
    const re = new RegExp('(^|[^\\p{L}\\p{N}\\[])(' + n.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![\\p{L}\\p{N}\\]])', 'iu');
    const { fmRaw, body } = splitFrontmatter(o.content);
    await writeNote(o.path, fmRaw + body.replace(re, (_m, pre) => pre + '[[' + n.name + ']]'));
    toast('Linked from “' + o.name + '”'); renderRight(); renderStatus();
  },
  outline: (el) => {
    const hs = $$('#preview h1, #preview h2, #preview h3, #preview h4, #preview h5, #preview h6');
    const h = hs[+el.dataset.i]; if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else { const n = S.notes.get(S.current), ed = $('#editor'); if (ed) { const txt = n.headings[+el.dataset.i].text; const i = ed.value.indexOf(txt); ed.focus(); ed.setSelectionRange(i, i + txt.length); } }
  },
  'copy-code': (el) => { navigator.clipboard.writeText($('pre', el.closest('.code-block')).innerText); toast('Copied'); },
  'run-code': (el) => {
    const blk = el.closest('.code-block');
    let out = $('.code-out', blk); if (!out) { out = document.createElement('div'); out.className = 'code-out'; blk.appendChild(out); }
    runCode($('pre', blk).innerText, out);
  },
  'toggle-task-ref': async (el) => { await toggleTaskLine(el.dataset.path, +el.dataset.line); if (S.view === 'note') refreshPreview(); else renderMain(); renderSidebar(); },
  'focus-mode': () => { document.body.classList.toggle('focus-mode'); document.body.classList.toggle('typewriter', document.body.classList.contains('focus-mode')); renderMain(); },
  'toggle-dark': async () => { await saveSettings({ dark: !S.settings.dark }); renderAll(); },
  'reveal-vault': () => api.revealVault(),
  'choose-vault': async () => {
    const p = await api.chooseVault(); if (!p) return;
    S.notes.clear(); S.current = null; await loadVault(); go('dashboard'); toast('Opened vault ' + p);
  },
  palette: () => palette(),
  'timer-toggle': timerToggle,
  'timer-reset': timerReset,
  'git-sync': () => gitSyncNow()
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && actions[el.dataset.act]) { if (el.tagName !== 'INPUT') e.preventDefault(); actions[el.dataset.act](el, e); return; }
  const wl = e.target.closest('a.wikilink[data-link]');
  if (wl) { e.preventDefault(); return openLink(wl.dataset.link); }
  const tg = e.target.closest('a.tag[data-tag]');
  if (tg) { S.filter = { type: 'tag', value: tg.dataset.tag }; S.view = 'note'; return renderAll(); }
  const ex = e.target.closest('a.ext[data-url]');
  if (ex) { e.preventDefault(); return e.ctrlKey ? api.openExternal(ex.dataset.url) : openUrl(ex.dataset.url); }
  const fb = e.target.closest('[data-fmt]');
  if (fb) return applyFormat(fb.dataset.fmt);
});
document.addEventListener('change', async (e) => {
  const cb = e.target.closest('#preview li.task input[data-task]');
  if (!cb) return;
  const n = S.notes.get(S.current);
  const t = n.tasks[+cb.dataset.task];
  if (t) { await toggleTaskLine(n.path, t.line); refreshPreview(); renderList(); renderSidebar(); }
});
document.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (e.ctrlKey && !e.shiftKey && k === 'p') { e.preventDefault(); palette(); }
  else if (e.ctrlKey && !e.shiftKey && k === 'o') { e.preventDefault(); palette(true); }
  else if (e.ctrlKey && !e.shiftKey && k === 'n') { e.preventDefault(); newNote(); }
  else if (e.ctrlKey && !e.shiftKey && k === 'e' && S.view === 'note' && S.current) { e.preventDefault(); setMode(S.mode === 'preview' ? 'edit' : 'preview'); }
  else if (e.ctrlKey && k === 's') { e.preventDefault(); const n = S.current && S.notes.get(S.current); if (n) saveNow(n.path, n.content); }
  else if (e.ctrlKey && e.shiftKey && k === 'd' && featureOn('journal')) { e.preventDefault(); openDaily(); }
  else if (e.ctrlKey && e.shiftKey && k === 'f' && featureOn('typewriter')) { e.preventDefault(); actions['focus-mode'](); }
  else if (e.ctrlKey && e.key === ',') { e.preventDefault(); go('settings'); }
  else if (e.key === 'F2' && S.current) { e.preventDefault(); commands().find((c) => c.label === 'Rename note').run(); }
  else if (e.key === 'Escape' && !$('#overlay').classList.contains('hidden')) closeModal();
});

/* ---------- Start ---------- */
window.addEventListener('DOMContentLoaded', async function init() {
  S.settings = (await api.getSettings()) || {};
  S.mode = S.settings.mode || 'preview';
  await loadVault();
  renderAll();
  if (typeof openHomepage === 'function') await openHomepage();
  api.onOpenUrl((u) => openUrl(u));
  const g = S.settings.git;
  if (featureOn('git') && g && g.connected && g.onStart !== false) setTimeout(() => gitSyncNow(true), 1500);
  api.onFocus(async () => { if (S.dirty) return; const before = S.notes.get(S.current); await loadVault(); const after = S.notes.get(S.current); if (before !== after && S.view === 'note' && S.mode === 'preview') renderMain(); renderSidebar(); renderList(); });
  window.addEventListener('resize', () => { if (S.view === 'graph') renderMain(); else renderRight(); });
  window.addEventListener('beforeunload', () => { const n = S.current && S.notes.get(S.current); if (S.dirty && n) api.write(n.path, n.content); });
});
