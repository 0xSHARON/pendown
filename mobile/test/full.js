// The full PEN DOWN app as it runs on Android, at phone size, against a fake GitHub.
const { app, BrowserWindow, session } = require('electron'); const fs = require('fs'); const path = require('path');
const { createGitHub, staticServer } = require('./fakegithub');
const SHOTS = path.join(__dirname, 'shots-full'); fs.rmSync(SHOTS, { recursive: true, force: true }); fs.mkdirSync(SHOTS, { recursive: true });
const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const wd = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()];
const gh = createGitHub({
  [`01 Daily/2026/12-December/${d(0)}-${wd}.md`]: `# Today\n\n- [ ] Revise chapter 3 📅 ${d(0)}\n- [x] Morning pages\n`,
  'Study/Cell Biology.md': `# Cell Biology\n\nSee [[Genetics]]. #study\n\n![[cell.png]]\n\nPDF: [[Cell Notes.pdf#page=2]]\n\nWhat is the powerhouse of the cell? :: Mitochondria\n\n> [!tip] Exam tip\n> Draw the diagram.\n\n\`\`\`chart\ntype: bar\nlabels: Mon, Tue, Wed\nHours: 2, 3, 1\n\`\`\`\n\n- [ ] Flashcards 📅 ${d(2)}\n`,
  'Study/Genetics.md': '# Genetics\n\nDNA → RNA → protein. [[Cell Biology]]\n',
  'Work/Plan.md': '# Plan\n\n```mermaid\nflowchart LR\n A --> B\n```\n',
  'Attachments/cell.png': fs.readFileSync('/tmp/cell.png'), 'PDFs/Cell Notes.pdf': fs.readFileSync('/tmp/cell.pdf'),
  'Board.canvas': JSON.stringify({ nodes: [{ id: 'a', type: 'text', text: '# Idea', x: 0, y: 0, width: 200, height: 90 }, { id: 'b', type: 'file', file: 'Study/Genetics.md', x: 260, y: 0, width: 220, height: 100 }], edges: [{ id: 'e', fromNode: 'a', fromSide: 'right', toNode: 'b', toSide: 'left' }] }),
  '.jotter/icons.json': JSON.stringify({ items: { 'folder:Study': { i: '📚', c: '#22C55E' } }, rules: [], recent: [], pinned: [] })
});
app.whenReady().then(async () => {
  await new Promise((r) => gh.server.listen(0, '127.0.0.1', r)); const api = 'http://127.0.0.1:' + gh.server.address().port;
  const st = staticServer(path.join(__dirname, '..', 'www')); await new Promise((r) => st.listen(0, '127.0.0.1', r));
  const win = new BrowserWindow({ width: 412, height: 915, show: false, webPreferences: { partition: 'phone-' + Date.now() } });
  const errors = []; win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message.slice(0, 260)); });
  const J = (js) => win.webContents.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
  const W = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = async (n) => { await J(`document.getElementById('toast')?.classList.add('hidden')`); await W(150); fs.writeFileSync(path.join(SHOTS, n + '.png'), (await win.webContents.capturePage()).toPNG()); };
  const srv = (p, body) => fetch(api + p, { method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined }).then((r) => r.json());
  await win.loadURL('http://127.0.0.1:' + st.address().port + '/index.html'); await W(2500);
  const R = {};
  R.start = await J(`return 'view='+S.view+' mobile='+document.body.classList.contains('mobile')+' notes='+S.notes.size+' bars='+!!document.getElementById('mbar')+!!document.getElementById('mnav')`);
  await shot('01-dashboard-empty');
  R.connect = await J(`await saveSettings({git:{api:'${api}'}}); S.settings=await api.getSettings(); window.confirmBox=async()=>true; window.ask=async()=>'good-token'; const r=await api.gitConnect('https://github.com/me/vault'); await loadVault(); renderAll(); return JSON.stringify(r)+' notes='+S.notes.size+' att='+S.attachments.length`);
  await W(800); await shot('02-dashboard');
  R.drawer = await J(`document.querySelector('[data-m=drawer]').click(); await new Promise(r=>setTimeout(r,400)); return document.body.classList.contains('drawer-open')+' rows='+document.querySelectorAll('#sidebar .t-row').length`); await shot('03-drawer');
  R.openFromTree = await J(`document.querySelector('.t-folder[data-tfolder="Study"]').click(); await new Promise(r=>setTimeout(r,300)); document.querySelector('.t-file[data-tpath="Study/Cell Biology.md"]').click(); await new Promise(r=>setTimeout(r,600)); return S.current+' drawer='+document.body.classList.contains('drawer-open')`);
  R.note = await J(`openNote('Study/Cell Biology.md','preview'); await new Promise(r=>setTimeout(r,1200)); const img=document.querySelector('.md img.embed-img'); return 'img='+(img&&img.src.slice(0,5))+' loaded='+(img&&img.naturalWidth)+' chart='+!!document.querySelector('.md svg, .md .chart')+' callout='+!!document.querySelector('.callout')`);
  await shot('04-note');
  R.edit = await J(`setMode('edit'); await new Promise(r=>setTimeout(r,400)); const ed=document.querySelector('textarea.editor'); ed.value+='\\nEdited on the phone.'; ed.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,1500)); return S.notes.get('Study/Cell Biology.md').content.includes('Edited on the phone')`).catch(e=>'x '+e);
  await shot('05-edit');
  R.pdf = await J(`openPdf('PDFs/Cell Notes.pdf',2); await new Promise(r=>setTimeout(r,3500)); return 'canvases='+document.querySelectorAll('.pdf-page canvas').length+' of='+document.getElementById('pdfOf').textContent+' page='+document.getElementById('pdfPage').value`);
  await shot('06-pdf');
  R.canvas = await J(`openAttachment('Board.canvas'); await new Promise(r=>setTimeout(r,1000)); return 'nodes='+document.querySelectorAll('.cv-node').length`); await shot('07-canvas');
  R.attach = await J(`const r=await api.saveFile('Attachments','phone photo.png', new Uint8Array([137,80,78,71,13,10,26,10,1,2,3,250]).buffer); return r.path`);
  R.icons = await J(`return JSON.stringify(ICONS.items['folder:Study']||null)`);
  await srv('/_test/pc', { 'Work/From PC.md': '# From PC\n\nWritten on the PC.\n' });
  R.sync2 = await J(`const r=await api.gitSync(); await loadVault(); renderAll(); return JSON.stringify(r)+' fromPC='+S.notes.has('Work/From PC.md')`);
  const files = await srv('/_test/files');
  R.server = { edited: (files['Study/Cell Biology.md'] || '').includes('Edited on the phone'), photo: files['Attachments/phone photo.png'] || null, pdfIntact: files['PDFs/Cell Notes.pdf'], png: files['Attachments/cell.png'] };
  R.themes = await J(`go('themes'); await new Promise(r=>setTimeout(r,800)); return document.querySelectorAll('.th-card').length`); await shot('08-themes');
  R.dark = await J(`await setTheme('tokyonight'); await saveSettings({dark:true}); go('dashboard'); await new Promise(r=>setTimeout(r,1500)); return 'ok'`); await shot('09-dashboard-dark');
  R.docs = await J(`go('docs'); await new Promise(r=>setTimeout(r,600)); return document.querySelectorAll('.doc-sec').length`); await shot('10-docs');
  R.settings = await J(`await setTheme('pendown'); await saveSettings({dark:false}); go('settings'); await new Promise(r=>setTimeout(r,1200)); return document.getElementById('gitBox').innerText.slice(0,120).replace(/\\n/g,' | ')`); await shot('11-settings');
  R.pages = await J(`document.querySelector('[data-m=pages]').click(); await new Promise(r=>setTimeout(r,300)); return document.querySelectorAll('.mgrid button').length`); await shot('12-pages');
  R.back = await J(`PD_back(); const a=!!document.querySelector('.msheet-wrap'); openNote('Study/Genetics.md'); openNote('Work/Plan.md'); PD_back(); return 'sheetClosed='+!a+' now='+S.current`);
  R.graph = await J(`go('graph'); await new Promise(r=>setTimeout(r,800)); return 'ok'`); await shot('13-graph');
  R.tasks = await J(`go('tasks'); await new Promise(r=>setTimeout(r,500)); return document.querySelectorAll('.task-row').length`); await shot('14-tasks');
  R.calendar = await J(`go('calendar'); await new Promise(r=>setTimeout(r,500)); return 'ok'`); await shot('15-calendar');
  R.reload = await J(`location.reload(); return 1`); await W(2500);
  R.afterReload = await J(`return S.notes.size+' notes, git='+!!(S.settings.git&&S.settings.git.connected)+' att='+S.attachments.length`);
  console.log('RESULT ' + JSON.stringify(R, null, 1) + '\nERRORS ' + JSON.stringify([...new Set(errors)].slice(0, 12), null, 1));
  app.exit(0);
});
