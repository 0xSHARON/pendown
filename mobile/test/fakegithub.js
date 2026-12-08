// A stand-in for the parts of GitHub's API the phone uses, with real Git blob ids.
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const toBuf = (s) => (Buffer.isBuffer(s) ? s : Buffer.from(s));
const blobSha = (s) => { const b = toBuf(s); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
const rand = () => crypto.randomBytes(20).toString('hex');
function createGitHub(initial) {
  const blobs = new Map(), trees = new Map(), commits = new Map(); let head = null; const log = [];
  const commitFiles = (files, parent) => { const t = rand(); trees.set(t, new Map(Object.entries(files).map(([p, c]) => { const b = toBuf(c), s = blobSha(b); blobs.set(s, b); return [p, s]; }))); const c = rand(); commits.set(c, { tree: t, parent }); head = c; return c; };
  commitFiles(initial, null);
  const files = (raw) => Object.fromEntries([...trees.get(commits.get(head).tree)].map(([p, s]) => [p, raw ? blobs.get(s) : (/\.(png|pdf|jpg)$/i.test(p) ? 'BIN:' + blobs.get(s).length + ':' + blobSha(blobs.get(s)) : blobs.get(s).toString('utf8'))]));
  const server = http.createServer((req, res) => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-GitHub-Api-Version, Accept', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS' }); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
    if (req.method === 'OPTIONS') return send(204);
    let body = ''; req.setEncoding('utf8'); req.on('data', (d) => (body += d)); req.on('end', () => {
      const b = body ? JSON.parse(body) : {}, u = new URL(req.url, 'http://x'), p = decodeURIComponent(u.pathname);
      log.push(req.method + ' ' + p);
      if (p.startsWith('/_test/')) {
        if (p === '/_test/files') return send(200, files());
        if (p === '/_test/pc') { const f = files(true); for (const [k, v] of Object.entries(b)) { if (v === null) delete f[k]; else f[k] = v; } commitFiles(f, head); return send(200, { ok: 1 }); }
        if (p === '/_test/log') return send(200, log);
      }
      if (req.headers.authorization !== 'Bearer good-token') return send(401, { message: 'Bad credentials' });
      let m;
      if (p === '/repos/me/vault') return send(200, { default_branch: 'main', private: true, permissions: { push: true } });
      if (p === '/repos/me/vault/branches/main') return send(200, { commit: { sha: head, commit: { tree: { sha: commits.get(head).tree } } } });
      if ((m = p.match(/^\/repos\/me\/vault\/git\/trees\/(\w+)$/)) && req.method === 'GET') return send(200, { tree: [...trees.get(m[1])].map(([path, sha]) => ({ path, sha, type: 'blob', size: blobs.get(sha).length })), truncated: false });
      if ((m = p.match(/^\/repos\/me\/vault\/git\/blobs\/(\w+)$/))) return send(200, { content: blobs.get(m[1]).toString('base64'), encoding: 'base64' });
      if (p === '/repos/me/vault/git/blobs') { const buf = b.encoding === 'base64' ? Buffer.from(b.content, 'base64') : Buffer.from(b.content, 'utf8'); const s = blobSha(buf); blobs.set(s, buf); return send(201, { sha: s }); }
      if (p === '/repos/me/vault/git/trees') { const t = new Map(trees.get(b.base_tree)); for (const e of b.tree) { if (e.sha === null) t.delete(e.path); else t.set(e.path, e.sha); } const id = rand(); trees.set(id, t); return send(201, { sha: id }); }
      if (p === '/repos/me/vault/git/commits') { const id = rand(); commits.set(id, { tree: b.tree, parent: b.parents[0] }); return send(201, { sha: id }); }
      if (p === '/repos/me/vault/git/refs/heads/main') { if (commits.get(b.sha).parent !== head) return send(422, { message: 'Update is not a fast forward' }); head = b.sha; return send(200, { object: { sha: head } }); }
      send(404, { message: 'Not Found' });
    });
  });
  return { server, files };
}
function staticServer(dir) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
  return http.createServer((req, res) => { const f = path.join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname)); fs.readFile(f.endsWith('/') ? f + 'index.html' : f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d); }); });
}
module.exports = { createGitHub, staticServer };
