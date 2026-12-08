/* PEN DOWN — Obsidian-style file tree for notebooks: folders open and close, notes and files inside */
'use strict';

const expanded = () => new Set(S.settings.expanded || []);
async function setExpanded(set) { S.settings.expanded = [...set]; api.setSettings({ expanded: S.settings.expanded }); }

function treeModel() {
  const root = { name: '', path: '', folders: new Map(), files: [] };
  const ensure = (fp) => {
    let node = root;
    if (!fp) return node;
    let acc = '';
    for (const part of fp.split('/')) {
      acc = acc ? acc + '/' + part : part;
      if (!node.folders.has(part)) node.folders.set(part, { name: part, path: acc, folders: new Map(), files: [] });
      node = node.folders.get(part);
    }
    return node;
  };
  S.folders.forEach((f) => ensure(f));
  for (const n of S.notes.values()) ensure(n.folder).files.push({ kind: 'note', path: n.path, name: n.name, mtime: n.mtime, ctime: n.ctime });
  if (S.settings.treeFiles !== false) for (const a of S.attachments) {
    const folder = a.path.includes('/') ? a.path.slice(0, a.path.lastIndexOf('/')) : '';
    ensure(folder).files.push({ kind: 'file', path: a.path, name: baseName(a.path), mtime: a.mtime, ctime: a.mtime });
  }
  return root;
}
const treeSort = (a, b) => {
  const m = S.settings.treeSort || 'name';
  if (m === 'modified') return b.mtime - a.mtime;
  if (m === 'created') return b.ctime - a.ctime;
  return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
};
const countNotes = (f) => f.files.filter((x) => x.kind === 'note').length + [...f.folders.values()].reduce((a, c) => a + countNotes(c), 0);

const TREE_HUES = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `var(--t${i})`);
const TREE_NAMES = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `var(--n${i})`);
const FOLDER_OPEN = 'M6 14l1.5-2.9A2 2 0 0 1 9.2 10H20a2 2 0 0 1 1.9 2.5l-1.5 6A2 2 0 0 1 18.5 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.7.9l.8 1.2a2 2 0 0 0 1.7.9H18a2 2 0 0 1 2 2v2';
const FOLDER_SHUT = 'M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z';
const treeBoxes = () => (S.settings.treeStyle || (typeof themeOpts === 'function' && themeOpts().tree) || 'boxes') !== 'plain';

function treeHtml() {
  const root = treeModel(), open = expanded(), boxes = treeBoxes();
  const chevron = (isOpen) => `<svg class="i tchev${isOpen ? ' open' : ''}" viewBox="0 0 24 24" aria-hidden="true" style="width:12px;height:12px"><path d="m9 6 6 6-6 6"/></svg>`;
  const folderGlyph = (isOpen) => `<svg class="i t-fold${isOpen ? '' : ' shut'}" viewBox="0 0 24 24" aria-hidden="true" style="width:15px;height:15px"><path d="${isOpen ? FOLDER_OPEN : FOLDER_SHUT}"/></svg>`;
  const pad = (depth, extra) => (boxes ? '' : `padding-left:${8 + depth * 14 + (extra || 0)}px;`);
  const fileRow = (f, depth) => {
    const active = (f.kind === 'note' && S.view === 'note' && S.current === f.path) || (f.kind === 'file' && ((S.view === 'pdf' && S.pdf && S.pdf.path === f.path) || (S.view === 'canvas' && S.canvasPath === f.path)));
    const ic = f.kind === 'note' ? ((typeof noteIcon === 'function' && noteIcon(f.path, 14)) || (boxes ? icon('M14 3H6v18h12V7zM14 3v4h4', 14) : '')) : icon(fileKind(f.path)[1], 14);
    const ext = f.kind === 'file' ? `<span class="t-ext">${esc((f.name.split('.').pop() || '').toUpperCase())}</span>` : '';
    const label = f.kind === 'file' ? f.name.replace(/\.[^.]+$/, '') : f.name;
    return `<div class="t-row t-file${active ? ' active' : ''}" draggable="true" data-tpath="${esc(f.path)}" data-tkind="${f.kind}" style="${pad(depth, 16)}" role="treeitem" tabindex="-1" title="${esc(f.path)}">
      ${ic ? `<span class="t-ic">${ic}</span>` : ''}<span class="t-name" style="${f.kind === 'note' && typeof nameStyle === 'function' ? nameStyle('note', f.path) : ''}">${esc(label)}</span>${ext}</div>`;
  };
  const folderRows = (node, depth, topIdx) => [...node.folders.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })).map((fo, i) => {
    const ti = depth === 0 ? i : topIdx;
    const isOpen = open.has(fo.path);
    const sp = featureOn('icons') ? iconOf('folder', fo.path) : null;
    const nc = typeof nameStyle === 'function' ? nameStyle('folder', fo.path) : '';
    const rb = !nc && !boxes && typeof rainbowColor === 'function' && rainbowColor(fo.path) ? 'color:' + rainbowColor(fo.path) + ';' : '';
    const custom = (typeof folderIcon === 'function' && folderIcon(fo.path, 15)) || '';
    const fic = boxes ? folderGlyph(isOpen) + (custom ? `<span class="t-ic">${custom}</span>` : '') : (custom || (sp && sp.c ? `<span class="sw" style="background:${sp.c}"></span>` : ''));
    const row = `<div class="t-row t-folder${depth === 0 ? ' t-top' : ''}${S.filter.type === 'folder' && S.filter.value === fo.path && S.view === 'note' ? ' focus' : ''}" data-tfolder="${esc(fo.path)}" data-folder="${esc(fo.path)}" style="${pad(depth)}" role="treeitem" aria-expanded="${isOpen}" tabindex="-1">
        ${boxes ? '' : chevron(isOpen)}${boxes ? `<span class="t-ic t-glyph">${fic}</span>` : fic ? `<span class="t-ic">${fic}</span>` : ''}<span class="t-name" style="${nc || rb}">${esc(fo.name)}</span><span class="t-count">${countNotes(fo) || ''}</span></div>
      ${isOpen ? `<div class="t-children">${folderRows(fo, depth + 1, ti)}${fo.files.sort(treeSort).map((f) => fileRow(f, depth + 1)).join('')}${!fo.folders.size && !fo.files.length ? `<div class="t-empty" style="${pad(depth + 1, 16)}">Empty</div>` : ''}</div>` : ''}`;
    if (!boxes || depth > 0) return row;
    const hue = (sp && sp.c) || TREE_HUES[ti % TREE_HUES.length];
    const nameHue = (sp && sp.t && sp.c) || TREE_NAMES[ti % TREE_NAMES.length];
    return `<div class="t-box${isOpen ? ' open' : ''}" style="--h:${hue};--hn:${nameHue}">${row}</div>`;
  }).join('');
  const btn = (attr, title, path) => `<button ${attr} title="${title}" aria-label="${title}">${icon(path, 15)}</button>`;
  return `<div class="nav tree${boxes ? ' boxed' : ''}" role="tree" aria-label="Notebooks and files">
    <div class="nav-h t-head" data-tfolder-root>${boxes ? '' : 'NOTEBOOKS'}
      <span class="t-tools">
        ${btn('data-tree="newnote"', 'New note', 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z')}
        ${btn('data-act="new-folder"', 'New notebook', 'M3 6h6l2 2h10v11H3zM12 11v5M9.5 13.5h5')}
        ${btn('data-tree="sort"', 'Sort', 'M7 4v16M3 8l4-4 4 4M14 6h7M14 12h5M14 18h3')}
        ${btn('data-tree="reveal"', 'Show the open note', 'M3 5h18v12H3zM8 21h8M12 17v4')}
        ${btn('data-tree="collapse"', 'Collapse all', 'm7 20 5-5 5 5M7 4l5 5 5-5')}
      </span></div>
    <div class="t-body">${folderRows(root, 0, 0)}${root.files.length ? `<div class="${boxes ? 't-box t-loose' : ''}" style="--h:var(--line2);--hn:var(--text2)">${root.files.sort(treeSort).map((f) => fileRow(f, 0)).join('')}</div>` : ''}${!root.folders.size && !root.files.length ? '<div class="empty" style="padding:6px 10px;text-align:left">No notes yet.</div>' : ''}</div>
  </div>`;
}

function revealInTree(path) {
  const parts = path.split('/').slice(0, -1);
  const open = expanded(); let changed = false, acc = '';
  for (const p of parts) { acc = acc ? acc + '/' + p : p; if (!open.has(acc)) { open.add(acc); changed = true; } }
  if (changed) setExpanded(open);
}

async function moveInto(src, kind, folder) {
  const name = src.split('/').pop(), to = (folder ? folder + '/' : '') + name;
  if (to === src) return;
  if (kind === 'note' && S.notes.has(to)) return toast('A note with that name is already there.');
  try { await api.rename(src, to); } catch (e) { return toast(String(e.message).replace(/^.*Error: /, '')); }
  if (kind === 'note') {
    const n = S.notes.get(src); S.notes.delete(src); setNote(to, n.content, Date.now(), n.ctime);
    if (typeof moveIconKey === 'function') moveIconKey(src, to);
    S.settings.starred = (S.settings.starred || []).map((p) => (p === src ? to : p));
    if (S.current === src) S.current = to;
  } else { const a = S.attachments.find((x) => x.path === src); if (a) a.path = to; }
  if (folder) { const open = expanded(); open.add(folder); setExpanded(open); }
  toast('Moved to ' + (folder || 'the top of your vault'));
  renderAll();
}

// Clicks, drag & drop, keyboard
document.addEventListener('click', async (e) => {
  const side = e.target.closest('#sidebar'); if (!side) return;
  const tb = e.target.closest('[data-tree]');
  if (tb) {
    const a = tb.dataset.tree;
    if (a === 'collapse') { await setExpanded(new Set()); renderSidebar(); }
    if (a === 'reveal') { if (S.current) { revealInTree(S.current); renderSidebar(); requestAnimationFrame(() => { const r = document.querySelector('.t-file.active'); if (r) r.scrollIntoView({ block: 'center' }); }); } else toast('No note is open.'); }
    if (a === 'newnote') newNote(S.filter.type === 'folder' ? S.filter.value : '');
    if (a === 'sort') {
      const v = await choose('Sort notes by', [{ label: 'Name (A to Z)', value: 'name' }, { label: 'Last edited (newest first)', value: 'modified' }, { label: 'Created (newest first)', value: 'created' }]);
      if (v) { await saveSettings({ treeSort: v }); renderSidebar(); }
    }
    return;
  }
  const fo = e.target.closest('.t-folder[data-tfolder]');
  if (fo) {
    const p = fo.dataset.tfolder, open = expanded();
    open.has(p) ? open.delete(p) : open.add(p);
    await setExpanded(open);
    if (S.settings.treeFilters !== false) { S.filter = { type: 'folder', value: p }; S.search = ''; if (S.view !== 'note') S.view = 'note'; renderAll(); } else renderSidebar();
    return;
  }
  const fi = e.target.closest('.t-file[data-tpath]');
  if (fi) { if (fi.dataset.tkind === 'note') openNote(fi.dataset.tpath); else openAttachment(fi.dataset.tpath); }
});
document.addEventListener('dragstart', (e) => {
  const fi = e.target.closest && e.target.closest('.t-file[data-tpath]');
  if (!fi) return;
  e.dataTransfer.setData('application/x-pendown', JSON.stringify({ path: fi.dataset.tpath, kind: fi.dataset.tkind }));
  e.dataTransfer.effectAllowed = 'move';
});
document.addEventListener('dragover', (e) => {
  const t = e.target.closest && (e.target.closest('.t-folder[data-tfolder]') || e.target.closest('[data-tfolder-root]'));
  if (!t || ![...e.dataTransfer.types].includes('application/x-pendown')) return;
  e.preventDefault(); $$('.t-drop').forEach((x) => x.classList.remove('t-drop')); t.classList.add('t-drop');
});
document.addEventListener('dragleave', (e) => { const t = e.target.closest && e.target.closest('.t-drop'); if (t && !t.contains(e.relatedTarget)) t.classList.remove('t-drop'); });
document.addEventListener('drop', (e) => {
  const t = e.target.closest && (e.target.closest('.t-folder[data-tfolder]') || e.target.closest('[data-tfolder-root]'));
  const raw = e.dataTransfer && e.dataTransfer.getData('application/x-pendown');
  $$('.t-drop').forEach((x) => x.classList.remove('t-drop'));
  if (!t || !raw) return;
  e.preventDefault();
  const { path, kind } = JSON.parse(raw);
  moveInto(path, kind, t.dataset.tfolder || '');
});

// Right-click menus for tree rows (uses the menus from files.js)
document.addEventListener('contextmenu', (e) => {
  if (!featureOn('filemenu')) return;
  const fi = e.target.closest('.t-file[data-tpath]');
  const fo = e.target.closest('.t-folder[data-tfolder]');
  if (!fi && !fo) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (fo) return showMenu(e.clientX, e.clientY, folderMenuItems(fo.dataset.tfolder));
  if (fi.dataset.tkind === 'note') { const n = S.notes.get(fi.dataset.tpath); if (n) showMenu(e.clientX, e.clientY, noteMenuItems(n)); }
  else showMenu(e.clientX, e.clientY, fileMenuItems(fi.dataset.tpath));
}, true);
