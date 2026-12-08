/* PEN DOWN — pages: dashboard, calendar, tasks, graph, flashcards, features */
'use strict';

/* ---------- Dashboard ---------- */
// Live focus timer card on the dashboard (updated every second while the timer runs)
function focusCardHtml() {
  const t = S.timer, total = t.phase === 'focus' ? 25 * 60 : 5 * 60;
  const done = (S.settings.focus || {})[today()] || 0;
  const elapsed = total - t.left, started = elapsed > 0;
  const live = t.phase === 'focus' ? Math.floor(elapsed / 60) : 0;
  const mm = pad(Math.floor(t.left / 60)) + ':' + pad(t.left % 60);
  const pct = Math.round((elapsed / total) * 100);
  const label = t.running ? 'Pause' : started ? 'Resume' : t.phase === 'focus' ? 'Start 25 min' : 'Start break';
  return `<div class="k">${t.phase === 'focus' ? 'Focus' : 'Break'}${t.running ? ' · running' : started ? ' · paused' : t.phase === 'focus' ? ' today' : ' · ready'}</div>
    <div class="v">${started || t.running ? mm : done + live + ' min'}</div>
    <div class="focus-bar"><i style="width:${pct}%;${t.phase === 'break' ? 'background:var(--green)' : ''}"></i></div>
    <div class="d" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
      <button class="btn sm${t.running ? '' : ' primary'}" data-act="timer-toggle">${label}</button>
      ${started ? '<button class="btn sm" data-act="timer-reset">Reset</button>' : t.phase === 'break' ? '<button class="btn sm" data-act="timer-reset">Skip break</button>' : ''}
      <span style="color:var(--muted);font-size:12px">${done + live} min today</span></div>`;
}
function updateDashFocus() { const el = document.getElementById('dashFocus'); if (el) el.innerHTML = focusCardHtml(); }

function renderDashboard(m) {
  const notes = realNotes(), t = today(), h = new Date().getHours();
  const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const weekAgo = Date.now() - 7 * 86400000;
  const newThisWeek = notes.filter((n) => n.ctime > weekAgo).length;
  const words = notes.reduce((a, n) => a + n.words, 0);
  const tasks = allTasks(), open = tasks.filter((x) => !x.done);
  const links = notes.reduce((a, n) => a + n.links.length, 0);
  const soon = open.filter((x) => x.due && x.due <= addDays(t, 7)).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 7);
  const recent = [...notes].sort((a, b) => b.mtime - a.mtime).slice(0, 6);
  const focusToday = (S.settings.focus || {})[t] || 0;
  const dailyP = findDaily(t), daily = dailyP && S.notes.get(dailyP);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const dueLabel = (d) => { const diff = Math.round((new Date(d + 'T12:00:00') - new Date(t + 'T12:00:00')) / 864e5);
    return diff < 0 ? ['Overdue · ' + plural(-diff, 'day'), 'r'] : diff === 0 ? ['Today', 'o'] : diff === 1 ? ['Tomorrow', ''] : diff < 7 ? [WEEKDAYS[new Date(d + 'T12:00:00').getDay()], ''] : [d.slice(8) + ' ' + MONTHS[+d.slice(5, 7) - 1].slice(0, 3), '']; };
  const topFolders = [...new Set([...S.folders].map((f) => f.split('/')[0]).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  const nbColor = (f) => (iconOf('folder', f) || {}).c || (topFolders.indexOf(f) >= 0 ? `var(--t${topFolders.indexOf(f) % 8})` : 'var(--muted)');

  // Activity heatmap: edits per day (recorded by the app) plus notes modified that day.
  const act = { ...(S.settings.activity || {}) };
  for (const n of notes) { const m = n.name.match(/^(\d{4}-\d{2}-\d{2})/); if (m) act[m[1]] = (act[m[1]] || 0) + 4 + Math.min(20, Math.round(n.words / 40)); }
  if (!Object.keys(S.settings.activity || {}).length) for (const n of notes) { const d = ymd(new Date(n.ctime)); act[d] = (act[d] || 0) + 2; }
  const start = addDays(t, -((new Date().getDay() + 6) % 7) - 7 * 17);
  const cells = []; let streak = 0;
  for (let i = 0; i < 18 * 7; i++) {
    const d = addDays(start, i);
    if (d > t) { cells.push('<span style="visibility:hidden"></span>'); continue; }
    const v = act[d] || 0, lvl = v === 0 ? 0 : v < 4 ? 1 : v < 10 ? 2 : v < 25 ? 3 : 4;
    cells.push(`<span data-l="${lvl}" title="${d}: ${v ? v + ' edits' : 'no activity'}" style="--c:${lvl ? 'color-mix(in srgb, var(--accent) ' + [0, 30, 55, 78, 100][lvl] + '%, var(--heat-empty))' : 'var(--heat-empty)'}"></span>`);
  }
  for (let d = t; act[d]; d = addDays(d, -1)) streak++;

  const counts = {};
  notes.forEach((n) => { const f = n.folder.split('/')[0] || 'Vault'; counts[f] = (counts[f] || 0) + 1; });
  const folders = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6), max = folders.length ? folders[0][1] : 1;

  // On this day: notes created on this day/month in earlier months or years
  const md = t.slice(5), dd = t.slice(8);
  const echoes = featureOn('echo') ? notes.filter((n) => { const c = ymd(new Date(n.ctime)); const dn = (n.name.match(/^\d{4}-\d{2}-\d{2}$/) || [])[0]; const d = dn || c; return d !== t && d < t && (d.slice(5) === md || d.slice(8) === dd); }).slice(0, 5) : [];
  const cardsDue = featureOn('flash') ? dueCardList().length : 0;

  m.innerHTML = `<div class="page"><div class="page-in">
    <div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end">
      <div style="flex:1;min-width:240px"><div style="color:var(--muted);font-size:13px">${esc(longDate(t))}</div><h1>${greet}</h1></div>
      ${featureOn('capture') ? `<form class="capture" id="capture"><span style="color:var(--muted)">${icon('plus', 16)}</span><input id="capIn" placeholder="Quick capture: a thought, “[] a task”, or a link…" aria-label="Quick capture"><button class="btn primary sm">Save to today</button></form>` : ''}
    </div>
    <div class="grid4 stats-row">
      <div class="box stat"><div class="k">Notes</div><div class="v">${notes.length}</div><div class="d">+${newThisWeek} this week</div></div>
      <div class="box stat"><div class="k">Words in vault</div><div class="v">${words.toLocaleString()}</div><div class="d" style="color:var(--muted)">${plural(links, 'link')} between notes</div></div>
      <div class="box stat"><div class="k">Open tasks</div><div class="v">${open.length}</div><div class="d" style="color:${open.some((x) => x.due && x.due < t) ? 'var(--red)' : 'var(--orange)'}">${open.some((x) => x.due && x.due < t) ? plural(open.filter((x) => x.due && x.due < t).length, 'overdue', 'overdue') + ' · ' : ''}${open.filter((x) => x.due && x.due >= t && x.due <= addDays(t, 7)).length} due this week</div></div>
      ${featureOn('flash') ? `<div class="box stat"><div class="k">Flashcards due</div><div class="v">${cardsDue}</div><div class="d"><button class="btn sm" data-act="go-cards" style="margin-top:4px">Review</button></div></div>` : ''}
      ${featureOn('focus') ? `<div class="box stat" id="dashFocus">${focusCardHtml()}</div>` : ''}
    </div>
    <div class="row2">
      <div class="box" style="flex:3 1 460px"><h2>Activity <span style="font-weight:400;color:var(--muted);font-size:12px">last 18 weeks · ${streak}-day streak</span></h2><div class="heat-wrap"><div class="heat">${cells.join('')}</div></div></div>
      <div class="box" style="flex:2 1 300px"><h2>Due soon ${featureOn('tasks') ? '<button class="link" data-act="go-tasks">All tasks</button>' : ''}</h2>
        ${soon.map((x) => { const [lab, cls] = dueLabel(x.due); return `<div class="task-row"><input type="checkbox" data-act="toggle-task-ref" data-path="${esc(x.note.path)}" data-line="${x.line}"><span class="tt">${taskLabel(x.text)}<button class="src" data-act="open" data-path="${esc(x.note.path)}" title="${esc(x.note.path)}">${esc(x.note.name)}</button></span><span class="pill ${cls}" title="${esc(x.due)}">${esc(lab)}</span></div>`; }).join('') || '<div style="color:var(--muted);font-size:13px;line-height:1.5">Nothing due this week. Add a date to a task like <code>- [ ] Revise chapter 3 📅 ' + addDays(t, 3) + '</code></div>'}</div>
    </div>
    <div class="row2">
      <div class="box" style="flex:3 1 460px"><h2>Recently edited <button class="link" data-act="filter-all">All notes</button></h2>
        <div class="grid4" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">${recent.map((n) => `<button class="note-card" style="border:1px solid var(--line)" data-act="open" data-path="${esc(n.path)}"><div class="t"><span style="display:flex;gap:6px;align-items:center">${noteIcon(n.path, 14)}<span style="${nameStyle('note', n.path)}">${esc(n.name)}</span></span></div><div class="s">${esc(n.snippet) || '<i>Empty</i>'}</div><div class="m"><span class="pill" title="${esc(n.folder || 'Vault')}">${esc((n.folder || 'Vault').split('/').pop())}</span><span class="pill">${esc(relTime(n.mtime))}</span></div></button>`).join('') || '<div class="empty">No notes yet.</div>'}</div></div>
      ${featureOn('journal') ? `<div class="box today-card" style="flex:2 1 280px">
        <div class="tc-k">TODAY'S DAILY NOTE</div>
        <div class="tc-date">${esc(longDate(t))}</div>
        ${daily ? `<div class="tc-meta">${plural(daily.words, 'word')} · ${plural(daily.tasks.filter((x) => !x.done).length, 'open task')}${daily.tasks.length ? ' · ' + daily.tasks.filter((x) => x.done).length + ' done' : ''}</div>
          ${daily.tasks.length ? `<div class="tc-tasks">${daily.tasks.slice(0, 5).map((x) => `<label class="task-row"><input type="checkbox" ${x.done ? 'checked' : ''} data-act="toggle-task-ref" data-path="${esc(daily.path)}" data-line="${x.line}"><span class="tt${x.done ? ' done' : ''}">${taskLabel(x.text)}</span></label>`).join('')}</div>` : ''}
          <div class="tc-path" title="${esc(daily.path)}">${esc(daily.folder || 'Vault')}</div>`
        : `<div class="tc-meta">Not started yet. It will be made${allNotes().some((n) => /^templates/i.test(n.folder) && /daily/i.test(n.name)) ? ' from your Daily template' : ''} in <b>${esc((dailyPath(t).split('/').slice(0, -1).join('/')) || 'your vault')}</b>.</div>`}
        <button class="btn primary" style="margin-top:auto;align-self:flex-start" data-act="open-today">${daily ? 'Open' : 'Start'} today's note</button></div>` : ''}
    </div>
    <div class="row2">
      <div class="box"><h2>Notebooks</h2>${folders.map(([f, c]) => `<div style="margin-bottom:8px;font-size:13px"><div style="display:flex;justify-content:space-between"><span style="display:flex;gap:6px;align-items:center;${nameStyle('folder', f)}">${folderIcon(f, 14)}${esc(f)}</span><span style="color:var(--muted)">${plural(c, 'note')}</span></div><div class="bar"><i style="width:${(c / max) * 100}%;background:${f === 'Vault' ? 'var(--muted)' : nbColor(f)}"></i></div>${(() => { const ts = tasks.filter((x) => (x.note.folder.split('/')[0] || 'Vault') === f); return ts.length ? `<div style="font-size:11.5px;color:var(--muted);margin-top:3px">${ts.filter((x) => x.done).length} of ${plural(ts.length, 'task')} done</div>` : ''; })()}</div>`).join('') || '<div style="color:var(--muted);font-size:13px">No notes yet. Use + next to Notebooks in the sidebar to make one, like Study or Dev.</div>'}</div>
      ${featureOn('echo') ? `<div class="box"><h2>On this day</h2>${echoes.map((n) => `<button class="bl" data-act="open" data-path="${esc(n.path)}"><b>${esc(n.name)}</b><span>${esc(ymd(new Date(n.ctime)))} · ${esc(n.snippet.slice(0, 80))}</span></button>`).join('') || '<div style="color:var(--muted);font-size:13px;line-height:1.5">Notes you write on this date will show up here next month and next year.</div>'}</div>` : ''}
    </div>
  </div></div>`;
  const cap = $('#capture');
  if (cap) cap.onsubmit = async (e) => {
    e.preventDefault();
    const v = $('#capIn').value.trim(); if (!v) return;
    let line = '- ' + v;
    if (/^\[\s?\]\s*/.test(v)) line = '- [ ] ' + v.replace(/^\[\s?\]\s*/, '');
    else if (/^https?:\/\/\S+$/i.test(v)) line = '- [' + v.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60) + '](' + v + ')';
    await appendToDaily(line, 'Inbox');
    toast('Saved to today’s note'); renderDashboard(m);
  };
}

/* ---------- Calendar ---------- */
function renderCalendar(m) {
  const t = today();
  if (!S.calMonth) S.calMonth = t.slice(0, 7) + '-01';
  const first = new Date(S.calMonth + 'T12:00:00');
  const start = addDays(S.calMonth, -((first.getDay() + 6) % 7));
  const notes = realNotes(), tasks = allTasks();
  const edited = {}; notes.forEach((n) => { const d = ymd(new Date(n.mtime)); (edited[d] = edited[d] || []).push(n); });
  const due = {}; tasks.filter((x) => x.due && !x.done).forEach((x) => (due[x.due] = due[x.due] || []).push(x));
  const month = first.getMonth();
  let rows = '';
  for (let w = 0; w < 6; w++) {
    const wkStart = addDays(start, w * 7);
    if (w === 5 && new Date(wkStart + 'T12:00:00').getMonth() !== month) break;
    const iw = isoWeek(addDays(wkStart, 3));
    const wPath = `${WEEKLY_DIR}/${iw.year}-W${pad(iw.week)}.md`;
    rows += `<div class="cal-row"><div class="cal-wk"><button class="${S.notes.has(wPath) ? 'has' : ''}" data-cal-week="${iw.year}-${iw.week}" title="Weekly note for week ${iw.week}">W${iw.week}</button></div>`;
    for (let i = 0; i < 7; i++) {
      const d = addDays(wkStart, i), dt = new Date(d + 'T12:00:00');
      const hasDaily = S.notes.has(dailyPath(d));
      const ed = (edited[d] || []).filter((n) => n.path !== dailyPath(d)), du = due[d] || [];
      const chips = [...du.map((x) => `<span class="c" style="background:var(--orange-soft);color:var(--orange)">Due: ${taskLabel(x.text, true)}</span>`), ...ed.map((n) => `<span class="c" style="background:var(--green-soft);color:var(--green)">${esc(n.name)}</span>`)];
      const more = chips.length > 2 ? `<span class="c" style="color:var(--muted)">+${chips.length - 2} more</span>` : '';
      rows += `<button class="cal-day${dt.getMonth() !== month ? ' out' : ''}${d === t ? ' today' : ''}" data-cal-day="${d}" aria-label="${esc(longDate(d))}${hasDaily ? ', has daily note' : ''}">
        <span class="top"><span class="num">${dt.getDate()}</span><span class="dots">${hasDaily ? '<i style="background:var(--accent)"></i>' : ''}${ed.length ? '<i style="background:#2E9C7A"></i>' : ''}${du.length ? '<i style="background:#E07A2E"></i>' : ''}</span></span>
        ${chips.slice(0, 2).join('')}${more}</button>`;
    }
    rows += '</div>';
  }
  const monthDailies = notes.filter((n) => n.folder === DAILY_DIR && n.name.startsWith(S.calMonth.slice(0, 7))).length;
  m.innerHTML = `<div class="page"><div class="page-in">
    <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
      <h1 style="flex:1;min-width:200px">${MONTHS[month]} ${first.getFullYear()}</h1>
      <button class="icon-btn" data-cal-nav="-1" aria-label="Previous month">${icon('back')}</button>
      <button class="btn" data-cal-nav="0">Today</button>
      <button class="icon-btn" data-cal-nav="1" aria-label="Next month">${icon('fwd')}</button>
    </div>
    <div class="cal"><div class="cal-row cal-hd"><span style="text-align:center">WK</span>${['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((d) => `<span>${d}</span>`).join('')}</div>${rows}</div>
    <div style="display:flex;flex-wrap:wrap;gap:18px;font-size:12px;color:var(--text2)">
      <span><i class="dot" style="background:var(--accent)"></i>Daily note</span><span><i class="dot"></i>Notes edited</span><span><i class="dot" style="background:#E07A2E"></i>Tasks due</span>
      <span>Click a day to open or create its daily note · click a week number for a weekly note</span>
      <span style="margin-left:auto">${monthDailies} daily notes this month</span>
    </div>
  </div></div>`;
  m.onclick = (e) => {
    const d = e.target.closest('[data-cal-day]'); if (d) return openDaily(d.dataset.calDay);
    const w = e.target.closest('[data-cal-week]'); if (w) { const [y, wk] = w.dataset.calWeek.split('-'); return openWeekly(+y, +wk); }
    const nv = e.target.closest('[data-cal-nav]');
    if (nv) {
      const k = +nv.dataset.calNav;
      if (k === 0) S.calMonth = t.slice(0, 7) + '-01';
      else { const dd = new Date(S.calMonth + 'T12:00:00'); dd.setMonth(dd.getMonth() + k); S.calMonth = ymd(dd).slice(0, 7) + '-01'; }
      renderCalendar(m);
    }
  };
}

/* ---------- Tasks ---------- */
let showDone = false;
function renderTasks(m) {
  const t = today(), tasks = allTasks();
  const open = tasks.filter((x) => !x.done);
  const groups = [
    ['Overdue', open.filter((x) => x.due && x.due < t), 'r'],
    ['Today', open.filter((x) => x.due === t), 'o'],
    ['Next 7 days', open.filter((x) => x.due && x.due > t && x.due <= addDays(t, 7)), ''],
    ['Later', open.filter((x) => x.due && x.due > addDays(t, 7)), ''],
    ['No date', open.filter((x) => !x.due), '']
  ];
  const row = (x, cls) => `<div class="task-row"><input type="checkbox" ${x.done ? 'checked' : ''} data-act="toggle-task-ref" data-path="${esc(x.note.path)}" data-line="${x.line}" aria-label="${esc(x.text)}"><span class="tt" style="${x.done ? 'text-decoration:line-through;color:var(--muted)' : ''}">${taskLabel(x.text)}</span>${x.due ? `<span class="pill ${cls}">${esc(x.due)}</span>` : ''}<button class="src" data-act="open" data-path="${esc(x.note.path)}">${esc(x.note.name)}</button></div>`;
  m.innerHTML = `<div class="page"><div class="page-in" style="max-width:860px">
    <div style="display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap"><div style="flex:1"><h1>Tasks</h1><div class="lead">${open.length} open across ${new Set(open.map((x) => x.note.path)).size} notes. Add a due date with 📅 ${addDays(t, 2)} or due:${addDays(t, 2)}. Add “every week” for repeating tasks.</div></div>
    <button class="btn" id="tDone">${showDone ? 'Hide' : 'Show'} completed</button></div>
    ${groups.filter((g) => g[1].length).map(([name, list, cls]) => `<div class="box"><h2>${name} <span style="font-weight:400;color:var(--muted);font-size:12px">${list.length}</span></h2>${list.sort((a, b) => (a.due || '').localeCompare(b.due || '')).map((x) => row(x, cls)).join('')}</div>`).join('') || '<div class="box empty">No open tasks. Write <code>- [ ] something</code> in any note.</div>'}
    ${showDone ? `<div class="box"><h2>Completed</h2>${tasks.filter((x) => x.done).map((x) => row(x, '')).join('') || '<div style="color:var(--muted)">None yet.</div>'}</div>` : ''}
  </div></div>`;
  $('#tDone').onclick = () => { showDone = !showDone; renderTasks(m); };
}

/* ---------- Graph ---------- */
let graphState = null;
function renderGraph(m) {
  m.innerHTML = `<div class="graph-wrap"><canvas id="graph"></canvas><div class="graph-tip">${S.notes.size} notes · drag to move · scroll to zoom · click a note to open it</div></div>`;
  const c = $('#graph'), W = c.clientWidth, H = c.clientHeight, dpr = devicePixelRatio || 1;
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d');
  const notes = allNotes();
  const prev = graphState && graphState.pos || {};
  const nodes = notes.map((n, i) => ({ n, x: prev[n.path] ? prev[n.path].x : Math.cos(i * 2.4) * (60 + i * 6), y: prev[n.path] ? prev[n.path].y : Math.sin(i * 2.4) * (60 + i * 6), vx: 0, vy: 0, deg: 0 }));
  const idx = new Map(nodes.map((o, i) => [o.n.path, i]));
  const edges = [];
  nodes.forEach((o, i) => o.n.links.forEach((l) => { const t = byName(l); if (t && idx.has(t.path) && t.path !== o.n.path) { const j = idx.get(t.path); edges.push([i, j]); o.deg++; nodes[j].deg++; } }));
  const hadSavedView = !!(graphState && graphState.view);
  const view = graphState && graphState.view || { x: W / 2, y: H / 2, k: 1 };
  graphState = { view, pos: {} };
  let hover = null, drag = null, ticks = 0;
  const cs = getComputedStyle(document.body);
  function step() {
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j]; let dx = a.x - b.x, dy = a.y - b.y; const d2 = dx * dx + dy * dy + 0.01;
      if (d2 > 90000) continue;
      const f = 900 / d2; dx *= f; dy *= f; a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy;
    }
    for (const [i, j] of edges) { const a = nodes[i], b = nodes[j]; const dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; const f = (d - 90) * 0.01; a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f; }
    for (const o of nodes) { o.vx -= o.x * 0.003; o.vy -= o.y * 0.003; if (o !== drag) { o.x += o.vx; o.y += o.vy; } o.vx *= 0.6; o.vy *= 0.6; }
  }
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.translate(view.x, view.y); g.scale(view.k, view.k);
    const near = hover ? new Set(edges.filter((e) => e.includes(nodes.indexOf(hover))).flat()) : null;
    g.lineWidth = 1 / view.k;
    for (const [i, j] of edges) { const on = near && near.has(i) && near.has(j) && (nodes[i] === hover || nodes[j] === hover); g.strokeStyle = on ? cs.getPropertyValue('--accent') : cs.getPropertyValue('--line2'); g.beginPath(); g.moveTo(nodes[i].x, nodes[i].y); g.lineTo(nodes[j].x, nodes[j].y); g.stroke(); }
    g.textAlign = 'center';
    nodes.forEach((o, i) => {
      const r = 4 + Math.min(10, Math.sqrt(o.deg) * 2.2);
      const dim = near && !near.has(i) && o !== hover;
      g.globalAlpha = dim ? 0.25 : 1;
      const ic = iconOf('note', o.n.path);
      g.fillStyle = o.n.path === S.current ? cs.getPropertyValue('--accent') : ic && ic.c ? ic.c : o.n.folder ? folderColor(o.n.folder.split('/')[0]) : '#8C8C96';
      g.beginPath(); g.arc(o.x, o.y, r, 0, 7); g.fill();
      if (view.k > 0.6 || o === hover || o.deg > 3) { g.fillStyle = cs.getPropertyValue('--text2'); g.font = `${o === hover ? '600 ' : ''}${11 / Math.max(0.8, view.k)}px Segoe UI, sans-serif`; g.fillText(o.n.name, o.x, o.y + r + 12 / Math.max(0.8, view.k)); }
      g.globalAlpha = 1;
    });
  }
  function loop() { if (!document.body.contains(c)) return; if (ticks < 400 || drag) { step(); ticks++; } draw(); nodes.forEach((o) => (graphState.pos[o.n.path] = { x: o.x, y: o.y })); requestAnimationFrame(loop); }
  const at = (e) => { const b = c.getBoundingClientRect(); const x = (e.clientX - b.left - view.x) / view.k, y = (e.clientY - b.top - view.y) / view.k; return nodes.find((o) => Math.hypot(o.x - x, o.y - y) < 10 / Math.min(1, view.k)) || null; };
  // Mouse, pen and touch: drag a dot to move it, drag empty space to pan, pinch or scroll to zoom, tap a dot to open it
  let pan = null, moved = false, touched = false;
  const pts = new Map(); let pinch = null;
  c.style.touchAction = 'none';
  const zoomAt = (mx, my, k) => { k = Math.min(3, Math.max(0.2, k)); view.x = mx - (mx - view.x) * (k / view.k); view.y = my - (my - view.y) * (k / view.k); view.k = k; };
  c.onpointerdown = (e) => {
    touched = true; try { c.setPointerCapture(e.pointerId); } catch {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const [p1, p2] = [...pts.values()], b = c.getBoundingClientRect(); pinch = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y), k: view.k, mx: (p1.x + p2.x) / 2 - b.left, my: (p1.y + p2.y) / 2 - b.top }; drag = null; pan = null; moved = true; return; }
    moved = false; const o = at(e); if (o) { drag = o; } else pan = { x: e.clientX - view.x, y: e.clientY - view.y };
  };
  c.onpointermove = (e) => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pts.size >= 2) { const [p1, p2] = [...pts.values()]; zoomAt(pinch.mx, pinch.my, pinch.k * Math.hypot(p1.x - p2.x, p1.y - p2.y) / pinch.d); return; }
    if (drag) { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0) moved = true; const b = c.getBoundingClientRect(); drag.x = (e.clientX - b.left - view.x) / view.k; drag.y = (e.clientY - b.top - view.y) / view.k; ticks = Math.min(ticks, 300); }
    else if (pan) { moved = true; view.x = e.clientX - pan.x; view.y = e.clientY - pan.y; }
    else if (e.pointerType === 'mouse') { hover = at(e); c.style.cursor = hover ? 'pointer' : 'grab'; }
  };
  const end = (e) => {
    pts.delete(e.pointerId);
    if (pinch) { if (pts.size < 2) pinch = null; return; }
    const o = at(e); if (!moved && o) openNote(o.n.path); drag = null; pan = null;
  };
  c.onpointerup = end; c.onpointercancel = end;
  c.onpointerleave = (e) => { if (e.pointerType === 'mouse') { drag = null; pan = null; hover = null; } };
  c.onwheel = (e) => { e.preventDefault(); const b = c.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; const k = Math.min(3, Math.max(0.2, view.k * (e.deltaY < 0 ? 1.12 : 0.9))); view.x = mx - (mx - view.x) * (k / view.k); view.y = my - (my - view.y) * (k / view.k); view.k = k; };
  // Fit everything on screen once the layout settles, unless you already moved around
  setTimeout(() => {
    if (touched || hadSavedView || !nodes.length || !document.body.contains(c)) return;
    const xs = nodes.map((o) => o.x), ys = nodes.map((o) => o.y), b = c.getBoundingClientRect();
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const k = Math.min(2, Math.max(0.2, Math.min((b.width - 80) / Math.max(1, maxX - minX), (b.height - 80) / Math.max(1, maxY - minY))));
    view.k = k; view.x = b.width / 2 - ((minX + maxX) / 2) * k; view.y = b.height / 2 - ((minY + maxY) / 2) * k;
  }, 1200);
  loop();
}

/* ---------- Flashcards ---------- */
let cardSession = null;
function allCards() { const out = []; for (const n of S.notes.values()) { if (/^templates(\/|$)/i.test(n.folder)) continue; for (const c of n.cards) out.push({ ...c, note: n }); } return out; }
function dueCardList() { const sch = S.settings.cards || {}, t = today(); return allCards().filter((c) => !sch[c.id] || sch[c.id].due <= t); }
function renderCards(m) {
  const all = allCards();
  if (!cardSession) cardSession = { queue: dueCardList().sort(() => Math.random() - 0.5), shown: false, done: 0, again: 0 };
  const s = cardSession, c = s.queue[0];
  const decks = {}; all.forEach((x) => (decks[x.note.name] = (decks[x.note.name] || 0) + 1));
  m.innerHTML = `<div class="page"><div class="page-in" style="max-width:760px">
    <div><h1>Flashcards</h1><div class="lead">${all.length} cards in ${Object.keys(decks).length} notes · ${s.queue.length} left in this session · ${s.done} reviewed. Write <code>Question :: Answer</code> on its own line in any note to add a card.</div></div>
    ${c ? `<div class="flash"><div class="cardq"><div>${esc(c.q)}</div>${s.shown ? `<div class="a">${esc(c.a)}</div>` : ''}</div>
      <div style="text-align:center;color:var(--muted);font-size:12px;margin-top:8px">from <a class="wikilink" data-link="${esc(c.note.name)}" style="cursor:pointer">${esc(c.note.name)}</a></div>
      ${s.shown ? `<div class="grade"><button class="btn" data-g="1">Again <span class="kbd">1</span></button><button class="btn" data-g="2">Hard <span class="kbd">2</span></button><button class="btn primary" data-g="3">Good <span class="kbd">3</span></button><button class="btn" data-g="4">Easy <span class="kbd">4</span></button></div>`
        : `<div class="grade"><button class="btn primary" data-g="show">Show answer <span class="kbd" style="color:#fff;border-color:rgba(255,255,255,.5)">Space</span></button></div>`}</div>`
      : `<div class="box empty">${all.length ? `All caught up. ${s.done ? 'You reviewed ' + s.done + ' card' + (s.done > 1 ? 's' : '') + '. ' : ''}Come back tomorrow for the next ones.` : 'No flashcards yet. Add a line like <code>Mitochondria :: Powerhouse of the cell</code> to a note.'}</div>`}
    ${Object.keys(decks).length ? `<div class="box"><h2>Cards by note</h2>${Object.entries(decks).map(([k, v]) => `<div class="mention"><a class="wikilink" data-link="${esc(k)}" style="cursor:pointer">${esc(k)}</a><span style="color:var(--muted)">${v} cards</span></div>`).join('')}</div>` : ''}
  </div></div>`;
  const grade = async (g) => {
    if (g === 'show') { s.shown = true; return renderCards(m); }
    const sch = S.settings.cards || {}, cur = sch[c.id] || { ivl: 0, ease: 2.5 };
    g = +g;
    if (g === 1) { cur.ivl = 0; cur.ease = Math.max(1.3, cur.ease - 0.2); s.queue.push(c); s.again++; }
    else {
      cur.ivl = cur.ivl === 0 ? (g === 2 ? 1 : g === 3 ? 1 : 4) : Math.round(cur.ivl * (g === 2 ? 1.2 : g === 3 ? cur.ease : cur.ease * 1.3));
      cur.ease = Math.max(1.3, cur.ease + (g === 2 ? -0.15 : g === 4 ? 0.15 : 0));
    }
    cur.due = addDays(today(), cur.ivl);
    sch[c.id] = cur; S.settings.cards = sch; api.setSettings({ cards: sch });
    s.queue.shift(); s.shown = false; s.done++;
    renderCards(m); renderSidebar();
  };
  $$('[data-g]', m).forEach((b) => (b.onclick = () => grade(b.dataset.g)));
  m.onkeydown = null;
  cardKeys = (e) => { if (S.view !== 'cards' || !s.queue[0] || !$('#overlay').classList.contains('hidden') || e.target.tagName === 'INPUT') return; if (e.key === ' ' && !s.shown) { e.preventDefault(); grade('show'); } else if (s.shown && '1234'.includes(e.key)) grade(e.key); };
}
let cardKeys = null;
document.addEventListener('keydown', (e) => { if (cardKeys) cardKeys(e); });

/* ---------- Features ---------- */
function renderFeatures(m) {
  const areas = ['Appearance', 'Study', 'Dev', 'Files', 'Autocomplete', 'Navigation', 'Sidebar', 'Editing', 'Visualize', 'Canvas', 'Status bar', 'Life', 'Organize', 'Writing'];
  const colors = { Appearance: ['#FBE6EE', '#9A2A57'], Autocomplete: ['#E2F0EE', '#1F6B62'], Navigation: ['#E4EAF7', '#2F4A8A'], Canvas: ['#F7E6E0', '#8A3A1F'], 'Status bar': ['#ECECE8', '#4A4A44'], Sidebar: ['#E3EEF2', '#16697A'], Editing: ['#F3EAD8', '#7A5410'], Visualize: ['#EDE4F7', '#5B3A91'], Files: ['#E8F0D8', '#4A6417'], Study: ['#E3EDF8', '#1F4F86'], Dev: ['#ECEBFC', '#3F3AC4'], Life: ['#FBEBDD', '#8A4210'], Organize: ['#DCF1E8', '#1F6B53'], Writing: ['#F6E0EC', '#8E2F67'] };
  const on = FEATURES.filter((f) => featureOn(f[0])).length, working = FEATURES.filter((f) => f[5]).length;
  m.innerHTML = `<div class="page"><div class="page-in">
    <div><h1>Features</h1><div class="lead">Popular Obsidian community plugins, built into PEN DOWN. ${on} of ${working} features are on. App settings and GitHub sync are on the <a href="#" data-act="go-settings">Settings</a> page.</div></div>
    ${areas.map((a) => { const list = FEATURES.filter((f) => f[1] === a); return list.length ? `<div><h2 style="font-family:var(--display);font-size:19px;margin:6px 0 10px">${a}</h2><div class="grid4" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">${list.map((f) => { const isOn = featureOn(f[0]); const [bg, ink] = colors[a]; return `<div class="feat${isOn ? ' on' : ''}"><div class="fh"><span class="fi" style="background:${bg};color:${ink};font-weight:700">${esc(f[2][0])}</span><span class="fn">${esc(f[2])}</span><button class="switch" role="switch" aria-checked="${isOn}" aria-label="${esc(f[2])}" data-feat="${f[0]}" ${f[5] ? '' : 'disabled'}></button></div><p>${esc(f[3])}</p><div class="ff"><span>Inspired by ${esc(f[4])}</span><span>${f[5] ? (isOn ? 'On' : 'Off') : '<span class="pill">Planned</span>'}</span></div></div>`; }).join('')}</div></div>` : ''; }).join('')}
  </div></div>`;
  $$('[data-feat]', m).forEach((b) => (b.onclick = async () => {
    const id = b.dataset.feat, feats = { ...(S.settings.features || {}) };
    feats[id] = !featureOn(id);
    await saveSettings({ features: feats });
    if (id === 'focus' && !feats[id]) timerReset();
    renderAll();
  }));
}


/* ---------- Settings ---------- */
function renderSettings(m) {
  m.innerHTML = `<div class="page"><div class="page-in" style="max-width:900px">
    <div><h1>Settings</h1><div class="lead">Your vault, appearance, start page, GitHub sync and shortcuts. Turn features on or off on the <a href="#" data-act="go-features">Features</a> page.</div></div>
    ${featureOn('git') ? '<div class="box" id="gitBox"><h2>GitHub sync</h2><div style="color:var(--muted)">Checking Git…</div></div>' : ''}
    <div class="box"><h2>General</h2>
      <div class="mention"><span>Vault folder<br><span style="color:var(--muted);font-size:12px">${esc(S.root)}</span></span><span style="display:flex;gap:6px"><button class="btn sm" data-act="reveal-vault">Open</button><button class="btn sm" data-act="choose-vault">Change…</button></span></div>
      ${featureOn('homepage') ? `<div class="mention"><span>Open on startup</span><select id="homeSel" style="height:32px;border:1px solid var(--line2);border-radius:8px;background:var(--card);padding:0 8px">${[['dashboard', 'Dashboard'], ['today', "Today's daily note"], ['last', 'The last note I had open']].map(([v, l]) => `<option value="${v}" ${(S.settings.homepage || 'dashboard') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
      ${featureOn('tree') ? `<div class="mention"><span>Show PDFs, images and canvases in the file tree</span><button class="switch" role="switch" aria-checked="${S.settings.treeFiles !== false}" data-set="treeFiles" data-def="true" aria-label="Show files in the tree"></button></div>
      <div class="mention"><span>Clicking a notebook also lists its notes in the middle column</span><button class="switch" role="switch" aria-checked="${S.settings.treeFilters !== false}" data-set="treeFilters" data-def="true" aria-label="Clicking a notebook lists its notes"></button></div>` : ''}
      ${featureOn('tree') ? `<div class="mention"><span>Coloured boxes around each notebook in the file tree</span><button class="switch" role="switch" aria-checked="${typeof treeBoxes === 'function' ? treeBoxes() : S.settings.treeStyle !== 'plain'}" data-set="treeBoxes" aria-label="Coloured notebook boxes"></button></div>
      <div class="mention"><span>Page icons in a strip on the left edge</span><button class="switch" role="switch" aria-checked="${S.settings.compactNav !== false}" data-set="compactNav" data-def="true" aria-label="Page icon strip"></button></div>` : ''}
      <div class="mention"><span>Show the note list column<br><span style="color:var(--muted);font-size:12px">Turn off for an Obsidian-style layout: file tree on the left, note on the right.</span></span><button class="switch" role="switch" aria-checked="${!S.settings.hideList}" data-set="hideList" data-def="false" data-invert="1" aria-label="Show the note list column"></button></div>
      <div class="mention"><span>Dark mode</span><button class="switch" role="switch" aria-checked="${!!S.settings.dark}" data-act="toggle-dark" aria-label="Dark mode"></button></div>
      <div class="mention"><span>Daily note template<br><span style="color:var(--muted);font-size:12px">Edit “Templates/Daily note template” to change what new daily notes contain.</span></span><button class="btn sm" data-act="link" data-link="Daily note template">Edit template</button></div>
      <div class="mention"><span>Keyboard shortcuts<br><span style="color:var(--muted);font-size:12px">Ctrl+P commands · Ctrl+O jump to note (# for headings) · Ctrl+N new note · Ctrl+E edit/read · / insert anything · Alt+← / Alt+→ back and forward · Ctrl+1–9 starred notes · Ctrl+Shift+D today · Ctrl+Shift+F focus mode · Ctrl+Shift+J scratchpad · Ctrl+\\ hide sidebar · Ctrl+, settings · F2 rename</span></span></div>
    </div>
    ${featureOn('attach') ? `<div class="box"><h2>Attachments</h2><div class="mention"><span>Folder for pasted and dropped files<br><span style="color:var(--muted);font-size:12px">Inside your vault</span></span><input id="attDir" value="${esc(S.settings.attachDir || 'Attachments')}" style="width:200px;height:32px;border:1px solid var(--line2);border-radius:8px;padding:0 10px;background:var(--card)"></div></div>` : ''}
    <div class="box about-box"><h2>About</h2>
      <div class="about-in"><img src="icon.png" alt="" width="56" height="56" style="border-radius:14px">
        <div><div class="about-name">PEN DOWN <span class="pill">v${APP_VERSION}</span><span class="pill">${api.platform === 'android' ? 'Android' : 'Windows'}</span></div>
          <div class="about-by">PEN DOWN made by <b>0xSHARON</b></div>
          <div style="color:var(--muted);font-size:12.5px;margin-top:2px">Your notes are plain Markdown files in your vault folder.</div>
          <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-ext="https://github.com/0xSHARON/pendown">GitHub</button><button class="btn sm" data-ext="https://github.com/0xSHARON/pendown/releases">Releases</button><button class="btn sm" data-ext="https://github.com/0xSHARON/pendown/issues">Report a problem</button><button class="btn sm" data-ext="https://github.com/0xSHARON">0xSHARON</button></div>
          <div style="color:var(--muted);font-size:11.5px;margin-top:10px">Open source under the MIT License.</div></div></div></div>
  </div></div>`;
  if (featureOn('git')) renderGitBox();
  const hs = $('#homeSel', m); if (hs) hs.onchange = () => saveSettings({ homepage: hs.value });
  $$('[data-ext]', m).forEach((b) => (b.onclick = () => api.openExternal(b.dataset.ext)));
  $$('[data-set]', m).forEach((b) => (b.onclick = async () => {
    const k = b.dataset.set, inv = b.dataset.invert === '1';
    const shown = b.getAttribute('aria-checked') === 'true';
    if (k === 'treeBoxes') { await saveSettings({ treeStyle: shown ? 'plain' : 'boxes' }); return renderAll(); }
    await saveSettings({ [k]: inv ? shown : !shown });
    renderAll();
  }));
  const ad = $('#attDir', m); if (ad) ad.onchange = () => { const v = cleanName(ad.value).replace(/^\.+/, '') || 'Attachments'; ad.value = v; saveSettings({ attachDir: v }); toast('New files will go in ' + v); };
}

/* ---------- GitHub sync ---------- */
function gitBadge() {
  const g = S.settings.git;
  if (!featureOn('git') || !g || !g.connected) return '';
  const label = S.git.syncing ? 'Syncing with GitHub…' : g.lastError ? 'GitHub sync failed · retry' : 'GitHub · synced ' + (g.last ? ago(g.last) : 'never');
  return `<button data-act="git-sync" title="${esc(g.lastError || 'Sync now')}" style="${g.lastError && !S.git.syncing ? 'color:var(--red)' : ''}">${S.git.syncing ? '⟳' : '↻'} ${esc(label)}</button>`;
}
async function gitSyncNow(silent) {
  if (S.git.syncing) return;
  const cur = S.current && S.notes.get(S.current);
  if (S.dirty && cur) await saveNow(cur.path, cur.content);
  S.git.syncing = true; renderStatus(); if ($('#gitBox')) renderGitBox();
  const r = await api.gitSync();
  S.git.syncing = false;
  S.settings = (await api.getSettings()) || S.settings;
  if (r.ok) {
    await loadVault();
    renderAll();
    const parts = [];
    if (r.committed) parts.push(`${r.committed} change${r.committed > 1 ? 's' : ''} sent`);
    if (r.pulled) parts.push(`${r.pulled} note${r.pulled > 1 ? 's' : ''} updated from GitHub`);
    if (r.conflicts && r.conflicts.length) parts.push(`${r.conflicts.length} note${r.conflicts.length > 1 ? 's' : ''} changed in both places: GitHub's version saved as a copy`);
    if (!silent || parts.length) toast('GitHub: ' + (parts.join(' · ') || 'everything up to date'));
  } else {
    renderStatus(); if ($('#gitBox')) renderGitBox();
    if (!silent) toast(r.message);
  }
}
async function renderGitBox() {
  const box = $('#gitBox'); if (!box) return;
  const st = await api.gitStatus();
  S.git.status = st;
  const g = S.settings.git || {};
  if (!st.installed) {
    box.innerHTML = `<h2>GitHub sync</h2><p style="margin:0 0 10px;line-height:1.55;color:var(--text2)">GitHub sync needs <b>Git for Windows</b>. It is free, and it also handles signing in to GitHub safely. Install it, then come back here.</p>
      <div style="display:flex;gap:8px"><button class="btn primary" data-git="download">Download Git for Windows</button><button class="btn" data-git="recheck">I installed it, check again</button></div>`;
  } else if (!g.connected) {
    box.innerHTML = `<h2>GitHub sync <span style="font-weight:400;color:var(--muted);font-size:12px">${esc(st.version)}</span></h2>
      <ol style="margin:0 0 12px;padding-left:20px;line-height:1.7;color:var(--text2)">
        <li>On GitHub, create a new <b>private</b> repository (for example <code>notes</code>). Leave it empty.</li>
        <li>Copy its address and paste it below. It looks like <code>https://github.com/your-name/notes.git</code></li>
        <li>Press <b>Connect</b>. The first time, a GitHub sign-in window opens. Sign in there.</li>
      </ol>
      <form id="gitForm" style="display:flex;gap:8px;flex-wrap:wrap"><input id="gitUrl" class="txt" style="flex:1;min-width:260px;height:36px;border:1px solid var(--line2);border-radius:9px;padding:0 12px;background:var(--card);outline:0" placeholder="https://github.com/your-name/notes.git" value="${esc(g.url || '')}" spellcheck="false">
      <button class="btn primary" ${S.git.syncing ? 'disabled' : ''}>${S.git.syncing ? 'Connecting…' : 'Connect'}</button><button type="button" class="btn" data-git="newrepo">Create a repository on GitHub</button></form>
      ${g.lastError ? `<div style="color:var(--red);margin-top:8px;font-size:13px">${esc(g.lastError)}</div>` : ''}
      <div style="color:var(--muted);font-size:12px;margin-top:8px;line-height:1.5">If the repository already has notes (for example from another PC), they are downloaded and merged with this vault.</div>`;
  } else {
    box.innerHTML = `<h2>GitHub sync <span style="font-weight:400;color:var(--muted);font-size:12px">${esc(st.branch || 'main')} · ${st.changes} unsynced change${st.changes === 1 ? '' : 's'}</span></h2>
      <div class="mention"><span>Repository<br><span style="color:var(--muted);font-size:12px">${esc(st.remote || g.url)}</span></span><span style="display:flex;gap:6px"><button class="btn sm" data-git="open">Open on GitHub</button><button class="btn sm primary" data-git="sync" ${S.git.syncing ? 'disabled' : ''}>${S.git.syncing ? 'Syncing…' : 'Sync now'}</button></span></div>
      <div class="mention"><span>Last sync<br><span style="color:${g.lastError ? 'var(--red)' : 'var(--muted)'};font-size:12px">${g.lastError ? esc(g.lastError) : g.last ? esc(ago(g.last)) : 'Not yet'}</span></span></div>
      <div class="mention"><span>Sync automatically</span><select id="gitAuto" style="height:32px;border:1px solid var(--line2);border-radius:8px;background:var(--card);padding:0 8px">${[[0, 'Off'], [5, 'Every 5 minutes'], [15, 'Every 15 minutes'], [30, 'Every 30 minutes'], [60, 'Every hour']].map(([v, l]) => `<option value="${v}" ${+(g.auto ?? 15) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="mention"><span>Sync when PEN DOWN opens</span><button class="switch" role="switch" aria-checked="${g.onStart !== false}" data-git="onStart" aria-label="Sync when PEN DOWN opens"></button></div>
      <div class="mention"><span>Sync when PEN DOWN closes</span><button class="switch" role="switch" aria-checked="${g.onClose !== false}" data-git="onClose" aria-label="Sync when PEN DOWN closes"></button></div>
      <div class="phone-hint"><b>📱 Phone app</b> — in PEN DOWN on Android, connect to <code>${esc(((st.remote || g.url || '').match(/github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?$/) || [, st.remote || g.url])[1])}</code> with a GitHub token. Both stay in step through this repository. <a href="#" data-act="go-docs" data-doc-sec="phone">How to set it up</a></div>
      <div class="mention"><span style="color:var(--muted);font-size:12px;line-height:1.5">If a note was changed on two PCs before syncing, your version stays and GitHub's is saved next to it as “Note (from GitHub date)”.</span><button class="btn sm" data-git="disconnect">Stop syncing</button></div>`;
  }
  box.onclick = async (e) => {
    const b = e.target.closest('[data-git]'); if (!b) return;
    const a = b.dataset.git;
    if (a === 'download') api.openExternal('https://git-scm.com/download/win');
    if (a === 'newrepo') api.openExternal('https://github.com/new?name=notes&visibility=private');
    if (a === 'recheck') renderGitBox();
    if (a === 'open') { const u = (st.remote || g.url || '').replace(/\.git$/, '').replace(/^git@github\.com:/, 'https://github.com/'); if (/^https:/.test(u)) api.openExternal(u); }
    if (a === 'sync') gitSyncNow();
    if (a === 'onStart' || a === 'onClose') { const v = b.getAttribute('aria-checked') !== 'true'; S.settings.git = await api.gitOptions({ [a]: v }); renderGitBox(); }
    if (a === 'disconnect') {
      if (!(await confirmBox('Stop syncing with GitHub?', 'Your notes stay on this PC and on GitHub. PEN DOWN just stops sending and fetching changes. You can connect again any time.', 'Stop syncing'))) return;
      await api.gitDisconnect(); S.settings = await api.getSettings(); renderAll();
    }
  };
  const auto = $('#gitAuto', box);
  if (auto) auto.onchange = async () => { S.settings.git = await api.gitOptions({ auto: +auto.value }); };
  const form = $('#gitForm', box);
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const url = $('#gitUrl', box).value.trim();
    if (!url) return;
    S.git.syncing = true; renderGitBox(); toast('Connecting to GitHub… sign in if a window appears.');
    const r = await api.gitConnect(url);
    S.git.syncing = false;
    S.settings = (await api.getSettings()) || S.settings;
    if (r.ok) { await loadVault(); toast('Connected. Your vault is backed up on GitHub.' + (r.pulled ? ` ${r.pulled} notes came down from GitHub.` : '')); renderAll(); }
    else { S.settings.git = { ...(S.settings.git || {}), lastError: r.message }; toast(r.message); renderGitBox(); }
  };
}
// Automatic sync: on start and every few minutes while the app is open.
setInterval(() => {
  const g = S.settings.git;
  if (!featureOn('git') || !g || !g.connected || !g.auto || S.git.syncing || S.dirty) return renderStatus();
  if (!g.last || Date.now() - g.last >= g.auto * 60000) gitSyncNow(true); else renderStatus();
}, 60000);
