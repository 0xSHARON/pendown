const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const tmp = '/tmp/jx'; fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp + '/user', { recursive: true }); fs.mkdirSync(tmp + '/vault/PDFs', { recursive: true });
fs.copyFileSync('/tmp/lecture.pdf', tmp + '/vault/PDFs/Lecture 1.pdf');
fs.writeFileSync(tmp + '/vault/Biology.md', '# Biology\n\nMitochondria produce ATP through cellular respiration. Revise this before the exam.\n\nSee [[Lecture 1.pdf#page=2]] for the diagram.\n');
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: tmp + '/vault' }));
app.setPath('userData', tmp + '/user'); require('../main.js');
const errors = [];
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message); });
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const shot = async (n) => fs.writeFileSync(path.join(__dirname, 'shots', 'x-' + n + '.png'), (await wc.capturePage()).toPNG());
    const run = (js) => wc.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
    await sleep(1200);
    const steps = [
      ['board', `await writeNote('Boards/Exam prep.md','---\\nkanban: board\\n---\\n## To do\\n- [ ] Revise [[Biology]]\\n- [ ] Past papers\\n\\n## Doing\\n\\n## Done\\n'); S.mode='preview'; openNote('Boards/Exam prep.md'); await new Promise(r=>setTimeout(r,300));
        const f=document.querySelector('form[data-kadd="1"]'); f.querySelector('input').value='Flashcards'; f.requestSubmit(); await new Promise(r=>setTimeout(r,400));
        const card=document.querySelector('[data-card="0:0"]'); const dt=new DataTransfer(); card.dispatchEvent(new DragEvent('dragstart',{dataTransfer:dt,bubbles:true})); const col=document.querySelector('.kcol[data-col="2"]'); col.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true})); await new Promise(r=>setTimeout(r,400));
        return S.notes.get('Boards/Exam prep.md').content`],
      ['sketch', `openNote('Biology.md','edit'); await new Promise(r=>setTimeout(r,200)); const ed=document.getElementById('editor'); ed.selectionStart=ed.selectionEnd=ed.value.length; applyFormat('sketch'); await new Promise(r=>setTimeout(r,400));
        const svg=document.getElementById('skCanvas'); const R=svg.getBoundingClientRect(); const P=(t,x,y)=>svg.dispatchEvent(new PointerEvent(t,{clientX:R.left+x,clientY:R.top+y,pointerId:1,bubbles:true}));
        P('pointerdown',100,100); for(let i=0;i<20;i++) P('pointermove',100+i*10,100+Math.sin(i/3)*30); P('pointerup',300,100);
        document.querySelector('[data-tool=rect]').click(); P('pointerdown',350,60); P('pointermove',520,160); P('pointerup',520,160);
        document.querySelector('[data-tool=arrow]').click(); document.querySelector('[data-color="#C2413B"]').click(); P('pointerdown',300,200); P('pointermove',420,260); P('pointerup',420,260);
        await new Promise(r=>setTimeout(r,200)); document.querySelector('[data-sk=save]').click(); await new Promise(r=>setTimeout(r,500)); setMode('preview'); await new Promise(r=>setTimeout(r,300));
        return document.querySelectorAll('.sketch svg *').length + ' svg shapes'`],
      ['pdfs', `go('pdfs'); return S.attachments.map(a=>a.path).join()`],
      ['pdfview', `openPdf('PDFs/Lecture 1.pdf',2); await new Promise(r=>setTimeout(r,2500)); document.getElementById('pdfAddPage').click(); document.getElementById('pdfNotes').value += 'Diagram of the cell'; document.getElementById('pdfNotes').dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,900)); return S.notes.get('PDF notes/Lecture 1 notes.md') ? S.notes.get('PDF notes/Lecture 1 notes.md').content : 'none'`],
      ['pdflink', `openNote('Biology.md','preview'); await new Promise(r=>setTimeout(r,200)); const a=[...document.querySelectorAll('a.wikilink')].find(x=>x.dataset.link.includes('pdf')); a.click(); await new Promise(r=>setTimeout(r,500)); return S.view + ' ' + JSON.stringify(S.pdf)`],
      ['ask', `go('ask'); await new Promise(r=>setTimeout(r,300)); document.getElementById('askQ').value='how is ATP made?'; document.getElementById('askForm').requestSubmit(); await new Promise(r=>setTimeout(r,500)); return askState.passages.map(p=>p.note.name+': '+p.text.slice(0,50)).join(' | ')`],
      ['features', `go('features'); return FEATURES.filter(f=>!f[5]).length + ' planned left'`]
    ];
    const results = {};
    for (const [n, js] of steps) { results[n] = (await run(js)) ?? 'ok'; await sleep(400); await shot(n); }
    fs.writeFileSync(path.join(__dirname, 'result-extras.json'), JSON.stringify({ results, errors }, null, 2));
    app.exit(0);
  });
});
