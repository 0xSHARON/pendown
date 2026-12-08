/* PEN DOWN for Android — gives the full PEN DOWN app the same functions Windows gives it
   (files, folders, settings, GitHub sync, PDFs, attachments, AI key, links), backed by storage on the phone. */
'use strict';
(() => {
  const Cap = window.Capacitor || null;
  const Plug = (n) => (Cap && Cap.Plugins && Cap.Plugins[n]) || null;
  const SKEY = 'pendown.settings.v2', TKEY = 'pendown.github.token', AKEY = 'pendown.ai.key', FKEY = 'pendown.folders';
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  /* ---------- Secrets (GitHub token, AI key): Android Keystore, via secure storage ---------- */
  const SEC = {
    cache: {},
    plug: () => Plug('SecureStorage'),
    async load() {
      for (const k of [TKEY, AKEY]) {
        const P = this.plug(); let v = null;
        if (P) { try { v = (await P.internalGetItem({ prefixedKey: 'pendown_' + k, sync: false })).data; } catch {} }
        const old = lsGet(k, '');
        if (!v && old) { v = old; await this.set(k, old); }          // move a key saved by an older version
        if (P && old) try { localStorage.removeItem(k); } catch {}   // never leave it in plain storage
        this.cache[k] = v || '';
      }
    },
    get(k) { return this.cache[k] || ''; },
    async set(k, v) {
      this.cache[k] = v || ''; const P = this.plug();
      if (!P) { lsSet(k, v || ''); return; }
      try { if (v) await P.internalSetItem({ prefixedKey: 'pendown_' + k, data: v, sync: false, access: 0 }); else await P.internalRemoveItem({ prefixedKey: 'pendown_' + k, sync: false }); } catch (e) { console.warn('secure storage', e); }
    }
  };

  /* ---------- Storage (IndexedDB) ---------- */
  let db = null;
  const open = () => new Promise((res, rej) => { const r = indexedDB.open('pendown-vault', 1); r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'path' }); r.onsuccess = () => { db = r.result; res(); }; r.onerror = () => rej(r.error); });
  const tx = (m) => db.transaction('files', m).objectStore('files');
  const p = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const CACHE = new Map(); let loaded = null;
  async function ready() {
    if (!loaded) loaded = (async () => { await open(); for (const r of await p(tx('readonly').getAll())) CACHE.set(r.path, r); await migrate(); await SEC.load(); await seed(); })();
    return loaded;
  }
  const store = {
    all: async () => [...CACHE.values()],
    get: async (path) => CACHE.get(path) || null,
    put: async (rec) => { CACHE.set(rec.path, rec); dropUrl(rec.path); await p(tx('readwrite').put(rec)); },
    del: async (path) => { CACHE.delete(path); dropUrl(path); await p(tx('readwrite').delete(path)); }
  };
  const live = (path) => { const r = CACHE.get(path); return r && !r.deleted ? r : null; };
  const clean = (rel) => String(rel || '').replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '').split('/').filter((s) => s && s !== '.' && s !== '..').join('/');
  const hidden = (path) => path.split('/').some((s) => s.startsWith('.'));
  async function putText(path, text, extra = {}) { const old = CACHE.get(path), now = Date.now(); await store.put({ path, text, size: text.length, base: old ? old.base : null, deleted: false, dirty: true, mtime: now, ctime: (old && !old.deleted && old.ctime) || now, ...extra }); changed(); return now; }
  async function putBin(path, buf) { const old = CACHE.get(path), now = Date.now(); await store.put({ path, bin: buf, size: buf.byteLength, base: old ? old.base : null, deleted: false, dirty: true, mtime: now, ctime: now }); changed(); }
  async function remove(path) { const r = CACHE.get(path); if (!r) return; if (r.base) await store.put({ ...r, deleted: true, dirty: true, mtime: Date.now() }); else await store.del(path); changed(); }
  function uniq(dir, name) {
    name = String(name || 'file').replace(/[\\/:*?"<>|]/g, '-').slice(0, 120);
    const dot = name.lastIndexOf('.'), ext = dot > 0 ? name.slice(dot) : '', base = dot > 0 ? name.slice(0, dot) : name;
    let out = (dir ? dir + '/' : '') + name, i = 2; while (live(out)) out = (dir ? dir + '/' : '') + `${base} ${i++}${ext}`; return out;
  }
  // Version 1.0 of the phone app kept notes in another database: bring them and the GitHub connection across once.
  async function migrate() {
    if (lsGet('pendown.migrated', false)) return;
    lsSet('pendown.migrated', true);
    try {
      const old = lsGet('pendown.settings', null);
      if (old && old.sync && old.sync.owner && old.sync.token) {
        await SEC.set(TKEY, old.sync.token);
        settings.git = { ...(settings.git || {}), connected: true, url: `https://github.com/${old.sync.owner}/${old.sync.repo}`, branch: old.sync.branch || '', auto: 15, api: old.sync.api };
        if (old.theme) { settings.theme = old.theme; settings.dark = !!old.dark; settings.themeAuto = old.themeAuto || 'off'; }
        saveS();
      }
      const dbs = indexedDB.databases ? await indexedDB.databases() : [{ name: 'pendown' }];
      if (!dbs.some((d) => d.name === 'pendown')) return;
      const odb = await new Promise((res, rej) => { const r = indexedDB.open('pendown', 1); r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'path' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const rows = await p(odb.transaction('files', 'readonly').objectStore('files').getAll()); odb.close();
      for (const r of rows) if (!CACHE.has(r.path)) await store.put({ path: r.path, text: r.content || '', size: (r.content || '').length, base: r.base || null, deleted: !!r.deleted, dirty: !!r.dirty || !r.base, mtime: r.mtime || Date.now(), ctime: r.mtime || Date.now() });
      if (rows.length) lsSet('pendown.seeded', true);
    } catch (e) { console.warn('migrate', e); }
  }
  async function seed() {
    if (CACHE.size || lsGet('pendown.seeded', false)) return;
    for (const [path, text] of Object.entries(window.PD_SEED || {})) await putText(path, text);
    lsSet('pendown.seeded', true);
  }

  /* ---------- Blob URLs for images, PDFs and other files ---------- */
  const URLS = new Map();
  function dropUrl(path) { const u = URLS.get(path); if (u) { URL.revokeObjectURL(u); URLS.delete(path); } }
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp', avif: 'image/avif', pdf: 'application/pdf', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };
  function urlOf(path) {
    path = clean(path); if (!path) return 'blob:';
    if (URLS.has(path)) return URLS.get(path);
    const r = live(path); if (!r) return '';
    const type = MIME[(path.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
    const u = URL.createObjectURL(new Blob([r.bin !== undefined ? r.bin : r.text || ''], { type })); URLS.set(path, u); return u;
  }
  window.PD_fileUrl = urlOf;
  window.PD_fileBytes = (path) => { const r = live(clean(path)); return r ? (r.bin !== undefined ? r.bin : new TextEncoder().encode(r.text || '').buffer) : null; };

  /* ---------- Picking files from the phone ---------- */
  function pickFiles(accept) {
    return new Promise((res) => {
      const i = document.createElement('input'); i.type = 'file'; i.multiple = true; if (accept) i.accept = accept;
      i.style.display = 'none'; document.body.appendChild(i);
      let done = false; const finish = (files) => { if (done) return; done = true; i.remove(); res(files); };
      i.onchange = () => finish([...i.files]);
      addEventListener('focus', () => setTimeout(() => finish(i.files ? [...i.files] : []), 1200), { once: true });
      i.click();
    });
  }
  async function importInto(dir, accept) { const out = []; for (const f of await pickFiles(accept)) { const path = uniq(clean(dir || 'Attachments'), f.name); await putBin(path, await f.arrayBuffer()); out.push(path); } return out; }

  /* ---------- Settings ---------- */
  let settings = lsGet(SKEY, null);
  if (!settings) settings = { hideList: true, theme: 'pendown', themeAuto: 'system', dark: matchMedia('(prefers-color-scheme: dark)').matches, homepage: 'dashboard' };
  const saveS = () => lsSet(SKEY, settings);

  /* ---------- GitHub sync ---------- */
  const syncState = { busy: null, onChange: null };
  function cfg() { const g = settings.git || {}, r = parseRepoUrl(g.url), token = SEC.get(TKEY); return g.connected && r && token ? { ...r, token, branch: g.branch || '', api: g.api } : null; }
  const dirtyCount = () => [...CACHE.values()].filter((r) => syncedPath(r.path) && (r.deleted || !r.base || r.dirty)).length;
  let autoTimer = 0;
  function changed() {
    if (!cfg() || settings.git.phoneAuto === false) return;
    clearTimeout(autoTimer); autoTimer = setTimeout(() => window.gitSyncNow ? window.gitSyncNow(true) : api.gitSync(), 25000);
  }
  async function doSync() {
    if (syncState.busy) return syncState.busy;
    const c = cfg(); if (!c) return { ok: false, message: 'This phone is not connected to GitHub yet.' };
    if (navigator.onLine === false) return { ok: false, message: 'You are offline. PEN DOWN will sync when you are back online.' };
    syncState.busy = (async () => {
      try {
        const r = await pdSyncVault(c, store, (s) => { if (typeof window.PD_syncStep === 'function') window.PD_syncStep(s); });
        settings.git = { ...settings.git, branch: r.branch, last: Date.now(), lastError: '' }; saveS();
        return { ok: true, committed: r.pushed, pulled: r.pulled, conflicts: r.conflicts };
      } catch (e) { settings.git = { ...settings.git, lastError: e.message }; saveS(); return { ok: false, message: e.message }; }
      finally { syncState.busy = null; if (typeof window.PD_syncStep === 'function') window.PD_syncStep(''); }
    })();
    return syncState.busy;
  }
  async function askToken(repoName) {
    const msg = `To sync with ${repoName}, PEN DOWN needs a GitHub fine-grained token. On github.com go to Settings → Developer settings → Fine-grained tokens → Generate new token. Repository access: Only select repositories → ${repoName}. Permissions → Repository permissions → Contents: Read and write. Generate it, copy it, then paste it on the next screen.`;
    if (typeof confirmBox === 'function') { if (!(await confirmBox('Connect this phone to GitHub', msg, 'I have a token'))) return null; }
    return typeof ask === 'function' ? ask('Paste your GitHub token', '', 'github_pat_…', 'Connect') : prompt('GitHub token');
  }

  /* ---------- Opening links ---------- */
  function openExternal(url) { const B = Plug('Browser'); if (B) B.open({ url }); else window.open(url, '_blank', 'noopener'); }

  const api = {
    platform: 'android',
    info: async () => ({ path: 'This phone (synced with GitHub)' }),
    readAll: async () => {
      await ready();
      const files = [], attachments = [], folders = new Set(lsGet(FKEY, []));
      for (const r of CACHE.values()) {
        if (r.deleted || hidden(r.path)) continue;
        const parts = r.path.split('/'); for (let i = 1; i < parts.length; i++) folders.add(parts.slice(0, i).join('/'));
        if (/\.md$/i.test(r.path)) files.push({ path: r.path, mtime: r.mtime, ctime: r.ctime || r.mtime, content: r.text || '' });
        else attachments.push({ path: r.path, size: r.size || 0, mtime: r.mtime });
      }
      return { root: 'phone', files, folders: [...folders].sort(), attachments };
    },
    write: async (rel, content) => { await ready(); rel = clean(rel); const old = live(rel); if (old && old.text === content) return old.mtime; return putText(rel, String(content)); },
    exists: async (rel) => { await ready(); rel = clean(rel); return !!live(rel) || lsGet(FKEY, []).includes(rel) || [...CACHE.values()].some((r) => !r.deleted && r.path.startsWith(rel + '/')); },
    rename: async (from, to) => {
      await ready(); from = clean(from); to = clean(to); const r = live(from);
      if (!r) throw new Error('Not found'); if (live(to)) throw new Error('A note with that name already exists');
      const now = Date.now(); await store.put({ ...r, path: to, base: null, deleted: false, dirty: true, mtime: now }); await remove(from); return true;
    },
    trash: async (rel) => { await ready(); rel = clean(rel); if (live(rel)) await remove(rel); else for (const r of [...CACHE.values()]) if (r.path.startsWith(rel + '/')) await remove(r.path); const f = lsGet(FKEY, []).filter((x) => x !== rel && !x.startsWith(rel + '/')); lsSet(FKEY, f); return true; },
    mkdir: async (rel) => { rel = clean(rel); const f = new Set(lsGet(FKEY, [])); f.add(rel); lsSet(FKEY, [...f]); return true; },
    renameFolder: async (a, b) => {
      await ready(); a = clean(a); b = clean(b);
      if ([...CACHE.values()].some((r) => !r.deleted && r.path.startsWith(b + '/'))) throw new Error('A notebook with that name already exists');
      for (const r of [...CACHE.values()]) if (!r.deleted && (r.path.startsWith(a + '/'))) { const np = b + r.path.slice(a.length); await store.put({ ...r, path: np, base: null, dirty: true, mtime: Date.now() }); await remove(r.path); }
      lsSet(FKEY, lsGet(FKEY, []).map((x) => (x === a || x.startsWith(a + '/') ? b + x.slice(a.length) : x))); return true;
    },
    chooseVault: async () => { if (typeof toast === 'function') toast('On your phone, the vault lives inside PEN DOWN and syncs with GitHub.'); return null; },
    revealVault: async () => { if (typeof toast === 'function') toast('On your phone, the vault lives inside PEN DOWN.'); },
    getSettings: async () => settings,
    setSettings: async (patch) => { settings = { ...settings, ...patch }; saveS(); return settings; },
    openExternal: async (url) => { if (/^https?:/i.test(url)) openExternal(url); },
    notify: async (title, body) => {
      if (window.PD_alertShown) { window.PD_alertShown = false; return; } // Android already showed this alert while the app was asleep
      try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch {}
      const N = Plug('LocalNotifications');
      if (N) {
        try {
          let perm = await N.checkPermissions(); if (perm.display !== 'granted') perm = await N.requestPermissions();
          if (perm.display === 'granted') { await N.schedule({ notifications: [{ id: Date.now() % 2147483647, title, body: body || '', smallIcon: 'ic_stat_pendown', iconColor: '#4F46E5' }] }); return; }
        } catch (e) { console.warn('notify', e); }
      }
      if (typeof toast === 'function') toast(title + (body ? ' — ' + body : ''));
    },
    gitStatus: async () => { await ready(); const g = settings.git || {}; return { installed: true, version: 'GitHub', repo: !!cfg(), remote: g.connected ? g.url : '', branch: g.branch || 'main', changes: dirtyCount() }; },
    gitConnect: async (url) => {
      const r = parseRepoUrl(url); if (!r) return { ok: false, message: 'Paste the repository address, like https://github.com/you/notes' };
      const token = await askToken(r.owner + '/' + r.repo); if (!token) return { ok: false, message: 'Connecting needs a GitHub token.' };
      try {
        const info = await new PDGitHub({ ...r, token: token.trim(), api: (settings.git || {}).api }).check();
        await SEC.set(TKEY, token.trim());
        settings.git = { ...(settings.git || {}), connected: true, url: `https://github.com/${r.owner}/${r.repo}`, branch: info.branch, lastError: '', auto: (settings.git || {}).auto ?? 15 }; saveS();
        const s = await doSync(); if (!s.ok) return s;
        if (!info.private && typeof toast === 'function') toast('Heads up: this repository is public, so anyone can read these notes.');
        return { ok: true, ...s };
      } catch (e) { return { ok: false, message: e.message }; }
    },
    gitSync: () => doSync(),
    gitDisconnect: async () => { settings.git = { ...(settings.git || {}), connected: false }; saveS(); await SEC.set(TKEY, ''); return true; },
    gitOptions: async (patch) => { settings.git = { ...(settings.git || {}), ...patch }; saveS(); return settings.git; },
    readBytes: async (rel) => { await ready(); const b = window.PD_fileBytes(rel); return b ? new Uint8Array(b.slice(0)) : null; },
    readFile: async (rel) => { await ready(); const r = live(clean(rel)); if (!r) return null; return r.text !== undefined ? r.text : new TextDecoder().decode(r.bin); },
    fileUrl: async (rel) => { await ready(); return urlOf(rel); },
    importPdf: async () => { await ready(); return importInto('PDFs', 'application/pdf,.pdf'); },
    importFiles: async (dir) => { await ready(); return importInto(dir); },
    saveFile: async (dir, name, bytes) => { await ready(); const path = uniq(clean(dir || 'Attachments'), name); const buf = bytes instanceof ArrayBuffer ? bytes : new Uint8Array(bytes).buffer; await putBin(path, buf); return { path, size: buf.byteLength, mtime: Date.now() }; },
    openFile: async (rel) => {
      rel = clean(rel);
      if (/\.pdf$/i.test(rel) && typeof openPdf === 'function') return openPdf(rel, 1);
      if (/\.canvas$/i.test(rel) && typeof openCanvas === 'function') return openCanvas(rel);
      if (typeof PD_showFile === 'function') return PD_showFile(rel);
    },
    revealFile: async (rel) => { if (typeof toast === 'function') toast(clean(rel)); },
    aiHasKey: async () => { await ready(); return !!SEC.get(AKEY); },
    aiSetKey: async (k) => { await ready(); await SEC.set(AKEY, String(k || '').trim()); return true; },
    aiAsk: async (question, passages, model) => {
      await ready(); const key = SEC.get(AKEY); if (!key) return { ok: false, message: 'No API key saved.' };
      const context = passages.map((x, i) => `[${i + 1}] From note "${x.note}":\n${x.text}`).join('\n\n');
      try {
        const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: model || 'claude-sonnet-5-5', max_tokens: 1024, system: "You answer questions using only the user's own notes, given as numbered excerpts. Be concise. When you use an excerpt, name its note as [[Note name]]. If the notes do not contain the answer, say so plainly and suggest what to write down.", messages: [{ role: 'user', content: `My notes:\n\n${context}\n\nQuestion: ${question}` }] }) });
        const j = await r.json();
        if (!r.ok) return { ok: false, message: (j.error && j.error.message) || 'Request failed (' + r.status + ')' };
        return { ok: true, text: (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n') };
      } catch (e) { return { ok: false, message: 'Could not reach the Claude API: ' + e.message }; }
    },
    onOpenUrl: () => {},
    onFocus: (fn) => { const A = Plug('App'); if (A) A.addListener('resume', fn); addEventListener('focus', fn); }
  };
  window.jotter = api;
  window.PD_store = store;
})();
