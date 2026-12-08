const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const tmp = '/tmp/jt3'; fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp + '/user', { recursive: true });
fs.cpSync(path.join(__dirname, 'fixtures'), tmp + '/vault', { recursive: true });
fs.mkdirSync(tmp + '/vault/Study/Biology/Cells', { recursive: true });
fs.writeFileSync(tmp + '/vault/Study/Biology/Cells/Organelles.md', '# Organelles\n');
fs.writeFileSync(tmp + '/vault/Study/notes.pdf', '%PDF-1.4');
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: tmp + '/vault' }));
app.setPath('userData', tmp + '/user'); require('../main.js');
const errors = [];
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message); });
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const shot = async (n) => fs.writeFileSync(path.join(__dirname, 'shots', 't-' + n + '.png'), (await wc.capturePage()).toPNG());
    const run = (js) => wc.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
    await sleep(1200);
    const steps = [
      ['closed', `return [...document.querySelectorAll('.t-row')].map(r=>r.innerText.trim().split('\\n')[0]).join(', ')`],
      ['expand', `document.querySelector('.t-folder[data-tfolder="Study"]').click(); await new Promise(r=>setTimeout(r,200)); document.querySelector('.t-folder[data-tfolder="Study/Biology"]').click(); await new Promise(r=>setTimeout(r,200)); document.querySelector('.t-folder[data-tfolder="Study/Biology/Cells"]').click(); await new Promise(r=>setTimeout(r,200)); return [...document.querySelectorAll('.t-row')].map(r=>r.innerText.trim().replace(/\\n/g,' ')).join(', ')`],
      ['open', `document.querySelector('.t-file[data-tpath="Study/Biology/Cells/Organelles.md"]').click(); await new Promise(r=>setTimeout(r,200)); return S.current + ' active=' + document.querySelector('.t-file.active')?.dataset.tpath`],
      ['reveal', `await setExpanded(new Set()); openNote('Life/Habits.md'); await new Promise(r=>setTimeout(r,200)); return JSON.stringify(S.settings.expanded) + ' active=' + document.querySelector('.t-file.active')?.dataset.tpath`],
      ['drag', `const src=document.querySelector('.t-file[data-tpath="Life/Habits.md"]'); const dst=document.querySelector('.t-folder[data-tfolder="Study"]'); const dt=new DataTransfer(); src.dispatchEvent(new DragEvent('dragstart',{dataTransfer:dt,bubbles:true})); dst.dispatchEvent(new DragEvent('dragover',{dataTransfer:dt,bubbles:true,cancelable:true})); dst.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true})); await new Promise(r=>setTimeout(r,400)); return S.current + ' exists=' + fs_exists`.replace('fs_exists', "(await window.jotter.exists('Study/Habits.md'))")],
      ['menu', `document.querySelector('.t-folder[data-tfolder="Study"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:150,clientY:500})); await new Promise(r=>setTimeout(r,150)); const t=document.querySelector('.ctx-menu').innerText.split('\\n').slice(0,3).join(' / '); hideMenu(); document.querySelector('.t-file[data-tkind="file"]')?.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:150,clientY:500})); await new Promise(r=>setTimeout(r,150)); const t2=document.querySelector('.ctx-menu')?.innerText.split('\\n').slice(0,2).join(' / '); hideMenu(); return t + ' | ' + t2`],
      ['obsidianLayout', `await saveSettings({hideList:true}); openNote('Study/Habits.md','preview'); await new Promise(r=>setTimeout(r,300)); return getComputedStyle(document.getElementById('list')).display`],
      ['settings', `go('settings'); await new Promise(r=>setTimeout(r,400)); return document.querySelectorAll('[data-set]').length + ' switches'`]
    ];
    const results = {};
    for (const [n, js] of steps) { results[n] = (await run(js)) ?? 'ok'; await sleep(300); await shot(n); }
    fs.writeFileSync(path.join(__dirname, 'result-tree.json'), JSON.stringify({ results, errors }, null, 2));
    app.exit(0);
  });
});
