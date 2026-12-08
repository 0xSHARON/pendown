const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const tmp = '/tmp/jt8'; fs.rmSync(tmp, { recursive: true, force: true });
const V = tmp + '/vault'; const mk = (p, c) => { fs.mkdirSync(path.dirname(V + '/' + p), { recursive: true }); fs.writeFileSync(V + '/' + p, c || '# x\n'); };
const today = new Date(); const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const t = ymd(today); const wd = today.toLocaleDateString('en-US', { weekday: 'long' });
if (!process.env.EMPTY) {
  mk(`01 Daily/2026/12-December/${t}-${wd}.md`, `# ${t}\n\n- [ ] Revise chapter 3 📅 ${t}\n- [ ] Call mentor\n- [x] Gym\n\nWrote some notes today about cells and DNA.`);
  mk('01 Daily/2026/12-December/2026-12-07-Monday.md', '# Monday\n\n- [x] Read paper\n');
  mk('00 Dashboard/Welcome.md', '# Welcome\n\nStart here. See [[Biology]].');
  mk('Study/Biology.md', '# Biology\n\n- [ ] Flashcards for organelles 📅 2026-12-10\n\nQ:: What is the powerhouse of the cell?\nA:: Mitochondria');
  mk('Work/Q1 plan.md', '# Q1 plan\n\n- [ ] Draft roadmap 📅 2026-12-05\n- [ ] Hire designer 📅 2026-12-12\n');
  mk('Dev/Ideas.md', '# Ideas\n\nA very long note title test and some words.');
}
fs.mkdirSync(tmp + '/user', { recursive: true });
fs.writeFileSync(tmp + '/user/settings.json', JSON.stringify({ vault: V, dark: !!process.env.DARK, theme: process.env.THEME || 'pendown' }));
app.setPath('userData', tmp + '/user'); require('../main.js');
const errors = [];
app.on('browser-window-created', (_e, win) => {
  if (process.env.W) win.setSize(+process.env.W, 820);
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message); });
  win.webContents.on('did-finish-load', async () => {
    const wc = win.webContents, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    await sleep(1400);
    const r = await wc.executeJavaScript(`(async()=>{ go('dashboard'); await new Promise(r=>setTimeout(r,400));
      const over=[...document.querySelectorAll('#main *')].filter(e=>e.scrollWidth>e.clientWidth+2 && getComputedStyle(e).overflowX==='visible' && e.clientWidth>0).slice(0,6).map(e=>e.className||e.tagName);
      const daily=document.querySelector('.today-card');
      const capIn=document.getElementById('capIn'); if(capIn&&!false){} 
      const before=[...S.notes.keys()].length; capIn.value='Captured idea'; document.getElementById('capture').requestSubmit(); await new Promise(r=>setTimeout(r,600));
      const after=[...S.notes.keys()].length; const dn=S.notes.get(findDaily(today()));
      return JSON.stringify({capture: 'notes '+before+'->'+after+' inDaily='+!!(dn&&dn.content.includes('Captured idea'))+' path='+(dn&&dn.path), due:[...document.querySelectorAll('.task-row .pill')].map(p=>p.textContent), recent:[...document.querySelectorAll('.note-card .s')].map(x=>x.textContent).slice(0,4), daily: daily && daily.innerText.replace(/\\n/g,' | '), over, stats:[...document.querySelectorAll('.stat')].map(s=>s.innerText.replace(/\\n/g,' ')), notebooks:[...document.querySelectorAll('.bar i')].map(i=>i.style.background)}); })()`);
    fs.writeFileSync(path.join(__dirname, 'shots', 'dash-' + (process.env.TAG || 'x') + '.png'), (await wc.capturePage()).toPNG());
    console.log('RESULT ' + r + ' ERR ' + JSON.stringify(errors)); app.exit(0);
  });
});
