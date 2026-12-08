// Builds mobile/www from the PC app (renderer/) plus the Android layer (android-src/), so the phone runs the same app.
// Run: node mobile/build-www.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'renderer'), OUT = path.join(__dirname, 'www'), AND = path.join(__dirname, 'android-src');
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true });
for (const f of fs.readdirSync(AND)) fs.copyFileSync(path.join(AND, f), path.join(OUT, f));
// pdf.js for the PDF reader
const pdfDir = path.join(OUT, 'vendor', 'pdfjs'); fs.mkdirSync(pdfDir, { recursive: true });
const pdfSrc = path.join(__dirname, 'node_modules', 'pdfjs-dist');
// .js (not .mjs) so Android's built-in web server sends them as JavaScript
for (const [f, to] of [['build/pdf.min.mjs', 'pdf.min.js'], ['build/pdf.worker.min.mjs', 'pdf.worker.min.js'], ['LICENSE', 'LICENSE']]) fs.copyFileSync(path.join(pdfSrc, f), path.join(pdfDir, to));
// Starter templates (same as the PC's first run)
const seed = {}; const walk = (d, rel) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name), r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) walk(p, r); else if (e.name.endsWith('.md')) seed[r] = fs.readFileSync(p, 'utf8'); } };
walk(path.join(ROOT, 'seed'), '');
fs.writeFileSync(path.join(OUT, 'seed.js'), 'window.PD_SEED = ' + JSON.stringify(seed) + ';\n');
// index.html: phone viewport, CSP for GitHub + Claude API + blob files, and the Android layer around the app
let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https: http:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' blob: https://api.github.com https://api.anthropic.com http://127.0.0.1:* http://localhost:*; frame-src https:">`);
html = html.replace('<head>', '<head>\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">');
html = html.replace(/(<link[^>]+styles\.css[^>]*>)/, '$1\n<link rel="stylesheet" href="android.css">');
const first = html.indexOf('<script');
html = html.slice(0, first) + '<script src="seed.js"></script>\n<script src="android-sync.js"></script>\n<script src="android-bridge.js"></script>\n' + html.slice(first);
html = html.replace('</body>', '<script src="android-ui.js"></script>\n</body>');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log('www built from renderer/ + android-src/');
