const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const tmp = '/tmp/jm'; fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp + '/user', { recursive: true });
fs.cpSync(path.join(__dirname, 'fixtures'), tmp + '/vault', { recursive: true });
fs.writeFileSync(tmp + '/vault/Viz.md', '# Visuals\n\nThis is ==important== text.\n\n```chart\ntype: bar\ntitle: Study hours\nlabels: Mon, Tue, Wed\nMaths: 2, 3, 1\nPhysics: 1, 2, 2\n```\n\n```chart\ntype: donut\nlabels: Rent, Food, Fun\nSpend: 50, 30, 20\n```\n\n```timeline\n2026-01-10 | Started course | Week 1\n2026-03-01 | Mid exam\n2026-06-01 | Finals\n```\n\n```mermaid\nflowchart LR\n  A[Idea] --> B[Draft] --> C[Done]\n```\n\n## Plan\n- Read\n  - Chapter 1\n  - Chapter 2\n- Practice\n\n## Review\n- Flashcards\n');
fs.writeFileSync(tmp + '/vault/Table.md', '| Name | Score |\n| --- | --- |\n| Asha | 9 |\n');
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: tmp + '/vault' }));
app.setPath('userData', tmp + '/user'); require('../main.js');
const errors = [];
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message); });
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const shot = async (n) => fs.writeFileSync(path.join(__dirname, 'shots', 'm-' + n + '.png'), (await wc.capturePage()).toPNG());
    const run = (js) => wc.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
    const key = (k, mods = {}) => `document.getElementById('editor').dispatchEvent(new KeyboardEvent('keydown',{key:'${k}',bubbles:true,cancelable:true,${Object.entries(mods).map(([a, b]) => a + ':' + b).join(',')}}));`;
    await sleep(1200);
    const steps = [
      ['viz', `openNote('Viz.md','preview'); await new Promise(r=>setTimeout(r,2500)); return [document.querySelectorAll('#preview .viz.chart svg').length, document.querySelectorAll('#preview .timeline li').length, !!document.querySelector('#preview .mermaid-box svg'), document.querySelector('#preview mark')?.textContent].join(' | ')`],
      ['viz2', `document.getElementById('previewScroll').scrollTop=600; await new Promise(r=>setTimeout(r,200))`],
      ['map', `setMode('map'); await new Promise(r=>setTimeout(r,300)); return document.querySelectorAll('#mapView rect').length + ' nodes'`],
      ['table', `openNote('Table.md','edit'); await new Promise(r=>setTimeout(r,200)); const ed=document.getElementById('editor'); ed.selectionStart=ed.selectionEnd=ed.value.indexOf('9')+1; ${key('Tab')} await new Promise(r=>setTimeout(r,100)); ed.setRangeText('Ravi', ed.selectionStart, ed.selectionEnd, 'end'); ed.dispatchEvent(new Event('input')); ${key('Tab')} ed.setRangeText('10', ed.selectionStart, ed.selectionEnd, 'end'); ed.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,100)); return ed.value`],
      ['dates', `const ed=document.getElementById('editor'); ed.selectionStart=ed.selectionEnd=ed.value.length; ed.setRangeText('\\nDue @tomorrow ', ed.value.length, ed.value.length, 'end'); ed.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,100)); return ed.value.split('\\n').pop() + ' (tomorrow=' + addDays(today(),1) + ')'`],
      ['emoji', `const ed=document.getElementById('editor'); ed.setRangeText(' :rock', ed.value.length, ed.value.length, 'end'); ed.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,100)); const s=document.querySelector('.suggest')?.innerText.split('\\n').slice(0,3).join(' / '); ${key('Enter')} await new Promise(r=>setTimeout(r,100)); return s + ' => ' + ed.value.split('\\n').pop()`],
      ['lines', `const ed=document.getElementById('editor'); ed.value='one\\ntwo\\nthree'; ed.dispatchEvent(new Event('input')); ed.selectionStart=ed.selectionEnd=5; ${key('ArrowUp', { altKey: true })} const a=ed.value; ${key('ArrowDown', { altKey: true, shiftKey: true })} return JSON.stringify([a, ed.value])`],
      ['tidy', `const ed=document.getElementById('editor'); ed.value='#Title\\n* item   \\n+ other\\n\\n\\n\\n## Sub\\ntext'; ed.dispatchEvent(new Event('input')); await saveNow(S.current, ed.value); await tidyNote(); return JSON.stringify(S.notes.get(S.current).content)`],
      ['pastelink', `setMode('edit'); await new Promise(r=>setTimeout(r,100)); const ed=document.getElementById('editor'); ed.value='Read the guide today'; ed.dispatchEvent(new Event('input')); ed.selectionStart=9; ed.selectionEnd=14; const dt=new DataTransfer(); dt.setData('text/plain','https://example.com/guide'); ed.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true})); return ed.value`],
      ['scratch', `await toggleScratch(true); const ta=document.querySelector('#scratch textarea'); ta.value='quick idea'; ta.dispatchEvent(new Event('input')); await new Promise(r=>setTimeout(r,600)); return await window.jotter.readFile('.jotter/scratchpad.md')`],
      ['panels', `document.getElementById('scratch').remove(); await togglePanel('left'); await togglePanel('right'); await new Promise(r=>setTimeout(r,200)); const r=[getComputedStyle(document.getElementById('sidebar')).display, getComputedStyle(document.getElementById('right')).display].join(','); return r`],
      ['features', `await togglePanel('left'); await togglePanel('right'); go('features'); await new Promise(r=>setTimeout(r,300)); return FEATURES.filter(f=>featureOn(f[0])).length + ' on of ' + FEATURES.length`]
    ];
    const results = {};
    for (const [n, js] of steps) { results[n] = (await run(js)) ?? 'ok'; await sleep(300); await shot(n); }
    fs.writeFileSync(path.join(__dirname, 'result-more.json'), JSON.stringify({ results, errors }, null, 2));
    app.exit(0);
  });
});
