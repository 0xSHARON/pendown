/* PEN DOWN — sidebar, editing and visualization features */
'use strict';

/* =================== SIDEBAR =================== */

// Hide or show the left sidebar and the right panel (Ctrl+\ and Ctrl+Shift+\).
function applyPanels() {
  document.body.classList.toggle('hide-left', featureOn('panels') && !!S.settings.hideLeft);
  document.body.classList.toggle('hide-right', featureOn('panels') && !!S.settings.hideRight);
}
async function togglePanel(which) {
  const k = which === 'left' ? 'hideLeft' : 'hideRight';
  await saveSettings({ [k]: !S.settings[k] });
  applyPanels(); renderStatus();
}

// Scratchpad: a quick text panel that is always one click away (saved in the vault).
const SCRATCH = '.jotter/scratchpad.md';
async function toggleScratch(force) {
  const el = $('#scratch');
  if (el && force !== true) { el.remove(); return; }
  if (el) return el.querySelector('textarea').focus();
  const text = (await api.readFile(SCRATCH)) || '';
  const d = document.createElement('section');
  d.id = 'scratch'; d.setAttribute('aria-label', 'Scratchpad');
  d.innerHTML = `<div class="sh"><b>Scratchpad</b><span style="flex:1"></span><button class="btn sm" data-sc="note">Turn into note</button><button class="btn sm" data-sc="clear">Clear</button><button class="icon-btn" data-sc="close" aria-label="Close scratchpad">${icon('x', 15)}</button></div>
    <textarea placeholder="Jot anything here. It's saved as you type and stays until you clear it." spellcheck="true">${esc(text)}</textarea>`;
  document.body.appendChild(d);
  const ta = d.querySelector('textarea');
  let t = null;
  ta.oninput = () => { clearTimeout(t); t = setTimeout(() => api.write(SCRATCH, ta.value), 400); };
  d.onclick = async (e) => {
    const b = e.target.closest('[data-sc]'); if (!b) return;
    if (b.dataset.sc === 'close') d.remove();
    if (b.dataset.sc === 'clear') { if (!ta.value.trim() || (await confirmBox('Clear the scratchpad?', 'This empties it. It does not go to the Recycle Bin.', 'Clear', true))) { ta.value = ''; api.write(SCRATCH, ''); } }
    if (b.dataset.sc === 'note') {
      if (!ta.value.trim()) return toast('The scratchpad is empty.');
      const first = ta.value.trim().split('\n')[0].replace(/^#+\s*/, '').slice(0, 60) || 'Scratch';
      await newNote('', first, ta.value);
      ta.value = ''; api.write(SCRATCH, ''); d.remove();
    }
  };
  ta.focus();
}

// Rainbow notebooks: notebooks without a colour of their own get one automatically.
function rainbowColor(f) { return featureOn('rainbow') ? folderColor(f.split('/')[0]) : ''; }

/* =================== EDITING =================== */

// Natural-language dates: type @today, @tomorrow, @next friday, @in 3 days… then a space.
function parseNaturalDate(s) {
  s = s.toLowerCase().trim();
  const t = today();
  if (s === 'today' || s === 'now') return t;
  if (s === 'tomorrow' || s === 'tmrw') return addDays(t, 1);
  if (s === 'yesterday') return addDays(t, -1);
  let m = s.match(/^in (\d{1,3}) (day|days|week|weeks|month|months)$/);
  if (m) { const n = +m[1]; if (m[2].startsWith('day')) return addDays(t, n); if (m[2].startsWith('week')) return addDays(t, n * 7); const d = new Date(t + 'T12:00:00'); d.setMonth(d.getMonth() + n); return ymd(d); }
  m = s.match(/^(next |this )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)$/);
  if (m) {
    const idx = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[2].slice(0, 3));
    const cur = new Date(t + 'T12:00:00').getDay();
    let diff = (idx - cur + 7) % 7; if (diff === 0) diff = 7;
    if (m[1] === 'next ' && diff < 7 && (idx - cur + 7) % 7 !== 0) diff += 0;
    return addDays(t, diff);
  }
  if (s === 'next week') return addDays(t, 7);
  if (s === 'next month') { const d = new Date(t + 'T12:00:00'); d.setMonth(d.getMonth() + 1); return ymd(d); }
  return null;
}
function naturalDates(ed) {
  if (!featureOn('nldates')) return false;
  const s = ed.selectionStart, before = ed.value.slice(Math.max(0, s - 40), s);
  const m = before.match(/(^|\s)@((?:next |this |in \d{1,3} )?[a-z]+)\s$/i);
  if (!m) return false;
  const d = parseNaturalDate(m[2]);
  if (!d) return false;
  const start = s - m[2].length - 2;
  ed.setRangeText(d + ' ', start, s, 'end');
  return true;
}

// :emoji: shortcodes with suggestions
let emo = { el: null, items: [], i: 0, start: 0 };
function emojiSuggest(ed) {
  if (!featureOn('emoji')) return;
  const s = ed.selectionStart, before = ed.value.slice(Math.max(0, s - 30), s);
  const m = before.match(/(^|\s):([a-z0-9_+-]{2,})$/i);
  if (!m) return hideEmoji();
  const q = m[2].toLowerCase().replace(/_/g, ' ');
  emo.items = window.EMOJI.filter(([, w]) => w.split(' ').some((x) => x.startsWith(q)) || w.startsWith(q)).sort((a, b) => (a[1].startsWith(q) ? 0 : 1) - (b[1].startsWith(q) ? 0 : 1)).slice(0, 8);
  if (!emo.items.length) return hideEmoji();
  emo.i = 0; emo.start = s - m[2].length - 1;
  if (!emo.el) { emo.el = document.createElement('div'); emo.el.className = 'suggest'; document.body.appendChild(emo.el); }
  const { x, y } = caretXY(ed);
  emo.el.style.left = Math.min(x, innerWidth - 260) + 'px'; emo.el.style.top = Math.min(y, innerHeight - 270) + 'px';
  drawEmoji(ed);
}
function drawEmoji(ed) {
  emo.el.innerHTML = emo.items.map(([c, w], i) => `<button class="${i === emo.i ? 'sel' : ''}" data-i="${i}"><span class="emo" style="font-size:17px;margin-right:8px">${c}</span>${esc(w.split(' ').slice(0, 3).join(' '))}</button>`).join('');
  $$('button', emo.el).forEach((b) => (b.onmousedown = (e) => { e.preventDefault(); emo.i = +b.dataset.i; pickEmoji(ed); }));
}
function pickEmoji(ed) { const c = emo.items[emo.i][0]; ed.setRangeText(c, emo.start, ed.selectionStart, 'end'); hideEmoji(); ed.oninput(); }
function hideEmoji() { if (emo.el) { emo.el.remove(); emo.el = null; } }
function emojiKey(e, ed) {
  if (!emo.el) return false;
  if (e.key === 'ArrowDown') { emo.i = (emo.i + 1) % emo.items.length; drawEmoji(ed); }
  else if (e.key === 'ArrowUp') { emo.i = (emo.i - 1 + emo.items.length) % emo.items.length; drawEmoji(ed); }
  else if (e.key === 'Enter' || e.key === 'Tab') pickEmoji(ed);
  else if (e.key === 'Escape') hideEmoji();
  else return false;
  e.preventDefault(); return true;
}

// Tables: Tab / Shift+Tab move between cells and tidy the columns; Enter at the end of a row adds a row.
function tableAt(ed) {
  const lines = ed.value.split('\n');
  const pos = ed.selectionStart;
  let acc = 0, li = 0;
  for (; li < lines.length; li++) { if (acc + lines[li].length >= pos) break; acc += lines[li].length + 1; }
  if (!/^\s*\|/.test(lines[li] || '')) return null;
  let a = li, b = li;
  while (a > 0 && /^\s*\|/.test(lines[a - 1])) a--;
  while (b < lines.length - 1 && /^\s*\|/.test(lines[b + 1])) b++;
  return { lines, a, b, li, col: (lines[li].slice(0, pos - acc).match(/\|/g) || []).length - 1 };
}
const cellsOf = (row) => row.trim().replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
const isSep = (row) => /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/.test(row);
function formatTable(rows) {
  const data = rows.map(cellsOf), n = Math.max(...data.map((r) => r.length));
  data.forEach((r) => { while (r.length < n) r.push(''); });
  const w = Array.from({ length: n }, (_, i) => Math.max(3, ...data.map((r, k) => (isSep(rows[k]) ? 3 : [...r[i]].length))));
  return data.map((r, k) => '| ' + r.map((c, i) => (isSep(rows[k]) ? (c.startsWith(':') && c.endsWith(':') ? ':' + '-'.repeat(w[i] - 2) + ':' : c.endsWith(':') ? '-'.repeat(w[i] - 1) + ':' : c.startsWith(':') ? ':' + '-'.repeat(w[i] - 1) : '-'.repeat(w[i])) : c + ' '.repeat(w[i] - [...c].length))).join(' | ') + ' |');
}
function tableKey(e, ed) {
  if (!featureOn('tables') || !(e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey))) return false;
  const t = tableAt(ed); if (!t) return false;
  const rows = t.lines.slice(t.a, t.b + 1);
  if (rows.length < 2 && e.key === 'Enter') return false;
  const fmt = formatTable(rows);
  let row = t.li - t.a, col = Math.max(0, t.col);
  const ncol = cellsOf(fmt[0]).length;
  if (e.key === 'Enter') { fmt.splice(row + 1, 0, '| ' + Array(ncol).fill('   ').join(' | ') + ' |'); row++; col = 0; }
  else if (e.shiftKey) { col--; if (col < 0) { row--; if (row >= 0 && isSep(fmt[row])) row--; col = ncol - 1; } if (row < 0) { row = 0; col = 0; } }
  else { col++; if (col >= ncol) { row++; if (row < fmt.length && isSep(fmt[row])) row++; col = 0; if (row >= fmt.length) fmt.push('| ' + Array(ncol).fill('   ').join(' | ') + ' |'); } }
  e.preventDefault();
  const before = t.lines.slice(0, t.a).join('\n'), after = t.lines.slice(t.b + 1).join('\n');
  const startOfTable = before.length + (t.a ? 1 : 0);
  ed.value = (t.a ? before + '\n' : '') + fmt.join('\n') + (t.b < t.lines.length - 1 ? '\n' + after : '');
  let p = startOfTable;
  for (let i = 0; i < row; i++) p += fmt[i].length + 1;
  let k = 0, idx = 0;
  while (k <= col && idx < fmt[row].length) { idx = fmt[row].indexOf('|', idx) + 1; k++; }
  p += idx + 1;
  const cellEnd = fmt[row].indexOf('|', idx);
  ed.selectionStart = p; ed.selectionEnd = p + Math.max(0, fmt[row].slice(idx, cellEnd).trim().length);
  ed.oninput();
  return true;
}

// Move lines (Alt+↑/↓) and duplicate (Alt+Shift+↓/↑), like code editors.
function lineKey(e, ed) {
  if (!featureOn('lines') || !e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return false;
  e.preventDefault();
  const v = ed.value, s = ed.selectionStart, en = ed.selectionEnd;
  const ls = v.lastIndexOf('\n', s - 1) + 1, le0 = v.indexOf('\n', Math.max(en - (en > s && v[en - 1] === '\n' ? 1 : 0), s)), le = le0 < 0 ? v.length : le0;
  const block = v.slice(ls, le);
  if (e.shiftKey) {
    const ins = e.key === 'ArrowDown' ? block + '\n' : block + '\n';
    ed.setRangeText(ins, ls, ls, 'preserve');
    if (e.key === 'ArrowDown') { ed.selectionStart = s + block.length + 1; ed.selectionEnd = en + block.length + 1; }
  } else if (e.key === 'ArrowUp' && ls > 0) {
    const pls = v.lastIndexOf('\n', ls - 2) + 1, prev = v.slice(pls, ls - 1);
    ed.setRangeText(block + '\n' + prev, pls, le, 'preserve');
    ed.selectionStart = s - prev.length - 1; ed.selectionEnd = en - prev.length - 1;
  } else if (e.key === 'ArrowDown' && le < v.length) {
    const nle0 = v.indexOf('\n', le + 1), nle = nle0 < 0 ? v.length : nle0, next = v.slice(le + 1, nle);
    ed.setRangeText(next + '\n' + block, ls, nle, 'preserve');
    ed.selectionStart = s + next.length + 1; ed.selectionEnd = en + next.length + 1;
  }
  ed.oninput();
  return true;
}

// Paste a web address over selected text to make a link.
function pasteLink(e, ed) {
  if (!featureOn('pastelink')) return;
  const txt = (e.clipboardData && e.clipboardData.getData('text/plain') || '').trim();
  const sel = ed.value.slice(ed.selectionStart, ed.selectionEnd);
  if (!sel || /\n/.test(sel) || !/^https?:\/\/\S+$/i.test(txt) || (e.clipboardData.files && e.clipboardData.files.length)) return;
  e.preventDefault();
  ed.setRangeText(`[${sel}](${txt})`, ed.selectionStart, ed.selectionEnd, 'end');
  ed.oninput();
}

// Tidy up a note (like Linter): spacing, list bullets, trailing spaces, headings.
function tidyText(text) {
  const { fmRaw, body } = splitFrontmatter(text);
  let out = [], fence = false;
  for (let line of body.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    if (!fence) {
      line = line.replace(/[ \t]+$/, '');
      line = line.replace(/^(\s*)[*+](\s+)/, '$1-$2');
      line = line.replace(/^(#{1,6})([^#\s])/, '$1 $2');
      if (/^#{1,6}\s/.test(line) && out.length && out[out.length - 1].trim() !== '') out.push('');
      if (out.length && /^#{1,6}\s/.test(out[out.length - 1]) && line.trim() !== '' && !/^#{1,6}\s/.test(line)) out.push('');
    }
    out.push(line);
  }
  let res = out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '').replace(/\s*$/, '\n');
  return fmRaw + res;
}
async function tidyNote() {
  const n = S.notes.get(S.current); if (!n) return;
  const t = tidyText(n.content);
  if (t === n.content) return toast('Already tidy.');
  await writeNote(n.path, t); renderMain(); toast('Tidied up');
}

function editorHook(ed) {
  ed.addEventListener('paste', (e) => pasteLink(e, ed));
  ed.addEventListener('input', () => { if (naturalDates(ed)) ed.oninput(); emojiSuggest(ed); });
  ed.addEventListener('blur', () => setTimeout(hideEmoji, 150));
}
function editorKeys(e, ed) { return emojiKey(e, ed) || tableKey(e, ed) || lineKey(e, ed); }

/* =================== VISUALIZE =================== */

const CHART_COLORS = ['#4F46E5', '#E07A2E', '#2E9C7A', '#C2417F', '#1E9BB0', '#C9A227', '#7C7C86', '#D64545'];
function parseChart(src) {
  const o = { type: 'bar', labels: [], series: [], title: '' };
  for (const line of src.split('\n')) {
    const m = line.match(/^\s*([^:]+):\s*(.*)$/); if (!m) continue;
    const k = m[1].trim(), v = m[2].trim(), kl = k.toLowerCase();
    if (kl === 'type') o.type = v.toLowerCase();
    else if (kl === 'title') o.title = v;
    else if (kl === 'labels' || kl === 'x') o.labels = v.split(',').map((x) => x.trim());
    else { const nums = v.split(',').map((x) => parseFloat(x)); if (nums.some((x) => !isNaN(x))) o.series.push({ name: k, data: nums.map((x) => (isNaN(x) ? 0 : x)) }); }
  }
  if (!o.labels.length && o.series[0]) o.labels = o.series[0].data.map((_, i) => String(i + 1));
  return o;
}
function chartSvg(o) {
  if (!o.series.length) return '<div style="color:var(--muted)">Add a line like <code>Hours: 2, 3, 1</code> to draw a chart.</div>';
  const W = 640, H = 300, P = { l: 44, r: 16, t: 16, b: 40 };
  const legend = o.series.length > 1 || o.type === 'pie' ? `<div class="chart-legend">${(o.type === 'pie' ? o.labels : o.series.map((s) => s.name)).map((n, i) => `<span><i style="background:${CHART_COLORS[i % 8]}"></i>${esc(n)}</span>`).join('')}</div>` : '';
  if (o.type === 'pie' || o.type === 'donut' || o.type === 'doughnut') {
    const d = o.series[0].data, sum = d.reduce((a, b) => a + Math.max(0, b), 0) || 1;
    let a0 = -Math.PI / 2; const cx = 150, cy = 150, r = 120, ri = o.type === 'pie' ? 0 : 66;
    const arcs = d.map((v, i) => {
      const a1 = a0 + (Math.max(0, v) / sum) * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0;
      const p = (rr, a) => `${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)}`;
      const path = ri ? `M${p(r, a0)}A${r} ${r} 0 ${big} 1 ${p(r, a1)}L${p(ri, a1)}A${ri} ${ri} 0 ${big} 0 ${p(ri, a0)}Z` : `M${cx} ${cy}L${p(r, a0)}A${r} ${r} 0 ${big} 1 ${p(r, a1)}Z`;
      a0 = a1;
      return `<path d="${path}" fill="${CHART_COLORS[i % 8]}" stroke="var(--card)" stroke-width="2"><title>${esc(o.labels[i] || '')}: ${v} (${Math.round(v / sum * 100)}%)</title></path>`;
    }).join('');
    return `${o.title ? `<div class="chart-title">${esc(o.title)}</div>` : ''}<svg viewBox="0 0 300 300" style="max-width:300px" role="img" aria-label="${esc(o.title || 'Pie chart')}">${arcs}</svg>${legend}`;
  }
  const all = o.series.flatMap((s) => s.data), max = Math.max(0, ...all), min = Math.min(0, ...all), span = max - min || 1;
  const nice = (v) => { const p = Math.pow(10, Math.floor(Math.log10(Math.abs(v) || 1))); return Math.ceil(v / p) * p; };
  const top = nice(max) || 1, bottom = min < 0 ? -nice(-min) : 0, rng = top - bottom;
  const y = (v) => P.t + (H - P.t - P.b) * (1 - (v - bottom) / rng);
  const n = o.labels.length, cw = (W - P.l - P.r) / n;
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = bottom + (rng * k) / 4, yy = y(v); g += `<line x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${P.l - 6}" y="${yy + 4}" text-anchor="end" class="ct">${+v.toFixed(2)}</text>`; }
  o.labels.forEach((l, i) => (g += `<text x="${P.l + cw * i + cw / 2}" y="${H - P.b + 18}" text-anchor="middle" class="ct">${esc(l.length > 10 ? l.slice(0, 9) + '…' : l)}</text>`));
  if (o.type === 'line' || o.type === 'area') {
    o.series.forEach((s, si) => {
      const pts = s.data.map((v, i) => [P.l + cw * i + cw / 2, y(v)]);
      if (o.type === 'area') g += `<path d="M${pts[0][0]} ${y(Math.max(bottom, 0))}${pts.map((p) => `L${p[0]} ${p[1]}`).join('')}L${pts[pts.length - 1][0]} ${y(Math.max(bottom, 0))}Z" fill="${CHART_COLORS[si % 8]}" opacity=".18"/>`;
      g += `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join('')}" fill="none" stroke="${CHART_COLORS[si % 8]}" stroke-width="2.5" stroke-linejoin="round"/>`;
      g += pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${CHART_COLORS[si % 8]}" stroke="var(--card)" stroke-width="2"><title>${esc(s.name)} · ${esc(o.labels[i] || '')}: ${s.data[i]}</title></circle>`).join('');
    });
  } else {
    const m = o.series.length, bw = Math.min(42, (cw * 0.72) / m);
    o.series.forEach((s, si) => s.data.forEach((v, i) => {
      const x = P.l + cw * i + (cw - bw * m) / 2 + si * bw, y0 = y(Math.max(0, bottom)), y1 = y(v);
      g += `<rect x="${x + 1}" y="${Math.min(y0, y1)}" width="${bw - 2}" height="${Math.max(1, Math.abs(y1 - y0))}" rx="3" fill="${CHART_COLORS[si % 8]}"><title>${esc(s.name)} · ${esc(o.labels[i] || '')}: ${v}</title></rect>`;
    }));
  }
  return `${o.title ? `<div class="chart-title">${esc(o.title)}</div>` : ''}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title || 'Chart')}">${g}</svg>${legend}`;
}

function timelineHtml(src) {
  const items = src.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.replace(/^[-*]\s*/, '').match(/^(.+?)\s*(?:\||:\s)\s*(.+?)(?:\s*\|\s*(.+))?$/);
    return m ? { when: m[1], title: m[2], text: m[3] || '' } : { when: '', title: l, text: '' };
  });
  if (!items.length) return '<div style="color:var(--muted)">Add lines like <code>2026-01-15 | Started the project | details</code></div>';
  return `<ol class="timeline">${items.map((it, i) => `<li><span class="td" style="background:${CHART_COLORS[i % 8]}"></span><div class="tw">${esc(it.when)}</div><div class="tt">${linkify(esc(it.title))}</div>${it.text ? `<div class="tx">${linkify(esc(it.text))}</div>` : ''}</li>`).join('')}</ol>`;
}

// Mind map from a nested list or from a note's headings and lists
function treeFromText(text, rootName) {
  const root = { t: rootName, c: [], lvl: -1 };
  const stack = [root];
  let fence = false;
  for (const raw of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(raw)) { fence = !fence; continue; }
    if (fence) continue;
    const h = raw.match(/^(#{1,6})\s+(.+)/), li = raw.match(/^(\s*)[-*+]\s+(?:\[[ xX]\]\s+)?(.+)/);
    let lvl, t;
    if (h) { lvl = h[1].length * 10; t = h[2]; } else if (li) { const parentH = [...stack].reverse().find((n) => n.h); lvl = (parentH ? parentH.lvl : 0) + 1 + Math.floor(li[1].replace(/\t/g, '  ').length / 2); t = li[2]; } else continue;
    t = t.replace(LINK_RE, (_m, a, _h, al) => (al ? al.slice(1) : a)).replace(/[*_`]/g, '').replace(/\s*📅.*$/, '').trim();
    while (stack.length > 1 && stack[stack.length - 1].lvl >= lvl) stack.pop();
    const node = { t, c: [], lvl, h: !!h };
    stack[stack.length - 1].c.push(node); stack.push(node);
  }
  return root;
}
function mindmapSvg(root) {
  const nodes = [], links = [];
  let row = 0;
  const place = (n, depth) => {
    n.depth = depth;
    if (!n.c.length) { n.y = row++; } else { n.c.forEach((c) => place(c, depth + 1)); n.y = (n.c[0].y + n.c[n.c.length - 1].y) / 2; }
    nodes.push(n); n.c.forEach((c) => links.push([n, c]));
  };
  place(root, 0);
  if (!root.c.length) return '<div style="color:var(--muted)">Add headings or a list to see a mind map.</div>';
  const colW = 168, rowH = 34, W = (Math.max(...nodes.map((n) => n.depth)) + 1) * colW + 40, H = Math.max(1, row) * rowH + 20;
  const X = (n) => 20 + n.depth * colW, Y = (n) => 10 + n.y * rowH + rowH / 2;
  const branchColor = (n) => { let p = n; while (p.parent && p.parent !== root) p = p.parent; return CHART_COLORS[(root.c.indexOf(p) + 8) % 8]; };
  const setParent = (n) => n.c.forEach((c) => { c.parent = n; setParent(c); }); setParent(root);
  const label = (t) => (t.length > 24 ? t.slice(0, 23) + '…' : t);
  let g = links.map(([a, b]) => { const x1 = X(a) + Math.min(170, label(a.t).length * 7 + 18), y1 = Y(a), x2 = X(b) - 4, y2 = Y(b), mx = (x1 + x2) / 2; return `<path d="M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}" fill="none" stroke="${branchColor(b)}" stroke-width="2" opacity=".7"/>`; }).join('');
  g += nodes.map((n) => {
    const w = Math.min(170, label(n.t).length * 7 + 18), isRoot = n === root, col = isRoot ? 'var(--accent)' : branchColor(n);
    return `<g><rect x="${X(n)}" y="${Y(n) - 12}" width="${w}" height="24" rx="12" fill="${isRoot ? col : 'var(--card)'}" stroke="${col}" stroke-width="1.5"/><text x="${X(n) + w / 2}" y="${Y(n) + 4.5}" text-anchor="middle" class="mm" fill="${isRoot ? '#fff' : 'var(--text)'}"><title>${esc(n.t)}</title>${esc(label(n.t))}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" style="max-width:none" role="img" aria-label="Mind map">${g}</svg>`;
}

// Mermaid diagrams (flowcharts, sequence, Gantt, pie…)
let mermaidReady = false, mermaidN = 0, mermaidLoading = null;
// The diagram library is large, so it only loads the first time a note has a diagram.
function loadMermaid() {
  if (window.mermaid) return Promise.resolve();
  if (!mermaidLoading) mermaidLoading = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/mermaid.min.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
  return mermaidLoading;
}
async function renderMermaid(el, code) {
  try {
    if (!mermaidReady) { window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: S.settings.dark ? 'dark' : 'default', fontFamily: 'Segoe UI, sans-serif' }); mermaidReady = S.settings.dark ? 'dark' : 'light'; }
    else if (mermaidReady !== (S.settings.dark ? 'dark' : 'light')) { window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: S.settings.dark ? 'dark' : 'default' }); mermaidReady = S.settings.dark ? 'dark' : 'light'; }
    const { svg } = await window.mermaid.render('pd-mermaid-' + (++mermaidN), code);
    el.innerHTML = svg;
  } catch (e) {
    el.innerHTML = `<div style="color:var(--red);font-size:13px">Diagram error: ${esc(String(e.message || e).split('\n')[0])}</div><pre style="font-size:12px;color:var(--muted);white-space:pre-wrap">${esc(code)}</pre>`;
    $$('[id^="dpd-mermaid-"]').forEach((x) => x.remove());
  }
}

// Called by the Markdown renderer for special code blocks. Returns an element, or null to keep it as code.
function vizBlock(lang, code) {
  const box = document.createElement('div');
  if (lang === 'chart' && featureOn('charts')) { box.className = 'viz chart'; box.innerHTML = chartSvg(parseChart(code)); return box; }
  if (lang === 'timeline' && featureOn('timeline')) { box.className = 'viz'; box.innerHTML = timelineHtml(code); return box; }
  if ((lang === 'mindmap' || lang === 'markmap') && featureOn('mindmap')) { box.className = 'viz mindmap'; const lines = code.split('\n'); const first = (lines.find((l) => l.trim()) || 'Mind map').replace(/^[#\-*\s]+/, ''); box.innerHTML = mindmapSvg(treeFromText(lines.slice(lines.findIndex((l) => l.trim()) + 1).join('\n'), first)); return box; }
  if (lang === 'mermaid' && featureOn('mermaid')) { box.className = 'viz mermaid-box'; box.textContent = 'Drawing diagram…'; loadMermaid().then(() => renderMermaid(box, code)); return box; }
  return null;
}

// Whole-note mind map view
function renderMindmapView(n, el) {
  let root = treeFromText(splitFrontmatter(n.content).body, n.name);
  // A note with a single top heading: use that heading as the centre instead of repeating the title.
  if (root.c.length === 1 && root.c[0].c.length) root = { ...root.c[0], lvl: -1 };
  el.innerHTML = `<div class="viz mindmap" style="margin:20px 24px;overflow:auto">${mindmapSvg(root)}</div>`;
}

/* =================== Hooks =================== */
Object.assign(actions, {
  'toggle-left': () => togglePanel('left'),
  'toggle-right': () => togglePanel('right'),
  scratch: () => toggleScratch()
});
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === '\\' && featureOn('panels')) { e.preventDefault(); togglePanel(e.shiftKey ? 'right' : 'left'); }
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'j' && featureOn('scratch')) { e.preventDefault(); toggleScratch(); }
});
