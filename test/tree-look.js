const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const tmp = '/tmp/jt4'; fs.rmSync(tmp, { recursive: true, force: true });
const V = tmp + '/vault'; const mk = (p, c) => { fs.mkdirSync(path.dirname(V + '/' + p), { recursive: true }); fs.writeFileSync(V + '/' + p, c || '# x\n'); };
mk('00 Dashboard/Question ideas for Q&A.md'); mk('00 Dashboard/Welcome.md');
mk('01 Daily/2026/05-May/2026-05-01.md'); mk('01 Daily/2026/12-December/2026-12-07-Monday.md'); mk('01 Daily/2026/12-December/2026-12-08-Tuesday.md');
mk('02 Weekly/2026-W49.md'); mk('03 Monthly/2026-12.md'); mk('04 Study/Biology/notes.pdf', '%PDF-1.4'); mk('Inbox.md');
fs.mkdirSync(tmp + '/user', { recursive: true });
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: V, dark: process.env.LIGHT ? false : true, expanded: ['00 Dashboard', '01 Daily', '01 Daily/2026', '01 Daily/2026/12-December'] }));
app.setPath('userData', tmp + '/user'); require('../main.js');
const errors = [];
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message); });
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    await sleep(1200);
    const r = await wc.executeJavaScript(`(async()=>{try{openNote('01 Daily/2026/12-December/2026-12-08-Tuesday.md','preview'); await new Promise(r=>setTimeout(r,400)); document.querySelector('[data-tree=collapse]').click(); await new Promise(r=>setTimeout(r,200)); const c=document.querySelectorAll('.t-children').length; document.querySelector('[data-tree=reveal]').click(); await new Promise(r=>setTimeout(r,300)); return 'collapsed->'+c+' revealed active='+document.querySelector('.t-file.active')?.dataset.tpath}catch(e){return 'ERR '+e.stack}})()`);
    await sleep(300);
    fs.writeFileSync(path.join(__dirname, 'shots', 'look-' + (process.env.LIGHT ? 'light' : 'dark') + '.png'), (await wc.capturePage({ x: 0, y: 0, width: 620, height: 920 })).toPNG());
    console.log('RESULT', r, JSON.stringify(errors)); app.exit(0);
  });
});
