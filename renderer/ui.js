/* PEN DOWN — layout: sidebar, note list, note view, editor, right panel, status bar */
'use strict';

const FOLDER_COLORS = ['#4F46E5', '#E07A2E', '#2E9C7A', '#B9478C', '#2563A8', '#8E6A12', '#6E8F2A', '#9A4A12'];
const folderColor = (f) => FOLDER_COLORS[Math.abs(parseInt(hash(f), 36)) % FOLDER_COLORS.length];
const topFolders = () => S.folders.filter((f) => !f.includes('/'));
// Notebooks with their sub-notebooks underneath; file-only folders (Attachments, PDFs) are hidden when they hold no notes.
function sideFolders() {
  const has = (f) => allNotes().some((n) => n.folder === f || n.folder.startsWith(f + '/'));
  const hidden = (f) => !has(f) && (/^(attachments|pdfs|clippings)$/i.test(f.split('/').pop()) || f === S.settings.attachDir);
  return S.folders.filter((f) => !f.split('/').some((_, i, a) => hidden(a.slice(0, i + 1).join('/')))).sort((a, b) => a.localeCompare(b));
}
function recentHtml() {
  const rec = (S.settings.recent || []).filter((p) => S.notes.has(p)).slice(0, 5);
  if (!rec.length) return '';
  return `<div class="nav"><div class="nav-h">RECENT</div>${rec.map((p) => { const n = S.notes.get(p); return `<button class="nav-item${S.view === 'note' && S.current === p ? ' active' : ''}" data-act="open" data-path="${esc(p)}" style="height:30px;font-size:13px">${(typeof noteIcon === 'function' && noteIcon(p, 14)) || icon('note', 14)}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${typeof nameStyle === 'function' ? nameStyle('note', p) : ''}">${esc(n.name)}</span></button>`; }).join('')}</div>`;
}

function renderAll() {
  document.body.classList.toggle('dark', !!S.settings.dark);
  if (typeof applyTheme === 'function') applyTheme();
  if (typeof applyPanels === 'function') applyPanels();
  document.body.classList.toggle('hide-list', !!S.settings.hideList);
  document.body.classList.toggle('tree-on', featureOn('tree') && S.settings.compactNav !== false);
  renderSidebar(); renderList(); renderMain(); renderRight(); renderStatus();
}

/* ---------- Sidebar ---------- */
function navItem(act, label, ic, active, extra = '', count = '', labelStyle = '') {
  return `<button class="nav-item${active ? ' active' : ''}" data-act="${act}" title="${esc(label)}${count !== '' ? ' · ' + esc(count) : ''}" ${extra}>${ic}<span${labelStyle ? ` style="${labelStyle}"` : ''}>${esc(label)}</span>${count !== '' ? `<span class="n">${esc(count)}</span>` : ''}</button>`;
}
function renderSidebar() {
  const v = S.view, f = S.filter;
  const isNotes = v === 'note';
  const counts = {};
  for (const n of S.notes.values()) { const top = n.folder.split('/')[0]; counts[top] = (counts[top] || 0) + 1; }
  const starred = (S.settings.starred || []).filter((p) => S.notes.has(p));
  const tags = allTags().slice(0, 18);
  const dueCards = featureOn('flash') ? dueCardList().length : 0;
  const openTasks = allTasks().filter((t) => !t.done).length;
  const ribbon = featureOn('tree') && S.settings.compactNav !== false;
  const pagesHtml = `    <div class="nav pages">
      ${navItem('go-dashboard', 'Dashboard', icon('dash'), v === 'dashboard')}
      ${navItem('filter-all', 'All notes', icon('note'), isNotes && f.type === 'all', '', S.notes.size)}
      ${navItem('filter-starred', 'Starred', icon('star'), isNotes && f.type === 'starred', '', starred.length || '')}
      ${featureOn('journal') ? navItem('open-today', "Today's note", icon('today'), false) + navItem('go-calendar', 'Calendar', icon('cal'), v === 'calendar') : ''}
      ${featureOn('tasks') ? navItem('go-tasks', 'Tasks', icon('check'), v === 'tasks', '', openTasks || '') : ''}
      ${featureOn('flash') ? navItem('go-cards', 'Flashcards', icon('cards'), v === 'cards', '', dueCards ? dueCards + ' due' : '') : ''}
      ${featureOn('kanban') ? navItem('filter-boards', 'Boards', icon('M3 4h5v16H3zM10 4h5v10h-5zM17 4h4v7h-4z'), isNotes && f.type === 'boards', '', allNotes().filter((n) => n.fm.kanban).length || '') : ''}
      ${featureOn('pdf') ? navItem('go-pdfs', 'PDFs', icon('M6 2h9l5 5v15H6zM14 2v6h6'), v === 'pdfs' || v === 'pdf', '', S.attachments.filter((a) => /\.pdf$/i.test(a.path)).length || '') : ''}
      ${featureOn('ai') ? navItem('go-ask', 'Ask your notes', icon('M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z'), v === 'ask') : ''}
      ${featureOn('attach') || featureOn('cleanup') ? navItem('go-files', 'Files', icon('M3 6h6l2 2h10v11H3z'), v === 'files', '', S.attachments.length || '') : ''}
      ${featureOn('canvas') ? navItem('go-canvases', 'Canvas', icon('M3 3h7v7H3zM14 14h7v7h-7zM10 6.5h4a2 2 0 0 1 2 2V14'), v === 'canvases' || v === 'canvas', '', S.attachments.filter((a) => /\.canvas$/i.test(a.path)).length || '') : ''}
      ${navItem('go-graph', 'Graph view', icon('graph'), v === 'graph')}
      ${featureOn('scratch') ? navItem('scratch', 'Scratchpad', icon('M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4zM13.5 6.5l4 4'), !!document.getElementById('scratch')) : ''}
      ${navItem('go-features', 'Features', icon('puzzle'), v === 'features', '', FEATURES.filter((x) => featureOn(x[0])).length + ' on')}
      ${navItem('go-docs', 'Docs', icon('M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v15h-6a2 2 0 0 0-2 2 2 2 0 0 0-2-2H4zM12 5v16'), v === 'docs')}
      ${featureOn('themes') ? navItem('go-themes', 'Themes', icon('M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2.5a1.5 1.5 0 0 0-1 2.6A1.5 1.5 0 0 1 12 22zM7.5 11.5h.01M10.5 7.5h.01M15.5 7.5h.01M17.5 11.5h.01'), v === 'themes') : ''}
      ${ribbon ? navItem('toggle-dark', S.settings.dark ? 'Light mode' : 'Dark mode', icon(S.settings.dark ? 'sun' : 'moon'), false) : ''}
      ${navItem('go-settings', 'Settings', icon('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.1 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'), v === 'settings')}
    </div>`;
  $('#sidebar').innerHTML = `${ribbon ? `<nav class="ribbon" aria-label="Pages">${pagesHtml}</nav><div class="side-main">` : ''}
    <div class="brand"><img src="icon.png" alt="" width="30" height="30" style="border-radius:8px"><b>PEN DOWN</b></div>
    <label class="search">${icon('search', 15)}<input id="search" placeholder="Search notes" value="${esc(S.search)}" aria-label="Search notes"><span class="kbd">Ctrl P</span></label>
    ${ribbon ? '' : pagesHtml}
    ${featureOn('recent') ? recentHtml() : ''}
${featureOn('tree') && typeof treeHtml === 'function' ? treeHtml() : `    <div class="nav">
      <div class="nav-h">NOTEBOOKS <button data-act="new-folder" title="New notebook" aria-label="New notebook">+</button></div>
      ${sideFolders().map((fo) => { const sp = featureOn('icons') ? iconOf('folder', fo) : null; const depth = fo.split('/').length - 1, label = fo.split('/').pop(), cnt = allNotes().filter((n) => n.folder === fo || n.folder.startsWith(fo + '/')).length;
        return navItem('filter-folder', label, folderIcon(fo, 16) || `<span class="sw" style="background:${(sp && sp.c) || folderColor(fo.split('/')[0])}"></span>`, isNotes && f.type === 'folder' && f.value === fo, `data-folder="${esc(fo)}" style="padding-left:${10 + depth * 16}px"`, cnt, nameStyle('folder', fo) || (typeof rainbowColor === 'function' && rainbowColor(fo) ? 'color:' + rainbowColor(fo) : '')); }).join('')}
      ${!sideFolders().length ? '<div class="empty" style="padding:6px 10px;text-align:left">No notebooks yet.</div>' : ''}
    </div>`}
    ${tags.length ? `<div class="nav"><div class="nav-h">TAGS</div><div class="tags">${tags.map(([t, c]) => `<button class="chip${isNotes && f.type === 'tag' && f.value === t ? ' on' : ''}" data-act="filter-tag" data-tag="${esc(t)}" title="${c} notes" style="${nameStyle('tag', t)}">${tagIcon(t, 12)}#${esc(t)}</button>`).join('')}</div></div>` : ''}
    ${featureOn('minical') && typeof miniCalHtml === 'function' ? `<div id="minicalSlot">${miniCalHtml()}</div>` : ''}
${ribbon ? '</div>' : ''}`;
  const si = $('#search');
  si.oninput = () => { S.search = si.value; if (S.view !== 'note') { S.view = 'note'; renderMain(); renderRight(); } S.filter = S.search ? { type: 'search' } : { type: 'all' }; renderList(); };
  si.onkeydown = (e) => { if (e.key === 'Enter') { const first = filteredNotes()[0]; if (first) openNote(first.path); } if (e.key === 'Escape') { si.value = ''; si.oninput(); } };
}

/* ---------- Note list ---------- */
function filteredNotes() {
  const f = S.filter; let list = allNotes();
  if (f.type === 'folder') list = list.filter((n) => n.folder === f.value || n.folder.startsWith(f.value + '/'));
  if (f.type === 'tag') list = list.filter((n) => n.tags.includes(f.value));
  if (f.type === 'boards') list = list.filter((n) => n.fm.kanban);
  if (f.type === 'starred') { const st = S.settings.starred || []; list = list.filter((n) => st.includes(n.path)); }
  if (f.type === 'search' && S.search.trim()) {
    const q = S.search.trim().toLowerCase();
    return list.map((n) => ({ n, s: (n.name.toLowerCase().includes(q) ? 500 : 0) + (n.content.toLowerCase().includes(q) ? 100 : 0) + fuzzy(q, n.name) * 0.1 }))
      .filter((x) => x.s >= 100 || (x.s > 0 && fuzzy(q, x.n.name) > 0 && q.length > 2)).sort((a, b) => b.s - a.s).map((x) => x.n);
  }
  return list.sort((a, b) => b.mtime - a.mtime);
}
function listTitle() {
  const f = S.filter;
  if (f.type === 'folder') return f.value;
  if (f.type === 'tag') return '#' + f.value;
  if (f.type === 'starred') return 'Starred';
  if (f.type === 'boards') return 'Boards';
  if (f.type === 'search') return 'Search';
  return 'All notes';
}
function renderList() {
  const el = $('#list');
  el.classList.toggle('hidden-col', S.view !== 'note');
  if (S.view !== 'note') return;
  const list = filteredNotes();
  const q = S.search.trim().toLowerCase();
  el.innerHTML = `<div class="list-head"><div style="flex:1;min-width:0"><h2 style="display:flex;align-items:center;gap:8px;${S.filter.type === 'folder' ? nameStyle('folder', S.filter.value) : ''}">${S.filter.type === 'folder' ? folderIcon(S.filter.value, 20) : ''}${esc(listTitle())}</h2><div class="sub">${list.length} note${list.length === 1 ? '' : 's'}${S.filter.type === 'search' && q ? ' matching “' + esc(S.search) + '”' : ''}</div></div>
    ${S.filter.type === 'boards' ? `<button class="btn primary sm" data-act="new-board">${icon('plus', 14)}New board</button>` : `<button class="btn primary sm" data-act="new-note" title="New note (Ctrl+N)">${icon('plus', 14)}New</button>`}</div>
    <div class="list-items">${list.map((n) => {
      const open = n.tasks.filter((t) => !t.done).length, bl = backlinks(n).length;
      let snip = n.snippet;
      if (q && S.filter.type === 'search') { const b = splitFrontmatter(n.content).body, i = b.toLowerCase().indexOf(q); if (i >= 0) snip = (i > 40 ? '…' : '') + b.slice(Math.max(0, i - 40), i + 100).replace(/[#>*_`]/g, '').replace(/\s+/g, ' ') + '…'; }
      return `<button class="note-card${n.path === S.current ? ' active' : ''}" data-act="open" data-path="${esc(n.path)}">
        <div class="t"><span style="display:flex;align-items:center;gap:6px;min-width:0">${noteIcon(n.path, 15)}<span style="overflow:hidden;text-overflow:ellipsis;${nameStyle('note', n.path)}">${esc(n.name)}</span></span><span>${esc(relTime(n.mtime))}</span></div>
        <div class="s">${esc(snip) || '<i>Empty note</i>'}</div>
        <div class="m">${n.folder ? `<span class="pill">${esc(n.folder)}</span>` : ''}${n.tags.slice(0, 2).map((t) => `<span class="pill a">#${esc(t)}</span>`).join('')}${open ? `<span class="pill o">${open} task${open > 1 ? 's' : ''}</span>` : ''}${bl ? `<span class="pill">${bl} backlink${bl > 1 ? 's' : ''}</span>` : ''}</div>
      </button>`;
    }).join('') || '<div class="empty">No notes here yet.<br>Press <b>New</b> to write one.</div>'}</div>`;
}

/* ---------- Main ---------- */
function renderMain() {
  const m = $('#main');
  m.onclick = null;
  if (S.view === 'dashboard') return renderDashboard(m);
  if (S.view === 'calendar') return renderCalendar(m);
  if (S.view === 'tasks') return renderTasks(m);
  if (S.view === 'graph') return renderGraph(m);
  if (S.view === 'cards') return renderCards(m);
  if (S.view === 'features') return renderFeatures(m);
  if (S.view === 'settings') return renderSettings(m);
  if (EXTRA_VIEWS[S.view]) return EXTRA_VIEWS[S.view](m);
  const n = S.current && S.notes.get(S.current);
  if (!n) { m.innerHTML = `<div class="empty" style="margin:auto">Pick a note on the left, or press <b>Ctrl+N</b> for a new one.</div>`; return; }
  renderNoteView(m, n);
}

const BANNERS = { lavender: ['#E6E4FB', '#4F46E5'], sand: ['#F6E7D6', '#C8641F'], mint: ['#DCF1E8', '#1F7F62'], rose: ['#F6E0EC', '#A23A78'], slate: ['#E3E8EF', '#2F4A6B'] };
function bannerHtml(n) {
  const b = (n.fm.banner || '').trim();
  if (!b) return '';
  let inner;
  if (/^https?:\/\//i.test(b)) inner = `<img src="${esc(b)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`;
  else {
    const [bg, ink] = BANNERS[b.toLowerCase()] || BANNERS.lavender;
    inner = `<div style="position:absolute;inset:0;background:${bg}"></div><svg viewBox="0 0 800 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="${ink}" stroke-width="2" opacity=".5"><path d="M-20 105 C 120 45, 220 145, 360 85 S 600 25, 820 95"/><path d="M-20 130 C 140 75, 240 170, 380 110 S 620 55, 820 120"/><path d="M-20 80 C 100 20, 200 120, 340 60 S 580 0, 820 70"/></g><circle cx="660" cy="45" r="24" fill="${ink}" opacity=".3"/></svg>`;
  }
  return `<div class="banner">${inner}<div class="bb"><button data-act="banner">Change banner</button><button data-act="banner-remove">Remove</button></div></div>`;
}

function renderNoteView(m, n) {
  const starred = (S.settings.starred || []).includes(n.path);
  const isBoard = featureOn('kanban') && n.fm.kanban;
  let mode = isBoard && S.mode !== 'edit' ? 'board' : S.mode;
  if (mode === 'map' && !featureOn('mindmap')) mode = 'preview';
  m.innerHTML = `
    <div class="toolbar">
      ${featureOn('history') ? `<button class="icon-btn" data-act="hist-back" title="Back (Alt+←)" aria-label="Back">${icon('back', 16)}</button><button class="icon-btn" data-act="hist-fwd" title="Forward (Alt+→)" aria-label="Forward">${icon('fwd', 16)}</button>` : ''}
      <div class="crumb">${(typeof breadcrumbHtml === 'function' && breadcrumbHtml(n)) || `${esc(n.folder ? n.folder.split('/').join(' / ') + ' / ' : '')}${noteIcon(n.path, 13)} <b style="${nameStyle('note', n.path)}">${esc(n.name)}</b>`}</div>
      <div class="seg" role="group" aria-label="View mode">
        ${isBoard ? `<button class="${mode === 'board' ? 'on' : ''}" data-act="mode" data-mode="preview">Board</button>` : ''}
        <button class="${mode === 'edit' ? 'on' : ''}" data-act="mode" data-mode="edit">Edit</button>
        ${isBoard ? '' : `<button class="${mode === 'split' ? 'on' : ''}" data-act="mode" data-mode="split">Split</button>
        <button class="${mode === 'preview' ? 'on' : ''}" data-act="mode" data-mode="preview">Read</button>${featureOn('mindmap') ? `<button class="${mode === 'map' ? 'on' : ''}" data-act="mode" data-mode="map" title="See this note as a mind map">Map</button>` : ''}`}
      </div>
      <button class="icon-btn${starred ? ' on' : ''}" data-act="star" aria-label="${starred ? 'Unstar' : 'Star'} note" title="Star">${icon('star')}</button>
      ${!n.fm.banner ? `<button class="icon-btn" data-act="banner" aria-label="Add banner" title="Add banner">${icon('image')}</button>` : ''}
      ${featureOn('typewriter') ? `<button class="icon-btn${document.body.classList.contains('focus-mode') ? ' on' : ''}" data-act="focus-mode" aria-label="Focus mode" title="Focus mode (Ctrl+Shift+F)">${icon('focus')}</button>` : ''}
      <button class="icon-btn" data-act="move" aria-label="Move to notebook" title="Move to notebook">${icon('move')}</button>
      <button class="icon-btn" data-act="delete" aria-label="Delete note" title="Delete (moves to Recycle Bin)">${icon('trash')}</button>
    </div>
    ${mode === 'edit' || mode === 'split' ? `<div class="fmt" aria-label="Formatting">
      <button data-fmt="h1" title="Heading">H1</button><button data-fmt="h2">H2</button><button data-fmt="bold" title="Bold (Ctrl+B)"><b>B</b></button><button data-fmt="italic" title="Italic (Ctrl+I)"><i>I</i></button>
      <button data-fmt="task" title="Checklist">☐ Task</button><button data-fmt="bullet">• List</button><button data-fmt="quote" title="Quote">❝</button>
      <button data-fmt="wiki" title="Link to a note">[[ Link</button><button data-fmt="url" title="Web link">🔗 URL</button><button data-fmt="code" title="Code block">{ } Code</button><button data-fmt="table" title="Table">Table</button>
      ${featureOn('attach') ? '<button data-act="attach-file" title="Attach a file or image (or paste / drag it in)">📎 Attach</button>' : ''}
      <button data-fmt="slash" title="Insert a callout, chart, timeline, diagram, sketch, flashcard, template… (or type / in the note)" style="font-weight:600;color:var(--accent-ink)">＋ Insert</button>
    </div>` : ''}
    <div class="split" id="noteBody"></div>`;
  const body = $('#noteBody');
  const ic = featureOn('icons') ? iconOf('note', n.path) : null;
  const titleHtml = (featureOn('icons') ? `<button class="note-icon${ic ? '' : ' empty-ic'}" data-act="pick-icon-note" title="${ic ? 'Change icon' : 'Add icon'}" aria-label="${ic ? 'Change icon' : 'Add icon'}">${ic ? iconSpanHtml(ic, 34) : '☺ Add icon'}</button>` : '') + `<input class="title-input" id="title" value="${esc(n.name)}" aria-label="Note title" spellcheck="false" style="${featureOn('icons') ? nameStyle('note', n.path) : ''}">`;
  const meta = `<div class="meta-row">${n.tags.map((t) => `<span class="pill a">#${esc(t)}</span>`).join('')}<span>Edited ${esc(relTime(n.mtime))}</span>${n.folder ? `<span>· ${esc(n.folder)}</span>` : ''}</div>`;
  const editorPane = `<div class="editor-wrap">${mode === 'edit' ? bannerHtml(n) : ''}<div class="doc">${mode === 'edit' ? titleHtml : ''}<textarea class="editor" id="editor" spellcheck="true" placeholder="Start writing… Type [[ to link a note, - [ ] for a task, Question :: Answer for a flashcard.">${esc(n.content)}</textarea></div></div>`;
  const previewPane = `<div class="scroll" id="previewScroll">${bannerHtml(n)}<div class="doc">${mode === 'preview' ? titleHtml + meta : ''}<div class="md" id="preview"></div></div></div>`;
  if (mode === 'map') { body.innerHTML = `<div class="scroll">${bannerHtml(n)}<div style="padding:20px 24px 0">${titleHtml}</div><div id="mapView"></div></div>`; renderMindmapView(n, $('#mapView')); bindTitle(n); return; }
  if (mode === 'board') { body.innerHTML = `<div class="scroll" style="display:flex;flex-direction:column">${bannerHtml(n)}<div style="padding:20px 24px 0">${titleHtml}</div><div id="board" class="board"></div></div>`; renderBoard(n, $('#board')); bindTitle(n); return; }
  body.innerHTML = mode === 'edit' ? editorPane : mode === 'preview' ? previewPane : editorPane + previewPane;
  if (mode !== 'edit') renderMarkdown(n, $('#preview'));
  if (mode !== 'preview') bindEditor(n);
  bindTitle(n);
}

function refreshPreview() {
  const n = S.notes.get(S.current);
  const p = $('#preview');
  if (n && p) renderMarkdown(n, p);
}

function bindTitle(n) {
  const t = $('#title');
  if (!t) return;
  const commit = async () => {
    const name = cleanName(t.value);
    if (name === n.name) { t.value = n.name; return; }
    await renameNote(n.path, name);
  };
  t.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); t.blur(); const ed = $('#editor'); if (ed) ed.focus(); } if (e.key === 'Escape') { t.value = n.name; t.blur(); } };
  t.onblur = commit;
}

/* ---------- Editor ---------- */
function bindEditor(n) {
  const ed = $('#editor');
  let previewTimer = null;
  ed.oninput = () => {
    const content = ed.value;
    setNote(n.path, content, Date.now());
    queueSave(n.path, content);
    if (S.mode === 'split') { clearTimeout(previewTimer); previewTimer = setTimeout(refreshPreview, 200); }
    renderStatus();
    linkSuggest(ed);
  };
  ed.onkeydown = (e) => {
    if (suggestKey(e, ed)) return;
    if (typeof completeKey === 'function' && completeKey(e, ed)) return;
    if (typeof editorKeys === 'function' && editorKeys(e, ed)) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = ed.selectionStart, line0 = ed.value.lastIndexOf('\n', s - 1) + 1;
      if (e.shiftKey) { if (ed.value.slice(line0, line0 + 2) === '  ') { ed.setRangeText('', line0, line0 + 2, 'end'); ed.selectionStart = ed.selectionEnd = Math.max(line0, s - 2); } }
      else ed.setRangeText('  ', s, s, 'end');
      ed.oninput();
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      const s = ed.selectionStart, line0 = ed.value.lastIndexOf('\n', s - 1) + 1, line = ed.value.slice(line0, s);
      const m = line.match(/^(\s*)([-*+]\s+\[[ xX]\]\s+|[-*+]\s+|(\d+)[.)]\s+|>\s+)/);
      if (m) {
        e.preventDefault();
        if (line.trim() === m[2].trim() || line.trim() === m[0].trim()) { ed.setRangeText('', line0, s, 'end'); }
        else {
          let next = m[2];
          if (/\[[ xX]\]/.test(next)) next = next.replace(/\[[xX]\]/, '[ ]');
          if (m[3]) next = (parseInt(m[3], 10) + 1) + next.slice(m[3].length);
          ed.setRangeText('\n' + m[1] + next, s, s, 'end');
        }
        ed.oninput();
      }
    }
    if (e.ctrlKey && !e.shiftKey && (e.key === 'b' || e.key === 'i')) { e.preventDefault(); applyFormat(e.key === 'b' ? 'bold' : 'italic'); }
  };
  ed.onblur = () => setTimeout(hideSuggest, 150);
  if (typeof bindEditorFiles === 'function') bindEditorFiles(ed);
  if (typeof editorHook === 'function') editorHook(ed);
  if (typeof completeHook === 'function') completeHook(ed);
  ed.onkeyup = (e) => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) linkSuggest(ed); };
}

function applyFormat(kind) {
  const ed = $('#editor');
  if (!ed) return;
  const s = ed.selectionStart, e = ed.selectionEnd, sel = ed.value.slice(s, e);
  const line0 = ed.value.lastIndexOf('\n', s - 1) + 1;
  const wrap = (a, b, ph) => { const t = sel || ph; ed.setRangeText(a + t + b, s, e, 'select'); ed.selectionStart = s + a.length; ed.selectionEnd = s + a.length + t.length; };
  const prefix = (p) => { ed.setRangeText(p, line0, line0, 'end'); };
  const insert = (t, caretBack = 0) => { ed.setRangeText(t, s, e, 'end'); ed.selectionStart = ed.selectionEnd = s + t.length - caretBack; };
  switch (kind) {
    case 'h1': prefix('# '); break;
    case 'h2': prefix('## '); break;
    case 'bold': wrap('**', '**', 'bold text'); break;
    case 'italic': wrap('*', '*', 'italic text'); break;
    case 'task': prefix('- [ ] '); break;
    case 'bullet': prefix('- '); break;
    case 'quote': prefix('> '); break;
    case 'wiki': wrap('[[', ']]', ''); break;
    case 'url': wrap('[', '](https://)', sel || 'link text'); break;
    case 'code': insert('\n```js\n' + (sel || 'console.log("Hello from PEN DOWN")') + '\n```\n'); break;
    case 'callout': insert('\n> [!tip] Tip\n> ' + (sel || 'Write your note here.') + '\n'); break;
    case 'table': insert('\n| Column | Column |\n| --- | --- |\n| Cell | Cell |\n'); break;
    case 'card': insert((s === line0 ? '' : '\n') + 'Question :: Answer'); break;
    case 'date': insert(today()); break;
    case 'slash': { const lineStart = ed.value.lastIndexOf('\n', s - 1) + 1; const t = (s === lineStart ? '' : (ed.value[s - 1] === ' ' ? '' : ' ')) + '/'; ed.setRangeText(t, s, e, 'end'); ed.focus(); ed.dispatchEvent(new Event('input')); return; }
    case 'tasksq': insert('\n```tasks\n```\n'); break;
    case 'chart': insert('\n```chart\ntype: bar\ntitle: Study hours\nlabels: Mon, Tue, Wed, Thu, Fri\nHours: 2, 3, 1.5, 4, 2\n```\n'); break;
    case 'timeline': insert('\n```timeline\n' + today() + ' | Started | What happened\n' + addDays(today(), 7) + ' | Next step\n```\n'); break;
    case 'mermaid': insert('\n```mermaid\nflowchart LR\n  A[Idea] --> B[Draft]\n  B --> C{Good?}\n  C -->|Yes| D[Publish]\n  C -->|No| B\n```\n'); break;
    case 'sketch': { const before = ed.value.slice(0, s); const idx = (before.match(/^```sketch\s*$/gm) || []).length; insert('\n```sketch\n{"shapes":[]}\n```\n'); ed.oninput(); setTimeout(() => openSketch(S.current, idx), 50); return; }
  }
  ed.focus(); ed.oninput();
}

/* [[ link suggestions */
let sug = { el: null, items: [], i: 0, start: 0 };
function caretXY(ta) {
  const div = document.createElement('div'), cs = getComputedStyle(ta);
  for (const p of ['fontFamily', 'fontSize', 'lineHeight', 'padding', 'border', 'letterSpacing', 'whiteSpace', 'wordWrap', 'tabSize', 'boxSizing']) div.style[p] = cs[p];
  div.style.position = 'absolute'; div.style.visibility = 'hidden'; div.style.whiteSpace = 'pre-wrap'; div.style.width = ta.clientWidth + 'px';
  div.textContent = ta.value.slice(0, ta.selectionStart);
  const span = document.createElement('span'); span.textContent = '​'; div.appendChild(span);
  document.body.appendChild(div);
  const r = ta.getBoundingClientRect();
  const x = r.left + span.offsetLeft - ta.scrollLeft, y = r.top + span.offsetTop - ta.scrollTop + parseFloat(cs.lineHeight || 22);
  div.remove();
  return { x, y };
}
function linkSuggest(ed) {
  const s = ed.selectionStart, before = ed.value.slice(Math.max(0, s - 80), s);
  const m = before.match(/\[\[([^\]\n|]*)$/);
  if (!m) return hideSuggest();
  const q = m[1];
  const items = allNotes().filter((n) => n.path !== S.current).map((n) => ({ n, sc: fuzzy(q, n.name) })).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 8).map((x) => x.n.name);
  if (q.trim() && !items.some((x) => x.toLowerCase() === q.trim().toLowerCase())) items.push('＋ Create “' + q.trim() + '”');
  if (!items.length) return hideSuggest();
  sug.items = items; sug.i = 0; sug.start = s - q.length;
  if (!sug.el) { sug.el = document.createElement('div'); sug.el.className = 'suggest'; document.body.appendChild(sug.el); }
  const { x, y } = caretXY(ed);
  sug.el.style.left = Math.min(x, innerWidth - 260) + 'px'; sug.el.style.top = Math.min(y, innerHeight - 270) + 'px';
  drawSuggest(ed);
}
function drawSuggest(ed) {
  sug.el.innerHTML = sug.items.map((t, i) => `<button class="${i === sug.i ? 'sel' : ''}" data-i="${i}">${esc(t)}</button>`).join('');
  $$('button', sug.el).forEach((b) => (b.onmousedown = (e) => { e.preventDefault(); sug.i = +b.dataset.i; pickSuggest(ed); }));
}
function pickSuggest(ed) {
  let name = sug.items[sug.i];
  if (name.startsWith('＋ Create')) name = name.replace(/^＋ Create “|”$/g, '');
  const after = ed.value.slice(ed.selectionStart);
  const close = after.startsWith(']]') ? '' : ']]';
  ed.setRangeText(name + close, sug.start, ed.selectionStart, 'end');
  if (!close) ed.selectionStart = ed.selectionEnd = ed.selectionEnd + 2;
  hideSuggest(); ed.oninput(); hideSuggest();
}
function hideSuggest() { if (sug.el) { sug.el.remove(); sug.el = null; } }
function suggestKey(e, ed) {
  if (!sug.el) return false;
  if (e.key === 'ArrowDown') { sug.i = (sug.i + 1) % sug.items.length; drawSuggest(ed); }
  else if (e.key === 'ArrowUp') { sug.i = (sug.i - 1 + sug.items.length) % sug.items.length; drawSuggest(ed); }
  else if (e.key === 'Enter' || e.key === 'Tab') pickSuggest(ed);
  else if (e.key === 'Escape') hideSuggest();
  else return false;
  e.preventDefault();
  return true;
}

/* ---------- Right panel ---------- */
function renderRight() {
  const el = $('#right');
  const n0 = S.view === 'note' && S.current && S.notes.get(S.current);
  const n = n0 && !(featureOn('kanban') && n0.fm.kanban && S.mode !== 'edit') ? n0 : null;
  el.classList.toggle('hidden-col', !n);
  if (!n) return;
  const bls = backlinks(n);
  const out = [...new Set(n.links)];
  const t = n.name.toLowerCase();
  const re = new RegExp('(^|[^\\p{L}\\p{N}])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'iu');
  const unlinked = t.length > 2 ? allNotes().filter((o) => o.path !== n.path && !bls.includes(o) && re.test(splitFrontmatter(o.content).body.replace(LINK_RE, ''))).slice(0, 8) : [];
  const ctx = (o) => {
    const line = o.content.split(/\r?\n/).find((l) => l.toLowerCase().includes('[[' + t)) || '';
    return esc(line.replace(/^[-*>#\s]+/, '').replace(/^\[[ xX]\]\s*/, '').replace(/\s*📅\s*\d{4}-\d{2}-\d{2}/, '').replace(/🔁\s*every \w+/i, '').slice(0, 140)).replace(new RegExp('\\[\\[' + esc(n.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\|[^\\]]*)?\\]\\]', 'ig'), (m) => `<mark>${m.replace(/^\[\[|\]\]$/g, '').replace(/^[^|]*\|/, '')}</mark>`);
  };
  el.innerHTML = `
    <div><div class="rp-h">CONNECTIONS</div><canvas class="local-graph" id="localGraph" aria-label="Notes linked to this one"></canvas></div>
    <div><div class="rp-h">BACKLINKS · ${bls.length}</div>${bls.map((o) => `<button class="bl" data-act="open" data-path="${esc(o.path)}"><b style="${nameStyle('note', o.path)}">${noteIcon(o.path, 13)} ${esc(o.name)}</b><span>${ctx(o)}</span></button>`).join('') || '<div style="color:var(--muted);font-size:13px">No notes link here yet. Link this note from another with [[' + esc(n.name) + ']].</div>'}</div>
    <div><div class="rp-h">LINKS FROM THIS NOTE · ${out.length}</div>${out.map((l) => { const o = byName(l) || pdfByName(l); return `<div class="mention"><a class="wikilink" style="cursor:pointer;color:${o ? 'var(--accent-ink)' : 'var(--muted)'}" data-act="link" data-link="${esc(l)}">${esc(l)}</a><span style="color:var(--muted);font-size:12px">${o ? (/\.pdf$/i.test(l) ? 'PDF' : '') : 'not created'}</span></div>`; }).join('') || '<div style="color:var(--muted);font-size:13px">None yet. Type [[ in the editor.</div>'}</div>
    ${unlinked.length ? `<div><div class="rp-h">MENTIONED BUT NOT LINKED · ${unlinked.length}</div>${unlinked.map((o) => `<div class="mention"><button class="btn ghost sm" style="padding:0" data-act="open" data-path="${esc(o.path)}">${esc(o.name)}</button><button class="btn sm" data-act="link-mention" data-path="${esc(o.path)}">Link</button></div>`).join('')}</div>` : ''}
    ${n.headings.length ? `<div><div class="rp-h">OUTLINE</div><div class="outline">${n.headings.map((h, i) => `<button data-act="outline" data-i="${i}" style="padding-left:${(h.level - 1) * 12 + 6}px">${esc(h.text)}</button>`).join('')}</div></div>` : ''}`;
  drawLocalGraph(n, bls, out);
}

function drawLocalGraph(n, bls, out) {
  const c = $('#localGraph'); if (!c) return;
  const dpr = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const names = new Map();
  bls.forEach((o) => names.set(o.name, { name: o.name, path: o.path, exists: true }));
  out.forEach((l) => { const o = byName(l); const key = o ? o.name : l; if (!names.has(key)) names.set(key, { name: key, path: o && o.path, exists: !!o || !!pdfByName(l) }); });
  const nodes = [...names.values()].slice(0, 14);
  const cx = W / 2, cy = H / 2, r = Math.min(W, H) / 2 - 26;
  const cs = getComputedStyle(document.body);
  nodes.forEach((o, i) => { const a = (i / Math.max(1, nodes.length)) * Math.PI * 2 - Math.PI / 2 + (nodes.length === 2 ? Math.PI / 2 : 0); o.x = cx + Math.cos(a) * (W / 2 - 60); o.y = cy + Math.sin(a) * r * 0.85; });
  g.strokeStyle = cs.getPropertyValue('--line2'); g.lineWidth = 1.2;
  nodes.forEach((o) => { g.beginPath(); g.moveTo(cx, cy); g.lineTo(o.x, o.y); g.stroke(); });
  g.font = '10px Segoe UI, sans-serif'; g.textAlign = 'center';
  nodes.forEach((o) => {
    g.fillStyle = o.exists ? '#8C8C96' : 'transparent'; g.strokeStyle = '#8C8C96';
    g.beginPath(); g.arc(o.x, o.y, 5, 0, 7); g.fill(); g.stroke();
    g.fillStyle = cs.getPropertyValue('--text2'); g.fillText(o.name.length > 18 ? o.name.slice(0, 17) + '…' : o.name, o.x, o.y > cy + 2 ? o.y + 17 : o.y - 9);
  });
  g.fillStyle = cs.getPropertyValue('--accent'); g.beginPath(); g.arc(cx, cy, 8, 0, 7); g.fill();
  g.fillStyle = cs.getPropertyValue('--text'); g.font = '600 10.5px Segoe UI, sans-serif'; const lbl = n.name.length > 22 ? n.name.slice(0, 21) + '…' : n.name, lw = g.measureText(lbl).width + 10;
  g.fillStyle = cs.getPropertyValue('--card'); g.fillRect(cx - lw / 2, cy - 27, lw, 15);
  g.fillStyle = cs.getPropertyValue('--text'); g.fillText(lbl, cx, cy - 16);
  if (!nodes.length) { g.fillStyle = cs.getPropertyValue('--muted'); g.font = '11px Segoe UI'; g.fillText('No links yet', cx, cy + 38); }
  c.onclick = (e) => {
    const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const hit = nodes.find((o) => Math.hypot(o.x - x, o.y - y) < 12);
    if (hit) openLink(hit.name);
  };
}

/* ---------- Status bar ---------- */
function renderStatus() {
  const n = S.view === 'note' && S.current && S.notes.get(S.current);
  const t = S.timer, mm = pad(Math.floor(t.left / 60)) + ':' + pad(t.left % 60);
  const bl = n ? backlinks(n).length : 0;
  $('#status').innerHTML = `
    <span><span class="dot${S.saving ? ' busy' : ''}"></span>${S.saving ? 'Saving…' : 'Saved'}</span>
    ${n && featureOn('wordcount') ? `<span>${n.words.toLocaleString()} words · ${n.chars.toLocaleString()} characters · ${Math.max(1, Math.round(n.words / 230))} min read</span>` : ''}
    ${n ? `<span>${bl} backlink${bl === 1 ? '' : 's'}</span>` : ''}
    ${typeof statusExtras === 'function' ? statusExtras() : ''}
    <span class="sp"></span>
    ${gitBadge()}
    ${featureOn('focus') ? `<span>${t.phase === 'focus' ? 'Focus' : 'Break'} ${mm}</span><button data-act="timer-toggle">${t.running ? 'Pause' : 'Start'}</button><button data-act="timer-reset">Reset</button>` : ''}
    ${featureOn('panels') ? `<button data-act="toggle-left" title="Ctrl+\\">${S.settings.hideLeft ? 'Show' : 'Hide'} left</button><button data-act="toggle-right" title="Ctrl+Shift+\\">${S.settings.hideRight ? 'Show' : 'Hide'} right</button>` : ''}
    <button data-act="palette">Ctrl+P Commands</button>`;
}
