const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const tmp = '/tmp/ji'; fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp + '/user', { recursive: true });
fs.cpSync(path.join(__dirname, 'fixtures'), tmp + '/vault', { recursive: true });
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: tmp + '/vault' }));
app.setPath('userData', tmp + '/user'); require('../main.js');
const errors = [];
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message); });
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const shot = async (n) => fs.writeFileSync(path.join(__dirname, 'shots', 'i-' + n + '.png'), (await wc.capturePage()).toPNG());
    const run = (js) => wc.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
    await sleep(1200);
    const steps = [
      ['picker', `S.filter={type:'all'}; openNote('Work/Q1 product planning.md','preview'); await new Promise(r=>setTimeout(r,200)); document.querySelector('.note-card[data-path="Study/Cell biology.md"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true})); await new Promise(r=>setTimeout(r,200)); [...document.querySelectorAll('.ctx-menu button')].find(b=>b.textContent.startsWith('Change icon')).click(); await new Promise(r=>setTimeout(r,200)); const q=document.getElementById('ipQ'); q.value='book'; q.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,200)); document.querySelector('[data-col="#2E9C7A"]').click(); await new Promise(r=>setTimeout(r,100)); return document.querySelectorAll('#ipGrid [data-icon]').length + ' results'`],
      ['picked', `document.querySelector('#ipGrid [data-icon]').click(); await new Promise(r=>setTimeout(r,400)); return JSON.stringify(ICONS.items)`],
      ['emoji', `await setIcon('note','Work/Q1 product planning.md',{i:'🚀',c:''}); await setIcon('folder','Dev',{i:'lucide:code',c:'#2563EB'}); await setIcon('tag','meeting',{i:'lucide:users',c:'#C2417F'}); ICONS.rules.push({type:'folder',value:'Life',i:'lucide:leaf',c:'#2E9C7A'}); await saveIcons(); renderAll(); return await window.jotter.readFile('.jotter/icons.json')`],
      ['rename', `S.view='note'; await renameNote('Work/Q1 product planning.md','Q1 plan'); return JSON.stringify(Object.keys(ICONS.items))`],
      ['namecolour', `S.filter={type:'folder',value:'Life'}; S.view='note'; renderAll(); document.querySelector('.t-folder[data-tfolder="Life"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true})); await new Promise(r=>setTimeout(r,200)); [...document.querySelectorAll('.ctx-menu button')].find(b=>b.textContent.startsWith('Change icon')).click(); await new Promise(r=>setTimeout(r,200)); document.querySelector('[data-col="#C2417F"]').click(); document.getElementById('ipTint').checked=true; document.getElementById('ipTint').dispatchEvent(new Event('change')); document.querySelector('[data-ip=coloronly]').click(); await new Promise(r=>setTimeout(r,300));
        await setIcon('note','Life/Habits.md',{i:'lucide:dumbbell',c:'#E07A2E',t:true}); openNote('Life/Habits.md','preview'); await new Promise(r=>setTimeout(r,300)); return JSON.stringify([ICONS.items['folder:Life'], document.getElementById('title').style.color])`],
      ['palette', `openNote('Work/Q1 plan.md','preview'); palette(true); await new Promise(r=>setTimeout(r,200))`]
    ];
    const results = {};
    for (const [n, js] of steps) { results[n] = (await run(js)) ?? 'ok'; await sleep(400); await shot(n); }
    fs.writeFileSync(path.join(__dirname, 'result-icons.json'), JSON.stringify({ results, errors }, null, 2));
    app.exit(0);
  });
});
