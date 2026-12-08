// PEN DOWN — main process
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;

const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');

function defaultVault() {
  // Packaged:  <folder>\PEN DOWN-win32-x64\PEN DOWN.exe  ->  <folder>\Vault
  // From source: <folder>\source\main.js            ->  <folder>\Vault
  // Portable .exe: it runs from a temporary folder, so keep the vault next to the .exe you downloaded
  if (process.env.PORTABLE_EXECUTABLE_DIR) return path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'PEN DOWN Vault');
  const base = app.isPackaged ? path.dirname(process.execPath) : __dirname;
  return path.resolve(base, '..', 'Vault');
}

function loadSettings() {
  try { return JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')); } catch { return {}; }
}
function saveSettings(s) {
  fs.mkdirSync(path.dirname(SETTINGS_FILE()), { recursive: true });
  fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(s, null, 2));
}

// The app used to be called Jotter: bring its settings (vault, GitHub, API key, icons) across once.
try {
  const appData = app.getPath('appData'), oldS = path.join(appData, 'Jotter', 'settings.json');
  if (!fs.existsSync(SETTINGS_FILE()) && fs.existsSync(oldS)) { fs.mkdirSync(path.dirname(SETTINGS_FILE()), { recursive: true }); fs.copyFileSync(oldS, SETTINGS_FILE()); }
} catch { /* first run */ }
if (process.platform === 'win32') app.setAppUserModelId('PEN DOWN');

let settings = {};
let win = null;

function vaultRoot() { return settings.vault || defaultVault(); }

// Resolve a vault-relative path and refuse anything outside the vault.
function safe(rel) {
  const root = path.resolve(vaultRoot());
  const full = path.resolve(root, String(rel || '').replace(/^[\\/]+/, ''));
  if (full !== root && !full.startsWith(root + path.sep)) throw new Error('Path is outside the vault');
  return full;
}
const toRel = (full) => path.relative(path.resolve(vaultRoot()), full).split(path.sep).join('/');

async function walk(dir, out, folders, files) {
  let entries = [];
  try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { folders.push(toRel(full)); await walk(full, out, folders, files); }
    else if (e.isFile() && files && !e.name.toLowerCase().endsWith('.md')) { const st = await fsp.stat(full); files.push({ path: toRel(full), size: st.size, mtime: st.mtimeMs }); }
    else if (e.isFile() && e.name.toLowerCase().endsWith('.md')) {
      const st = await fsp.stat(full);
      const content = await fsp.readFile(full, 'utf8');
      out.push({ path: toRel(full), mtime: st.mtimeMs, ctime: st.birthtimeMs || st.ctimeMs, content });
    }
  }
}

function seedVault(root) {
  if (fs.existsSync(root) && fs.readdirSync(root).length) return;
  const seedDir = path.join(__dirname, 'seed');
  const copy = (src, dst) => {
    for (const e of fs.readdirSync(src, { withFileTypes: true })) {
      const s = path.join(src, e.name), d = path.join(dst, e.name);
      if (e.isDirectory()) { fs.mkdirSync(d, { recursive: true }); copy(s, d); }
      else if (e.name.endsWith('.md')) {
        // {{today}}, {{today+3}}, {{today-1}} become real dates so sample tasks are current.
        const txt = fs.readFileSync(s, 'utf8').replace(/\{\{today([+-]\d+)?\}\}/g, (_m, off) => {
          const dt = new Date(); dt.setDate(dt.getDate() + (off ? parseInt(off, 10) : 0));
          return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
        });
        fs.writeFileSync(d, txt);
      } else fs.copyFileSync(s, d);
    }
  };
  fs.mkdirSync(root, { recursive: true });
  if (fs.existsSync(seedDir)) copy(seedDir, root);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 900, minHeight: 600,
    title: 'PEN DOWN', backgroundColor: '#F6F6F3', autoHideMenuBar: true,
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: true, spellcheck: true, plugins: true
    }
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Pages opened from the app (window.open / target=_blank) go to the in-app browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) win.webContents.send('open-url', url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:')) { e.preventDefault(); if (/^https?:/i.test(url)) win.webContents.send('open-url', url); }
  });
  // Lock down the in-app browser <webview>.
  win.webContents.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload;
    prefs.nodeIntegration = false; prefs.contextIsolation = true; prefs.sandbox = true; prefs.plugins = true;
    const src = params.src || 'https:';
    const okPdf = /^file:/i.test(src) && /\.pdf(#.*)?$/i.test(decodeURI(src)) && (() => { try { const p = require('url').fileURLToPath(src.split('#')[0]); return path.resolve(p).startsWith(path.resolve(vaultRoot()) + path.sep); } catch { return false; } })();
    if (!/^https?:/i.test(src) && !okPdf) e.preventDefault();
  });
  win.on('focus', () => win.webContents.send('window-focus'));
}

app.on('web-contents-created', (_e, contents) => {
  if (contents.getType() === 'webview') {
    contents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) contents.loadURL(url); return { action: 'deny' }; });
  }
});


ipcMain.handle('file:read', async (_e, rel) => { try { return await fsp.readFile(safe(rel), 'utf8'); } catch { return null; } });
ipcMain.handle('file:bytes', async (_e, rel) => { try { return new Uint8Array(await fsp.readFile(safe(rel))); } catch { return null; } });
ipcMain.handle('file:url', (_e, rel) => require('url').pathToFileURL(safe(rel)).href);
ipcMain.handle('file:importPdf', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Add PDFs to your vault', properties: ['openFile', 'multiSelections'], filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled) return [];
  const dir = safe('PDFs'); await fsp.mkdir(dir, { recursive: true });
  const added = [];
  for (const src of r.filePaths) {
    let name = path.basename(src), dst = path.join(dir, name), i = 2;
    while (fs.existsSync(dst)) dst = path.join(dir, name.replace(/\.pdf$/i, '') + ' ' + (i++) + '.pdf');
    await fsp.copyFile(src, dst); added.push(toRel(dst));
  }
  return added;
});

/* ---------- Ask your notes: optional Claude API key, stored encrypted with Windows DPAPI ---------- */
const { safeStorage } = require('electron');
function getKey() {
  if (!settings.aiKey) return null;
  try { return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(Buffer.from(settings.aiKey, 'base64')) : null; } catch { return null; }
}
ipcMain.handle('ai:hasKey', () => !!getKey());
ipcMain.handle('ai:setKey', (_e, key) => {
  key = String(key || '').trim();
  if (!key) { delete settings.aiKey; saveSettings(settings); return true; }
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows could not protect the key on this PC.');
  settings.aiKey = safeStorage.encryptString(key).toString('base64'); saveSettings(settings); return true;
});
ipcMain.handle('ai:ask', async (_e, question, passages, model) => {
  const key = getKey();
  if (!key) return { ok: false, message: 'No API key saved.' };
  const context = passages.map((p, i) => `[${i + 1}] From note "${p.note}":\n${p.text}`).join('\n\n');
  const body = {
    model: model || 'claude-sonnet-5-5', max_tokens: 1024,
    system: 'You answer questions using only the user\'s own notes, given as numbered excerpts. Be concise. When you use an excerpt, name its note as [[Note name]]. If the notes do not contain the answer, say so plainly and suggest what to write down.',
    messages: [{ role: 'user', content: `My notes:\n\n${context}\n\nQuestion: ${question}` }]
  };
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) return { ok: false, message: (j.error && j.error.message) || ('Request failed (' + r.status + ')') };
    return { ok: true, text: (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n') };
  } catch (e) { return { ok: false, message: 'Could not reach the Claude API: ' + e.message }; }
});


// Attachments: save pasted/dropped files into the vault with a unique name.
ipcMain.handle('file:save', async (_e, dirRel, name, bytes) => {
  const dir = safe(dirRel || 'Attachments'); await fsp.mkdir(dir, { recursive: true });
  name = String(name || 'file').replace(/[\\/:*?"<>|]/g, '-').slice(0, 120);
  const ext = path.extname(name), base = name.slice(0, name.length - ext.length) || 'file';
  let dst = path.join(dir, name), i = 2;
  while (fs.existsSync(dst)) dst = path.join(dir, `${base} ${i++}${ext}`);
  await fsp.writeFile(dst, Buffer.from(bytes));
  const st = await fsp.stat(dst);
  return { path: toRel(dst), size: st.size, mtime: st.mtimeMs };
});
ipcMain.handle('file:importAny', async (_e, dirRel) => {
  const r = await dialog.showOpenDialog(win, { title: 'Attach files', properties: ['openFile', 'multiSelections'] });
  if (r.canceled) return [];
  const dir = safe(dirRel || 'Attachments'); await fsp.mkdir(dir, { recursive: true });
  const out = [];
  for (const src of r.filePaths) {
    const name = path.basename(src), ext = path.extname(name), base = name.slice(0, name.length - ext.length);
    let dst = path.join(dir, name), i = 2;
    while (fs.existsSync(dst)) dst = path.join(dir, `${base} ${i++}${ext}`);
    await fsp.copyFile(src, dst); out.push(toRel(dst));
  }
  return out;
});
ipcMain.handle('file:open', (_e, rel) => shell.openPath(safe(rel)));
ipcMain.handle('file:reveal', (_e, rel) => shell.showItemInFolder(safe(rel)));
ipcMain.handle('folder:rename', async (_e, from, to) => {
  const a = safe(from), b = safe(to);
  if (fs.existsSync(b)) throw new Error('A notebook with that name already exists');
  await fsp.mkdir(path.dirname(b), { recursive: true }); await fsp.rename(a, b); return true;
});

ipcMain.handle('vault:info', () => ({ path: vaultRoot() }));
ipcMain.handle('vault:readAll', async () => {
  const root = vaultRoot(); seedVault(root);
  const files = [], folders = [], attachments = [];
  await walk(root, files, folders, attachments);
  return { root, files, folders, attachments };
});
ipcMain.handle('note:write', async (_e, rel, content) => {
  const full = safe(rel);
  await fsp.mkdir(path.dirname(full), { recursive: true });
  await fsp.writeFile(full, content, 'utf8');
  return (await fsp.stat(full)).mtimeMs;
});
ipcMain.handle('note:exists', async (_e, rel) => fs.existsSync(safe(rel)));
ipcMain.handle('note:rename', async (_e, from, to) => {
  const a = safe(from), b = safe(to);
  if (fs.existsSync(b)) throw new Error('A note with that name already exists');
  await fsp.mkdir(path.dirname(b), { recursive: true });
  await fsp.rename(a, b);
  return true;
});
ipcMain.handle('note:trash', async (_e, rel) => { await shell.trashItem(safe(rel)); return true; });
ipcMain.handle('folder:create', async (_e, rel) => { await fsp.mkdir(safe(rel), { recursive: true }); return true; });
ipcMain.handle('vault:choose', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose a vault folder', properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  settings.vault = r.filePaths[0]; saveSettings(settings);
  return settings.vault;
});
ipcMain.handle('vault:reveal', () => shell.openPath(vaultRoot()));
ipcMain.handle('settings:get', () => settings);
ipcMain.handle('settings:set', (_e, patch) => { settings = { ...settings, ...patch }; saveSettings(settings); return settings; });
ipcMain.handle('shell:external', (_e, url) => { if (/^https?:/i.test(url)) shell.openExternal(url); });
ipcMain.handle('app:notify', (_e, title, body) => {
  const { Notification } = require('electron');
  if (Notification.isSupported()) new Notification({ title, body }).show();
});


/* ---------- GitHub sync (uses Git installed on this PC; sign-in is handled by Git's credential manager) ---------- */
const { execFile } = require('child_process');
const os = require('os');
let gitBin = null, syncing = false;

function findGit() {
  if (gitBin) return gitBin;
  const candidates = ['git'];
  if (process.platform === 'win32') {
    const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean);
    for (const base of pf) candidates.push(path.join(base, 'Git', 'cmd', 'git.exe'));
  }
  return candidates;
}
function runGit(args, { cwd = vaultRoot(), timeout = 60000 } = {}) {
  return new Promise((resolve) => {
    const tryBins = Array.isArray(findGit()) ? findGit() : [gitBin];
    const attempt = (i) => {
      execFile(tryBins[i], args, { cwd, timeout, windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'auto' } }, (err, stdout, stderr) => {
        if (err && err.code === 'ENOENT' && i + 1 < tryBins.length) return attempt(i + 1);
        if (!err || err.code !== 'ENOENT') gitBin = tryBins[i];
        resolve({ ok: !err, out: String(stdout || ''), err: String(stderr || (err && err.message) || ''), missing: !!(err && err.code === 'ENOENT') });
      });
    };
    attempt(0);
  });
}
async function git(args, opts) {
  const r = await runGit(args, opts);
  if (!r.ok) throw new Error(friendlyGitError(r));
  return r.out;
}
function friendlyGitError(r) {
  const e = r.err || '';
  if (r.missing) return 'Git is not installed. Install Git for Windows from git-scm.com, then try again.';
  if (/Authentication failed|could not read Username|terminal prompts disabled|403/i.test(e)) return 'GitHub sign-in failed or was cancelled. Try again and sign in when the GitHub window appears.';
  if (/Repository not found|does not appear to be a git repository|404/i.test(e)) return 'GitHub could not find that repository. Check the address and that your account can access it.';
  if (/Could not resolve host|unable to access|timed out|Connection/i.test(e)) return 'Could not reach GitHub. Check your internet connection.';
  return e.trim().split('\n').slice(-3).join(' ') || 'Git failed';
}
const isRepo = () => fs.existsSync(path.join(vaultRoot(), '.git'));

async function ensureRepoBasics() {
  const root = vaultRoot();
  const gi = path.join(root, '.gitignore');
  if (!fs.existsSync(gi)) fs.writeFileSync(gi, '.DS_Store\nThumbs.db\ndesktop.ini\n*.tmp\n');
  const email = await runGit(['config', 'user.email']);
  if (!email.out.trim()) {
    await git(['config', 'user.name', os.userInfo().username || 'PEN DOWN']);
    await git(['config', 'user.email', 'pendown@users.noreply.github.com']);
  }
  await git(['config', 'core.quotepath', 'false']);
}

// Merge GitHub's version. If the same note changed on both sides, keep yours and save GitHub's as a copy.
async function mergeRemote(ref) {
  const m = await runGit(['merge', '--no-edit', '--allow-unrelated-histories', ref]);
  if (m.ok) return [];
  const files = (await git(['diff', '--name-only', '--diff-filter=U'])).split('\n').map((x) => x.trim()).filter(Boolean);
  if (!files.length) { await runGit(['merge', '--abort']); throw new Error(friendlyGitError(m)); }
  const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}-${p2(d.getMinutes())}`;
  for (const f of files) {
    const theirs = await runGit(['show', ':3:' + f]);
    const ours = await runGit(['show', ':2:' + f]);
    const full = path.join(vaultRoot(), f);
    if (ours.ok) {
      if (theirs.ok) {
        const ext = path.extname(f), copy = full.slice(0, full.length - ext.length) + ` (from GitHub ${stamp})` + ext;
        fs.writeFileSync(copy, theirs.out);
      }
      fs.writeFileSync(full, ours.out);
    } else if (theirs.ok) fs.writeFileSync(full, theirs.out);
  }
  await git(['add', '-A']);
  await git(['commit', '--no-edit', '-m', `PEN DOWN: merged GitHub changes (${files.length} conflict${files.length > 1 ? 's' : ''} kept as copies)`]);
  return files;
}

async function gitStatus() {
  const v = await runGit(['--version'], { cwd: os.homedir() });
  if (!v.ok) return { installed: false };
  const st = { installed: true, version: v.out.trim(), repo: isRepo(), remote: '', branch: '', changes: 0 };
  if (st.repo) {
    st.remote = (await runGit(['remote', 'get-url', 'origin'])).out.trim();
    st.branch = (await runGit(['rev-parse', '--abbrev-ref', 'HEAD'])).out.trim();
    st.changes = (await runGit(['status', '--porcelain'])).out.split('\n').filter(Boolean).length;
  }
  return st;
}

async function gitSync() {
  if (syncing) return { ok: false, message: 'A sync is already running.' };
  syncing = true;
  try {
    if (!isRepo()) throw new Error('This vault is not connected to GitHub yet.');
    await ensureRepoBasics();
    await git(['add', '-A']);
    let committed = 0;
    const st = (await git(['status', '--porcelain'])).split('\n').filter(Boolean);
    if (st.length) { await git(['commit', '-m', `PEN DOWN sync ${new Date().toLocaleString()} (${os.hostname()})`]); committed = st.length; }
    const branch = (await git(['rev-parse', '--abbrev-ref', 'HEAD'])).trim();
    await git(['fetch', 'origin'], { timeout: 180000 });
    const before = (await runGit(['rev-parse', 'HEAD'])).out.trim();
    let conflicts = [], pulled = 0;
    if ((await runGit(['rev-parse', '--verify', 'origin/' + branch])).ok) {
      conflicts = await mergeRemote('origin/' + branch);
      const after = (await runGit(['rev-parse', 'HEAD'])).out.trim();
      if (before && after !== before) pulled = (await runGit(['diff', '--name-only', before, after])).out.split('\n').filter(Boolean).length;
    }
    await git(['push', '-u', 'origin', branch], { timeout: 180000 });
    settings.git = { ...(settings.git || {}), last: Date.now(), lastError: '' }; saveSettings(settings);
    return { ok: true, committed, pulled, conflicts };
  } catch (e) {
    settings.git = { ...(settings.git || {}), lastError: e.message }; saveSettings(settings);
    return { ok: false, message: e.message };
  } finally { syncing = false; }
}

async function gitConnect(url) {
  url = String(url || '').trim();
  if (!/^(https:\/\/[^\s]+|git@[^\s]+:[^\s]+|file:\/\/[^\s]+)$/i.test(url)) return { ok: false, message: 'Paste the repository address, like https://github.com/you/notes.git' };
  if (/^https:\/\/github\.com\/[^/\s]+\/[^/\s]+$/i.test(url) && !url.endsWith('.git')) url += '.git';
  try {
    const v = await runGit(['--version'], { cwd: os.homedir() });
    if (!v.ok) throw new Error(friendlyGitError(v));
    if (!isRepo()) { await git(['init']); await git(['symbolic-ref', 'HEAD', 'refs/heads/main']); }
    await ensureRepoBasics();
    const has = await runGit(['remote', 'get-url', 'origin']);
    await git(has.ok ? ['remote', 'set-url', 'origin', url] : ['remote', 'add', 'origin', url]);
    await git(['add', '-A']);
    if ((await git(['status', '--porcelain'])).trim()) await git(['commit', '-m', 'PEN DOWN: first sync from ' + os.hostname()]);
    // Find GitHub's default branch (if the repository already has notes) and line up with it.
    const head = await git(['ls-remote', '--symref', 'origin', 'HEAD'], { timeout: 180000 });
    const remoteBranch = (head.match(/ref: refs\/heads\/(\S+)\s+HEAD/) || [])[1];
    if (remoteBranch) {
      const local = (await git(['rev-parse', '--abbrev-ref', 'HEAD'])).trim();
      if (local !== remoteBranch) await git(['branch', '-M', remoteBranch]);
    }
    settings.git = { url, auto: 15, onStart: true, onClose: true, ...(settings.git || {}), url, connected: true }; saveSettings(settings);
    return await gitSync();
  } catch (e) { return { ok: false, message: e.message }; }
}

ipcMain.handle('git:status', () => gitStatus());
ipcMain.handle('git:connect', (_e, url) => gitConnect(url));
ipcMain.handle('git:sync', () => gitSync());
ipcMain.handle('git:disconnect', () => { settings.git = { ...(settings.git || {}), connected: false }; saveSettings(settings); return true; });
ipcMain.handle('git:options', (_e, patch) => { settings.git = { ...(settings.git || {}), ...patch }; saveSettings(settings); return settings.git; });

// Sync once more when the app closes (gives up after 25 seconds).
let quitSynced = false;
app.on('before-quit', (e) => {
  if (quitSynced || !settings.git || !settings.git.connected || !settings.git.onClose || !isRepo()) return;
  e.preventDefault(); quitSynced = true;
  const done = () => app.quit();
  const t = setTimeout(done, 25000);
  setTimeout(() => gitSync().finally(() => { clearTimeout(t); done(); }), 700);
});

app.whenReady().then(() => {
  settings = loadSettings();
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'File', submenu: [{ role: 'quit' }] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }] }
  ]));
  createWindow();
});
app.on('window-all-closed', () => app.quit());
