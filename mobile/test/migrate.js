const { app, BrowserWindow } = require('electron'); const path = require('path');
const { createGitHub, staticServer } = require('./fakegithub');
const gh = createGitHub({ 'Study/Old.md': '# Old\n\nFrom GitHub\n' });
app.whenReady().then(async () => {
  await new Promise((r) => gh.server.listen(0, '127.0.0.1', r)); const api = 'http://127.0.0.1:' + gh.server.address().port;
  const st = staticServer(path.join(__dirname, '..', 'www')); await new Promise((r) => st.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + st.address().port;
  const win = new BrowserWindow({ width: 412, height: 900, show: false, webPreferences: { partition: 'mig-' + Date.now() } });
  const J = (js) => win.webContents.executeJavaScript(`(async()=>{try{${js}}catch(e){return 'ERR '+e.stack}})()`);
  await win.loadURL(base + '/icon.png');
  await J(`localStorage.setItem('pendown.settings', JSON.stringify({ theme:'nord', dark:true, sync:{ owner:'me', repo:'vault', token:'good-token', branch:'main', api:'${api}' } }));
    await new Promise((res)=>{ const r=indexedDB.open('pendown',1); r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'path'}); r.onsuccess=()=>{ const t=r.result.transaction('files','readwrite'); const s=t.objectStore('files');
      s.put({path:'Study/Old.md',content:'# Old\\n\\nFrom GitHub\\n',base:'x',deleted:false,mtime:1}); s.put({path:'Phone only.md',content:'# Written on old app\\n',base:null,deleted:false,dirty:true,mtime:2}); t.oncomplete=()=>{r.result.close();res();}; }; }); return 1`);
  await win.loadURL(base + '/index.html'); await new Promise((r) => setTimeout(r, 3500));
  const out = await J(`return 'notes='+[...S.notes.keys()].join(',')+' git='+JSON.stringify(S.settings.git&&{c:S.settings.git.connected,u:S.settings.git.url})+' theme='+S.settings.theme+' dark='+S.settings.dark`);
  const files = await fetch(api + '/_test/files').then((r) => r.json());
  console.log('RESULT', out, '| on GitHub:', Object.keys(files).join(', '));
  app.exit(0);
});
