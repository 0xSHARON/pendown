const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const tmp = '/tmp/jc'; fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp + '/user', { recursive: true });
fs.cpSync(path.join(__dirname, 'fixtures'), tmp + '/vault', { recursive: true });
fs.writeFileSync(tmp + '/vault/Long read.md', '# Chapter one\n\n' + 'Words go here. '.repeat(400) + '\n\n## Part two\n\n' + 'More words. '.repeat(400));
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: tmp + '/vault', homepage: 'last', recent: ['Study/Cell biology.md'], starred: ['Life/Habits.md', 'Dev/Retry with backoff.md'] }));
app.setPath('userData', tmp + '/user'); require('../main.js');
const errors = [];
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message); });
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const shot = async (n) => fs.writeFileSync(path.join(__dirname, 'shots', 'c-' + n + '.png'), (await wc.capturePage()).toPNG());
    const run = (js) => wc.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
    await sleep(1500);
    const P = (t, x, y, extra = '') => `w.dispatchEvent(new PointerEvent('${t}',{clientX:R.left+${x},clientY:R.top+${y},pointerId:1,bubbles:true${extra}}));`;
    const steps = [
      ['homepage', `return S.view + ' ' + S.current`],
      ['history', `openNote('Work/Offline sync.md'); go('tasks'); histGo(-1); const a=S.current+'|'+S.view; histGo(-1); const b=S.current; histGo(1); return a+' then '+b+' then '+S.current`],
      ['crumbs', `openNote('Work/Offline sync.md','preview'); await new Promise(r=>setTimeout(r,100)); return document.querySelector('.crumb').innerText`],
      ['starkeys', `document.dispatchEvent(new KeyboardEvent('keydown',{key:'2',ctrlKey:true,bubbles:true})); return S.current`],
      ['headsearch', `palette(true); const q=document.getElementById('pq'); q.value='#part'; q.dispatchEvent(new Event('input')); const t=document.getElementById('pr').innerText; q.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'})); await new Promise(r=>setTimeout(r,300)); return t.replace(/\\n/g,' ') + ' -> ' + S.current`],
      ['status', `const sc=document.getElementById('previewScroll'); sc.scrollTop=sc.scrollHeight/2; sc.dispatchEvent(new Event('scroll')); await new Promise(r=>setTimeout(r,200)); return document.getElementById('status').innerText.replace(/\\n/g,' | ')`],
      ['canvasNew', `window.ask=async()=>'Exam plan'; await newCanvas(); await new Promise(r=>setTimeout(r,400)); return S.view+' '+CV.path+' nodes='+CV.data.nodes.length`],
      ['canvasEdit', `const w=document.getElementById('cvWrap'); const R=w.getBoundingClientRect(); w.dispatchEvent(new MouseEvent('dblclick',{clientX:R.left+150,clientY:R.top+120,bubbles:true})); await new Promise(r=>setTimeout(r,100)); const ta=document.querySelector('.cv-edit'); ta.value='## Revise\\n- [[Cell biology]]'; ta.blur(); await new Promise(r=>setTimeout(r,100));
         const n2=CV.data.nodes[1]; addNode({type:'file',file:'Study/Cell biology.md',x:n2.x+420,y:n2.y,width:300,height:200}); await new Promise(r=>setTimeout(r,100));
         const el=document.querySelector('[data-nid="'+n2.id+'"] .cv-right'); const r=el.getBoundingClientRect(); const tgt=document.querySelector('[data-nid="'+CV.data.nodes[2].id+'"]').getBoundingClientRect();
         ${'w.dispatchEvent(new PointerEvent("pointerdown",{clientX:r.left+5,clientY:r.top+5,pointerId:1,bubbles:true}));'} el.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+5,clientY:r.top+5,pointerId:1,bubbles:true}));
         w.dispatchEvent(new PointerEvent('pointermove',{clientX:tgt.left+50,clientY:tgt.top+50,pointerId:1,bubbles:true})); w.dispatchEvent(new PointerEvent('pointerup',{clientX:tgt.left+50,clientY:tgt.top+50,pointerId:1,bubbles:true}));
         addNode({type:'group',label:'Week 1',x:-260,y:-160,width:1200,height:560}); CV.sel.clear(); cvFit(); await new Promise(r=>setTimeout(r,700));
         return 'nodes='+CV.data.nodes.length+' edges='+CV.data.edges.length+' saved='+(JSON.parse(await window.jotter.readFile(CV.path)).nodes.length)`],
      ['canvasMove', `const w=document.getElementById('cvWrap'); const n=CV.data.nodes.find(x=>x.type==='file'); const el=document.querySelector('[data-nid="'+n.id+'"]').getBoundingClientRect(); const x0=n.x;
         el && w.dispatchEvent(new PointerEvent('pointerdown',{clientX:el.left+60,clientY:el.top+60,pointerId:1,bubbles:true})); document.querySelector('[data-nid="'+n.id+'"]').dispatchEvent(new PointerEvent('pointerdown',{clientX:el.left+60,clientY:el.top+60,pointerId:1,bubbles:true}));
         w.dispatchEvent(new PointerEvent('pointermove',{clientX:el.left+120,clientY:el.top+90,pointerId:1,bubbles:true})); w.dispatchEvent(new PointerEvent('pointerup',{clientX:el.left+120,clientY:el.top+90,pointerId:1,bubbles:true}));
         const moved=n.x-x0; cvUndo(); return 'moved '+moved+' undo back to '+(CV.data.nodes.find(x=>x.type==='file').x===x0)`],
      ['present', `cvPresent(); await new Promise(r=>setTimeout(r,300)); return document.getElementById('cvZoom').textContent`],
      ['canvasList', `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); go('canvases'); await new Promise(r=>setTimeout(r,200)); return document.querySelector('.page-in').innerText.slice(0,160)`],
      ['features', `go('features'); return FEATURES.filter(f=>featureOn(f[0])).length + ' on of ' + FEATURES.length`]
    ];
    const results = {};
    for (const [n, js] of steps) { results[n] = (await run(js)) ?? 'ok'; await sleep(300); await shot(n); }
    fs.writeFileSync(path.join(__dirname, 'result-canvas.json'), JSON.stringify({ results, errors }, null, 2));
    app.exit(0);
  });
});
