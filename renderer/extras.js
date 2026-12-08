/* PEN DOWN — Kanban boards, sketches, PDFs, Ask your notes */
'use strict';

/* ---------- App data kept inside the vault (.jotter folder, synced with GitHub too) ---------- */
const DATA = {};
async function loadData(name, def) {
  if (DATA[name]) return DATA[name];
  const t = await api.readFile('.jotter/' + name + '.json');
  try { DATA[name] = t ? JSON.parse(t) : def; } catch { DATA[name] = def; }
  return DATA[name];
}
async function saveData(name) { await api.write('.jotter/' + name + '.json', JSON.stringify(DATA[name], null, 1)); bumpActivity(); }

const EXTRA_VIEWS = {
  pdfs: (m) => renderPdfs(m),
  pdf: (m) => renderPdfView(m),
  ask: (m) => renderAsk(m)
};

/* ---------- Kanban boards ---------- */
function parseBoard(content) {
  const { fmRaw, body } = splitFrontmatter(content);
  const lines = body.split(/\r?\n/), cols = [], pre = [];
  let col = null;
  for (const line of lines) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) { col = { title: h[1], cards: [] }; cols.push(col); continue; }
    const c = line.match(/^\s*[-*]\s+(?:\[([ xX])\]\s+)?(.+)$/);
    if (col && c) { col.cards.push({ text: c[2].trim(), done: !!c[1] && c[1] !== ' ' }); continue; }
    if (!col) pre.push(line);
  }
  return { fmRaw, pre: pre.join('\n').replace(/\s+$/, ''), cols };
}
function serializeBoard(b) {
  return b.fmRaw + (b.pre ? b.pre + '\n\n' : '') + b.cols.map((c) => `## ${c.title}\n` + c.cards.map((k) => `- [${k.done ? 'x' : ' '}] ${k.text}`).join('\n')).join('\n\n') + '\n';
}
function renderBoard(n, el) {
  const b = parseBoard(n.content);
  const save = async () => { await writeNote(n.path, serializeBoard(b)); renderBoard(S.notes.get(n.path), el); renderList(); };
  el.innerHTML = b.cols.map((c, ci) => `<div class="kcol" data-col="${ci}">
      <div class="kh"><b data-rename="${ci}" title="Double-click to rename">${esc(c.title)}</b><span>${c.cards.length}</span><button class="icon-btn" style="width:24px;height:24px" data-delcol="${ci}" aria-label="Delete column ${esc(c.title)}">${icon('x', 12)}</button></div>
      <div class="kcards">${c.cards.map((k, ki) => `<div class="kcard${k.done ? ' done' : ''}" draggable="true" data-card="${ci}:${ki}"><input type="checkbox" ${k.done ? 'checked' : ''} data-kdone="${ci}:${ki}" aria-label="Done"><span data-kedit="${ci}:${ki}">${linkify(esc(k.text))}</span><button class="kx" data-kdel="${ci}:${ki}" aria-label="Delete card">${icon('x', 11)}</button></div>`).join('')}</div>
      <form data-kadd="${ci}"><input placeholder="+ Add a card" aria-label="Add a card to ${esc(c.title)}"></form>
    </div>`).join('') + `<button class="kcol kadd" data-addcol>+ Add column</button>`;
  let drag = null;
  $$('.kcard', el).forEach((c) => {
    c.ondragstart = (e) => { drag = c.dataset.card.split(':').map(Number); c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; };
    c.ondragend = () => c.classList.remove('dragging');
  });
  $$('.kcol[data-col]', el).forEach((col) => {
    col.ondragover = (e) => { e.preventDefault(); col.classList.add('over'); };
    col.ondragleave = () => col.classList.remove('over');
    col.ondrop = (e) => {
      e.preventDefault(); e.stopPropagation(); col.classList.remove('over'); if (!drag) return;
      const to = +col.dataset.col, [fc, fk] = drag;
      const card = b.cols[fc].cards.splice(fk, 1)[0];
      const target = e.target.closest('.kcard');
      let idx = b.cols[to].cards.length;
      if (target) { const [tc, tk] = target.dataset.card.split(':').map(Number); if (tc === to) idx = tk - (fc === to && fk < tk ? 1 : 0); }
      if (/done|finished|complete/i.test(b.cols[to].title)) card.done = true; else if (/done|finished|complete/i.test(b.cols[fc].title)) card.done = false;
      b.cols[to].cards.splice(idx, 0, card); drag = null; save();
    };
  });
  // Dropping in the empty space under a short column still lands in that column
  const colAt = (x) => { let best = null, bd = Infinity; $$('.kcol[data-col]', el).forEach((c) => { const r = c.getBoundingClientRect(), d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0; if (d < bd) { bd = d; best = c; } }); return best; };
  el.ondragover = (e) => { if (!drag || e.target.closest('.kcol[data-col]')) return; const c = colAt(e.clientX); $$('.kcol.over', el).forEach((o) => o !== c && o.classList.remove('over')); if (c) { e.preventDefault(); c.classList.add('over'); } };
  el.ondrop = (e) => { if (!drag || e.target.closest('.kcol[data-col]')) return; const c = colAt(e.clientX); if (c) c.ondrop(e); };
  el.onclick = async (e) => {
    const g = (a) => e.target.closest('[' + a + ']');
    if (g('data-kdone')) { const [c, k] = g('data-kdone').dataset.kdone.split(':').map(Number); b.cols[c].cards[k].done = !b.cols[c].cards[k].done; return save(); }
    if (g('data-kdel')) { const [c, k] = g('data-kdel').dataset.kdel.split(':').map(Number); b.cols[c].cards.splice(k, 1); return save(); }
    if (e.target.closest('a.wikilink')) return;
    if (g('data-kedit')) { const [c, k] = g('data-kedit').dataset.kedit.split(':').map(Number); const v = await ask('Edit card', b.cols[c].cards[k].text, '', 'Save'); if (v) { b.cols[c].cards[k].text = v; save(); } return; }
    if (g('data-delcol')) { const c = +g('data-delcol').dataset.delcol; if (b.cols[c].cards.length && !(await confirmBox('Delete column “' + b.cols[c].title + '”?', `Its ${b.cols[c].cards.length} cards are deleted too.`, 'Delete', true))) return; b.cols.splice(c, 1); return save(); }
    if (g('data-addcol')) { const v = await ask('Column name', '', 'e.g. Waiting', 'Add'); if (v) { b.cols.push({ title: v, cards: [] }); save(); } }
  };
  el.ondblclick = async (e) => { const r = e.target.closest('[data-rename]'); if (!r) return; const c = +r.dataset.rename; const v = await ask('Rename column', b.cols[c].title, '', 'Save'); if (v) { b.cols[c].title = v; save(); } };
  $$('form[data-kadd]', el).forEach((f) => (f.onsubmit = (e) => { e.preventDefault(); const v = $('input', f).value.trim(); if (!v) return; b.cols[+f.dataset.kadd].cards.push({ text: v, done: /done/i.test(b.cols[+f.dataset.kadd].title) }); save().then(() => { const nf = $(`form[data-kadd="${f.dataset.kadd}"] input`, el); if (nf) nf.focus(); }); }));
}
async function newBoard() {
  const name = await ask('New board', '', 'e.g. Exam prep, Side project, Job hunt', 'Create');
  if (!name) return;
  const path = await uniquePath('Boards', name);
  await writeNote(path, '---\nkanban: board\n---\n## To do\n\n## Doing\n\n## Done\n');
  S.mode = 'preview'; openNote(path);
}

/* ---------- Sketches ---------- */
const SK_COLORS = ['#1C1C1A', '#4F46E5', '#C2413B', '#1F7F62', '#E07A2E'];
function skParse(txt) { try { const d = JSON.parse(txt); return Array.isArray(d.shapes) ? d : { shapes: [] }; } catch { return { shapes: [] }; } }
function skShape(s) {
  const st = `stroke="${s.c}" stroke-width="${s.w}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  if (s.t === 'pen') return `<path d="${s.p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('')}" ${st}/>`;
  if (s.t === 'rect') return `<rect x="${Math.min(s.x1, s.x2)}" y="${Math.min(s.y1, s.y2)}" width="${Math.abs(s.x2 - s.x1)}" height="${Math.abs(s.y2 - s.y1)}" rx="6" ${st}/>`;
  if (s.t === 'ellipse') return `<ellipse cx="${(s.x1 + s.x2) / 2}" cy="${(s.y1 + s.y2) / 2}" rx="${Math.abs(s.x2 - s.x1) / 2}" ry="${Math.abs(s.y2 - s.y1) / 2}" ${st}/>`;
  if (s.t === 'line' || s.t === 'arrow') {
    let head = '';
    if (s.t === 'arrow') { const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1), L = 10 + s.w * 2; head = `<path d="M${s.x2 - L * Math.cos(a - 0.45)} ${s.y2 - L * Math.sin(a - 0.45)}L${s.x2} ${s.y2}L${s.x2 - L * Math.cos(a + 0.45)} ${s.y2 - L * Math.sin(a + 0.45)}" ${st}/>`; }
    return `<line x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" ${st}/>` + head;
  }
  if (s.t === 'text') return `<text x="${s.x1}" y="${s.y1}" fill="${s.c}" font-size="${12 + s.w * 3}" font-family="Segoe UI, sans-serif">${esc(s.text)}</text>`;
  return '';
}
function skBounds(shapes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const s of shapes) { if (s.t === 'pen') s.p.forEach((q) => add(q[0], q[1])); else if (s.t === 'text') { add(s.x1, s.y1 - 20); add(s.x1 + s.text.length * (6 + s.w * 1.6), s.y1 + 6); } else { add(s.x1, s.y1); add(s.x2, s.y2); } }
  if (!isFinite(x0)) return [0, 0, 600, 200];
  return [x0 - 16, y0 - 16, x1 - x0 + 32, y1 - y0 + 32];
}
function sketchBlock(txt, idx) {
  const d = skParse(txt), div = document.createElement('div');
  div.className = 'sketch';
  const vb = skBounds(d.shapes);
  div.innerHTML = (d.shapes.length ? `<svg viewBox="${vb.join(' ')}" style="max-height:${Math.min(520, Math.max(120, vb[3]))}px">${d.shapes.map(skShape).join('')}</svg>` : '<div style="color:var(--muted);padding:30px;text-align:center">Empty sketch</div>') + `<button class="btn sm" data-act="edit-sketch" data-i="${idx}">✎ Edit sketch</button>`;
  return div;
}
function sketchBlocks(content) { const out = []; const re = /^```sketch[^\n]*\n([\s\S]*?)^```/gm; let m; while ((m = re.exec(content))) out.push({ start: m.index, end: m.index + m[0].length, json: m[1] }); return out; }
function openSketch(path, idx) {
  const n = S.notes.get(path); if (!n) return;
  const blk = sketchBlocks(n.content)[idx]; if (!blk) return;
  const data = skParse(blk.json), shapes = data.shapes.map((s) => JSON.parse(JSON.stringify(s)));
  const redo = [];
  let tool = 'pen', color = SK_COLORS[0], width = 3, cur = null;
  if (shapes.length) { const [x, y] = skBounds(shapes); if (x < 0 || y < 0) shapes.forEach((s) => { const dx = x < 0 ? -x + 20 : 0, dy = y < 0 ? -y + 20 : 0; if (s.t === 'pen') s.p = s.p.map((q) => [q[0] + dx, q[1] + dy]); else { s.x1 += dx; s.y1 += dy; if ('x2' in s) { s.x2 += dx; s.y2 += dy; } } }); }
  modal(`<div class="modal" style="width:min(1200px,96vw);height:86vh;display:flex;flex-direction:column">
    <div class="fmt" style="align-items:center" id="skBar">
      ${[['pen', '✎ Pen'], ['line', '╱ Line'], ['arrow', '→ Arrow'], ['rect', '▭ Box'], ['ellipse', '◯ Circle'], ['text', 'T Text'], ['erase', '⌫ Eraser']].map(([k, l]) => `<button data-tool="${k}" class="${k === tool ? 'on' : ''}">${l}</button>`).join('')}
      <span style="width:1px;height:22px;background:var(--line2);margin:0 6px"></span>
      ${SK_COLORS.map((c) => `<button data-color="${c}" aria-label="Colour ${c}" style="min-width:26px;width:26px;height:26px;border-radius:50%;background:${c};border:2px solid ${c === color ? 'var(--accent)' : 'transparent'};box-shadow:inset 0 0 0 2px var(--card)"></button>`).join('')}
      <span style="width:1px;height:22px;background:var(--line2);margin:0 6px"></span>
      ${[[2, 'Thin'], [3, 'Medium'], [6, 'Thick']].map(([w, l]) => `<button data-width="${w}" class="${w === width ? 'on' : ''}">${l}</button>`).join('')}
      <span style="flex:1"></span><button data-sk="undo" title="Ctrl+Z">Undo</button><button data-sk="redo" title="Ctrl+Y">Redo</button><button data-sk="clear">Clear</button>
      <button class="btn sm" data-sk="cancel">Cancel</button><button class="btn sm primary" data-sk="save">Save sketch</button></div>
    <svg id="skCanvas" style="flex:1;width:100%;background:var(--card);touch-action:none;cursor:crosshair" xmlns="http://www.w3.org/2000/svg"></svg></div>`, (o) => {
    o.onclick = null;
    const svg = $('#skCanvas', o), bar = $('#skBar', o);
    const draw = () => { svg.innerHTML = shapes.map(skShape).join('') + (cur ? skShape(cur) : ''); };
    const pt = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const hitShape = (x, y) => {
      for (let i = shapes.length - 1; i >= 0; i--) {
        const s = shapes[i], near = (a, b) => Math.hypot(a - x, b - y) < 10 + s.w;
        if (s.t === 'pen' && s.p.some((q) => near(q[0], q[1]))) return i;
        if (s.t === 'text' && x > s.x1 - 4 && x < s.x1 + s.text.length * 9 && y > s.y1 - 22 && y < s.y1 + 6) return i;
        if (['rect', 'ellipse', 'line', 'arrow'].includes(s.t)) { const steps = 30; for (let k = 0; k <= steps; k++) { const tt = k / steps; if (s.t === 'line' || s.t === 'arrow') { if (near(s.x1 + (s.x2 - s.x1) * tt, s.y1 + (s.y2 - s.y1) * tt)) return i; } else if (x >= Math.min(s.x1, s.x2) - 8 && x <= Math.max(s.x1, s.x2) + 8 && y >= Math.min(s.y1, s.y2) - 8 && y <= Math.max(s.y1, s.y2) + 8) return i; } }
      }
      return -1;
    };
    svg.onpointerdown = async (e) => {
      svg.setPointerCapture(e.pointerId);
      const [x, y] = pt(e);
      if (tool === 'erase') { const i = hitShape(x, y); if (i >= 0) { redo.length = 0; shapes.splice(i, 1); draw(); } cur = { t: 'erasing' }; return; }
      if (tool === 'text') { cur = null; const txt = await askInline(x, y); if (txt) { shapes.push({ t: 'text', x1: x, y1: y + 8, text: txt, c: color, w: width }); redo.length = 0; draw(); } return; }
      cur = tool === 'pen' ? { t: 'pen', p: [[x, y]], c: color, w: width } : { t: tool, x1: x, y1: y, x2: x, y2: y, c: color, w: width };
    };
    svg.onpointermove = (e) => {
      if (!cur) return;
      const [x, y] = pt(e);
      if (cur.t === 'erasing') { const i = hitShape(x, y); if (i >= 0) { shapes.splice(i, 1); draw(); } return; }
      if (cur.t === 'pen') { const l = cur.p[cur.p.length - 1]; if (Math.hypot(l[0] - x, l[1] - y) > 1.5) cur.p.push([x, y]); }
      else { cur.x2 = x; cur.y2 = y; if (e.shiftKey && (cur.t === 'rect' || cur.t === 'ellipse')) { const d = Math.max(Math.abs(x - cur.x1), Math.abs(y - cur.y1)); cur.x2 = cur.x1 + Math.sign(x - cur.x1) * d; cur.y2 = cur.y1 + Math.sign(y - cur.y1) * d; } }
      draw();
    };
    svg.onpointerup = () => {
      if (cur && cur.t !== 'erasing') { const tiny = cur.t === 'pen' ? cur.p.length < 2 : Math.hypot(cur.x2 - cur.x1, cur.y2 - cur.y1) < 3; if (!tiny) { shapes.push(cur); redo.length = 0; } }
      cur = null; draw();
    };
    async function askInline(x, y) {
      return new Promise((res) => {
        const inp = document.createElement('input');
        const r = svg.getBoundingClientRect();
        Object.assign(inp.style, { position: 'fixed', left: r.left + x + 'px', top: r.top + y - 14 + 'px', zIndex: 90, font: '16px Segoe UI', border: '1px solid var(--accent)', borderRadius: '6px', padding: '3px 6px', background: 'var(--card)', color: 'var(--text)' });
        document.body.appendChild(inp); inp.focus();
        const done = (v) => { inp.remove(); res(v); };
        inp.onkeydown = (e) => { if (e.key === 'Enter') done(inp.value.trim()); if (e.key === 'Escape') done(''); e.stopPropagation(); };
        inp.onblur = () => done(inp.value.trim());
      });
    }
    const finish = async (save) => {
      document.removeEventListener('keydown', keys, true);
      closeModal();
      if (!save) return;
      const fresh = S.notes.get(path), b2 = sketchBlocks(fresh.content)[idx];
      if (!b2) return toast('The sketch block was moved or deleted, so it was not saved.');
      const json = JSON.stringify({ shapes: shapes.map((s) => (s.t === 'pen' ? { ...s, p: s.p.map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]) } : s)) });
      await writeNote(path, fresh.content.slice(0, b2.start) + '```sketch\n' + json + '\n```' + fresh.content.slice(b2.end));
      renderMain(); toast('Sketch saved');
    };
    const keys = (e) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); if (shapes.length) { redo.push(shapes.pop()); draw(); } }
      if (e.ctrlKey && e.key.toLowerCase() === 'y') { e.preventDefault(); e.stopPropagation(); if (redo.length) { shapes.push(redo.pop()); draw(); } }
      if (e.key === 'Escape' && document.activeElement.tagName !== 'INPUT') { e.stopPropagation(); finish(false); }
    };
    document.addEventListener('keydown', keys, true);
    bar.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.tool) { tool = b.dataset.tool; $$('[data-tool]', bar).forEach((x) => x.classList.toggle('on', x === b)); svg.style.cursor = tool === 'erase' ? 'cell' : tool === 'text' ? 'text' : 'crosshair'; }
      if (b.dataset.color) { color = b.dataset.color; $$('[data-color]', bar).forEach((x) => (x.style.borderColor = x === b ? 'var(--accent)' : 'transparent')); }
      if (b.dataset.width) { width = +b.dataset.width; $$('[data-width]', bar).forEach((x) => x.classList.toggle('on', x === b)); }
      const a = b.dataset.sk;
      if (a === 'undo' && shapes.length) { redo.push(shapes.pop()); draw(); }
      if (a === 'redo' && redo.length) { shapes.push(redo.pop()); draw(); }
      if (a === 'clear' && shapes.length) { redo.push(...shapes.splice(0).reverse()); draw(); }
      if (a === 'cancel') finish(false);
      if (a === 'save') finish(true);
    };
    draw();
  });
}

/* ---------- PDFs ---------- */
function pdfName(p) { return p.split('/').pop(); }
function pdfNotePath(p) { return 'PDF notes/' + pdfName(p).replace(/\.pdf$/i, '') + ' notes.md'; }
function renderPdfs(m) {
  const list = S.attachments.filter((a) => /\.pdf$/i.test(a.path)).sort((a, b) => b.mtime - a.mtime);
  m.innerHTML = `<div class="page"><div class="page-in" style="max-width:900px">
    <div style="display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap"><div style="flex:1"><h1>PDFs</h1><div class="lead">Every PDF in your vault. Open one to read it with a notes panel beside it. Link to a page from any note with <code>[[Book.pdf#page=12]]</code>.</div></div>
    <button class="btn primary" id="pdfAdd">${icon('plus', 15)}Add PDFs</button></div>
    <div class="box">${list.map((a) => { const hasNotes = S.notes.has(pdfNotePath(a.path)); return `<div class="task-row" style="cursor:pointer" data-pdf="${esc(a.path)}"><span style="color:var(--red)">${icon('M6 2h9l5 5v15H6zM14 2v6h6')}</span><span class="tt"><b style="font-weight:600">${esc(pdfName(a.path))}</b><br><span style="color:var(--muted);font-size:12px">${esc(a.path.includes('/') ? a.path.slice(0, a.path.lastIndexOf('/')) : 'Vault')} · ${(a.size / 1048576).toFixed(1)} MB · ${esc(relTime(a.mtime))}</span></span>${hasNotes ? '<span class="pill a">has notes</span>' : ''}<button class="btn sm">Open</button></div>`; }).join('') || '<div class="empty">No PDFs yet. Press <b>Add PDFs</b> to copy some into your vault (they go in a PDFs folder), or drop PDF files into the vault folder.</div>'}</div>
  </div></div>`;
  $('#pdfAdd').onclick = async () => { const added = await api.importPdf(); if (added.length) { await loadVault(); toast(`Added ${added.length} PDF${added.length > 1 ? 's' : ''}`); renderAll(); } };
  m.onclick = (e) => { const r = e.target.closest('[data-pdf]'); if (r) openPdf(r.dataset.pdf, 1); };
}
function openPdfByName(name, page) {
  const a = S.attachments.find((x) => x.path.toLowerCase() === name.toLowerCase()) || S.attachments.find((x) => pdfName(x.path).toLowerCase() === pdfName(name).toLowerCase());
  if (!a) return toast('Could not find ' + name + ' in your vault.');
  openPdf(a.path, page);
}
function openPdf(path, page = 1) { S.pdf = { path, page }; S.view = 'pdf'; renderAll(); }
async function renderPdfView(m) {
  const { path, page } = S.pdf || {};
  if (!path) { S.view = 'pdfs'; return renderAll(); }
  const url = await api.fileUrl(path);
  const np = pdfNotePath(path), note = S.notes.get(np);
  m.innerHTML = `<div class="toolbar"><button class="btn sm" data-act="go-pdfs">${icon('back', 14)}PDFs</button><div class="crumb"><b>${esc(pdfName(path))}</b></div>
      <label style="font-size:13px;color:var(--muted);display:flex;align-items:center;gap:6px">Page <input id="pdfPage" type="number" min="1" value="${page}" style="width:64px;height:30px;border:1px solid var(--line2);border-radius:7px;padding:0 6px;background:var(--card)"></label>
      <button class="btn sm" id="pdfGo">Go</button><button class="btn sm" id="pdfLink" title="Copy a link to this page">Copy page link</button></div>
    <div style="flex:1;display:flex;min-height:0">
      <webview id="pdfView" src="${esc(url)}#page=${page}" plugins style="flex:3;min-width:0"></webview>
      <div style="flex:2;min-width:280px;max-width:520px;border-left:1px solid var(--line);display:flex;flex-direction:column">
        <div style="padding:10px 14px;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:8px"><b style="flex:1">Notes</b><button class="btn sm" id="pdfAddPage">+ Note for page</button>${note ? `<button class="btn sm" data-act="open" data-path="${esc(np)}">Open note</button>` : ''}</div>
        <textarea class="editor" id="pdfNotes" style="padding:14px;min-height:0;font-size:13.5px" placeholder="Write notes while you read.">${esc(note ? note.content : `# Notes on ${pdfName(path)}\n\n`)}</textarea>
      </div></div>`;
  const ta = $('#pdfNotes'), wv = $('#pdfView');
  const goPage = () => { const p = Math.max(1, +$('#pdfPage').value || 1); S.pdf.page = p; wv.loadURL(url + '#page=' + p); };
  $('#pdfGo').onclick = goPage;
  $('#pdfPage').onkeydown = (e) => { if (e.key === 'Enter') goPage(); };
  const link = () => `[[${pdfName(path)}#page=${Math.max(1, +$('#pdfPage').value || 1)}]]`;
  $('#pdfLink').onclick = () => { navigator.clipboard.writeText(link()); toast('Copied ' + link() + ' — paste it in any note'); };
  let timer = null;
  const persist = () => { clearTimeout(timer); timer = setTimeout(() => writeNote(np, ta.value), 600); };
  ta.oninput = persist;
  $('#pdfAddPage').onclick = () => { const add = (ta.value && !ta.value.endsWith('\n') ? '\n' : '') + `- p.${Math.max(1, +$('#pdfPage').value || 1)} ${link()} `; ta.value += add; ta.focus(); ta.selectionStart = ta.selectionEnd = ta.value.length; persist(); };
}

/* ---------- Ask your notes ---------- */
const STOP = new Set('the a an and or of to in on for is are was were be it this that with as at by from what which who how why when where do does did i my me you your we our they their can could should would will not no yes about into than then there here have has had'.split(' '));
const words = (s) => (s.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []).filter((w) => !STOP.has(w));
function searchPassages(q, limit = 8) {
  const chunks = [];
  for (const n of realNotes()) {
    const body = splitFrontmatter(n.content).body;
    const parts = body.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.length > 3);
    let buf = '';
    for (const p of parts) { if ((buf + '\n\n' + p).length > 700 && buf) { chunks.push({ note: n, text: buf }); buf = p; } else buf = buf ? buf + '\n\n' + p : p; }
    if (buf) chunks.push({ note: n, text: buf });
    chunks.push({ note: n, text: n.name, titleOnly: true });
  }
  const qt = words(q); if (!qt.length) return [];
  const N = chunks.length, df = {};
  chunks.forEach((c) => { c.tok = words(c.text + ' ' + c.note.name); new Set(c.tok).forEach((w) => (df[w] = (df[w] || 0) + 1)); });
  const avg = chunks.reduce((a, c) => a + c.tok.length, 0) / Math.max(1, N);
  const scored = chunks.map((c) => {
    let s = 0; const tf = {};
    c.tok.forEach((w) => (tf[w] = (tf[w] || 0) + 1));
    for (const w of qt) {
      const keys = Object.keys(tf).filter((k) => k === w || (w.length > 3 && k.startsWith(w.slice(0, Math.max(4, w.length - 2)))));
      for (const k of keys) { const idf = Math.log(1 + (N - df[k] + 0.5) / (df[k] + 0.5)); s += idf * (tf[k] * 2.2) / (tf[k] + 1.2 * (0.25 + 0.75 * c.tok.length / avg)) * (k === w ? 1 : 0.6); }
    }
    if (c.note.name.toLowerCase().includes(q.toLowerCase().trim())) s += 2;
    return { ...c, s };
  }).filter((c) => c.s > 0 && !c.titleOnly).sort((a, b) => b.s - a.s);
  const seen = new Map(), out = [];
  for (const c of scored) { const k = c.note.path; if ((seen.get(k) || 0) >= 2) continue; seen.set(k, (seen.get(k) || 0) + 1); out.push(c); if (out.length >= limit) break; }
  return out;
}
let askState = { q: '', answer: '', passages: [], busy: false, error: '' };
async function renderAsk(m) {
  const hasKey = await api.aiHasKey();
  const model = S.settings.aiModel || 'claude-sonnet-5-5';
  const qt = words(askState.q);
  const hl = (t) => { let h = esc(t.length > 420 ? t.slice(0, 420) + '…' : t); for (const w of qt) h = h.replace(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\p{L}]*)', 'giu'), '<mark>$1</mark>'); return h; };
  m.innerHTML = `<div class="page"><div class="page-in" style="max-width:860px">
    <div><h1>Ask your notes</h1><div class="lead">${hasKey ? 'Answers are written by Claude using only the matching parts of your notes, with links to them.' : 'Finds the parts of your notes that best match your question. Add a Claude API key below to also get written answers.'}</div></div>
    <form id="askForm" class="capture" style="max-width:none"><span style="color:var(--muted)">${icon('search', 16)}</span><input id="askQ" value="${esc(askState.q)}" placeholder="e.g. What did we decide about offline sync?" aria-label="Your question"><button class="btn primary sm" ${askState.busy ? 'disabled' : ''}>${askState.busy ? 'Thinking…' : 'Ask'}</button></form>
    ${askState.error ? `<div class="box" style="color:var(--red)">${esc(askState.error)}</div>` : ''}
    ${askState.answer ? `<div class="box"><h2>Answer</h2><div class="md" id="askAnswer"></div></div>` : ''}
    ${askState.q && !askState.busy ? `<div class="box"><h2>${askState.passages.length ? 'From your notes' : 'Nothing found'}</h2>${askState.passages.map((p) => `<button class="bl" data-act="open" data-path="${esc(p.note.path)}"><b>${esc(p.note.name)}</b><span style="white-space:pre-wrap">${hl(p.text)}</span></button>`).join('') || '<div style="color:var(--muted)">None of your notes mention these words. Try different words, or write a note about it.</div>'}</div>` : ''}
    <div class="box"><h2>Written answers with Claude ${hasKey ? '<span class="pill g">key saved</span>' : ''}</h2>
      <p style="margin:0 0 10px;color:var(--text2);line-height:1.55;font-size:13.5px">${hasKey ? 'When you ask, your question and the matching excerpts above (not your whole vault) are sent to Anthropic’s API. The key is stored encrypted on this PC.' : 'Optional. Create an API key at console.anthropic.com and paste it here. Only your question and the few matching excerpts are sent, never your whole vault. The key is stored encrypted on this PC. API usage is billed by Anthropic.'}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        ${hasKey ? '<button class="btn" id="aiClear">Remove key</button>' : '<input id="aiKey" type="password" placeholder="Paste your API key" aria-label="API key" autocomplete="off" style="flex:1;min-width:240px;height:36px;border:1px solid var(--line2);border-radius:9px;padding:0 12px;background:var(--card)"><button class="btn primary" id="aiSave">Save key</button><button class="btn" id="aiGet">Get a key</button>'}
        <label style="font-size:13px;color:var(--muted);display:flex;gap:6px;align-items:center;margin-left:auto">Model <select id="aiModel" style="height:34px;border:1px solid var(--line2);border-radius:8px;background:var(--card)">${[['claude-sonnet-5-5', 'Claude Sonnet 5.5 (balanced)'], ['claude-haiku-5-5', 'Claude Haiku 5.5 (fastest)'], ['claude-opus-5-5', 'Claude Opus 5.5 (most capable)']].map(([v, l]) => `<option value="${v}" ${v === model ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div></div>
  </div></div>`;
  if (askState.answer) { const tpl = document.createElement('template'); tpl.innerHTML = marked.parse(mapProse(askState.answer, inlineMarkup)); sanitize(tpl.content); $('#askAnswer').appendChild(tpl.content); }
  $('#askForm').onsubmit = async (e) => {
    e.preventDefault();
    const q = $('#askQ').value.trim(); if (!q) return;
    askState = { q, answer: '', passages: searchPassages(q), busy: false, error: '' };
    if (hasKey && askState.passages.length) {
      askState.busy = true; renderAsk(m);
      const r = await api.aiAsk(q, askState.passages.slice(0, 6).map((p) => ({ note: p.note.name, text: p.text })), model);
      askState.busy = false;
      if (r.ok) askState.answer = r.text; else askState.error = r.message;
    }
    if (S.view === 'ask') renderAsk(m);
  };
  $('#aiModel').onchange = (e) => saveSettings({ aiModel: e.target.value });
  if ($('#aiSave')) $('#aiSave').onclick = async () => { const k = $('#aiKey').value.trim(); if (!k) return; try { await api.aiSetKey(k); toast('Key saved'); renderAsk(m); } catch (err) { toast(String(err.message || err).replace(/^.*Error: /, '')); } };
  if ($('#aiGet')) $('#aiGet').onclick = () => api.openExternal('https://console.anthropic.com/settings/keys');
  if ($('#aiClear')) $('#aiClear').onclick = async () => { await api.aiSetKey(''); toast('Key removed'); renderAsk(m); };
  $('#askQ').focus();
}

/* ---------- Actions ---------- */
Object.assign(actions, {
  'go-pdfs': () => go('pdfs'),
  'go-ask': () => go('ask'),
  'filter-boards': () => { S.filter = { type: 'boards' }; S.search = ''; S.view = 'note'; renderAll(); },
  'new-board': newBoard,
  'edit-sketch': (el) => openSketch(S.current, +el.dataset.i)
});
