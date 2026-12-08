/* PEN DOWN — Icons & colours for notes, notebooks and tags (inspired by the Icon Palette plugin) */
'use strict';

// Stored in the vault (.jotter/icons.json) so it syncs with GitHub.
let ICONS = { items: {}, rules: [], recent: [], pinned: [] };
const ICON_COLORS = [['Red', '#D64545'], ['Orange', '#E07A2E'], ['Yellow', '#C9A227'], ['Green', '#2E9C7A'], ['Cyan', '#1E9BB0'], ['Blue', '#2563EB'], ['Purple', '#6D4DE6'], ['Pink', '#C2417F'], ['Grey', '#7C7C86']];

async function loadIcons() {
  const t = await api.readFile('.jotter/icons.json');
  try { ICONS = Object.assign({ items: {}, rules: [], recent: [], pinned: [] }, t ? JSON.parse(t) : {}); } catch { /* keep defaults */ }
}
async function saveIcons() { await api.write('.jotter/icons.json', JSON.stringify(ICONS, null, 1)); }

// Which icon applies: one you set by hand wins, then the first matching rule.
function iconOf(kind, key) {
  if (!featureOn('icons')) return null;
  const own = ICONS.items[kind + ':' + key];
  if (own) return own;
  if (kind !== 'note') return null;
  const n = S.notes.get(key);
  if (!n) return null;
  for (const r of ICONS.rules) {
    const v = String(r.value || '').toLowerCase();
    const hit = r.type === 'folder' ? (n.folder.toLowerCase() === v || n.folder.toLowerCase().startsWith(v + '/'))
      : r.type === 'tag' ? n.tags.some((t) => t.toLowerCase() === v.replace(/^#/, ''))
      : r.type === 'name' ? n.name.toLowerCase().includes(v)
      : r.type === 'daily' ? n.folder === DAILY_DIR
      : r.type === 'board' ? !!n.fm.kanban
      : r.type === 'tasks' ? n.tasks.some((t) => !t.done) : false;
    if (hit) return { i: r.i, c: r.c, t: r.t, rule: true };
  }
  return null;
}
function iconSpanHtml(spec, size = 16) {
  if (!spec || !spec.i) return '';
  const col = spec.c ? `color:${spec.c};` : '';
  if (spec.i.startsWith('lucide:')) {
    const body = window.LUCIDE[spec.i.slice(7)];
    return body ? `<svg class="i ico" viewBox="0 0 24 24" style="width:${size}px;height:${size}px;${col}" aria-hidden="true">${body}</svg>` : '';
  }
  return `<span class="ico emo" style="font-size:${Math.round(size * 0.95)}px;line-height:1" aria-hidden="true">${esc(spec.i)}</span>`;
}
// Colour for the name itself (when "Colour the name too" is ticked).
function nameColor(kind, key) { const sp = iconOf(kind, key); return sp && sp.t && sp.c ? sp.c : ''; }
const nameStyle = (kind, key) => { const c = nameColor(kind, key); return c ? `color:${c};` : ''; };
const noteIcon = (path, size) => iconSpanHtml(iconOf('note', path), size);
const folderIcon = (f, size) => iconSpanHtml(iconOf('folder', f), size);
const tagIcon = (t, size) => iconSpanHtml(iconOf('tag', t), size);

async function setIcon(kind, key, spec) {
  if (spec) {
    ICONS.items[kind + ':' + key] = { i: spec.i || '', c: spec.c || '', t: !!spec.t };
    if (spec.i) ICONS.recent = [{ i: spec.i, c: spec.c || '' }, ...ICONS.recent.filter((r) => !(r.i === spec.i && r.c === (spec.c || '')))].slice(0, 16);
  } else delete ICONS.items[kind + ':' + key];
  await saveIcons();
  renderAll();
}
function moveIconKey(oldPath, newPath) {
  const k = 'note:' + oldPath;
  if (ICONS.items[k]) { ICONS.items['note:' + newPath] = ICONS.items[k]; delete ICONS.items[k]; saveIcons(); }
}

/* ---------- Picker ---------- */
function openIconPicker(title, current, onPick) {
  let color = (current && current.c) || '';
  let tint = !!(current && current.t);
  let showIcons = true, showEmoji = true, query = '';
  modal(`<div class="modal icon-picker" style="width:min(640px,94vw)">
    <div class="mh" style="display:flex;align-items:center;gap:10px"><span style="flex:1">${esc(title)}</span>${current && current.i ? `<span class="cur">${iconSpanHtml(current, 22)}</span>` : ''}</div>
    <div class="mb">
      <div style="display:flex;gap:8px;align-items:center">
        <input id="ipQ" class="txt" placeholder="Search icons and emoji (e.g. book, code, star, heart)" style="flex:1" aria-label="Search icons">
        <div class="seg" role="group" aria-label="Show"><button class="on" data-ipf="icons">Icons</button><button class="on" data-ipf="emoji">Emoji</button></div>
      </div>
      <div class="ip-colors" id="ipColors"></div>
      <div id="ipRows"></div>
      <div class="ip-grid" id="ipGrid" role="listbox" aria-label="Icons"></div>
    </div>
    <div class="mf" style="justify-content:space-between;flex-wrap:wrap"><span style="display:flex;gap:8px;align-items:center">
      <label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" id="ipTint" ${tint ? 'checked' : ''} style="accent-color:var(--accent);width:16px;height:16px">Colour the name too</label>
      ${current && (current.i || current.c) ? '<button class="btn" data-ip="remove">Remove</button>' : ''}</span>
      <span style="display:flex;gap:8px">${current && current.i ? '<button class="btn" data-ip="keep">Keep icon, apply colour</button>' : ''}<button class="btn" data-ip="coloronly">Colour only (no icon)</button><button class="btn" data-ip="cancel">Cancel</button></span></div>
  </div>`, (o) => {
    const grid = $('#ipGrid', o), q = $('#ipQ', o);
    const pick = (i) => { closeModal(); onPick({ i, c: color, t: tint && !!color }); };
    const drawColors = () => {
      $('#ipColors', o).innerHTML = `<button class="ip-c${!color ? ' on' : ''}" data-col="" title="No colour" aria-label="No colour" style="background:var(--card)">⌀</button>` +
        ICON_COLORS.map(([nm, c]) => `<button class="ip-c${color === c ? ' on' : ''}" data-col="${c}" title="${nm}" aria-label="${nm}" style="background:${c}"></button>`).join('') +
        `<label class="ip-c${color && !ICON_COLORS.some((x) => x[1] === color) ? ' on' : ''}" title="Custom colour" style="background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red);position:relative"><input type="color" id="ipCustom" value="${color || '#4F46E5'}" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label>`;
      $('#ipCustom', o).oninput = (e) => { color = e.target.value; drawGrid(); };
      $('#ipCustom', o).onchange = () => drawColors();
    };
    const row = (label, list, pinned) => list.length ? `<div class="ip-row"><span>${label}</span><div>${list.map((r, k) => `<button class="ip-i" data-recent="${k}" data-pinned="${pinned ? 1 : 0}" title="${esc(r.i.replace('lucide:', ''))}">${iconSpanHtml(r, 20)}</button>`).join('')}</div></div>` : '';
    const drawRows = () => {
      $('#ipRows', o).innerHTML = row('Pinned', ICONS.pinned, true) + row('Recent', ICONS.recent, false) +
        (current && current.i && !ICONS.pinned.some((p) => p.i === current.i && p.c === (current.c || '')) ? `<button class="btn sm" data-ip="pin" style="margin-top:2px">Pin current icon</button>` : '');
    };
    const drawGrid = () => {
      const s = query.trim().toLowerCase();
      const out = [];
      if (showIcons) {
        const names = Object.keys(window.LUCIDE), rank = (n) => (n === s ? 0 : n.startsWith(s) ? 1 : n.split('-').includes(s) ? 2 : n.includes(s) ? 3 : 4);
        const hits = s ? names.filter((n) => n.includes(s) || (window.LUCIDE_TAGS[n] || '').split(' ').some((w) => w.startsWith(s))).sort((a, b) => rank(a) - rank(b) || a.length - b.length) : names;
        out.push(...hits.slice(0, 360).map((n) => 'lucide:' + n));
      }
      if (showEmoji) for (const [ch, words] of window.EMOJI) { if (!s || words.includes(s)) out.push(ch); if (out.length > 600) break; }
      grid.innerHTML = out.map((i) => `<button class="ip-i" data-icon="${esc(i)}" title="${esc(i.startsWith('lucide:') ? i.slice(7) : (window.EMOJI.find((e) => e[0] === i) || ['', ''])[1].split(' ')[0])}" role="option">${iconSpanHtml({ i, c: color }, 20)}</button>`).join('') || '<div class="empty">No icons match. Try another word.</div>';
    };
    o.onclick = async (e) => {
      if (e.target === o) return closeModal();
      const b = e.target.closest('button,[data-col]'); if (!b) return;
      if (b.dataset.icon) return pick(b.dataset.icon);
      if (b.dataset.recent !== undefined) {
        const list = b.dataset.pinned === '1' ? ICONS.pinned : ICONS.recent, r = list[+b.dataset.recent];
        if (e.altKey || e.shiftKey) { if (b.dataset.pinned === '1') { ICONS.pinned.splice(+b.dataset.recent, 1); await saveIcons(); drawRows(); } return; }
        closeModal(); return onPick({ i: r.i, c: r.c, t: tint && !!r.c });
      }
      if (b.dataset.col !== undefined) { color = b.dataset.col; drawColors(); drawGrid(); return; }
      if (b.dataset.ipf) { b.classList.toggle('on'); if (b.dataset.ipf === 'icons') showIcons = b.classList.contains('on'); else showEmoji = b.classList.contains('on'); return drawGrid(); }
      if (b.dataset.ip === 'remove') { closeModal(); return onPick(null); }
      if (b.dataset.ip === 'cancel') return closeModal();
      if (b.dataset.ip === 'coloronly') { if (!color) return toast('Pick a colour first.'); closeModal(); return onPick({ i: '', c: color, t: true }); }
      if (b.dataset.ip === 'keep') { closeModal(); return onPick({ i: current.i, c: color, t: tint && !!color }); }
      if (b.dataset.ip === 'pin') { ICONS.pinned.push({ i: current.i, c: current.c || '' }); await saveIcons(); drawRows(); }
    };
    o.oncontextmenu = async (e) => {
      const b = e.target.closest('[data-pinned="1"]'); if (!b) return;
      e.preventDefault(); ICONS.pinned.splice(+b.dataset.recent, 1); await saveIcons(); drawRows(); toast('Unpinned');
    };
    let t = null;
    q.oninput = () => { clearTimeout(t); t = setTimeout(() => { query = q.value; drawGrid(); }, 80); };
    q.onkeydown = (e) => { if (e.key === 'Enter') { const first = $('[data-icon]', grid); if (first) pick(first.dataset.icon); } if (e.key === 'Escape') closeModal(); };
    $('#ipTint', o).onchange = (e) => { tint = e.target.checked; };
    drawColors(); drawRows(); drawGrid(); q.focus();
  });
}

function pickFor(kind, key, label) {
  openIconPicker('Icon for ' + label, ICONS.items[kind + ':' + key] || null, (spec) => setIcon(kind, key, spec));
}

// Right-click a note, notebook or tag to change its icon.
document.addEventListener('contextmenu', (e) => {
  if (!featureOn('icons')) return;
  const card = e.target.closest('.note-card[data-path], .bl[data-path]');
  const fo = e.target.closest('[data-act="filter-folder"][data-folder]');
  const tg = e.target.closest('[data-act="filter-tag"][data-tag]');
  if (card) { e.preventDefault(); const n = S.notes.get(card.dataset.path); if (n) pickFor('note', n.path, '“' + n.name + '”'); }
  else if (fo) { e.preventDefault(); pickFor('folder', fo.dataset.folder, 'notebook “' + fo.dataset.folder + '”'); }
  else if (tg) { e.preventDefault(); pickFor('tag', tg.dataset.tag, '#' + tg.dataset.tag); }
});

/* ---------- Rules (Features page) ---------- */
const RULE_TYPES = [['folder', 'Note is in notebook'], ['tag', 'Note has tag'], ['name', 'Note name contains'], ['daily', 'Note is a daily note'], ['board', 'Note is a Kanban board'], ['tasks', 'Note has open tasks']];
function renderIconRules() {
  const box = $('#iconRules'); if (!box) return;
  box.innerHTML = `<h2>Icon rules <span style="font-weight:400;color:var(--muted);font-size:12px">give notes icons automatically · the first matching rule wins · an icon you pick by hand always wins</span></h2>
    ${ICONS.rules.map((r, i) => `<div class="mention"><span style="display:flex;align-items:center;gap:8px">${iconSpanHtml(r, 18) || `<span class="sw" style="width:12px;height:12px;border-radius:4px;background:${r.c}"></span>`}<span>${esc((RULE_TYPES.find((x) => x[0] === r.type) || ['', r.type])[1])}${r.value ? ` <b>${esc(r.value)}</b>` : ''}</span></span>
      <span style="display:flex;gap:4px"><button class="icon-btn" style="width:28px;height:28px" data-rule-up="${i}" aria-label="Move up" ${i ? '' : 'disabled'}>↑</button><button class="icon-btn" style="width:28px;height:28px" data-rule-down="${i}" aria-label="Move down" ${i < ICONS.rules.length - 1 ? '' : 'disabled'}>↓</button><button class="icon-btn" style="width:28px;height:28px" data-rule-del="${i}" aria-label="Delete rule">${icon('x', 13)}</button></span></div>`).join('') || '<div style="color:var(--muted);font-size:13px;margin-bottom:8px">No rules yet. Example: every note in the Study notebook gets a book icon.</div>'}
    <form id="ruleForm" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
      <select id="ruleType" style="height:36px;border:1px solid var(--line2);border-radius:9px;background:var(--card);padding:0 8px">${RULE_TYPES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
      <input id="ruleVal" list="ruleVals" placeholder="Notebook name" style="flex:1;min-width:160px;height:36px;border:1px solid var(--line2);border-radius:9px;padding:0 10px;background:var(--card)"><datalist id="ruleVals"></datalist>
      <button class="btn primary">Choose icon & add rule</button></form>
    <div style="color:var(--muted);font-size:12px;margin-top:10px">Tip: right-click any note, notebook or tag to set its own icon and colour. Tick “Colour the name too” to colour its name.</div>`;
  const type = $('#ruleType', box), val = $('#ruleVal', box), dl = $('#ruleVals', box);
  const sync = () => {
    const t = type.value, needs = ['folder', 'tag', 'name'].includes(t);
    val.style.display = needs ? '' : 'none';
    val.placeholder = t === 'folder' ? 'Notebook name' : t === 'tag' ? 'Tag, e.g. exam' : 'Text, e.g. Meeting';
    dl.innerHTML = (t === 'folder' ? S.folders : t === 'tag' ? allTags().map((x) => x[0]) : []).map((v) => `<option value="${esc(v)}">`).join('');
  };
  type.onchange = sync; sync();
  $('#ruleForm', box).onsubmit = (e) => {
    e.preventDefault();
    const t = type.value, v = val.value.trim();
    if (['folder', 'tag', 'name'].includes(t) && !v) return toast('Fill in the box first.');
    openIconPicker('Icon for this rule', null, async (spec) => { if (!spec) return; ICONS.rules.push({ type: t, value: v.replace(/^#/, ''), i: spec.i, c: spec.c, t: spec.t }); await saveIcons(); renderAll(); });
  };
  box.onclick = async (e) => {
    const b = e.target.closest('[data-rule-up],[data-rule-down],[data-rule-del]'); if (!b) return;
    const R = ICONS.rules;
    if (b.dataset.ruleUp) { const i = +b.dataset.ruleUp; [R[i - 1], R[i]] = [R[i], R[i - 1]]; }
    if (b.dataset.ruleDown) { const i = +b.dataset.ruleDown; [R[i + 1], R[i]] = [R[i], R[i + 1]]; }
    if (b.dataset.ruleDel) R.splice(+b.dataset.ruleDel, 1);
    await saveIcons(); renderAll();
  };
}

Object.assign(actions, {
  'pick-icon-note': () => { const n = S.notes.get(S.current); if (n) pickFor('note', n.path, '“' + n.name + '”'); }
});
