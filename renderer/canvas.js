/* PEN DOWN — Canvas: infinite board of cards, notes, files and groups joined by arrows.
   Saved as standard JSON Canvas (.canvas) files, the same format Obsidian uses. */
'use strict';

const CV_COLORS = { 1: '#D64545', 2: '#E07A2E', 3: '#C9A227', 4: '#2E9C7A', 5: '#1E9BB0', 6: '#6D4DE6' };
const cvColor = (c) => (!c ? '' : CV_COLORS[c] || c);
const cvId = () => Math.random().toString(16).slice(2, 10) + Math.random().toString(16).slice(2, 10);
let CV = null; // { path, data, view, sel:Set, selEdge, undo:[], redo:[] }

const canvasFiles = () => S.attachments.filter((a) => /\.canvas$/i.test(a.path)).sort((a, b) => b.mtime - a.mtime);

/* ---------- List of canvases ---------- */
function renderCanvases(m) {
  const list = canvasFiles();
  m.innerHTML = `<div class="page"><div class="page-in" style="max-width:900px">
    <div style="display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:260px"><h1>Canvas</h1><div class="lead">Infinite boards for brainstorming, flowcharts, study maps and slides. Put cards, notes, images and links anywhere and join them with arrows.</div></div>
      <button class="btn primary" data-act="new-canvas">${icon('plus', 15)}New canvas</button></div>
    <div class="box">${list.map((a) => `<div class="task-row" style="cursor:pointer" data-open-canvas="${esc(a.path)}"><span style="color:var(--accent-ink)">${icon('M3 3h7v7H3zM14 14h7v7h-7zM10 6.5h4a2 2 0 0 1 2 2V14', 20)}</span><span class="tt"><b style="font-weight:600">${esc(baseName(a.path).replace(/\.canvas$/i, ''))}</b><br><span style="color:var(--muted);font-size:12px">${esc(a.path.includes('/') ? a.path.slice(0, a.path.lastIndexOf('/')) : 'Vault')} · ${esc(relTime(a.mtime))}</span></span><button class="btn sm">Open</button></div>`).join('') || '<div class="empty">No canvases yet. Press <b>New canvas</b> to make one.</div>'}</div>
  </div></div>`;
  m.onclick = (e) => { const r = e.target.closest('[data-open-canvas]'); if (r) openCanvas(r.dataset.openCanvas); };
}
async function newCanvas() {
  const name = await ask('New canvas', '', 'e.g. Exam mind map, Project plan', 'Create');
  if (!name) return;
  let p = 'Canvas/' + cleanName(name) + '.canvas', i = 2;
  while (S.attachments.some((a) => a.path === p)) p = 'Canvas/' + cleanName(name) + ' ' + i++ + '.canvas';
  const data = { nodes: [{ id: cvId(), type: 'text', text: '# ' + cleanName(name) + '\n\nDouble-click empty space to add a card. Drag the dots on a card’s edge to another card to connect them.', x: -200, y: -100, width: 400, height: 180, color: '6' }], edges: [] };
  await api.write(p, JSON.stringify(data, null, '\t'));
  S.attachments.push({ path: p, size: 0, mtime: Date.now() });
  openCanvas(p);
}
async function openCanvas(path) {
  const txt = await api.readFile(path);
  let data = { nodes: [], edges: [] };
  try { data = Object.assign({ nodes: [], edges: [] }, JSON.parse(txt || '{}')); } catch { toast('This canvas file could not be read.'); }
  CV = { path, data, view: { x: 0, y: 0, k: 1 }, sel: new Set(), selEdge: null, undo: [], redo: [], fitted: false };
  S.canvasPath = path; S.view = 'canvas';
  if (typeof histPush === 'function') histPush();
  renderAll();
}

/* ---------- Saving & undo ---------- */
let cvSaveT = null;
function cvSave() { clearTimeout(cvSaveT); const p = CV.path, d = JSON.stringify(CV.data, null, '\t'); cvSaveT = setTimeout(() => api.write(p, d), 350); }
function cvSnap() { CV.undo.push(JSON.stringify(CV.data)); if (CV.undo.length > 60) CV.undo.shift(); CV.redo = []; }
function cvUndo(redo) {
  const from = redo ? CV.redo : CV.undo, to = redo ? CV.undo : CV.redo;
  if (!from.length) return;
  to.push(JSON.stringify(CV.data)); CV.data = JSON.parse(from.pop()); CV.sel.clear(); CV.selEdge = null; cvDraw(); cvSave();
}

/* ---------- View ---------- */
function renderCanvasView(m) {
  if (!CV || CV.path !== S.canvasPath) { if (S.canvasPath) { openCanvas(S.canvasPath); } return; }
  const name = baseName(CV.path).replace(/\.canvas$/i, '');
  m.innerHTML = `<div class="toolbar cv-bar">
      <button class="btn sm" data-act="go-canvases">${icon('back', 14)}Canvases</button><div class="crumb"><b>${esc(name)}</b></div>
      <button class="btn sm" data-cv="text" title="Add a text card (or double-click empty space)">+ Card</button>
      <button class="btn sm" data-cv="note" title="Add one of your notes">+ Note</button>
      <button class="btn sm" data-cv="file" title="Add an image or file">+ File</button>
      <button class="btn sm" data-cv="link" title="Add a web page">+ Link</button>
      <button class="btn sm" data-cv="group" title="Add a group (frame) — groups become slides in Present">+ Group</button>
      <span class="cv-colors">${['', 1, 2, 3, 4, 5, 6].map((c) => `<button data-cvc="${c}" title="${c ? 'Colour' : 'No colour'}" aria-label="${c ? 'Colour ' + c : 'No colour'}" style="background:${cvColor(c) || 'var(--card)'}">${c ? '' : '⌀'}</button>`).join('')}</span>
      <button class="icon-btn" data-cv="delete" title="Delete selected (Delete key)" aria-label="Delete selected">${icon('trash')}</button>
      <button class="btn sm" data-cv="fit" title="Show everything">Fit</button>
      <button class="btn sm primary" data-cv="present" title="Show groups one by one, like slides">▶ Present</button>
    </div>
    <div class="cv-wrap" id="cvWrap" tabindex="0" aria-label="Canvas. Double-click to add a card.">
      <div class="cv-world" id="cvWorld"><svg class="cv-edges" id="cvEdges"><defs><marker id="cvArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs><g id="cvEdgeG"></g></svg><div id="cvNodes"></div></div>
      <div class="cv-zoom" id="cvZoom"></div>
      <div class="cv-hint">Double-click to add a card · drag a card’s edge dot to connect · scroll or pinch to zoom · drag empty space to move around</div>
    </div>`;
  cvBind();
  if (!CV.fitted) { cvFit(); CV.fitted = true; } else cvDraw();
}

function nodeAt(id) { return CV.data.nodes.find((n) => n.id === id); }
function cvApplyView() {
  const v = CV.view, w = $('#cvWorld'); if (!w) return;
  w.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.k})`;
  const z = $('#cvZoom'); if (z) z.textContent = Math.round(v.k * 100) + '%';
  const wrap = $('#cvWrap'); if (wrap) wrap.style.backgroundPosition = `${v.x}px ${v.y}px`, wrap.style.backgroundSize = `${24 * v.k}px ${24 * v.k}px`;
}
function cvFit(nodes) {
  const wrap = $('#cvWrap'); if (!wrap) return;
  const list = nodes || CV.data.nodes;
  if (!list.length) { CV.view = { x: wrap.clientWidth / 2, y: wrap.clientHeight / 2, k: 1 }; return cvDraw(); }
  const x0 = Math.min(...list.map((n) => n.x)), y0 = Math.min(...list.map((n) => n.y)), x1 = Math.max(...list.map((n) => n.x + n.width)), y1 = Math.max(...list.map((n) => n.y + n.height));
  const pad = 60, k = Math.min(2, Math.max(0.1, Math.min((wrap.clientWidth - pad * 2) / (x1 - x0), (wrap.clientHeight - pad * 2) / (y1 - y0))));
  CV.view = { k, x: (wrap.clientWidth - (x1 - x0) * k) / 2 - x0 * k, y: (wrap.clientHeight - (y1 - y0) * k) / 2 - y0 * k };
  cvDraw();
}
function cvMd(text) {
  const tpl = document.createElement('template');
  tpl.innerHTML = marked.parse(mapProse(text || '', (t) => inlineMarkup(typeof embedMarkup === 'function' ? embedMarkup(t) : t)));
  sanitize(tpl.content);
  const d = document.createElement('div'); d.appendChild(tpl.content); return d.innerHTML;
}
function cvNodeHtml(n) {
  const col = cvColor(n.color), sel = CV.sel.has(n.id);
  let body = '';
  if (n.type === 'text') body = `<div class="md cv-md">${cvMd(n.text)}</div>`;
  else if (n.type === 'file') {
    const note = /\.md$/i.test(n.file) ? S.notes.get(n.file) : null;
    if (note) body = `<div class="cv-ftitle">${typeof noteIcon === 'function' ? noteIcon(note.path, 14) : ''} ${esc(note.name)}</div><div class="md cv-md">${cvMd(splitFrontmatter(note.content).body)}</div>`;
    else if (IMG_RE.test(n.file)) body = `<img src="${esc(fileUrlOf(n.file))}" alt="" draggable="false">`;
    else body = `<div class="cv-ftitle">📎 ${esc(baseName(n.file))}</div><div style="color:var(--muted);font-size:12px">${S.attachments.some((a) => a.path === n.file) ? 'Double-click to open' : 'File not found'}</div>`;
  } else if (n.type === 'link') body = `<div class="cv-ftitle">🔗 Web page</div><div class="cv-url">${esc(n.url)}</div><div style="color:var(--muted);font-size:12px">Double-click to open</div>`;
  if (n.type === 'group') return `<div class="cv-node cv-group${sel ? ' sel' : ''}" data-nid="${n.id}" style="left:${n.x}px;top:${n.y}px;width:${n.width}px;height:${n.height}px;${col ? `--c:${col};` : ''}"><div class="cv-glabel" data-glabel>${esc(n.label || 'Group')}</div><span class="cv-resize" data-resize></span></div>`;
  return `<div class="cv-node cv-${n.type}${sel ? ' sel' : ''}" data-nid="${n.id}" style="left:${n.x}px;top:${n.y}px;width:${n.width}px;height:${n.height}px;${col ? `--c:${col};` : ''}">${body}
    ${['top', 'right', 'bottom', 'left'].map((s) => `<span class="cv-dot cv-${s}" data-side="${s}"></span>`).join('')}<span class="cv-resize" data-resize></span></div>`;
}
function sidePoint(n, side) {
  if (side === 'top') return [n.x + n.width / 2, n.y];
  if (side === 'bottom') return [n.x + n.width / 2, n.y + n.height];
  if (side === 'left') return [n.x, n.y + n.height / 2];
  return [n.x + n.width, n.y + n.height / 2];
}
function bestSides(a, b) {
  const ac = [a.x + a.width / 2, a.y + a.height / 2], bc = [b.x + b.width / 2, b.y + b.height / 2], dx = bc[0] - ac[0], dy = bc[1] - ac[1];
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? ['right', 'left'] : ['left', 'right']) : (dy > 0 ? ['bottom', 'top'] : ['top', 'bottom']);
}
function edgePath(e) {
  const a = nodeAt(e.fromNode), b = nodeAt(e.toNode); if (!a || !b) return null;
  const [fs, ts] = [e.fromSide || bestSides(a, b)[0], e.toSide || bestSides(a, b)[1]];
  const p1 = sidePoint(a, fs), p2 = sidePoint(b, ts), d = Math.max(40, Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3);
  const off = (s) => (s === 'top' ? [0, -d] : s === 'bottom' ? [0, d] : s === 'left' ? [-d, 0] : [d, 0]);
  const c1 = [p1[0] + off(fs)[0], p1[1] + off(fs)[1]], c2 = [p2[0] + off(ts)[0], p2[1] + off(ts)[1]];
  return { d: `M${p1[0]} ${p1[1]}C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`, mid: [(p1[0] + p2[0]) / 2 + (c1[0] + c2[0] - p1[0] - p2[0]) * 0.375, (p1[1] + p2[1]) / 2 + (c1[1] + c2[1] - p1[1] - p2[1]) * 0.375] };
}
function cvDrawEdges(temp) {
  const g = $('#cvEdgeG'); if (!g) return;
  g.innerHTML = CV.data.edges.map((e) => {
    const p = edgePath(e); if (!p) return '';
    const col = cvColor(e.color) || 'var(--muted)', sel = CV.selEdge === e.id;
    return `<g data-eid="${e.id}"><path d="${p.d}" class="cv-ehit"/><path d="${p.d}" fill="none" stroke="${sel ? 'var(--accent)' : col}" stroke-width="${sel ? 3 : 2}" ${e.toEnd === 'none' ? '' : 'marker-end="url(#cvArrow)"'} ${e.fromEnd === 'arrow' ? 'marker-start="url(#cvArrow)"' : ''}/>${e.label ? `<text x="${p.mid[0]}" y="${p.mid[1]}" class="cv-elabel" text-anchor="middle">${esc(e.label)}</text>` : ''}</g>`;
  }).join('') + (temp ? `<path d="${temp}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#cvArrow)"/>` : '');
}
function cvDraw() {
  const nodesEl = $('#cvNodes'); if (!nodesEl) return;
  const groups = CV.data.nodes.filter((n) => n.type === 'group'), rest = CV.data.nodes.filter((n) => n.type !== 'group');
  nodesEl.innerHTML = [...groups, ...rest].map(cvNodeHtml).join('');
  cvDrawEdges(); cvApplyView();
}
function toWorld(e) { const r = $('#cvWrap').getBoundingClientRect(); return [(e.clientX - r.left - CV.view.x) / CV.view.k, (e.clientY - r.top - CV.view.y) / CV.view.k]; }
function centreWorld() { const w = $('#cvWrap'); return [(w.clientWidth / 2 - CV.view.x) / CV.view.k, (w.clientHeight / 2 - CV.view.y) / CV.view.k]; }

function addNode(node, edit) {
  cvSnap();
  const [cx, cy] = node.x === undefined ? centreWorld() : [node.x, node.y];
  const n = Object.assign({ id: cvId(), width: 260, height: 140 }, node, { x: Math.round(node.x === undefined ? cx - (node.width || 260) / 2 : cx), y: Math.round(node.y === undefined ? cy - (node.height || 140) / 2 : cy) });
  if (n.type === 'group') CV.data.nodes.unshift(n); else CV.data.nodes.push(n);
  CV.sel = new Set([n.id]); CV.selEdge = null;
  cvDraw(); cvSave();
  if (edit) setTimeout(() => editNode(n.id), 30);
  return n;
}
function editNode(id) {
  const n = nodeAt(id); if (!n) return;
  if (n.type === 'group') { ask('Group name', n.label || '', '', 'Save').then((v) => { if (v !== null) { cvSnap(); n.label = v; cvDraw(); cvSave(); } }); return; }
  if (n.type === 'link') return openUrl(n.url);
  if (n.type === 'file') { if (/\.md$/i.test(n.file) && S.notes.has(n.file)) return openNote(n.file); return openAttachment(n.file); }
  const el = $(`[data-nid="${id}"]`); if (!el) return;
  const ta = document.createElement('textarea');
  ta.className = 'cv-edit'; ta.value = n.text || '';
  el.querySelector('.cv-md').replaceWith(ta);
  ta.focus(); ta.select();
  ta.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') ta.blur(); };
  ta.onpointerdown = (e) => e.stopPropagation();
  ta.onblur = () => { if (ta.value !== n.text) { cvSnap(); n.text = ta.value; cvSave(); } cvDraw(); };
}
function deleteSelected() {
  if (!CV.sel.size && !CV.selEdge) return;
  cvSnap();
  if (CV.selEdge) CV.data.edges = CV.data.edges.filter((e) => e.id !== CV.selEdge);
  CV.data.nodes = CV.data.nodes.filter((n) => !CV.sel.has(n.id));
  CV.data.edges = CV.data.edges.filter((e) => !CV.sel.has(e.fromNode) && !CV.sel.has(e.toNode));
  CV.sel.clear(); CV.selEdge = null; cvDraw(); cvSave();
}

function cvBind() {
  const wrap = $('#cvWrap');
  let drag = null;
  wrap.onwheel = (e) => {
    e.preventDefault();
    const r = wrap.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, v = CV.view;
    if (e.ctrlKey || !e.shiftKey) { const k = Math.min(3, Math.max(0.1, v.k * (e.deltaY < 0 ? 1.1 : 0.9))); v.x = mx - (mx - v.x) * (k / v.k); v.y = my - (my - v.y) * (k / v.k); v.k = k; }
    else { v.x -= e.deltaX || e.deltaY; }
    cvApplyView();
  };
  // Two fingers: pinch to zoom and move around (touch screens and phones)
  const touches = new Map(); let pinch = null;
  wrap.style.touchAction = 'none';
  const pinchStart = () => { const [a, b] = [...touches.values()], r = wrap.getBoundingClientRect(); pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: CV.view.k, vx: CV.view.x, vy: CV.view.y, mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top }; };
  wrap.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) { drag = null; pinchStart(); e.stopImmediatePropagation(); } }, true);
  wrap.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!pinch || touches.size < 2) return;
    e.stopImmediatePropagation();
    const [a, b] = [...touches.values()], r = wrap.getBoundingClientRect(), mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
    const k = Math.min(3, Math.max(0.1, pinch.k * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d));
    CV.view.k = k; CV.view.x = mx - (pinch.mx - pinch.vx) * (k / pinch.k); CV.view.y = my - (pinch.my - pinch.vy) * (k / pinch.k); cvApplyView();
  }, true);
  const touchEnd = (e) => { if (!touches.has(e.pointerId)) return; touches.delete(e.pointerId); if (pinch) { e.stopImmediatePropagation(); if (touches.size < 2) pinch = null; } };
  wrap.addEventListener('pointerup', touchEnd, true); wrap.addEventListener('pointercancel', touchEnd, true);
  wrap.onpointerdown = (e) => {
    if (pinch || e.target.closest('.cv-edit')) return;
    wrap.focus();
    const nodeEl = e.target.closest('[data-nid]'), id = nodeEl && nodeEl.dataset.nid, n = id && nodeAt(id);
    const edgeEl = e.target.closest('[data-eid]');
    const [wx, wy] = toWorld(e);
    if (edgeEl && !nodeEl) { CV.selEdge = edgeEl.dataset.eid; CV.sel.clear(); cvDraw(); return; }
    if (n && e.target.dataset.side) { drag = { kind: 'link', from: n, side: e.target.dataset.side }; wrap.setPointerCapture(e.pointerId); return; }
    if (n && e.target.hasAttribute('data-resize')) { cvSnap(); drag = { kind: 'resize', n, sx: wx, sy: wy, w: n.width, h: n.height }; wrap.setPointerCapture(e.pointerId); return; }
    if (n) {
      if (e.shiftKey) { CV.sel.has(id) ? CV.sel.delete(id) : CV.sel.add(id); }
      else if (!CV.sel.has(id)) CV.sel = new Set([id]);
      CV.selEdge = null;
      // Moving a group carries everything inside it.
      const moving = new Set(CV.sel);
      for (const sid of CV.sel) { const g = nodeAt(sid); if (g && g.type === 'group') CV.data.nodes.forEach((m) => { if (m !== g && m.x >= g.x && m.y >= g.y && m.x + m.width <= g.x + g.width && m.y + m.height <= g.y + g.height) moving.add(m.id); }); }
      drag = { kind: 'move', sx: wx, sy: wy, start: [...moving].map((mid) => { const m = nodeAt(mid); return [m, m.x, m.y]; }), snapped: false };
      wrap.setPointerCapture(e.pointerId); cvDraw(); return;
    }
    CV.sel.clear(); CV.selEdge = null; cvDraw();
    drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: CV.view.x, vy: CV.view.y };
    wrap.setPointerCapture(e.pointerId);
  };
  wrap.onpointermove = (e) => {
    if (!drag) return;
    const [wx, wy] = toWorld(e);
    if (drag.kind === 'pan') { CV.view.x = drag.vx + e.clientX - drag.sx; CV.view.y = drag.vy + e.clientY - drag.sy; cvApplyView(); }
    if (drag.kind === 'move') {
      if (!drag.snapped) { cvSnap(); drag.snapped = true; }
      const dx = wx - drag.sx, dy = wy - drag.sy;
      drag.start.forEach(([m, x, y]) => { m.x = Math.round(x + dx); m.y = Math.round(y + dy); const el = $(`[data-nid="${m.id}"]`); if (el) { el.style.left = m.x + 'px'; el.style.top = m.y + 'px'; } });
      cvDrawEdges();
    }
    if (drag.kind === 'resize') { const n = drag.n; n.width = Math.max(80, Math.round(drag.w + wx - drag.sx)); n.height = Math.max(50, Math.round(drag.h + wy - drag.sy)); const el = $(`[data-nid="${n.id}"]`); if (el) { el.style.width = n.width + 'px'; el.style.height = n.height + 'px'; } cvDrawEdges(); }
    if (drag.kind === 'link') { const p = sidePoint(drag.from, drag.side); cvDrawEdges(`M${p[0]} ${p[1]}L${wx} ${wy}`); }
  };
  wrap.onpointerup = (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.kind === 'move' && d.snapped) cvSave();
    if (d.kind === 'resize') cvSave();
    if (d.kind === 'link') {
      const [wx, wy] = toWorld(e);
      const target = [...CV.data.nodes].reverse().find((n) => n.id !== d.from.id && n.type !== 'group' && wx >= n.x && wx <= n.x + n.width && wy >= n.y && wy <= n.y + n.height);
      if (target) { cvSnap(); const sides = bestSides(d.from, target); CV.data.edges.push({ id: cvId(), fromNode: d.from.id, fromSide: d.side, toNode: target.id, toSide: sides[1], toEnd: 'arrow' }); cvSave(); }
      else { // Dropped on empty space: make a new card there, already connected.
        cvSnap();
        const n = { id: cvId(), type: 'text', text: '', x: Math.round(wx - 130), y: Math.round(wy - 50), width: 260, height: 100 };
        CV.data.nodes.push(n); CV.data.edges.push({ id: cvId(), fromNode: d.from.id, fromSide: d.side, toNode: n.id, toEnd: 'arrow' });
        CV.sel = new Set([n.id]); cvSave(); cvDraw(); setTimeout(() => editNode(n.id), 30); return;
      }
      cvDrawEdges();
    }
  };
  wrap.ondblclick = (e) => {
    const nodeEl = e.target.closest('[data-nid]');
    if (nodeEl) return editNode(nodeEl.dataset.nid);
    const edgeEl = e.target.closest('[data-eid]');
    if (edgeEl) { const ed = CV.data.edges.find((x) => x.id === edgeEl.dataset.eid); return ask('Arrow label', ed.label || '', '', 'Save').then((v) => { if (v !== null) { cvSnap(); ed.label = v; cvDraw(); cvSave(); } }); }
    const [wx, wy] = toWorld(e);
    addNode({ type: 'text', text: '', x: wx - 130, y: wy - 50, width: 260, height: 100 }, true);
  };
  wrap.onkeydown = (e) => {
    if (e.target.closest('.cv-edit')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); }
    if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); cvUndo(e.shiftKey); }
    if (e.ctrlKey && e.key.toLowerCase() === 'y') { e.preventDefault(); cvUndo(true); }
    if (e.ctrlKey && e.key.toLowerCase() === 'a') { e.preventDefault(); CV.sel = new Set(CV.data.nodes.map((n) => n.id)); cvDraw(); }
    if (e.key === 'Enter' && CV.sel.size === 1) { e.preventDefault(); editNode([...CV.sel][0]); }
  };
  $('.cv-bar').onclick = async (e) => {
    const b = e.target.closest('[data-cv],[data-cvc]'); if (!b) return;
    if (b.dataset.cvc !== undefined) {
      if (!CV.sel.size && !CV.selEdge) return toast('Select a card or arrow first.');
      cvSnap();
      CV.sel.forEach((id) => { const n = nodeAt(id); if (b.dataset.cvc) n.color = b.dataset.cvc; else delete n.color; });
      if (CV.selEdge) { const ed = CV.data.edges.find((x) => x.id === CV.selEdge); if (b.dataset.cvc) ed.color = b.dataset.cvc; else delete ed.color; }
      cvDraw(); cvSave(); return;
    }
    const a = b.dataset.cv;
    if (a === 'text') addNode({ type: 'text', text: '' }, true);
    if (a === 'group') addNode({ type: 'group', label: 'Group', width: 640, height: 400 });
    if (a === 'note') { const pick = await choose('Add a note to the canvas', realNotes().sort((x, y) => y.mtime - x.mtime).slice(0, 40).map((n) => ({ label: n.name, value: n.path }))); if (pick) addNode({ type: 'file', file: pick, width: 320, height: 260 }); }
    if (a === 'file') {
      const pick = await choose('Add a file to the canvas', [{ label: 'Choose from this PC…', value: '__pc' }, ...S.attachments.filter((x) => !/\.canvas$/i.test(x.path)).slice(0, 40).map((x) => ({ label: baseName(x.path), value: x.path }))]);
      if (pick === '__pc') { const added = await api.importFiles(attachDir()); await loadVault(); added.forEach((p, i) => addNode({ type: 'file', file: p, width: IMG_RE.test(p) ? 360 : 260, height: IMG_RE.test(p) ? 240 : 100, ...(i ? { x: centreWorld()[0] + i * 30, y: centreWorld()[1] + i * 30 } : {}) })); }
      else if (pick) addNode({ type: 'file', file: pick, width: IMG_RE.test(pick) ? 360 : 260, height: IMG_RE.test(pick) ? 240 : 100 });
    }
    if (a === 'link') { const u = await ask('Web address', 'https://', ''); if (u && /^https?:\/\/\S+/.test(u)) addNode({ type: 'link', url: u, width: 300, height: 110 }); }
    if (a === 'delete') deleteSelected();
    if (a === 'fit') cvFit();
    if (a === 'present') cvPresent();
  };
}

/* ---------- Present: each group is a slide (top to bottom, left to right) ---------- */
function cvPresent() {
  const groups = CV.data.nodes.filter((n) => n.type === 'group').sort((a, b) => (Math.abs(a.y - b.y) > 120 ? a.y - b.y : a.x - b.x));
  const slides = groups.length ? groups : [null];
  let i = 0;
  document.body.classList.add('cv-presenting');
  const show = () => {
    const g = slides[i];
    if (g) { const inside = CV.data.nodes.filter((m) => m === g || (m.x >= g.x && m.y >= g.y && m.x + m.width <= g.x + g.width && m.y + m.height <= g.y + g.height)); cvFit(inside); } else cvFit();
    const c = $('#cvZoom'); if (c) c.textContent = `Slide ${i + 1} of ${slides.length} · ← → to move · Esc to stop`;
  };
  const keys = (e) => {
    if (['ArrowRight', 'ArrowDown', ' ', 'PageDown'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); i = Math.min(slides.length - 1, i + 1); show(); }
    if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); i = Math.max(0, i - 1); show(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); document.body.classList.remove('cv-presenting'); document.removeEventListener('keydown', keys, true); cvApplyView(); }
  };
  document.addEventListener('keydown', keys, true);
  if (!groups.length) toast('Tip: add groups to make slides. Showing the whole canvas.');
  setTimeout(show, 50);
}

/* ---------- Hooks ---------- */
EXTRA_VIEWS.canvases = (m) => renderCanvases(m);
EXTRA_VIEWS.canvas = (m) => renderCanvasView(m);
Object.assign(actions, { 'go-canvases': () => go('canvases'), 'new-canvas': newCanvas });
