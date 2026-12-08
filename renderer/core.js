/* PEN DOWN — core: state, vault index, parsing, helpers */
'use strict';

const api = window.jotter;
const APP_VERSION = '1.1.0';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (s) => { const d = new Date(s + 'T12:00:00'); return WEEKDAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); };
const cleanName = (s) => String(s || '').replace(/[\\/:*?"<>|#^[\]]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Untitled';

function isoWeek(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day + 3);
  const firstThu = new Date(d.getFullYear(), 0, 4);
  const w = 1 + Math.round(((d - firstThu) / 86400000 - 3 + ((firstThu.getDay() + 6) % 7)) / 7);
  return { year: d.getFullYear(), week: w };
}

function ago(ms) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 50) return 'just now';
  if (s < 3600) return Math.round(s / 60) + ' min ago';
  if (s < 86400) return Math.round(s / 3600) + ' h ago';
  return relTime(ms);
}

function relTime(ms) {
  const d = new Date(ms), now = new Date();
  if (ymd(d) === ymd(now)) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const diff = Math.floor((now - d) / 86400000);
  if (ymd(d) === addDays(ymd(now), -1)) return 'Yesterday';
  if (diff < 7) return WEEKDAYS[d.getDay()].slice(0, 3);
  return d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3) + (d.getFullYear() !== now.getFullYear() ? ' ' + d.getFullYear() : '');
}

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

function fuzzy(q, text) {
  q = q.toLowerCase(); text = text.toLowerCase();
  if (!q) return 1;
  const i = text.indexOf(q);
  if (i >= 0) return 1000 - i - text.length * 0.1;
  let ti = 0, score = 0;
  for (const ch of q) { const f = text.indexOf(ch, ti); if (f < 0) return 0; score += f === ti ? 3 : 1; ti = f + 1; }
  return score;
}

/* ---------- Features (Obsidian plugins built in) ---------- */
const FEATURES = [
  // id, area, name, description, inspired by, implemented, default on
  ['journal', 'Life', 'Daily notes & calendar', 'A calendar of your notes, daily notes from a template and weekly notes.', 'Calendar + Periodic Notes', true, true],
  ['tasks', 'Organize', 'Tasks everywhere', 'Every checkbox in every note, gathered by due date. Add a date with 📅 2026-12-12 or due:2026-12-12.', 'Tasks', true, true],
  ['query', 'Organize', 'Live queries', 'Code blocks named tasks or query turn into lists that update themselves.', 'Dataview', true, true],
  ['flash', 'Study', 'Flashcards & spaced repetition', 'Write Question :: Answer on a line, then review due cards on a schedule.', 'Spaced Repetition', true, true],
  ['focus', 'Study', 'Focus timer', 'A 25/5 Pomodoro timer in the status bar that logs sessions to your daily note.', 'Pomodoro Timer', true, true],
  ['run', 'Dev', 'Run code blocks', 'Run JavaScript code blocks and see the output under the block.', 'Execute Code', true, true],
  ['web', 'Dev', 'In-app browser & web clipper', 'Open links beside your notes and save pages or selected text as notes.', 'Surfing', true, true],
  ['capture', 'Organize', 'Quick capture', 'A box on the dashboard that drops a thought, task or link into today’s note.', 'QuickAdd', true, true],
  ['templ', 'Organize', 'Templates', 'Notes in the Templates folder become templates. {{date}}, {{title}} and {{time}} are filled in.', 'Templater', true, true],
  ['typewriter', 'Writing', 'Focus & typewriter mode', 'Hide the side panels and write in a larger, calmer font.', 'Typewriter Scroll', true, true],
  ['wordcount', 'Writing', 'Word count & stats', 'Words, characters and reading time for the open note in the status bar.', 'Better Word Count', true, true],
  ['echo', 'Life', 'On this day', 'The dashboard shows notes written on this date in earlier months and years.', 'Daily Echoes', true, true],
  ['kanban', 'Organize', 'Kanban boards', 'Turn a note into a board of columns and cards you drag around. Still plain Markdown underneath.', 'Kanban', true, true],
  ['draw', 'Dev', 'Sketches & diagrams', 'Draw with pen, shapes, arrows and text right inside a note.', 'Excalidraw', true, true],
  ['pdf', 'Study', 'PDF reader & page links', 'Read PDFs beside a notes panel, and link to exact pages with [[Book.pdf#page=12]].', 'PDF++', true, true],
  ['ai', 'Organize', 'Ask your notes', 'Search your notes with a question. Add your own Claude API key for written answers that cite your notes.', 'Smart Connections', true, true],
  ['icons', 'Organize', 'Icons & colours', 'Give notes, notebooks and tags an icon and colour: 2,000+ icons and all emoji. Right-click a note, notebook or tag to change it.', 'Icon Palette', true, true],
  ['bits', 'Appearance', 'Motion & effects', 'Animations from React Bits, rebuilt for PEN DOWN: animated backgrounds (Aurora, Silk, Galaxy…), Count Up, Blur Text, Spotlight cards, Dock icons, Click Spark and more. Fine-tune on the Themes page.', 'React Bits', true, true],
  ['themes', 'Appearance', 'Themes', 'A Themes page with 28 looks (Retroma, Nord, Dracula, Gruvbox, Catppuccin, Tokyo Night, GitHub, Cyberpunk and more), each with its own fonts, headings and notebook colours, 16 accent colours, bundled fonts, 3D or neubrutalist buttons, CRT effects and automatic day/night switching.', 'Retroma and other Obsidian themes', true, true],
  ['minical', 'Navigation', 'Mini calendar', 'A small month calendar under the notebooks. Click a day for its daily note, a week number for the weekly note, or the month, quarter or year for those notes. Dots show how many notes you edited that day.', 'Calendar + Periodic Notes', true, true],
  ['tree', 'Files', 'File tree', 'Notebooks show like Obsidian’s file explorer: open and close folders to see the notes and files inside, and drag notes into folders.', 'Obsidian file explorer', true, true],
  ['attach', 'Files', 'Attachments & images', 'Paste a screenshot or drag files into a note. They are saved in an Attachments folder and shown right in the note.', 'Attachment Management', true, true],
  ['embed', 'Files', 'Embed notes', 'Show another note inside this one with ![[Note name]], the way Obsidian does.', 'Obsidian embeds', true, true],
  ['cleanup', 'Files', 'Vault clean-up', 'Find files no note uses, broken links, empty notes and notes nothing links to, then tidy them up.', 'Find orphaned files and broken links', true, true],
  ['recent', 'Files', 'Recent files', 'The notes you opened last, at the top of the sidebar.', 'Recent Files', true, true],
  ['filemenu', 'Files', 'Right-click menus', 'Right-click a note, notebook, tag or file: new note here, rename, move, show in Explorer, open with another app, delete.', 'File Manager', true, true],
  ['scratch', 'Sidebar', 'Scratchpad', 'A quick text panel for thoughts you have not sorted yet. Open it from the sidebar or with Ctrl+Shift+J.', 'Scratchpad', true, true],
  ['panels', 'Sidebar', 'Hide sidebars', 'Hide the left side (Ctrl+\\) or the right panel (Ctrl+Shift+\\) for more room. Buttons are in the status bar.', 'Hider', true, true],
  ['rainbow', 'Sidebar', 'Rainbow notebooks', 'Every notebook name gets its own colour automatically, unless you picked one yourself.', 'Rainbow-Colored Sidebar', true, false],
  ['tables', 'Editing', 'Table editing', 'In a table, Tab and Shift+Tab move between cells and line up the columns. Enter adds a row.', 'Advanced Tables', true, true],
  ['nldates', 'Editing', 'Natural-language dates', 'Type @today, @tomorrow, @next friday or @in 3 days and a space, and it becomes a real date.', 'Natural Language Dates', true, true],
  ['emoji', 'Editing', 'Emoji shortcodes', 'Type a colon and a word, like :rocket, to pick an emoji.', 'Emoji Shortcodes', true, true],
  ['pastelink', 'Editing', 'Paste link over text', 'Select some words and paste a web address to turn them into a link.', 'Paste URL into selection', true, true],
  ['lines', 'Editing', 'Move & duplicate lines', 'Alt+↑ / Alt+↓ move lines, Alt+Shift+↓ duplicates them, like a code editor.', 'Code Editor Shortcuts', true, true],
  ['tidy', 'Editing', 'Tidy up a note', 'One command fixes spacing, list bullets, heading gaps and trailing spaces.', 'Linter', true, true],
  ['charts', 'Visualize', 'Charts', 'Bar, line, area, pie and donut charts from a few lines of numbers in a chart block.', 'Charts', true, true],
  ['timeline', 'Visualize', 'Timelines', 'Turn dated lines in a timeline block into a visual timeline.', 'Timeline', true, true],
  ['mindmap', 'Visualize', 'Mind maps', 'See any note as a mind map of its headings and lists, or draw one from a mindmap block.', 'Mindmap NextGen', true, true],
  ['mermaid', 'Visualize', 'Diagrams (Mermaid)', 'Flowcharts, sequence diagrams, Gantt charts and more from text in a mermaid block.', 'Mermaid Tools', true, true],
  ['history', 'Navigation', 'Back & forward', 'Go back to the note or page you were on with Alt+← and forward with Alt+→, or the arrows in the note toolbar.', 'Pane Relief', true, true],
  ['crumbs', 'Navigation', 'Breadcrumbs', 'A clickable trail above each note: notebook › sub-notebook › note › the heading you are on.', 'Breadcrumbs', true, true],
  ['headsearch', 'Navigation', 'Heading search', 'In Ctrl+O, start with # to jump straight to any heading in any note.', 'Quick Switcher++', true, true],
  ['homepage', 'Navigation', 'Start page', 'Choose what opens when PEN DOWN starts: the dashboard, today’s note or the last note you had open.', 'Homepage', true, true],
  ['quickstar', 'Navigation', 'Starred shortcuts', 'Ctrl+1 to Ctrl+9 open your starred notes in order.', 'Grappling Hook', true, true],
  ['canvas', 'Canvas', 'Canvas', 'Infinite boards: cards, notes, images and links joined by arrows, coloured groups, and Present mode that shows each group as a slide. Saved as standard .canvas files.', 'Advanced Canvas', true, true],
  ['clock', 'Status bar', 'Clock', 'The time in the status bar, handy in full screen.', 'Status Bar Clock', true, true],
  ['cursor', 'Status bar', 'Line & column', 'Where your cursor is (line and column) while editing.', 'Cursor Location', true, true],
  ['selwords', 'Status bar', 'Selected words', 'How many words you have selected.', 'Better Word Count', true, true],
  ['readprogress', 'Status bar', 'Reading progress', 'How far you have read and how many minutes are left, while reading a note.', 'Remaining Reading Time', true, true],
  ['session', 'Status bar', 'Session word count', 'Words you have added (or removed) since PEN DOWN opened.', 'Word Counter Session', true, true],
  ['filepath', 'Status bar', 'File path', 'The open note’s path in the status bar. Click to copy the full path.', 'Show Current File Path', true, false],
  ['wordcomplete', 'Autocomplete', 'Word suggestions', 'As you type, suggests words you already use in your notes and the names of your notes (picked names become links). Tab to accept.', 'Various Complements', true, true],
  ['slash', 'Autocomplete', 'Slash commands', 'Type / to insert anything: headings, tasks, tables, callouts, charts, diagrams, sketches, files, templates and more.', 'Slash Commander', true, true],
  ['tagsuggest', 'Autocomplete', 'Tag suggestions', 'Type # and the start of a tag to pick one you already use.', 'Completr', true, true],
  ['git', 'Dev', 'GitHub sync', 'Back up and sync your vault with a private GitHub repository, automatically. Set it up on the Settings page.', 'Git', true, true]
];
const featureOn = (id) => {
  const f = FEATURES.find((x) => x[0] === id);
  if (!f || !f[5]) return false;
  const st = (S.settings.features || {})[id];
  return st === undefined ? f[6] : !!st;
};

/* ---------- State ---------- */
const S = {
  root: '', notes: new Map(), folders: [], attachments: [],
  current: null, view: 'dashboard', filter: { type: 'all' }, mode: 'preview',
  settings: {}, saving: false, calMonth: null, search: '',
  timer: { left: 25 * 60, running: false, phase: 'focus', handle: null },
  git: { syncing: false, status: null }
};

/* ---------- Parsing ---------- */
const FM_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
function splitFrontmatter(text) {
  const m = text.match(FM_RE);
  if (!m) return { fm: {}, body: text, fmRaw: '' };
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) fm[kv[1].toLowerCase()] = kv[2].trim();
  }
  return { fm, body: text.slice(m[0].length), fmRaw: m[0] };
}
function setFrontmatter(text, key, value) {
  const { fm, body } = splitFrontmatter(text);
  if (value === null || value === undefined || value === '') delete fm[key]; else fm[key] = value;
  const keys = Object.keys(fm);
  if (!keys.length) return body;
  return '---\n' + keys.map((k) => k + ': ' + fm[k]).join('\n') + '\n---\n' + body;
}

// Lines outside fenced code blocks, with their line numbers.
function proseLines(text) {
  const out = []; let fence = null;
  text.split(/\r?\n/).forEach((line, i) => {
    const f = line.match(/^\s*(```|~~~)/);
    if (f) { fence = fence ? (line.trim().startsWith(fence) ? null : fence) : f[1]; return; }
    if (!fence) out.push({ line, i });
  });
  return out;
}

const LINK_RE = /\[\[([^\]|#\n]+)(#[^\]|\n]*)?(\|[^\]\n]*)?\]\]/g;
const TAG_RE = /(^|\s)#([A-Za-z][\w/-]*)/g;
const TASK_RE = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\]\s+)(.*)$/;
const DUE_RE = /(?:📅|due:|@due\(?)\s*(\d{4}-\d{2}-\d{2})\)?/;
const CARD_RE = /^\s*(?:[-*]\s+)?(.+?)\s+::\s+(.+?)\s*$/;

function parseNote(path, content, mtime, ctime) {
  const name = path.split('/').pop().replace(/\.md$/i, '');
  const folder = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
  const { fm, body } = splitFrontmatter(content);
  const links = [], tags = new Set(), tasks = [], cards = [], headings = [];
  if (fm.tags) fm.tags.replace(/[[\]]/g, '').split(/[,\s]+/).filter(Boolean).forEach((t) => tags.add(t.replace(/^#/, '')));
  const offset = content.split(/\r?\n/).length - body.split(/\r?\n/).length;
  for (const { line, i } of proseLines(body)) {
    const noCode = line.replace(/`[^`]*`/g, '');
    let m; LINK_RE.lastIndex = 0;
    while ((m = LINK_RE.exec(noCode))) links.push(m[1].trim());
    TAG_RE.lastIndex = 0;
    while ((m = TAG_RE.exec(noCode))) tags.add(m[2]);
    const t = line.match(TASK_RE);
    if (t && t[4].trim()) {
      const due = (t[4].match(DUE_RE) || [])[1] || null;
      tasks.push({ line: i + offset, done: t[2] !== ' ', text: t[4].replace(DUE_RE, '').trim(), raw: t[4], due });
    }
    const c = !t && !/^\s*#/.test(line) && line.match(CARD_RE);
    if (c) cards.push({ q: c[1].trim(), a: c[2].trim(), id: hash(path + '|' + c[1].trim()) });
    const hm = line.match(/^(#{1,6})\s+(.+)$/);
    if (hm) headings.push({ level: hm[1].length, text: hm[2].trim() });
  }
  const plain = body.replace(/```[\s\S]*?```/g, ' ').replace(/[#>*_`[\]()-]/g, ' ');
  const words = (plain.match(/[\p{L}\p{N}’']+/gu) || []).length;
  const snippet = body.replace(/```[\s\S]*?```/g, '').replace(/^#.*$/gm, '').replace(/^---$/gm, '')
    .replace(/^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]*$/gm, '').replace(/^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]*/gm, '☐ ').replace(/^[ \t]*[-*+][ \t]+/gm, '• ').replace(/^[ \t]*\d+[.)][ \t]+/gm, '')
    .replace(/(?:📅|due:|@due\(?)\s*\d{4}-\d{2}-\d{2}\)?/g, '').replace(/\s::\s/g, ' → ').replace(/!?\[\[([^\]|#]+)(?:[^\]]*)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^>\s*\[![^\]]+\]/gm, '').replace(/==/g, '').replace(/[#>*_`[\]~]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);
  return { path, name, folder, content, mtime, ctime: ctime || mtime, fm, links, tags: [...tags], tasks, cards, headings, words, chars: body.length, snippet };
}

function setNote(path, content, mtime, ctime) {
  const prev = S.notes.get(path);
  const n = parseNote(path, content, mtime || Date.now(), ctime || (prev && prev.ctime));
  S.notes.set(path, n);
  return n;
}

// Task text for lists: links shown as their names, repeat rule as a small pill, done-date removed.
function taskLabel(text, plain) {
  let t = String(text).replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/, '');
  const rep = (t.match(/🔁\s*(every \w+)/i) || [])[1];
  t = t.replace(/🔁\s*every \w+/i, '').replace(LINK_RE, (_m, a, _h, al) => (al ? al.slice(1) : a)).trim();
  return plain ? esc(t) : esc(t) + (rep ? ` <span class="pill g">↻ ${esc(rep)}</span>` : '');
}

const allNotes = () => [...S.notes.values()];
const isTemplate = (n) => /^templates(\/|$)/i.test(n.folder);
const realNotes = () => allNotes().filter((n) => !isTemplate(n));
const byName = (title) => {
  const t = String(title).toLowerCase().trim();
  let best = null;
  for (const n of S.notes.values()) {
    if (n.name.toLowerCase() === t) { if (!best || n.path.length < best.path.length) best = n; }
    else if (n.path.toLowerCase().replace(/\.md$/, '') === t) return n;
  }
  return best;
};
const pdfByName = (l) => /\.pdf$/i.test(l) ? S.attachments.find((a) => a.path.toLowerCase() === l.toLowerCase() || a.path.split('/').pop().toLowerCase() === l.split('/').pop().toLowerCase()) : null;
const backlinks = (note) => {
  const t = note.name.toLowerCase();
  return allNotes().filter((n) => n.path !== note.path && n.links.some((l) => l.toLowerCase() === t || l.toLowerCase().endsWith('/' + t)));
};
const allTags = () => {
  const m = new Map();
  for (const n of S.notes.values()) { if (isTemplate(n)) continue; for (const t of n.tags) m.set(t, (m.get(t) || 0) + 1); }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const allTasks = () => {
  const out = [];
  for (const n of S.notes.values()) { if (/^templates(\/|$)/i.test(n.folder)) continue; for (const t of n.tasks) out.push({ ...t, note: n }); }
  return out;
};

/* ---------- Disk ---------- */
async function loadVault() {
  const r = await api.readAll();
  if (typeof DATA !== 'undefined') for (const k of Object.keys(DATA)) delete DATA[k];
  S.root = r.root; S.folders = r.folders.sort((a, b) => a.localeCompare(b)); S.attachments = r.attachments || [];
  const seen = new Set();
  for (const f of r.files) {
    seen.add(f.path);
    const cur = S.notes.get(f.path);
    if (cur && cur.mtime === f.mtime) continue;
    if (cur && f.path === S.current && S.dirty) continue;
    setNote(f.path, f.content, f.mtime, f.ctime);
  }
  for (const p of [...S.notes.keys()]) if (!seen.has(p)) S.notes.delete(p);
  if (typeof loadIcons === 'function') await loadIcons();
  if (S.current && !S.notes.has(S.current)) S.current = null;
}

let saveTimer = null;
function queueSave(path, content) {
  S.dirty = true; S.saving = true; renderStatus();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveNow(path, content), 500);
}
async function saveNow(path, content) {
  clearTimeout(saveTimer);
  try {
    const mtime = await api.write(path, content);
    setNote(path, content, mtime);
    S.dirty = false; S.saving = false;
    bumpActivity();
    renderStatus(); renderList(); renderRight();
  } catch (e) { S.saving = false; toast('Could not save: ' + e.message); renderStatus(); }
}
async function writeNote(path, content) {
  const mtime = await api.write(path, content);
  const parts = path.split('/').slice(0, -1);
  let added = false;
  for (let i = 1; i <= parts.length; i++) { const f = parts.slice(0, i).join('/'); if (!S.folders.includes(f)) { S.folders.push(f); added = true; } }
  if (added) { S.folders.sort((a, b) => a.localeCompare(b)); setTimeout(renderSidebar, 0); }
  const n = setNote(path, content, mtime);
  bumpActivity();
  return n;
}
let actTimer = null;
function bumpActivity() {
  const a = S.settings.activity || (S.settings.activity = {});
  a[today()] = (a[today()] || 0) + 1;
  clearTimeout(actTimer);
  actTimer = setTimeout(() => api.setSettings({ activity: S.settings.activity }), 2000);
}
async function saveSettings(patch) { Object.assign(S.settings, patch); await api.setSettings(patch); }

async function uniquePath(folder, name) {
  const base = (folder ? folder + '/' : '') + cleanName(name);
  let p = base + '.md', i = 2;
  while (S.notes.has(p) || await api.exists(p)) p = base + ' ' + (i++) + '.md';
  return p;
}

/* ---------- Toast & modals ---------- */
let toastTimer = null;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}
function closeModal() { const o = $('#overlay'); o.classList.add('hidden'); o.innerHTML = ''; }
function modal(html, onReady) {
  const o = $('#overlay');
  o.innerHTML = html; o.classList.remove('hidden');
  o.onclick = (e) => { if (e.target === o) closeModal(); };
  if (onReady) onReady(o);
}
function ask(title, value = '', placeholder = '', okLabel = 'OK') {
  return new Promise((resolve) => {
    modal(`<form class="modal"><div class="mh">${esc(title)}</div><div class="mb"><input class="txt" value="${esc(value)}" placeholder="${esc(placeholder)}"></div>
      <div class="mf"><button type="button" class="btn" data-x>Cancel</button><button class="btn primary">${esc(okLabel)}</button></div></form>`, (o) => {
      const f = $('form', o), i = $('input', o);
      i.focus(); i.select();
      f.onsubmit = (e) => { e.preventDefault(); const v = i.value.trim(); closeModal(); resolve(v || null); };
      $('[data-x]', o).onclick = () => { closeModal(); resolve(null); };
      i.onkeydown = (e) => { if (e.key === 'Escape') { closeModal(); resolve(null); } };
    });
  });
}
function confirmBox(title, body, okLabel = 'OK', danger = false) {
  return new Promise((resolve) => {
    modal(`<div class="modal"><div class="mh">${esc(title)}</div><div class="mb" style="color:var(--text2);line-height:1.5">${esc(body)}</div>
      <div class="mf"><button class="btn" data-x>Cancel</button><button class="btn ${danger ? 'dark' : 'primary'}" data-ok>${esc(okLabel)}</button></div></div>`, (o) => {
      $('[data-ok]', o).onclick = () => { closeModal(); resolve(true); };
      $('[data-x]', o).onclick = () => { closeModal(); resolve(false); };
      $('[data-ok]', o).focus();
    });
  });
}
function choose(title, options) {
  return new Promise((resolve) => {
    modal(`<div class="modal"><div class="mh">${esc(title)}</div><div class="mb">${options.map((o, i) => `<button class="btn" style="justify-content:flex-start" data-i="${i}">${esc(o.label)}</button>`).join('')}</div>
      <div class="mf"><button class="btn" data-x>Cancel</button></div></div>`, (o) => {
      $$('[data-i]', o).forEach((b) => (b.onclick = () => { closeModal(); resolve(options[+b.dataset.i].value); }));
      $('[data-x]', o).onclick = () => { closeModal(); resolve(undefined); };
    });
  });
}

/* ---------- Icons ---------- */
const I = {
  note: 'M4 4h12l4 4v12H4z', dash: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  cal: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4', check: 'M4 6l2 2 3-3M4 13l2 2 3-3M12 7h8M12 14h8M12 20h8M4 20h3',
  graph: 'M6 6m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M18 8m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M10 18m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M8 7l8 1M7.5 8.5 9.3 15.6M16.4 10l-4.9 6',
  cards: 'M4 7h12v13H4zM8 4h12v13', puzzle: 'M10 3h4v4a2 2 0 1 0 4 0v0h3v4h-1a2 2 0 1 0 0 4h1v6h-6v-1a2 2 0 1 0-4 0v1H3v-6h1a2 2 0 1 0 0-4H3V7h7z',
  star: 'm12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', today: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M9 15l2 2 4-4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', image: 'M3 4h18v16H3zM8.5 10.5a1.5 1.5 0 1 0 0-.01M21 16l-5-5-9 9',
  more: 'M5 12h.01M12 12h.01M19 12h.01', sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z', folder: 'M3 6h6l2 2h10v11H3z', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  focus: 'M3 8V3h5M21 8V3h-5M3 16v5h5M21 16v5h-5', back: 'M15 18l-6-6 6-6', fwd: 'M9 18l6-6-6-6', reload: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', x: 'M6 6l12 12M18 6 6 18', move: 'M5 12h14M13 6l6 6-6 6'
};
const icon = (name, size) => `<svg class="i" viewBox="0 0 24 24"${size ? ` style="width:${size}px;height:${size}px"` : ''} aria-hidden="true"><path d="${I[name] || name}"/></svg>`;
