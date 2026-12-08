const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const tmp = '/tmp/jac'; fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp + '/user', { recursive: true });
fs.cpSync(path.join(__dirname, 'fixtures'), tmp + '/vault', { recursive: true });
fs.writeFileSync(tmp + '/vault/Words.md', 'photosynthesis photosynthesis chlorophyll mitochondria #biology #biochem\n');
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: tmp + '/vault' }));
app.setPath('userData', tmp + '/user'); require('../main.js');
const errors = [];
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message); });
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const shot = async (n) => fs.writeFileSync(path.join(__dirname, 'shots', 'a-' + n + '.png'), (await wc.capturePage()).toPNG());
    const run = (js) => wc.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
    const type = (t) => `ed.setRangeText(${JSON.stringify(t)}, ed.selectionStart, ed.selectionEnd, 'end'); ed.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,60));`;
    const key = (k) => `ed.dispatchEvent(new KeyboardEvent('keydown',{key:'${k}',bubbles:true,cancelable:true})); await new Promise(r=>setTimeout(r,60));`;
    await sleep(1200);
    const steps = [
      ['word', `openNote('Life/Habits.md','edit'); await new Promise(r=>setTimeout(r,200)); const ed=document.getElementById('editor'); ed.selectionStart=ed.selectionEnd=ed.value.length; ${type('\nPhoto')} const s=document.querySelector('.suggest')?.innerText; ${key('Tab')} return s.split('\\n').join(' / ') + ' => ' + ed.value.split('\\n').pop()`],
      ['notelink', `const ed=document.getElementById('editor'); ${type(' Cell')} const s=document.querySelector('.suggest')?.innerText; return s.split('\\n').join(' / ')`],
      ['notelink2', `const ed=document.getElementById('editor'); ${key('ArrowDown')} ${key('Tab')} return ed.value.split('\\n').pop()`],
      ['tag', `const ed=document.getElementById('editor'); ${type(' #bio')} const s=document.querySelector('.suggest')?.innerText; ${key('Enter')} return s.split('\\n').join(' / ') + ' => ' + ed.value.split('\\n').pop()`],
      ['slash', `const ed=document.getElementById('editor'); ${type('\n/tab')} const s=document.querySelector('.suggest')?.innerText.split('\\n').slice(0,4).join(' / '); ${key('Enter')} return s + ' => ' + JSON.stringify(ed.value.slice(-60))`],
      ['slashmenu', `const ed=document.getElementById('editor'); ${type('\n/')}`],
      ['settings', `document.querySelector('.suggest')?.remove(); go('settings'); await new Promise(r=>setTimeout(r,800)); return document.querySelector('.page-in').innerText.slice(0,300)`],
      ['features', `go('features'); await new Promise(r=>setTimeout(r,200)); return [!!document.getElementById('gitBox'), document.body.innerText.includes('Vault folder'), FEATURES.length].join(',')`]
    ];
    const results = {};
    for (const [n, js] of steps) { results[n] = (await run(js)) ?? 'ok'; await sleep(300); await shot(n); }
    fs.writeFileSync(path.join(__dirname, 'result-complete.json'), JSON.stringify({ results, errors }, null, 2));
    app.exit(0);
  });
});
