// Real touch input (Chrome DevTools Protocol) on the Android build at phone size.
const { app, BrowserWindow } = require('electron'); const fs = require('fs'); const path = require('path');
const { staticServer } = require('./fakegithub');
app.whenReady().then(async () => {
  const st = staticServer(path.join(__dirname, '..', 'www')); await new Promise((r) => st.listen(0, '127.0.0.1', r));
  const win = new BrowserWindow({ width: 412, height: 915, show: true, webPreferences: { partition: 'touch-' + Date.now(), backgroundThrottling: false } });
  const errors = []; win.webContents.on('console-message', (e) => { if (e.level === 'error' || /dnd-poly/.test(e.message)) errors.push(e.message.slice(0, 200)); });
  await win.loadURL('http://127.0.0.1:' + st.address().port + '/index.html'); await new Promise((r) => setTimeout(r, 1500));
  const wc = win.webContents, dbg = wc.debugger; dbg.attach('1.3');
  await dbg.sendCommand('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await dbg.sendCommand('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' });
  const W = (ms) => new Promise((r) => setTimeout(r, ms));
  const J = (js) => wc.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
  const touch = (type, pts) => dbg.sendCommand('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  const rect = async (sel) => JSON.parse(await J(`const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return JSON.stringify([b.x+b.width/2,b.y+b.height/2])`));
  async function holdDrag(from, to) { await touch('touchStart', [from]); await W(600); const steps = 12; for (let i = 1; i <= steps; i++) { await touch('touchMove', [[from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps]]); await W(40); } await W(600); await touch('touchEnd', []); await W(600); }
  const R = {};
  await J(`await api.write('Study/Planner.md','---\\nkanban-plugin: basic\\n---\\n\\n## To do\\n\\n- [ ] Card A\\n- [ ] Card B\\n\\n## Done\\n\\n'); await api.write('Inbox.md','# Inbox\\n'); await api.write('Study/x.md','x'); await api.write('Graph/A.md','[[B]] [[C]]'); await api.write('Graph/B.md','[[C]]'); await api.write('Graph/C.md','c'); await api.write('Board.canvas', JSON.stringify({nodes:[{id:'a',type:'text',text:'Hi',x:0,y:0,width:160,height:80}],edges:[]})); await loadVault(); renderAll(); return 1`);
  await J(`window.__ev=[]; ['touchstart','touchmove','touchend','touchcancel','dragstart','dragenter','dragover','drop','dragend','dragleave'].forEach(t=>document.addEventListener(t,e=>window.__ev.push(t+(t==='dragover'||t==='drop'||t==='dragend'?':'+(e.target.className||e.target.tagName).toString().slice(0,18)+':'+(e.dataTransfer&&e.dataTransfer.dropEffect):'')),true)); document.addEventListener('dragover',e=>{window.__last=e.defaultPrevented},false); return 1`);
  // 1) kanban: press-and-hold a card, drag it to the Done column
  await J(`openNote('Study/Planner.md','board'); await new Promise(r=>setTimeout(r,600)); return 1`);
  R.kanbanBefore = await J(`return [...document.querySelectorAll('.kb-col, .board-col, [data-col]')].map(c=>c.querySelectorAll('[data-card]').length).join('/')`);
  R.cols = await J(`return JSON.stringify({vw:innerWidth, cols:[...document.querySelectorAll('.kb-col, .board-col, [data-col]')].map(c=>{const b=c.getBoundingClientRect(); return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]})})`);
  const card = await rect('[data-card]'); const cols = JSON.parse(await J(`return JSON.stringify([...document.querySelectorAll('.kb-col, .board-col, [data-col]')].map(c=>{const b=c.getBoundingClientRect(); return [Math.min(b.x+b.width/2, innerWidth-30), b.y+Math.min(b.height-20,120)]}))`));
  await holdDrag(card, cols[1] || [card[0] + 250, card[1]]);
  R.events = await J(`const l=window.__ev.slice(-8); l.push('scroll='+document.querySelector('#board').scrollLeft+' cols='+[...document.querySelectorAll('.kcol')].map(c=>Math.round(c.getBoundingClientRect().left)).join(',')); window.__ev=[]; return l.join(' > ')`);
  R.kanbanAfter = await J(`return [...document.querySelectorAll('.kb-col, .board-col, [data-col]')].map(c=>c.querySelectorAll('[data-card]').length).join('/')+' | file has Done card: '+/## Done[\\s\\S]*Card A/.test(S.notes.get('Study/Planner.md').content)`);
  // 2) file tree: press-and-hold Inbox, drag onto the Study folder
  await J(`go('dashboard'); document.querySelector('[data-m=drawer]').click(); await new Promise(r=>setTimeout(r,500)); return 1`);
  await J(`document.querySelector('.t-file[data-tpath="Inbox.md"]').scrollIntoView({block:'center'}); await new Promise(r=>setTimeout(r,300)); return 1`);
  const note = await rect('.t-file[data-tpath="Inbox.md"]'), folder = await rect('.t-folder[data-tfolder="Study"]');
  R.rects = await J(`const a=document.querySelector('.t-file[data-tpath="Inbox.md"]').getBoundingClientRect(), f=document.querySelector('.t-folder[data-tfolder="Study"]').getBoundingClientRect(), s=document.getElementById('sidebar').getBoundingClientRect(); return JSON.stringify({note:[a.x,a.y,a.width,a.height].map(Math.round), folder:[f.x,f.y].map(Math.round), sidebar:[s.x,s.y,s.width,s.height].map(Math.round), vw:innerWidth, vh:innerHeight})`);
  R.underFinger = await J(`const e=document.elementFromPoint(`+note[0]+`,`+note[1]+`); return (e&&(e.id||e.className||e.tagName))+' | drawer='+document.body.classList.contains('drawer-open')+' at '+''`);
  await J(`window.__ev=[]; return 1`);
  await holdDrag(note, folder);
  R.treeEvents = await J(`const c={}; window.__ev.forEach(t=>c[t]=(c[t]||0)+1); return JSON.stringify(c)`);
  R.treeMove = await J(`return 'moved='+S.notes.has('Study/Inbox.md')+' old='+S.notes.has('Inbox.md')`);
  // 3) canvas: pinch out with two fingers
  await J(`document.body.classList.remove('drawer-open'); openAttachment('Board.canvas'); await new Promise(r=>setTimeout(r,800)); return 1`);
  const k0 = await J(`return CV.view.k`); const c = await rect('#cvWrap');
  await touch('touchStart', [[c[0] - 30, c[1]], [c[0] + 30, c[1]]]); for (let i = 1; i <= 10; i++) { await touch('touchMove', [[c[0] - 30 - i * 8, c[1]], [c[0] + 30 + i * 8, c[1]]]); await W(30); } await touch('touchEnd', []); await W(300);
  R.canvasPinch = `zoom ${(+k0).toFixed(2)} -> ${(+(await J(`return CV.view.k`))).toFixed(2)}`;
  // 4) graph: fits on screen, one-finger pan, pinch
  await J(`go('graph'); await new Promise(r=>setTimeout(r,2200)); return 1`);
  R.graphFit = await J(`const c=document.querySelector('#main canvas'); const b=c.getBoundingClientRect(); return 'canvas '+Math.round(b.width)+'x'+Math.round(b.height)`);
  const g = await rect('#main canvas');
  const v0 = await J(`return JSON.stringify(graphState.view)`);
  await touch('touchStart', [[g[0] + 100, g[1] + 150]]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [[g[0] + 100 - i * 10, g[1] + 150 - i * 5]]); await W(30); } await touch('touchEnd', []); await W(200);
  const v1 = await J(`return JSON.stringify(graphState.view)`);
  await touch('touchStart', [[g[0] - 30, g[1]], [g[0] + 30, g[1]]]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [[g[0] - 30 - i * 10, g[1]], [g[0] + 30 + i * 10, g[1]]]); await W(30); } await touch('touchEnd', []); await W(200);
  const v2 = await J(`return JSON.stringify(graphState.view)`);
  const p = (s) => JSON.parse(s);
  R.graphPan = `x ${p(v0).x.toFixed(0)} -> ${p(v1).x.toFixed(0)}`; R.graphPinch = `zoom ${p(v1).k.toFixed(2)} -> ${p(v2).k.toFixed(2)}`;
  fs.writeFileSync(path.join(__dirname, 'shots-full', 'graph-touch.png'), (await wc.capturePage()).toPNG());
  // 5) docs on the phone, version, menus
  R.docs = await J(`go('docs'); await new Promise(r=>setTimeout(r,400)); const t=document.querySelector('.doc-body').innerText; return 'keys section='+!!document.getElementById('doc-keys')+' status section='+!!document.getElementById('doc-status')+' says long-press='+/Long-press/.test(t)+' mentions Explorer='+/Explorer/.test(t)+' Ctrl+P='+/Ctrl\\s*\\+\\s*P/.test(t)`);
  R.about = await J(`go('settings'); await new Promise(r=>setTimeout(r,600)); return document.querySelector('.about-name').innerText.replace(/\\n/g,' ')`);
  R.menu = await J(`document.querySelector('[data-m=drawer]').click(); await new Promise(r=>setTimeout(r,300)); document.querySelector('.t-file').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:100,clientY:300})); await new Promise(r=>setTimeout(r,200)); const t=document.querySelector('.ctx-menu').innerText; hideMenu(); return 'Explorer='+/Explorer/.test(t)+' default app='+/default app/.test(t)+' items='+t.split('\\n').length`);
  R.secrets = await J(`await api.aiSetKey('sk-test'); return 'hasKey='+(await api.aiHasKey())+' plainStorage='+(localStorage.getItem('pendown.ai.key')!==null)+' (browser fallback; on Android it goes to the Keystore)'`);
  console.log('RESULT ' + JSON.stringify(R, null, 1) + '\nERRORS ' + JSON.stringify(errors)); app.exit(0);
});
