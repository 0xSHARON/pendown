/* PEN DOWN — Files: attachments, embeds, vault clean-up, recent files, right-click menus */
'use strict';

const IMG_RE = /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i;
const attachDir = () => S.settings.attachDir || 'Attachments';
const baseName = (p) => p.split('/').pop();
function attachmentByName(name) {
  const n = String(name).trim().toLowerCase().replace(/^\.?\//, '');
  return S.attachments.find((a) => a.path.toLowerCase() === n) || S.attachments.find((a) => baseName(a.path).toLowerCase() === baseName(n));
}
function fileUrlOf(rel) {
  const root = S.root.replace(/\\/g, '/').replace(/\/$/, '');
  const full = root + '/' + rel;
  return 'file://' + (full.startsWith('/') ? '' : '/') + full.split('/').map((seg, i) => (i === 0 && /^[A-Za-z]:$/.test(seg) ? seg : encodeURIComponent(seg))).join('/');
}
function fileKind(p) {
  if (IMG_RE.test(p)) return ['Image', 'M3 4h18v16H3zM8.5 10.5a1.5 1.5 0 1 0 0-.01M21 16l-5-5-9 9'];
  if (/\.pdf$/i.test(p)) return ['PDF', 'M6 2h9l5 5v15H6zM14 2v6h6'];
  if (/\.(mp3|wav|m4a|ogg|flac)$/i.test(p)) return ['Audio', 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'];
  if (/\.(mp4|mov|webm|mkv|avi)$/i.test(p)) return ['Video', 'M3 5h13v14H3zM16 10l5-3v10l-5-3'];
  if (/\.(docx?|odt|rtf|txt)$/i.test(p)) return ['Document', 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h6'];
  if (/\.(xlsx?|csv|ods)$/i.test(p)) return ['Spreadsheet', 'M4 3h16v18H4zM4 9h16M4 15h16M10 3v18'];
  if (/\.(pptx?|odp|key)$/i.test(p)) return ['Slides', 'M3 4h18v12H3zM12 16v4M8 20h8'];
  if (/\.canvas$/i.test(p)) return ['Canvas', 'M3 3h7v7H3zM14 14h7v7h-7zM10 6.5h4a2 2 0 0 1 2 2V14'];
  if (/\.(zip|rar|7z|tar|gz)$/i.test(p)) return ['Archive', 'M4 4h16v16H4zM12 4v4M12 10v2M12 14v2'];
  return ['File', 'M6 2h9l5 5v15H6zM14 2v6h6'];
}
const fmtSize = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b > 1024 ? Math.round(b / 1024) + ' KB' : b + ' B');

/* ---------- Embeds: ![[Note]], ![[image.png|300]], ![[file.pdf]] ---------- */
const EMBED_RE = /!\[\[([^\]|#\n]+)(#[^\]|\n]*)?(\|[^\]\n]*)?\]\]/g;
function embedMarkup(text) {
  return text.replace(EMBED_RE, (m, target, head, alias) => {
    const t = target.trim(), a = attachmentByName(t);
    if (a && IMG_RE.test(a.path) && featureOn('attach')) {
      const w = alias && /^\|\s*\d+/.test(alias) ? parseInt(alias.slice(1), 10) : 0;
      return `<img class="embed-img" src="${esc(fileUrlOf(a.path))}" alt="${esc(baseName(a.path))}" data-file="${esc(a.path)}"${w ? ` style="width:${w}px"` : ''}>`;
    }
    if (a) return `<a class="filelink" data-file="${esc(a.path)}">${esc(baseName(a.path))}</a>`;
    const n = byName(t);
    if (n && featureOn('embed')) return `<span class="embed-note" data-embed="${esc(n.path)}"></span>`;
    return m.slice(1);
  });
}
// Fill note embeds after Markdown is rendered (one level deep, so a note can't embed itself forever).
function fillEmbeds(root, depth = 0) {
  $$('.embed-note[data-embed]', root).forEach((el) => {
    const n = S.notes.get(el.dataset.embed);
    if (!n) return;
    el.innerHTML = `<span class="embed-head"><a class="wikilink" data-link="${esc(n.name)}">${noteIconSafe(n.path)}${esc(n.name)}</a></span>`;
    const body = document.createElement('span');
    body.className = 'embed-body md';
    if (depth > 0) body.textContent = n.snippet;
    else {
      const tpl = document.createElement('template');
      tpl.innerHTML = marked.parse(mapProse(splitFrontmatter(n.content).body, (t) => inlineMarkup(embedMarkup(t))));
      sanitize(tpl.content);
      fillEmbeds(tpl.content, depth + 1);
      body.appendChild(tpl.content);
    }
    el.appendChild(body);
  });
}
const noteIconSafe = (p) => (typeof noteIcon === 'function' ? noteIcon(p, 14) + ' ' : '');
// Markdown images with a relative path: ![](Attachments/photo.png)
function fixLocalImages(root, note) {
  $$('img[src]', root).forEach((img) => {
    const src = img.getAttribute('src');
    if (/^[a-z]+:/i.test(src) || src.startsWith('//')) return;
    const rel = decodeURI(src).replace(/^\.\//, '');
    const cand = [note.folder ? note.folder + '/' + rel : rel, rel];
    const hit = cand.map((c) => S.attachments.find((a) => a.path.toLowerCase() === c.toLowerCase())).find(Boolean) || attachmentByName(rel);
    if (hit) { img.setAttribute('src', fileUrlOf(hit.path)); img.dataset.file = hit.path; img.classList.add('embed-img'); }
  });
}

/* ---------- Paste & drop files into the editor ---------- */
async function saveIncoming(files) {
  const out = [];
  for (const f of files) {
    let name = f.name || 'file';
    if (!f.name || /^image\.(png|jpe?g|gif|webp)$/i.test(f.name)) {
      const d = new Date(), ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
      name = `Pasted image ${ymd(d)} ${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}.${ext}`;
    }
    const bytes = new Uint8Array(await f.arrayBuffer());
    const r = await api.saveFile(attachDir(), name, bytes);
    S.attachments.push(r);
    out.push(r.path);
  }
  return out;
}
function linkFor(rel) { const b = baseName(rel); return IMG_RE.test(b) ? `![[${b}]]` : /\.pdf$/i.test(b) ? `[[${b}]]` : `![[${b}]]`; }
function insertAtCaret(ed, text) {
  const s = ed.selectionStart, e = ed.selectionEnd;
  ed.setRangeText(text, s, e, 'end'); ed.focus(); ed.oninput();
}
function bindEditorFiles(ed) {
  if (!featureOn('attach')) return;
  ed.addEventListener('paste', async (e) => {
    const files = [...(e.clipboardData && e.clipboardData.files || [])];
    if (!files.length) return;
    e.preventDefault();
    const saved = await saveIncoming(files);
    insertAtCaret(ed, saved.map(linkFor).join('\n'));
    toast(saved.length === 1 ? 'Saved ' + baseName(saved[0]) : `Saved ${saved.length} files to ${attachDir()}`);
  });
  ed.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); ed.classList.add('drop-on'); } });
  ed.addEventListener('dragleave', () => ed.classList.remove('drop-on'));
  ed.addEventListener('drop', async (e) => {
    ed.classList.remove('drop-on');
    const files = [...(e.dataTransfer && e.dataTransfer.files || [])];
    if (!files.length) return;
    e.preventDefault();
    const saved = await saveIncoming(files);
    insertAtCaret(ed, saved.map(linkFor).join('\n'));
    toast(`Saved ${saved.length} file${saved.length > 1 ? 's' : ''} to ${attachDir()}`);
  });
}
async function attachViaDialog() {
  const ed = $('#editor');
  const saved = await api.importFiles(attachDir());
  if (!saved.length) return;
  await loadVault();
  if (ed) insertAtCaret(ed, saved.map(linkFor).join('\n'));
  toast(`Attached ${saved.length} file${saved.length > 1 ? 's' : ''}`);
}

/* ---------- Usage index: which notes link to each file ---------- */
function fileUsage() {
  const uses = new Map(S.attachments.map((a) => [a.path, []]));
  const byBase = new Map();
  S.attachments.forEach((a) => { const b = baseName(a.path).toLowerCase(); if (!byBase.has(b)) byBase.set(b, a.path); });
  for (const n of S.notes.values()) {
    const c = n.content, low = c.toLowerCase();
    for (const a of S.attachments) {
      const b = baseName(a.path).toLowerCase();
      if (low.includes(b) || low.includes(encodeURI(b)) || low.includes(a.path.toLowerCase())) uses.get(a.path).push(n);
    }
  }
  return uses;
}

/* ---------- Files page ---------- */
let filesTab = 'all';
function renderFiles(m) {
  const uses = fileUsage();
  const files = [...S.attachments].sort((a, b) => b.mtime - a.mtime);
  const unused = files.filter((a) => !uses.get(a.path).length && !/^pdf notes\//i.test(a.path));
  const broken = [];
  for (const n of realNotes()) for (const l of new Set(n.links)) if (!byName(l) && !attachmentByName(l)) broken.push({ n, l });
  const empty = realNotes().filter((n) => !n.words && !n.fm.kanban && !n.content.includes('```sketch'));
  const linked = new Set(); realNotes().forEach((n) => n.links.forEach((l) => { const t = byName(l); if (t) linked.add(t.path); }));
  const orphans = realNotes().filter((n) => !n.links.length && !linked.has(n.path) && n.folder !== DAILY_DIR && n.words);
  const total = files.reduce((a, f) => a + f.size, 0);
  const tabs = [['all', `All files · ${files.length}`], ...(featureOn('cleanup') ? [['clean', `Clean up · ${unused.length + broken.length + empty.length}`]] : [])];
  const row = (a) => { const [kind, ic] = fileKind(a.path); const u = uses.get(a.path); return `<div class="task-row" data-frow="${esc(a.path)}">
      ${IMG_RE.test(a.path) ? `<img src="${esc(fileUrlOf(a.path))}" alt="" style="width:34px;height:34px;object-fit:cover;border-radius:6px;flex:none">` : `<span style="width:34px;display:flex;justify-content:center;color:var(--muted)">${icon(ic, 20)}</span>`}
      <span class="tt"><b style="font-weight:600">${esc(baseName(a.path))}</b><br><span style="color:var(--muted);font-size:12px">${esc(kind)} · ${fmtSize(a.size)} · ${esc(a.path.includes('/') ? a.path.slice(0, a.path.lastIndexOf('/')) : 'Vault')} · ${esc(relTime(a.mtime))}</span></span>
      <span style="font-size:12px;color:${u.length ? 'var(--muted)' : 'var(--orange)'};white-space:nowrap">${u.length ? `used in ${u.length} note${u.length > 1 ? 's' : ''}` : 'not used'}</span>
      <button class="btn sm" data-fopen="${esc(a.path)}">Open</button><button class="icon-btn" style="width:30px;height:30px" data-fmenu="${esc(a.path)}" aria-label="More actions">${icon('more')}</button></div>`; };
  m.innerHTML = `<div class="page"><div class="page-in" style="max-width:960px">
    <div style="display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:260px"><h1>Files</h1><div class="lead">${files.length} files in your vault · ${fmtSize(total)}. Paste or drag files into any note, and they are saved in the ${esc(attachDir())} folder.</div></div>
      <button class="btn primary" id="fAdd">${icon('plus', 15)}Add files</button></div>
    <div class="seg" role="tablist" style="align-self:flex-start">${tabs.map(([k, l]) => `<button role="tab" class="${filesTab === k ? 'on' : ''}" data-ftab="${k}" aria-selected="${filesTab === k}">${l}</button>`).join('')}</div>
    ${filesTab === 'all' ? `<div class="box">${files.map(row).join('') || '<div class="empty">No files yet. Paste a screenshot into a note (Ctrl+V) or press Add files.</div>'}</div>` : `
    <div class="box"><h2>Files no note uses · ${unused.length} ${unused.length ? '<button class="link" data-fclean="unused">Move all to Recycle Bin</button>' : ''}</h2>${unused.map(row).join('') || '<div style="color:var(--muted);font-size:13px">Every file is used by at least one note.</div>'}</div>
    <div class="box"><h2>Broken links · ${broken.length}</h2>${broken.map(({ n, l }) => `<div class="task-row"><span class="tt"><b style="font-weight:600">[[${esc(l)}]]</b> <span style="color:var(--muted)">in</span> ${esc(n.name)}</span><button class="btn sm" data-act="open" data-path="${esc(n.path)}">Open note</button><button class="btn sm" data-act="link" data-link="${esc(l)}">Create “${esc(l)}”</button></div>`).join('') || '<div style="color:var(--muted);font-size:13px">No broken links. Every [[link]] points to a note that exists.</div>'}</div>
    <div class="box"><h2>Empty notes · ${empty.length} ${empty.length ? '<button class="link" data-fclean="empty">Move all to Recycle Bin</button>' : ''}</h2>${empty.map((n) => `<div class="task-row"><span class="tt">${esc(n.name)} <span style="color:var(--muted);font-size:12px">${esc(n.folder || 'Vault')}</span></span><button class="btn sm" data-act="open" data-path="${esc(n.path)}">Open</button></div>`).join('') || '<div style="color:var(--muted);font-size:13px">No empty notes.</div>'}</div>
    <div class="box"><h2>Notes with no links · ${orphans.length}</h2><div style="color:var(--muted);font-size:13px;margin:-4px 0 8px">Nothing links to these and they link to nothing. Linking them makes them easier to find again.</div>${orphans.slice(0, 40).map((n) => `<div class="task-row"><span class="tt">${esc(n.name)} <span style="color:var(--muted);font-size:12px">${esc(n.folder || 'Vault')} · ${n.words} words</span></span><button class="btn sm" data-act="open" data-path="${esc(n.path)}">Open</button></div>`).join('') || '<div style="color:var(--muted);font-size:13px">Every note is linked.</div>'}</div>`}
  </div></div>`;
  $('#fAdd').onclick = async () => { const s = await api.importFiles(attachDir()); if (s.length) { await loadVault(); toast(`Added ${s.length} file${s.length > 1 ? 's' : ''} to ${attachDir()}`); renderAll(); } };
  m.onclick = async (e) => {
    const tb = e.target.closest('[data-ftab]'); if (tb) { filesTab = tb.dataset.ftab; return renderFiles(m); }
    const op = e.target.closest('[data-fopen]'); if (op) return openAttachment(op.dataset.fopen);
    const mn = e.target.closest('[data-fmenu]'); if (mn) { const r = mn.getBoundingClientRect(); return showMenu(r.left, r.bottom, fileMenuItems(mn.dataset.fmenu)); }
    const cl = e.target.closest('[data-fclean]');
    if (cl) {
      const list = cl.dataset.fclean === 'unused' ? unused.map((a) => a.path) : empty.map((n) => n.path);
      if (!(await confirmBox(`Move ${list.length} item${list.length > 1 ? 's' : ''} to the Recycle Bin?`, 'You can restore them from the Windows Recycle Bin if you change your mind.', 'Move to Recycle Bin', true))) return;
      for (const p of list) await api.trash(p);
      await loadVault(); toast('Moved to Recycle Bin'); renderAll();
    }
  };
  m.oncontextmenu = (e) => { const r = e.target.closest('[data-frow]'); if (r) { e.preventDefault(); showMenu(e.clientX, e.clientY, fileMenuItems(r.dataset.frow)); } };
}
function openAttachment(rel) {
  if (/\.pdf$/i.test(rel) && featureOn('pdf')) return openPdf(rel, 1);
  if (/\.canvas$/i.test(rel) && featureOn('canvas') && typeof openCanvas === 'function') return openCanvas(rel);
  api.openFile(rel);
}
function fileMenuItems(rel) {
  return [
    ['Open', () => openAttachment(rel)],
    ['Open with default app', () => api.openFile(rel)],
    ['Show in Explorer', () => api.revealFile(rel)],
    ['Copy link', () => { navigator.clipboard.writeText(linkFor(rel)); toast('Copied ' + linkFor(rel)); }],
    null,
    ['Delete (Recycle Bin)', async () => { if (!(await confirmBox('Delete ' + baseName(rel) + '?', 'It goes to the Windows Recycle Bin. Notes that show it will show a plain link instead.', 'Move to Recycle Bin', true))) return; await api.trash(rel); await loadVault(); renderAll(); }, true]
  ];
}

/* ---------- Right-click menus ---------- */
function showMenu(x, y, items) {
  hideMenu();
  const el = document.createElement('div');
  el.className = 'ctx-menu'; el.setAttribute('role', 'menu');
  el.innerHTML = items.map((it, i) => (it ? `<button role="menuitem" data-mi="${i}" class="${it[2] ? 'danger' : ''}">${esc(it[0])}</button>` : '<hr>')).join('');
  document.body.appendChild(el);
  const r = el.getBoundingClientRect();
  el.style.left = Math.min(x, innerWidth - r.width - 8) + 'px';
  el.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
  el.onclick = (e) => { const b = e.target.closest('[data-mi]'); if (!b) return; hideMenu(); items[+b.dataset.mi][1](); };
  setTimeout(() => { document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', escKey, true); }, 0);
  const first = el.querySelector('button'); if (first) first.focus();
}
function outside(e) { if (!e.target.closest('.ctx-menu')) hideMenu(); }
function escKey(e) { if (e.key === 'Escape') { e.stopPropagation(); hideMenu(); } }
function hideMenu() { $$('.ctx-menu').forEach((m) => m.remove()); document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', escKey, true); }

function noteMenuItems(n) {
  const starred = (S.settings.starred || []).includes(n.path);
  return [
    ['Open', () => openNote(n.path)],
    featureOn('icons') && ['Change icon & colour…', () => pickFor('note', n.path, '“' + n.name + '”')],
    ['Rename', () => { openNote(n.path, 'edit'); setTimeout(() => { const t = $('#title'); if (t) { t.focus(); t.select(); } }, 60); }],
    ['Move to notebook…', () => { openNote(n.path); setTimeout(() => actions.move(), 30); }],
    [starred ? 'Unstar' : 'Star', async () => { const st = new Set(S.settings.starred || []); st.has(n.path) ? st.delete(n.path) : st.add(n.path); await saveSettings({ starred: [...st] }); renderAll(); }],
    ['Copy link', () => { navigator.clipboard.writeText('[[' + n.name + ']]'); toast('Copied [[' + n.name + ']]'); }],
    ['Show in Explorer', () => api.revealFile(n.path)],
    ['Open with default app', () => api.openFile(n.path)],
    null,
    ['Delete (Recycle Bin)', () => { openNote(n.path); setTimeout(() => actions.delete(), 30); }, true]
  ].filter((x) => x !== false);
}
function folderMenuItems(f) {
  const count = allNotes().filter((n) => n.folder === f || n.folder.startsWith(f + '/')).length;
  return [
    ['New note here', () => newNote(f)],
    ['New notebook inside', async () => { const name = await ask('New notebook inside ' + f, '', '', 'Create'); if (!name) return; const p = f + '/' + cleanName(name); await api.mkdir(p); if (!S.folders.includes(p)) S.folders.push(p); S.folders.sort(); renderAll(); }],
    featureOn('icons') && ['Change icon & colour…', () => pickFor('folder', f, 'notebook “' + f + '”')],
    ['Rename notebook…', () => renameFolder(f)],
    ['Show in Explorer', () => api.openFile(f)],
    null,
    ['Delete notebook (Recycle Bin)', async () => {
      if (!(await confirmBox('Delete notebook “' + f + '”?', count ? `It has ${count} note${count > 1 ? 's' : ''} and they go to the Windows Recycle Bin with it.` : 'It is empty. It goes to the Windows Recycle Bin.', 'Move to Recycle Bin', true))) return;
      await api.trash(f); if (S.filter.type === 'folder' && (S.filter.value === f || S.filter.value.startsWith(f + '/'))) S.filter = { type: 'all' };
      S.folders = S.folders.filter((x) => x !== f && !x.startsWith(f + '/'));
      await loadVault(); renderAll(); toast('Notebook moved to Recycle Bin');
    }, true]
  ].filter((x) => x !== false);
}
async function renameFolder(f) {
  const parent = f.includes('/') ? f.slice(0, f.lastIndexOf('/') + 1) : '';
  const name = await ask('Rename notebook', baseName(f), '', 'Rename');
  if (!name || cleanName(name) === baseName(f)) return;
  const to = parent + cleanName(name);
  try { await api.renameFolder(f, to); } catch (e) { return toast(String(e.message).replace(/^.*Error: /, '')); }
  const mv = (p) => (p === f ? to : p.startsWith(f + '/') ? to + p.slice(f.length) : p);
  if (typeof ICONS !== 'undefined') {
    const items = {};
    for (const [k, v] of Object.entries(ICONS.items)) { const [kind, ...rest] = k.split(':'); const key = rest.join(':'); items[kind + ':' + (kind === 'folder' || kind === 'note' ? mv(key) : key)] = v; }
    ICONS.items = items; await saveIcons();
  }
  S.settings.starred = (S.settings.starred || []).map(mv); await saveSettings({ starred: S.settings.starred });
  if (S.current) S.current = mv(S.current);
  if (S.filter.type === 'folder') S.filter.value = mv(S.filter.value);
  S.folders = S.folders.map(mv);
  S.notes.clear(); await loadVault(); renderAll(); toast('Renamed to ' + to);
}

document.addEventListener('contextmenu', (e) => {
  if (!featureOn('filemenu')) return;
  const card = e.target.closest('.note-card[data-path], .bl[data-path]');
  const fo = e.target.closest('[data-act="filter-folder"][data-folder]');
  const tg = e.target.closest('[data-act="filter-tag"][data-tag]');
  const img = e.target.closest('img.embed-img[data-file], a.filelink[data-file]');
  if (!card && !fo && !tg && !img) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (card) { const n = S.notes.get(card.dataset.path); if (n) showMenu(e.clientX, e.clientY, noteMenuItems(n)); }
  else if (fo) showMenu(e.clientX, e.clientY, folderMenuItems(fo.dataset.folder));
  else if (img) showMenu(e.clientX, e.clientY, fileMenuItems(img.dataset.file));
  else showMenu(e.clientX, e.clientY, [['Show notes with #' + tg.dataset.tag, () => tg.click()], ...(featureOn('icons') ? [['Change icon & colour…', () => pickFor('tag', tg.dataset.tag, '#' + tg.dataset.tag)]] : [])]);
}, true);

// Click on file links and images in notes
document.addEventListener('click', (e) => {
  const fl = e.target.closest('a.filelink[data-file]');
  if (fl) { e.preventDefault(); return openAttachment(fl.dataset.file); }
  const im = e.target.closest('#preview img.embed-img[data-file]');
  if (im && e.ctrlKey) { e.preventDefault(); api.openFile(im.dataset.file); }
});

EXTRA_VIEWS.files = (m) => renderFiles(m);
Object.assign(actions, {
  'go-files': () => go('files'),
  'attach-file': attachViaDialog
});
