// Headless smoke test: opens the app on a fresh vault, visits every view, records errors and screenshots.
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const tmp = '/tmp/jotter-test';
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp + '/user', { recursive: true });
fs.cpSync(path.join(__dirname, 'fixtures'), tmp + '/vault', { recursive: true });
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: tmp + '/vault' }));
app.setPath('userData', tmp + '/user');
require('../main.js');

const errors = [];
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('console-message', (e) => { const lvl = e.level ?? e; if (e.level === 'error' || e.level === 'warning' || lvl === 3 || lvl === 2) errors.push(String(e.message || arguments[2])); });
  win.webContents.on('render-process-gone', (_e, d) => errors.push('renderer gone ' + d.reason));
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const shot = async (name) => { const img = await wc.capturePage(); fs.writeFileSync(path.join(__dirname, 'shots', name + '.png'), img.toPNG()); };
    const run = (js) => wc.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
    fs.mkdirSync(path.join(__dirname, 'shots'), { recursive: true });
    await sleep(1200);
    const steps = [
      ['dashboard', "go('dashboard')"],
      ['note-preview', "openNote('Work/Q1 product planning.md','preview')"],
      ['note-split', "openNote('Study/Cell biology.md'); setMode('split')"],
      ['dev-run', "openNote('Dev/Retry with backoff.md','preview'); await new Promise(r=>setTimeout(r,200)); document.querySelector('[data-act=run-code]').click(); await new Promise(r=>setTimeout(r,800)); return document.querySelector('.code-out').innerText"],
      ['task-toggle', "openNote('Work/Q1 product planning.md','preview'); const cb=document.querySelectorAll('#preview li.task input')[1]; cb.click(); await new Promise(r=>setTimeout(r,400)); return S.notes.get('Work/Q1 product planning.md').content.split('\\n').find(l=>l.includes('Estimate'))"],
      ['welcome', "openNote('Welcome to Jotter.md','preview')"],
      ['calendar', "go('calendar')"],
      ['tasks', "go('tasks')"],
      ['cards', "cardSession=null; go('cards'); document.querySelector('[data-g=show]').click(); return document.querySelector('.cardq').innerText"],
      ['graph', "go('graph'); await new Promise(r=>setTimeout(r,1500))"],
      ['features', "go('features')"],
      ['daily', "await openDaily(); return S.current + ' | ' + S.notes.get(S.current).content.slice(0,60)"],
      ['capture', "go('dashboard'); document.getElementById('capIn').value='[] Buy notebook'; document.getElementById('capture').requestSubmit(); await new Promise(r=>setTimeout(r,500)); return S.notes.get(dailyPath(today())).content"],
      ['newlink', "openNote('Welcome to Jotter.md','preview'); document.querySelector('a.wikilink.missing').click(); await new Promise(r=>setTimeout(r,500)); return S.current"],
      ['rename', "openNote('Work/Offline sync.md','edit'); await new Promise(r=>setTimeout(r,100)); await renameNote('Work/Offline sync.md','Offline sync v2'); return S.notes.get('Work/Q1 product planning.md').content.includes('[[Offline sync v2]]') + ' ' + S.current"],
      ['editor', "openNote('Life/Habits.md','edit'); const ed=document.getElementById('editor'); ed.focus(); ed.setSelectionRange(ed.value.length,ed.value.length); ed.setRangeText('\\nSee [[Rea',ed.value.length,ed.value.length,'end'); ed.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,100)); const s=document.querySelector('.suggest'); return s ? s.innerText : 'no suggest'"],
      ['palette', "hideSuggest(); palette(); document.getElementById('pq').value='graph'; document.getElementById('pq').dispatchEvent(new Event('input')); return document.getElementById('pr').innerText.slice(0,120)"],
      ['dark', "closeModal(); await saveSettings({dark:true}); go('dashboard')"],
      ['dark-note', "openNote('Dev/Retry with backoff.md','preview')"],
      ['search', "await saveSettings({dark:false}); S.search='mitochondria'; S.filter={type:'search'}; S.view='note'; renderAll(); return document.querySelector('.list-items').innerText.slice(0,80)"],
      ['browser', "openUrl('https://example.com'); await new Promise(r=>setTimeout(r,500)); return document.getElementById('bUrl').value"]
    ];
    const results = {};
    for (const [name, js] of steps) {
      const r = await run(js);
      results[name] = r === undefined ? 'ok' : r;
      await sleep(350);
      await shot(name);
    }
    await sleep(1500);
    fs.writeFileSync(path.join(__dirname, 'result.json'), JSON.stringify({ results, errors }, null, 2));
    app.exit(0);
  });
});
