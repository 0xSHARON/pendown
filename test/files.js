const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const tmp = '/tmp/jfi'; fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp + '/user', { recursive: true });
fs.cpSync(path.join(__dirname, 'fixtures'), tmp + '/vault', { recursive: true });
fs.mkdirSync(tmp + '/vault/Work/Projects', { recursive: true });
fs.writeFileSync(tmp + '/vault/Work/Projects/Plan.md', '# Plan\n\n![[Offline sync]]\n\nSee [[Ghost note]].\n');
fs.writeFileSync(tmp + '/vault/Empty one.md', '');
fs.writeFileSync(tmp + '/vault/report.docx', 'x');
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: tmp + '/vault' }));
app.setPath('userData', tmp + '/user'); require('../main.js');
const errors = [];
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message); });
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const shot = async (n) => fs.writeFileSync(path.join(__dirname, 'shots', 'f-' + n + '.png'), (await wc.capturePage()).toPNG());
    const run = (js) => wc.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
    await sleep(1200);
    const steps = [
      ['paste', `openNote('Work/Projects/Plan.md','edit'); await new Promise(r=>setTimeout(r,200)); const c=document.createElement('canvas'); c.width=320; c.height=120; const g=c.getContext('2d'); g.fillStyle='#4F46E5'; g.fillRect(0,0,320,120); g.fillStyle='#fff'; g.font='28px sans-serif'; g.fillText('Pasted screenshot',20,70);
        const blob=await new Promise(r=>c.toBlob(r,'image/png')); const f=new File([blob],'image.png',{type:'image/png'}); const dt=new DataTransfer(); dt.items.add(f);
        const ed=document.getElementById('editor'); ed.selectionStart=ed.selectionEnd=ed.value.length; ed.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true})); await new Promise(r=>setTimeout(r,800)); return ed.value.slice(-60)`],
      ['preview', `setMode('preview'); await new Promise(r=>setTimeout(r,500)); return [document.querySelectorAll('#preview img.embed-img').length, document.querySelectorAll('#preview .embed-note').length, document.querySelector('#preview .embed-note').innerText.slice(0,40)].join(' | ')`],
      ['sidebar', `return [...document.querySelectorAll('[data-act=filter-folder]')].map(b=>b.dataset.folder).join(',') + ' / recent: ' + (document.body.innerText.includes('RECENT'))`],
      ['menu', `document.querySelector('[data-folder="Work/Projects"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:200,clientY:400})); await new Promise(r=>setTimeout(r,200)); return document.querySelector('.ctx-menu').innerText`],
      ['files', `hideMenu(); go('files'); await new Promise(r=>setTimeout(r,300)); return document.querySelector('.page-in').innerText.slice(0,200)`],
      ['cleanup', `filesTab='clean'; renderMain(); await new Promise(r=>setTimeout(r,300)); return document.querySelector('.page-in').innerText.slice(0,400)`],
      ['rename', `await (async()=>{ window.ask=async()=> 'Plans'; await renameFolder('Work/Projects'); })(); return S.folders.join(',') + ' | ' + [...S.notes.keys()].filter(k=>k.includes('Plan')).join()`]
    ];
    const results = {};
    for (const [n, js] of steps) { results[n] = (await run(js)) ?? 'ok'; await sleep(400); await shot(n); }
    fs.writeFileSync(path.join(__dirname, 'result-files.json'), JSON.stringify({ results, errors }, null, 2));
    app.exit(0);
  });
});
