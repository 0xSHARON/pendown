/* PEN DOWN — autocomplete: words from your vault, / commands, #tags */
'use strict';

let AC = { el: null, items: [], i: 0, start: 0, kind: '' };

// Word list built from your own notes (words of 4+ letters, most used first).
let WORDS = { at: 0, size: -1, list: [] };
function vaultWords() {
  if (Date.now() - WORDS.at < 30000 && WORDS.size === S.notes.size) return WORDS.list;
  const freq = new Map();
  for (const n of S.notes.values()) {
    const body = splitFrontmatter(n.content).body.replace(/```[\s\S]*?```/g, ' ').replace(/\[\[[^\]]*\]\]/g, ' ').replace(/https?:\/\/\S+/g, ' ');
    for (const w of body.match(/[\p{L}][\p{L}\p{N}’'-]{3,}/gu) || []) freq.set(w, (freq.get(w) || 0) + 1);
  }
  WORDS = { at: Date.now(), size: S.notes.size, list: [...freq.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]) };
  return WORDS.list;
}

const SLASH = [
  ['Heading 1', 'h1', 'Big section title'], ['Heading 2', 'h2', 'Medium section title'], ['Heading 3', 'h3', 'Small section title'],
  ['Task', 'task', 'A checkbox'], ['Bullet list', 'bullet', ''], ['Numbered list', 'numbered', ''], ['Quote', 'quote', ''],
  ['Callout', 'callout', 'Tip, warning or note box'], ['Code block', 'code', 'Runnable JavaScript'], ['Table', 'table', ''],
  ['Divider', 'divider', 'A line across the page'], ['Link to a note', 'wiki', '[[ ]]'], ['Web link', 'url', ''],
  ['Today’s date', 'date', ''], ['Time now', 'time', ''], ['Flashcard', 'card', 'Question :: Answer'], ['Task list query', 'tasksq', 'Live list of open tasks'],
  ['Chart', 'chart', 'Bar, line or pie chart', 'charts'], ['Timeline', 'timeline', '', 'timeline'], ['Diagram', 'mermaid', 'Flowchart and more', 'mermaid'],
  ['Mind map', 'mindmapblock', 'From a list', 'mindmap'], ['Sketch', 'sketch', 'Draw inside the note', 'draw'],
  ['Image or file', 'attach', 'Attach from this PC', 'attach'], ['Embed a note', 'embed', '![[Note]]', 'embed'], ['Insert a template', 'template', '', 'templ']
];

function acShow(ed, items, start, kind) {
  if (!items.length) return acHide();
  AC.items = items; AC.i = 0; AC.start = start; AC.kind = kind;
  if (!AC.el) { AC.el = document.createElement('div'); AC.el.className = 'suggest'; document.body.appendChild(AC.el); }
  const { x, y } = caretXY(ed);
  AC.el.style.left = Math.min(x, innerWidth - 280) + 'px';
  AC.el.style.top = Math.min(y, innerHeight - 300) + 'px';
  acDraw(ed);
}
function acDraw(ed) {
  AC.el.innerHTML = (AC.kind === 'slash' ? '<div class="ac-h">Insert</div>' : '') + AC.items.map((it, i) => `<button class="${i === AC.i ? 'sel' : ''}" data-i="${i}">${it.ic ? `<span class="ac-ic">${it.ic}</span>` : ''}${esc(it.label)}${it.hint ? `<span class="ac-hint">${esc(it.hint)}</span>` : ''}</button>`).join('') + '<div class="ac-f">Tab or Enter to use · Esc to close</div>';
  $$('button', AC.el).forEach((b) => (b.onmousedown = (e) => { e.preventDefault(); AC.i = +b.dataset.i; acPick(ed); }));
  const s = $('button.sel', AC.el); if (s) s.scrollIntoView({ block: 'nearest' });
}
function acHide() { if (AC.el) { AC.el.remove(); AC.el = null; } AC.items = []; }
function acPick(ed) {
  const it = AC.items[AC.i]; if (!it) return acHide();
  const end = ed.selectionStart;
  acHide();
  if (AC.kind === 'slash') {
    ed.setRangeText('', AC.start, end, 'end');
    runSlash(it.value, ed);
    return;
  }
  ed.setRangeText(it.insert, AC.start, end, 'end');
  ed.oninput();
}
function runSlash(kind, ed) {
  const s = ed.selectionStart, line0 = ed.value.lastIndexOf('\n', s - 1) + 1;
  const prefix = (p) => { ed.setRangeText(p, line0, line0, 'end'); ed.oninput(); };
  const ins = (t) => { ed.setRangeText(t, s, s, 'end'); ed.oninput(); };
  if (kind === 'h3') return prefix('### ');
  if (kind === 'numbered') return prefix('1. ');
  if (kind === 'divider') return ins((s === line0 ? '' : '\n') + '---\n');
  if (kind === 'time') return ins(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  if (kind === 'mindmapblock') return ins('\n```mindmap\nMain idea\n- Branch one\n  - Detail\n- Branch two\n```\n');
  if (kind === 'attach') return actions['attach-file']();
  if (kind === 'embed') { ins('![['); ed.dispatchEvent(new Event('input')); return; }
  if (kind === 'template') return insertTemplate(ed);
  applyFormat(kind);
}
async function insertTemplate(ed) {
  const tpls = allNotes().filter((n) => /^templates(\/|$)/i.test(n.folder));
  if (!tpls.length) return toast('Add notes to a “Templates” folder to use them as templates.');
  const pick = await choose('Insert a template', tpls.map((t) => ({ label: t.name, value: t.path })));
  if (!pick) return;
  const cur = S.notes.get(S.current);
  const text = fillTemplate(splitFrontmatter(S.notes.get(pick).content).body, cur ? cur.name : 'Untitled');
  ed.focus(); ed.setRangeText(text, ed.selectionStart, ed.selectionEnd, 'end'); ed.oninput();
}

function completeInput(ed) {
  if (sug.el || (typeof emo !== 'undefined' && emo.el)) return acHide();
  const s = ed.selectionStart;
  if (s !== ed.selectionEnd) return acHide();
  const before = ed.value.slice(Math.max(0, s - 60), s);
  const inFence = (ed.value.slice(0, s).match(/^```/gm) || []).length % 2 === 1;
  if (inFence) return acHide();
  // / commands at the start of a line or after a space
  let m = before.match(/(^|\s)\/([a-z ]{0,20})$/i);
  if (m && featureOn('slash') && !/\/\/$/.test(before)) {
    const q = m[2].toLowerCase().trim();
    const items = SLASH.filter((x) => !x[3] || featureOn(x[3])).map(([label, value, hint]) => ({ label, value, hint, s: q ? fuzzy(q, label) : 1 })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 12);
    return acShow(ed, items, s - m[2].length - 1, 'slash');
  }
  // #tags
  m = before.match(/(^|\s)#([A-Za-z][\w/-]*)$/);
  if (m && featureOn('tagsuggest')) {
    const q = m[2].toLowerCase();
    const items = allTags().map(([t, c]) => ({ t, c })).filter((x) => x.t.toLowerCase().startsWith(q) && x.t.toLowerCase() !== q).slice(0, 8).map((x) => ({ label: '#' + x.t, hint: x.c + ' note' + (x.c > 1 ? 's' : ''), insert: '#' + x.t + ' ' }));
    return acShow(ed, items, s - m[2].length - 1, 'tag');
  }
  // Words and note names from your vault
  m = before.match(/(^|[^\p{L}\p{N}#@:\[\/])([\p{L}][\p{L}\p{N}’'-]{2,})$/u);
  if (m && featureOn('wordcomplete')) {
    const q = m[2], ql = q.toLowerCase();
    const titles = realNotes().filter((n) => n.name.toLowerCase().startsWith(ql) && n.name.length > q.length && n.path !== S.current).slice(0, 3)
      .map((n) => ({ label: n.name, hint: 'link', ic: icon('link', 13), insert: '[[' + n.name + ']]' }));
    const words = vaultWords().filter((w) => w.length > q.length && w.toLowerCase().startsWith(ql)).slice(0, 6)
      .map((w) => { const out = q[0] === q[0].toUpperCase() && w[0] === w[0].toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w; return { label: out, insert: out }; });
    const seen = new Set();
    const items = [...words, ...titles].filter((x) => (seen.has(x.label) ? false : seen.add(x.label)));
    return acShow(ed, items, s - q.length, 'word');
  }
  acHide();
}
function completeKey(e, ed) {
  if (!AC.el) return false;
  if (e.key === 'ArrowDown') { AC.i = (AC.i + 1) % AC.items.length; acDraw(ed); }
  else if (e.key === 'ArrowUp') { AC.i = (AC.i - 1 + AC.items.length) % AC.items.length; acDraw(ed); }
  else if (e.key === 'Tab' || (e.key === 'Enter' && AC.kind !== 'word')) acPick(ed);
  else if (e.key === 'Enter' && AC.kind === 'word') { acHide(); return false; } // Enter keeps a new line for plain words
  else if (e.key === 'Escape') acHide();
  else return false;
  e.preventDefault(); return true;
}
function completeHook(ed) {
  ed.addEventListener('input', () => setTimeout(() => completeInput(ed), 0));
  ed.addEventListener('blur', () => setTimeout(acHide, 150));
  ed.addEventListener('keyup', (e) => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) acHide(); });
}
