const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const tmp = '/tmp/jt7'; fs.rmSync(tmp, { recursive: true, force: true });
const V = tmp + '/vault'; const mk = (p, c) => { fs.mkdirSync(path.dirname(V + '/' + p), { recursive: true }); fs.writeFileSync(V + '/' + p, c || '# x\n'); };
mk('00 Dashboard/Welcome.md', '# Big heading\n\nSome **bold** text, a [[Biology]] link, ==highlight== and `code` with #study tag.\n\n## Section two\n\n- [ ] A task\n- [x] Done task\n\n> A quote that sets the mood.\n\n### Small heading\n\n> [!tip] Callout\n> Inside.\n\n---\n\n```js\nconst a = 1;\n```\n'); mk('01 Daily/2026/12-December/2026-12-07-Monday.md'); mk('Study/Biology.md'); mk('Work/Plan.md'); mk('Life/Ideas.md');
fs.mkdirSync(tmp + '/user', { recursive: true });
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: V, expanded: ['00 Dashboard', '01 Daily', '01 Daily/2026', '01 Daily/2026/12-December'] }));
app.setPath('userData', tmp + '/user'); require('../main.js');
const errors = [];
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message); });
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const run = (js) => wc.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
    await sleep(1200);
    const ids = JSON.parse(await run(`return JSON.stringify(THEMES.map(t=>t.id))`));
    fs.mkdirSync(path.join(__dirname, 'shots', 'all'), { recursive: true });
    for (const [i, id] of ids.entries()) {
      for (const mode of ['light', 'dark']) {
        const r = await run(`await setTheme('${id}'); await saveSettings({dark:${mode === 'dark'}}); openNote('00 Dashboard/Welcome.md','preview'); renderAll(); await new Promise(r=>setTimeout(r,350)); return 'ok'`);
        if (r !== 'ok') console.log(id, r);
        await sleep(250);
        fs.writeFileSync(path.join(__dirname, 'shots', 'all', `${String(i).padStart(2, '0')}-${id}-${mode}.png`), (await wc.capturePage()).toPNG());
      }
    }
    console.log('RESULT ' + ids.length + ' themes ' + JSON.stringify(errors)); app.exit(0);
  });
});
