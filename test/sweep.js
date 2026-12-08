// Visit every page and main feature; collect errors. MODE=desktop (Electron app) or MODE=phone (Android build at phone size).
const { app, BrowserWindow } = require('electron'); const fs = require('fs'); const path = require('path');
const PHONE = process.env.MODE === 'phone';
const errors = [], R = {};
const steps = [
  ['dashboard', `go('dashboard')`], ['all-notes', `actions['filter-all'] ? actions['filter-all']() : 0; go('note')`],
  ['calendar', `go('calendar')`], ['tasks', `go('tasks')`], ['graph', `go('graph')`], ['flashcards', `go('cards')`],
  ['pdfs', `go('pdfs')`], ['ask', `go('ask')`], ['files', `go('files')`], ['canvases', `go('canvases')`], ['features', `go('features')`],
  ['settings', `go('settings')`], ['themes', `go('themes')`], ['docs', `go('docs')`], ['boards', `go('boards')`],
  ['note-read', `openNote('Study/Cell Biology.md','preview')`], ['note-edit', `openNote('Study/Cell Biology.md','edit')`],
  ['note-split', `openNote('Work/Q1 Roadmap.md','split')`], ['note-map', `openNote('Study/Cell Biology.md','map')`],
  ['mermaid', `openNote('Dev/Project Ideas.md','preview'); await new Promise(r=>setTimeout(r,2500))`],
  ['kanban', `openNote('Study/Study Planner.md','board')`], ['canvas', `openAttachment('Ideas Board.canvas')`],
  ['palette', `palette(); await new Promise(r=>setTimeout(r,200)); closeModal()`], ['quickopen', `palette(true); await new Promise(r=>setTimeout(r,200)); closeModal()`],
  ['scratchpad', `actions.scratch ? actions.scratch() : 0; await new Promise(r=>setTimeout(r,300)); actions.scratch ? actions.scratch() : 0`],
  ['daily', `actions['open-today']()`], ['weekly', `actions['open-week'] ? actions['open-week']() : 0`],
  ['new-note', `await newNote(); await new Promise(r=>setTimeout(r,300)); closeModal && closeModal()`],
  ['flash-review', `go('cards'); await new Promise(r=>setTimeout(r,300)); document.querySelector('[data-act="start-review"], .cards-start, #main .btn.primary')?.click()`],
  ['icon-picker', `openIconPicker && openIconPicker('folder','Study'); await new Promise(r=>setTimeout(r,300)); closeModal()`],
  ['run-code', `openNote('Dev/Project Ideas.md','preview'); await new Promise(r=>setTimeout(r,400)); document.querySelector('.code-run, [data-act="run-code"]')?.click(); await new Promise(r=>setTimeout(r,800))`],
  ['dark-mode', `await saveSettings({dark:true}); renderAll(); go('dashboard')`], ['theme-arcade', `await setTheme('arcade'); go('dashboard')`], ['theme-back', `await setTheme('pendown'); await saveSettings({dark:false}); renderAll()`]
];
const tmp = '/tmp/sweep'; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp + '/user', { recursive: true });
fs.cpSync('/tmp/demo/vault', tmp + '/vault', { recursive: true });
async function sweep(win) {
  const wc = win.webContents, W = (ms) => new Promise((r) => setTimeout(r, ms));
  wc.on('console-message', (e) => { if (e.level === 'error') errors.push(`[${R._step}] ${e.message.slice(0, 220)}`); });
  const J = (js) => wc.executeJavaScript(`(async()=>{try{${js}; return 'ok'}catch(e){return 'ERR '+(e.message||e)}})()`);
  await wc.executeJavaScript(`window.addEventListener('error',e=>console.error('UNCAUGHT '+e.message)); window.addEventListener('unhandledrejection',e=>console.error('UNHANDLED '+(e.reason&&e.reason.message||e.reason)))`);
  await W(1500);
  for (const [n, js] of steps) {
    R._step = n; const r = await J(js); await W(600);
    let extra = '';
    if (PHONE) extra = await wc.executeJavaScript(`(()=>{const vw=innerWidth; const bad=[...document.querySelectorAll('#main *, #mbar *, #mnav *')].filter(e=>{const b=e.getBoundingClientRect(); return b.width>0 && b.right>vw+4 && getComputedStyle(e).position!=='fixed' && !e.closest('.toolbar,.fmtbar,.fmt-bar,.cv-world,.cv-canvas,.graph-wrap,svg,.heat,pre,table,.cal-month,.kanban,.board,.mm')}).slice(0,3).map(e=>(e.className&&String(e.className).slice(0,30))||e.tagName); return bad.length?'overflow:'+bad.join('|'):''})()`);
    R[n] = r + (extra ? ' ' + extra : '');
    if (PHONE && ['kanban','note-map','features','settings','flash-review','note-split','ask','files','graph','canvas'].includes(n)) { await W(900); await wc.executeJavaScript(`document.getElementById('toast')?.classList.add('hidden')`); fs.mkdirSync('/tmp/sweepshots',{recursive:true}); fs.writeFileSync('/tmp/sweepshots/'+n+'.png', (await wc.capturePage()).toPNG()); }
  }
  delete R._step;
  console.log('RESULT ' + JSON.stringify(R, null, 0) + '\nERRORS ' + JSON.stringify([...new Set(errors)], null, 1)); app.exit(0);
}
if (PHONE) {
  const { staticServer } = require('../mobile/test/fakegithub');
  app.whenReady().then(async () => {
    const st = staticServer(path.join(__dirname, '..', 'mobile', 'www')); await new Promise((r) => st.listen(0, '127.0.0.1', r));
    const win = new BrowserWindow({ width: 412, height: 915, show: false, webPreferences: { partition: 'sweep-' + Date.now() } });
    await win.loadURL('http://127.0.0.1:' + st.address().port + '/index.html'); await new Promise((r) => setTimeout(r, 1500));
    // put the demo vault on the "phone"
    const files = {}; const walk = (d, rel) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name), r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) walk(p, r); else files[r] = fs.readFileSync(p, 'utf8'); } }; walk(tmp + '/vault', '');
    await win.webContents.executeJavaScript(`(async()=>{for (const [p,c] of Object.entries(${JSON.stringify(files)})) await api.write(p,c); await loadVault(); renderAll();})()`);
    sweep(win);
  });
} else {
  fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: tmp + '/vault' }));
  app.setPath('userData', tmp + '/user'); require('../main.js');
  app.on('browser-window-created', (_e, win) => win.webContents.once('did-finish-load', () => sweep(win)));
}
