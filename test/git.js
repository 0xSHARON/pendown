// GitHub sync test against a local bare repository standing in for GitHub.
const { app } = require('electron');
const fs = require('fs');
const which = process.env.VAULT; const tmp = '/tmp/jgit';
fs.mkdirSync(tmp + '/user-' + which, { recursive: true });
fs.writeFileSync(tmp + '/user-' + which + '/settings.json', JSON.stringify({ vault: tmp + '/vault-' + which }));
app.setPath('userData', tmp + '/user-' + which);
require('../main.js');
app.on('browser-window-created', (_e, win) => {
  win.webContents.on('did-finish-load', async () => {
    await new Promise((r) => setTimeout(r, 1200));
    const out = await win.webContents.executeJavaScript(process.env.JS);
    console.log('RESULT ' + JSON.stringify(out));
    app.exit(0);
  });
});
