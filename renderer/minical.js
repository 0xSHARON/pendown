/* PEN DOWN — mini calendar at the bottom of the sidebar (like Obsidian's Calendar / Periodic Notes) */
'use strict';

const PERIOD_DIRS = { month: 'Monthly notes', quarter: 'Quarterly notes', year: 'Yearly notes' };
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const weeklyPath = (y, w) => `${WEEKLY_DIR}/${y}-W${pad(w)}.md`;
const periodPath = (kind, y, n) => `${PERIOD_DIRS[kind]}/${kind === 'year' ? y : kind === 'quarter' ? `${y}-Q${n}` : `${y}-${pad(n)}`}.md`;

// Find existing notes by the date in their name, wherever they live (e.g. 01 Daily/2026/12-December/2026-12-07-Monday.md)
function periodIndex() {
  const idx = {};
  for (const n of S.notes.values()) {
    if (isTemplate(n)) continue;
    const nm = n.name;
    let m;
    if ((m = nm.match(/^(\d{4}-\d{2}-\d{2})(?!\d)/))) idx['d' + m[1]] = idx['d' + m[1]] || n.path;
    else if ((m = nm.match(/^(\d{4})-W(\d{1,2})(?!\d)/i))) idx['w' + m[1] + '-' + (+m[2])] = idx['w' + m[1] + '-' + (+m[2])] || n.path;
    else if ((m = nm.match(/^(\d{4})-Q([1-4])$/i))) idx['q' + m[1] + '-' + m[2]] = n.path;
    else if ((m = nm.match(/^(\d{4})-(\d{2})$/))) idx['m' + m[1] + '-' + (+m[2])] = n.path;
    else if ((m = nm.match(/^(\d{4})$/))) idx['y' + m[1]] = n.path;
  }
  return idx;
}
const dayNote = (idx, d) => (S.notes.has(dailyPath(d)) ? dailyPath(d) : idx['d' + d]);
const weekNote = (idx, y, w) => (S.notes.has(weeklyPath(y, w)) ? weeklyPath(y, w) : idx['w' + y + '-' + w]);
const perNote = (idx, kind, y, n) => (S.notes.has(periodPath(kind, y, n)) ? periodPath(kind, y, n) : idx[kind[0] + y + (kind === 'year' ? '' : '-' + n)]);

function miniMonth() {
  if (!S.mini) { const d = new Date(); S.mini = { y: d.getFullYear(), m: d.getMonth() }; }
  return S.mini;
}
function shiftMini(months) {
  const mm = miniMonth(), d = new Date(mm.y, mm.m + months, 1);
  S.mini = { y: d.getFullYear(), m: d.getMonth() };
  renderMiniCal();
}
// The date of the open daily note, if one is open
function openDailyDate() {
  if (S.view !== 'note' || !S.current) return '';
  const m = S.current.match(/(\d{4}-\d{2}-\d{2})[^/]*\.md$/);
  return m ? m[1] : '';
}

function miniCalHtml() {
  const { y, m } = miniMonth(), t = today(), sel = openDailyDate();
  const first = new Date(y, m, 1), lead = (first.getDay() + 6) % 7;
  const start = new Date(y, m, 1 - lead);
  const daysIn = new Date(y, m + 1, 0).getDate();
  const rows = Math.ceil((lead + daysIn) / 7);
  const edited = {};
  for (const n of S.notes.values()) { if (!isTemplate(n)) { const k = ymd(new Date(n.mtime)); edited[k] = (edited[k] || 0) + 1; } }
  const q = Math.floor(m / 3) + 1;
  const idx = periodIndex();
  let grid = '';
  for (let r = 0; r < rows; r++) {
    const wkStart = new Date(start); wkStart.setDate(start.getDate() + r * 7);
    const wk = isoWeek(ymd(wkStart));
    grid += `<button class="mc-wk${weekNote(idx, wk.year, wk.week) ? ' has' : ''}" data-mc="week" data-y="${wk.year}" data-w="${wk.week}" title="Week ${wk.week} note">W${wk.week}</button>`;
    for (let c = 0; c < 7; c++) {
      const d = new Date(wkStart); d.setDate(wkStart.getDate() + c);
      const k = ymd(d), out = d.getMonth() !== m, daily = !!dayNote(idx, k);
      const dots = Math.min(3, (edited[k] || 0));
      grid += `<button class="mc-day${out ? ' out' : ''}${k === t ? ' today' : ''}${k === sel ? ' sel' : ''}${daily ? ' has' : ''}" data-mc="day" data-d="${k}" title="${longDate(k)}${daily ? ' · daily note' : ''}${edited[k] ? ' · ' + edited[k] + ' edited' : ''}">${d.getDate()}<i class="mc-dots">${'<b></b>'.repeat(dots)}</i></button>`;
    }
  }
  return `<div class="minical" aria-label="Calendar">
    <div class="mc-top">
      <button class="mc-btn" data-mc="locate" title="Go to the open note’s month" aria-label="Go to the open note’s month">${icon('M12 2v4M12 18v4M2 12h4M18 12h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 15)}</button>
      <button class="mc-btn mc-today" data-mc="today" title="Open today’s note">Today</button>
    </div>
    <div class="mc-nav">
      <button class="mc-btn sm" data-mc="prevyear" title="Previous year" aria-label="Previous year">«</button>
      <button class="mc-btn sm" data-mc="prev" title="Previous month" aria-label="Previous month">‹</button>
      <button class="mc-lab${perNote(idx, 'month', y, m + 1) ? ' has' : ''}" data-mc="month" title="${MONTHS[m]} ${y} note">${SHORT_MONTHS[m]}</button>
      <button class="mc-lab${perNote(idx, 'quarter', y, q) ? ' has' : ''}" data-mc="quarter" title="Q${q} ${y} note">Q${q}</button>
      <button class="mc-lab${perNote(idx, 'year', y) ? ' has' : ''}" data-mc="year" title="${y} note">${y}</button>
      <button class="mc-btn sm" data-mc="next" title="Next month" aria-label="Next month">›</button>
      <button class="mc-btn sm" data-mc="nextyear" title="Next year" aria-label="Next year">»</button>
    </div>
    <div class="mc-grid">
      <span></span>${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<span class="mc-h">${d}</span>`).join('')}
      ${grid}
    </div>
  </div>`;
}

function renderMiniCal() {
  const el = document.getElementById('minicalSlot');
  if (el) el.innerHTML = miniCalHtml();
}

async function openPeriod(kind) {
  const { y, m } = miniMonth(), q = Math.floor(m / 3) + 1;
  const n = kind === 'month' ? m + 1 : q;
  const found = perNote(periodIndex(), kind, y, n);
  if (found) return openNote(found);
  const p = periodPath(kind, y, n);
  if (!S.notes.has(p)) {
    const title = kind === 'year' ? String(y) : kind === 'quarter' ? `Q${q} ${y}` : `${MONTHS[m]} ${y}`;
    const tpl = allNotes().find((x) => /^templates/i.test(x.folder) && new RegExp(kind === 'month' ? 'month' : kind, 'i').test(x.name));
    await writeNote(p, tpl ? fillTemplate(tpl.content, title) : `# ${title}\n\n## Goals\n- [ ] \n\n## Review\n\n`);
  }
  openNote(p);
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-mc]'); if (!b || !b.closest('.minical')) return;
  const a = b.dataset.mc;
  if (a === 'prev') return shiftMini(-1);
  if (a === 'next') return shiftMini(1);
  if (a === 'prevyear') return shiftMini(-12);
  if (a === 'nextyear') return shiftMini(12);
  if (a === 'locate') { const d = openDailyDate() || today(); const x = new Date(d + 'T12:00:00'); S.mini = { y: x.getFullYear(), m: x.getMonth() }; return renderMiniCal(); }
  if (a === 'today') { S.mini = null; return openDaily(today()); }
  if (a === 'day') { const f = dayNote(periodIndex(), b.dataset.d); return f ? openNote(f) : openDaily(b.dataset.d); }
  if (a === 'week') { const f = weekNote(periodIndex(), +b.dataset.y, +b.dataset.w); return f ? openNote(f) : openWeekly(+b.dataset.y, +b.dataset.w); }
  if (a === 'today') { S.mini = null; const f = dayNote(periodIndex(), today()); return f ? openNote(f) : openDaily(today()); }
  if (['month', 'quarter', 'year'].includes(a)) return openPeriod(a);
});
