const { app, BrowserWindow, session } = require('electron'); const fs = require('fs'); const path = require('path');
const { createGitHub, staticServer } = require('./fakegithub');
const SHOTS = path.join(__dirname, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const gh = createGitHub({
  '01 Daily/2026/12-December/2026-12-07-Monday.md': '# Monday\n\n- [x] Read paper\n- [ ] Call mentor 📅 2026-12-08\n',
  'Study/Biology.md': '# Biology\n\nCells and [[Welcome]] link. #study\n\n- [ ] Flashcards for organelles 📅 2026-12-10\n\nWhat is the powerhouse of the cell? :: Mitochondria\n\n> [!tip] Remember\n> Draw diagrams.\n\n```js\nconsole.log(1)\n```\n',
  'Welcome.md': '# Welcome\n\nStart here. ==Highlighted== text and a [link](https://example.com).\n',
  '.jotter/icons.json': '{}', 'Templates/Daily.md': '# {{longdate}}\n\n## Tasks\n- [ ] \n\n## Notes\n'
});
app.whenReady().then(async () => {
  await new Promise((r) => gh.server.listen(0, '127.0.0.1', r)); const api = 'http://127.0.0.1:' + gh.server.address().port;
  const st = staticServer(path.join(__dirname, '..', 'www')); await new Promise((r) => st.listen(0, '127.0.0.1', r));
  await session.defaultSession.clearStorageData();
  const win = new BrowserWindow({ width: 412, height: 880, show: false, webPreferences: { partition: 'persist:phone-' + Date.now() } });
  const errors = []; win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message.slice(0, 300)); });
  const J = (js) => win.webContents.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
  const W = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = async (n) => fs.writeFileSync(path.join(SHOTS, n + '.png'), (await win.webContents.capturePage()).toPNG());
  const srv = (p, body) => fetch(api + p, { method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined }).then((r) => r.json());
  await win.loadURL('http://127.0.0.1:' + st.address().port + '/index.html'); await W(800);
  const R = {};
  R.firstScreen = await J(`return NAV.view`); await shot('01-setup');
  R.badToken = await J(`await saveSettings({apiBase:'${api}'}); render(); document.getElementById('sRepo').value='https://github.com/me/vault.git'; document.getElementById('sToken').value='wrong'; document.getElementById('sGo').click(); await new Promise(r=>setTimeout(r,600)); return document.getElementById('setupMsg').innerText`);
  R.connect = await J(`document.getElementById('sToken').value='good-token'; document.getElementById('sGo').click(); await new Promise(r=>setTimeout(r,1500)); return NAV.view+' notes='+[...S.notes.keys()].sort().join(', ')+' | '+(S.settings.lastSyncSummary&&JSON.stringify(S.settings.lastSyncSummary))`);
  await W(500); await shot('02-home');
  R.capture = await J(`document.getElementById('capIn').value='Buy milk'; document.getElementById('capForm').requestSubmit(); await new Promise(r=>setTimeout(r,300)); const p=findDaily(today()); return p+' => '+JSON.stringify(S.notes.get(p).content)`);
  R.folder = await J(`document.querySelector('[data-tab=folder]').click(); await new Promise(r=>setTimeout(r,200)); return [...document.querySelectorAll('.folder-row b, .row-item b')].map(x=>x.textContent).join(' | ')`); await shot('03-notebooks');
  R.read = await J(`go('note',{path:'Study/Biology.md'}); await new Promise(r=>setTimeout(r,200)); const md=document.querySelector('.md'); return 'callout='+!!md.querySelector('.callout.tip')+' tag='+!!md.querySelector('a.tag')+' wikilink='+!!md.querySelector('a.wikilink:not(.missing)')+' card='+!!md.querySelector('.fc')+' tasks='+md.querySelectorAll('li.task').length`);
  await shot('04-note-read');
  R.tick = await J(`document.querySelector('#mdOut li.task input').click(); await new Promise(r=>setTimeout(r,200)); return S.notes.get('Study/Biology.md').content.includes('- [x] Flashcards')`);
  R.edit = await J(`document.querySelector('[data-act=toggle-edit]').click(); await new Promise(r=>setTimeout(r,200)); const ed=document.getElementById('editor'); ed.value+='\\nAdded on the phone.'; ed.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,600)); return S.notes.get('Study/Biology.md').content.endsWith('Added on the phone.')+' nav hidden='+(getComputedStyle(document.getElementById('nav')).display)`);
  await shot('05-note-edit');
  R.welcomeEdit = await J(`await writeNote('Welcome.md', S.notes.get('Welcome.md').content+'\\nPhone line.\\n'); return dirtyCount()`);
  await srv('/_test/pc', { 'Welcome.md': '# Welcome\n\nStart here. Edited on the PC.\n', 'Work/Plan.md': '# Plan\n\n- [ ] Ship it 📅 2026-12-09\n' });
  R.sync1 = await J(`await syncNow(); return JSON.stringify(S.settings.lastSyncSummary)+' err='+SYNC.error`);
  const after1 = await srv('/_test/files');
  R.server1 = Object.keys(after1).sort().join(', ');
  R.serverBio = after1['Study/Biology.md'].includes('- [x] Flashcards') && after1['Study/Biology.md'].includes('Added on the phone.');
  R.conflictKept = Object.keys(after1).filter((k) => /from GitHub/.test(k)).map((k) => k + ' => ' + JSON.stringify(after1[k]));
  R.welcomeIsPhone = after1['Welcome.md'].includes('Phone line.');
  R.planOnPhone = await J(`return S.notes.has('Work/Plan.md')+' dirty='+dirtyCount()`);
  R.del = await J(`await removeNote('Work/Plan.md'); await syncNow(true); return S.notes.has('Work/Plan.md')`);
  R.serverAfterDel = Object.keys(await srv('/_test/files')).includes('Work/Plan.md');
  await srv('/_test/pc', { 'Welcome.md': null, 'Study/New from PC.md': '# New\n' });
  R.pcDelete = await J(`await syncNow(true); return 'welcome='+S.notes.has('Welcome.md')+' new='+S.notes.has('Study/New from PC.md')`);
  R.nothing = await J(`await syncNow(); return JSON.stringify(S.settings.lastSyncSummary)`);
  R.tasksView = await J(`document.querySelector('[data-tab=tasks]').click(); await new Promise(r=>setTimeout(r,200)); return [...document.querySelectorAll('.card-h')].map(x=>x.textContent.trim()).join(' | ')`); await shot('06-tasks');
  R.search = await J(`document.querySelector('[data-tab=search]').click(); await new Promise(r=>setTimeout(r,100)); const i=document.getElementById('searchIn'); i.value='mito'; i.oninput(); await new Promise(r=>setTimeout(r,100)); return [...document.querySelectorAll('.row-item b')].map(x=>x.textContent).join(',')`); await shot('07-search');
  R.settings = await J(`document.querySelector('[data-tab=settings]').click(); await new Promise(r=>setTimeout(r,200)); return document.querySelectorAll('.theme-chip').length+' themes'`); await shot('08-settings');
  R.theme = await J(`document.querySelector('[data-theme=tokyonight]').click(); document.querySelector('[data-mode=dark]').click(); await new Promise(r=>setTimeout(r,200)); document.querySelector('[data-tab=home]').click(); await new Promise(r=>setTimeout(r,300)); return getComputedStyle(document.body).getPropertyValue('--bg')`); await shot('09-home-dark');
  R.back = await J(`go('note',{path:'Study/Biology.md'}); back(); return NAV.view`);
  R.reload = await J(`location.reload(); return 1`); await W(1500);
  R.afterReload = await J(`return S.notes.size+' notes, view='+NAV.view+' sync='+!!syncCfg()`);
  console.log('RESULT ' + JSON.stringify(R, null, 1) + '\nERRORS ' + JSON.stringify(errors));
  app.exit(0);
});
