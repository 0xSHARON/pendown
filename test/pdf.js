const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const tmp = '/tmp/jtpdf'; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp + '/vault/PDFs', { recursive: true }); fs.mkdirSync(tmp + '/user');
fs.copyFileSync('/tmp/cell.pdf', tmp + '/vault/PDFs/Cell Notes.pdf'); fs.writeFileSync(tmp + '/vault/Study.md', '# Study\n\nSee [[Cell Notes.pdf#page=2]]\n');
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: tmp + '/vault' }));
app.setPath('userData', tmp + '/user'); require('../main.js');
const errors = [];
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message.slice(0, 200)); });
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents, W = (ms) => new Promise((r) => setTimeout(r, ms));
    const J = (js) => wc.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
    await W(1500); const R = {};
    R.open = await J(`openPdf('PDFs/Cell Notes.pdf', 1); await new Promise(r=>setTimeout(r,3500)); return 'canvases='+document.querySelectorAll('.pdf-page canvas').length+' '+document.getElementById('pdfOf').textContent`);
    fs.writeFileSync(path.join(__dirname, 'shots', 'pdf-desktop.png'), (await wc.capturePage()).toPNG());
    R.link = await J(`openNote('Study.md','preview'); await new Promise(r=>setTimeout(r,300)); document.querySelector('.md a.wikilink, .md a[data-link]').click(); await new Promise(r=>setTimeout(r,3000)); return S.view+' page='+document.getElementById('pdfPage').value`);
    R.notes = await J(`document.getElementById('pdfAddPage').click(); await new Promise(r=>setTimeout(r,900)); return JSON.stringify(S.notes.get(pdfNotePath('PDFs/Cell Notes.pdf'))?.content||'')`);
    console.log('RESULT ' + JSON.stringify(R) + '\nERRORS ' + JSON.stringify(errors)); app.exit(0);
  });
});
