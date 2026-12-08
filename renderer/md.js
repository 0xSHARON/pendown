/* PEN DOWN — Markdown rendering with wiki links, tags, tasks, callouts, code runner, live queries */
'use strict';

marked.setOptions({ gfm: true, breaks: false });

// Apply fn to the parts of text that are not code (fences or inline code).
function mapProse(text, fn) {
  return text.split(/(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$))/).map((part, i) => {
    if (i % 2 === 1) return part;
    return part.split(/(`[^`\n]+`)/).map((p, j) => (j % 2 === 1 ? p : fn(p))).join('');
  }).join('');
}

function inlineMarkup(text) {
  // Flashcard lines (Question :: Answer) become small two-sided cards.
  text = text.split('\n').map((line) => {
    if (TASK_RE.test(line) || /^\s*(#|\||>)/.test(line)) return line;
    const c = line.match(CARD_RE);
    return c ? `<div class="fc"><span class="fq">${linkify(esc(c[1]))}</span><span class="fa">${linkify(esc(c[2]))}</span></div>\n` : line;
  }).join('\n');
  return linkify(text);
}
function linkify(text) {
  text = text.replace(/==([^=\n]+)==/g, '<mark>$1</mark>');
  text = text.replace(LINK_RE, (_m, target, head, alias) => {
    const t = target.trim();
    const label = alias ? alias.slice(1).trim() : t + (head || '');
    const exists = !!byName(t) || S.attachments.some((a) => a.path.split('/').pop().toLowerCase() === t.toLowerCase());
    return `<a class="wikilink${exists ? '' : ' missing'}" data-link="${esc(t + (/\.pdf$/i.test(t) && head ? head : ''))}" title="${esc(exists ? 'Open ' + t : 'Create ' + t)}">${esc(label)}</a>`;
  });
  text = text.replace(/(^|\s)#([A-Za-z][\w/-]*)/g, (_m, pre, tag) => `${pre}<a class="tag" data-tag="${esc(tag)}">#${esc(tag)}</a>`);
  return text;
}

const ALLOWED_URL = /^(https?:|mailto:|#)/i;
function sanitize(root) {
  $$('script,iframe,object,embed,link,meta,style,base,form', root).forEach((n) => n.remove());
  $$('*', root).forEach((el) => {
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase();
      if (n.startsWith('on')) el.removeAttribute(a.name);
      const vaultFile = n === 'src' && el.tagName === 'IMG' && typeof fileUrlOf === 'function' && a.value.startsWith(fileUrlOf(''));
      if ((n === 'href' || n === 'src' || n === 'xlink:href') && !ALLOWED_URL.test(a.value) && !(n === 'src' && /^data:image\//i.test(a.value)) && !vaultFile) el.removeAttribute(a.name);
    }
  });
}

function renderMarkdown(note, container) {
  const { body } = splitFrontmatter(note.content);
  const html = marked.parse(mapProse(body, (t) => inlineMarkup(typeof embedMarkup === 'function' ? embedMarkup(t) : t)));
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const root = tpl.content;
  if (typeof fixLocalImages === 'function') fixLocalImages(root, note);
  sanitize(root);
  if (typeof fillEmbeds === 'function') fillEmbeds(root);

  // Tasks: number checkboxes in order so a click can be written back to the right line.
  $$('li', root).forEach((li) => {
    const cb = li.firstElementChild && li.firstElementChild.tagName === 'INPUT' ? li.firstElementChild : (li.firstElementChild && li.firstElementChild.tagName === 'P' && li.firstElementChild.firstElementChild && li.firstElementChild.firstElementChild.tagName === 'INPUT' ? li.firstElementChild.firstElementChild : null);
    if (!cb || cb.type !== 'checkbox') return;
    li.classList.add('task');
    if (cb.checked) li.classList.add('done');
    const span = document.createElement('span');
    let n = cb.nextSibling;
    while (n) { const next = n.nextSibling; if (n.nodeType === 1 && (n.tagName === 'UL' || n.tagName === 'OL')) break; span.appendChild(n); n = next; }
    cb.after(span);
  });
  $$('li.task input[type=checkbox]', root).forEach((cb, i) => { cb.disabled = false; cb.dataset.task = i; });

  // Callouts: > [!tip] Title
  $$('blockquote', root).forEach((bq) => {
    const p = bq.firstElementChild;
    if (!p || p.tagName !== 'P') return;
    const m = p.innerHTML.match(/^\[!(\w+)\]([+-]?)\s*([^\n<]*)(?:\n|<br>)?/);
    if (!m) return;
    const type = m[1].toLowerCase();
    const div = document.createElement('div');
    div.className = 'callout ' + type;
    p.innerHTML = p.innerHTML.slice(m[0].length);
    div.innerHTML = `<div class="ct">${esc(m[3] || type[0].toUpperCase() + type.slice(1))}</div>`;
    while (bq.firstChild) div.appendChild(bq.firstChild);
    bq.replaceWith(div);
  });

  // External links
  $$('a[href]', root).forEach((a) => {
    if (/^https?:/i.test(a.getAttribute('href'))) { a.classList.add('ext'); a.dataset.url = a.getAttribute('href'); a.removeAttribute('href'); }
  });

  // Code blocks: toolbar, runner, live queries, sketches
  let sketchIndex = 0;
  $$('pre > code', root).forEach((code) => {
    const lang = ((code.className.match(/language-([\w+#-]+)/) || [])[1] || '').toLowerCase();
    const pre = code.parentElement;
    if ((lang === 'tasks' || lang === 'query') && featureOn('query')) { pre.replaceWith(queryBlock(lang, code.textContent.trim(), note)); return; }
    if (lang === 'sketch' && featureOn('draw')) { pre.replaceWith(sketchBlock(code.textContent, sketchIndex++)); return; }
    if (typeof vizBlock === 'function') { const v = vizBlock(lang, code.textContent); if (v) { pre.replaceWith(v); return; } }
    const wrap = document.createElement('div');
    wrap.className = 'code-block';
    const canRun = featureOn('run') && ['js', 'javascript'].includes(lang);
    code.innerHTML = highlight(code.textContent, lang);
    wrap.innerHTML = `<div class="code-head"><span class="lang">${esc(lang || 'text')}</span>${canRun ? '<button class="run" data-act="run-code">▶ Run</button>' : ''}<button data-act="copy-code">Copy</button></div>`;
    pre.replaceWith(wrap);
    wrap.appendChild(pre);
  });

  container.innerHTML = '';
  container.appendChild(root);
}

function queryBlock(kind, q, note) {
  const box = document.createElement('div');
  box.className = 'query-box';
  const terms = q.split(/\s+/).filter(Boolean);
  const tagTerms = terms.filter((t) => t.startsWith('#') || t.startsWith('tag:')).map((t) => t.replace(/^tag:/, '').replace(/^#/, '').toLowerCase());
  const folderTerms = terms.filter((t) => t.startsWith('folder:')).map((t) => t.slice(7).toLowerCase());
  const words = terms.filter((t) => !t.startsWith('#') && !t.includes(':')).map((t) => t.toLowerCase());
  const noteMatch = (n) => tagTerms.every((t) => n.tags.some((x) => x.toLowerCase() === t)) && folderTerms.every((f) => n.folder.toLowerCase().startsWith(f));
  if (kind === 'tasks') {
    const showDone = terms.includes('done');
    const list = allTasks().filter((t) => (showDone || !t.done) && noteMatch(t.note) && words.filter((w) => w !== 'done').every((w) => t.text.toLowerCase().includes(w)))
      .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 50);
    box.innerHTML = `<div class="qh">TASKS${q ? ' · ' + esc(q) : ''} · ${list.length}</div>` + (list.length ? '<ul>' + list.map((t) => `<li><input type="checkbox" ${t.done ? 'checked' : ''} data-act="toggle-task-ref" data-path="${esc(t.note.path)}" data-line="${t.line}"><span style="flex:1">${taskLabel(t.text)}${t.due ? ` <span class="pill ${t.due < today() ? 'r' : t.due === today() ? 'o' : ''}">${esc(t.due)}</span>` : ''}</span><a class="wikilink" data-link="${esc(t.note.name)}">${esc(t.note.name)}</a></li>`).join('') + '</ul>' : '<div style="color:var(--muted)">No matching tasks.</div>');
  } else {
    const list = allNotes().filter((n) => n.path !== note.path && noteMatch(n) && words.every((w) => n.content.toLowerCase().includes(w)))
      .sort((a, b) => b.mtime - a.mtime).slice(0, 50);
    box.innerHTML = `<div class="qh">QUERY · ${esc(q || 'all notes')} · ${list.length}</div>` + (list.length ? '<ul>' + list.map((n) => `<li><a class="wikilink" data-link="${esc(n.name)}">${esc(n.name)}</a><span style="color:var(--muted);font-size:12px">${esc(n.folder || 'Vault')} · ${esc(relTime(n.mtime))}</span></li>`).join('') + '</ul>' : '<div style="color:var(--muted)">No matching notes.</div>');
  }
  return box;
}

// Run JavaScript in a throw-away worker (no access to the app or your files), 5 s limit.
function runCode(code, outEl) {
  outEl.innerHTML = 'Running…';
  const src = `const __o=[];const __f=(v)=>{if(typeof v==='string')return v;try{return JSON.stringify(v,null,1)}catch(e){return String(v)}};
const __log=(...a)=>__o.push(a.map(__f).join(' '));self.console={log:__log,info:__log,warn:__log,error:__log,table:__log};
self.onmessage=async()=>{const t0=performance.now();try{const r=await (async()=>{\n${code}\n})();if(r!==undefined)__log('→',r);postMessage({o:__o,ms:performance.now()-t0})}catch(e){postMessage({o:__o,e:String(e),ms:performance.now()-t0})}};`;
  const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
  const w = new Worker(url);
  const kill = setTimeout(() => { w.terminate(); outEl.innerHTML = '<span class="err">Stopped: took longer than 5 seconds.</span>'; }, 5000);
  w.onmessage = (e) => {
    clearTimeout(kill); w.terminate(); URL.revokeObjectURL(url);
    const { o, e: err, ms } = e.data;
    outEl.innerHTML = `<div style="color:#7C7C88">Output · ${ms.toFixed(1)} ms</div>` + o.map((l) => `<div>${esc(l)}</div>`).join('') + (err ? `<div class="err">${esc(err)}</div>` : '') + (!o.length && !err ? '<div>(no output)</div>' : '');
  };
  w.onerror = (e) => { clearTimeout(kill); w.terminate(); outEl.innerHTML = `<span class="err">${esc(e.message)}</span>`; e.preventDefault(); };
  w.postMessage(1);
}

/* Small syntax highlighter for common languages */
const KW = {
  js: 'async await break case catch class const continue default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while yield true false null undefined',
  py: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield self',
  sql: 'select from where and or not insert into values update set delete create table drop alter join left right inner outer on group by order having limit as distinct count sum avg min max null is in like between case when then else end',
  sh: 'if then else fi for do done while case esac function return echo export cd ls git npm npx node python pip sudo cat grep'
};
const LANG_ALIAS = { javascript: 'js', ts: 'js', typescript: 'js', jsx: 'js', tsx: 'js', json: 'js', java: 'js', c: 'js', cpp: 'js', cs: 'js', go: 'js', rust: 'js', python: 'py', bash: 'sh', shell: 'sh', powershell: 'sh', ps1: 'sh', zsh: 'sh', cmd: 'sh' };
function highlight(src, lang) {
  const l = LANG_ALIAS[lang] || lang, kws = KW[l];
  if (!kws) return esc(src);
  const kw = new Set(kws.split(' ').map((w) => (l === 'sql' ? w.toLowerCase() : w)));
  const com = l === 'py' || l === 'sh' ? '#.*$' : l === 'sql' ? '--.*$' : '\\/\\/.*$|\\/\\*[\\s\\S]*?\\*\\/';
  const re = new RegExp('(' + com + ')|("(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`)|(\\b\\d+(?:\\.\\d+)?\\b)|([A-Za-z_$][\\w$]*)', 'gm');
  let out = '', last = 0, m;
  while ((m = re.exec(src))) {
    out += esc(src.slice(last, m.index)); last = re.lastIndex;
    const t = esc(m[0]);
    if (m[1]) out += `<span class="hl-c">${t}</span>`;
    else if (m[2]) out += `<span class="hl-s">${t}</span>`;
    else if (m[3]) out += `<span class="hl-n">${t}</span>`;
    else if (kw.has(l === 'sql' ? m[4].toLowerCase() : m[4])) out += `<span class="hl-k">${t}</span>`;
    else if (src[re.lastIndex] === '(') out += `<span class="hl-f">${t}</span>`;
    else out += t;
  }
  return out + esc(src.slice(last));
}
