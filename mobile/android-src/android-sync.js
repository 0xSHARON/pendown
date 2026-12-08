/* PEN DOWN for Android — sync the whole vault (notes, images, PDFs, canvases, icons) with the same
   GitHub repository the PC uses, through the GitHub API. Each file remembers the Git blob id it had at
   the last sync ("base"), so the phone knows what changed here, on GitHub, or in both (a conflict).
   Conflicts work like on the PC: this phone's version keeps the name and GitHub's version is saved
   next to it as "Name (from GitHub 2026-12-08 0915).ext", so nothing is ever lost. */
'use strict';

const PD_ENC = new TextEncoder(), PD_DEC = new TextDecoder();
const TEXT_RE = /\.(md|markdown|txt|canvas|json|csv|tsv|css|js|ts|html?|xml|ya?ml|svg|log|ini|toml)$/i;
const isTextPath = (p) => TEXT_RE.test(p);
const MAX_BYTES = 40 * 1024 * 1024; // files bigger than this stay on the PC / GitHub
const SKIP_RE = /^(\.git|\.trash|node_modules|\.obsidian\/workspace)/;
const syncedPath = (p) => !SKIP_RE.test(p) && !/(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(p);

const toBytes = (rec) => (rec.text !== undefined ? PD_ENC.encode(rec.text) : new Uint8Array(rec.bin || new ArrayBuffer(0)));
async function blobShaOf(bytes) {
  const head = PD_ENC.encode('blob ' + bytes.length + '\0'), all = new Uint8Array(head.length + bytes.length);
  all.set(head); all.set(bytes, head.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function b64ToBytes(b64) { const s = atob(b64.replace(/\s/g, '')), out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; }
function bytesToB64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }

function ghExplain(status, msg) {
  if (status === 401) return 'GitHub did not accept the token. It may be wrong or expired — make a new one and connect again.';
  if (status === 403 && /rate limit/i.test(msg)) return 'GitHub says too many requests for now. Try again in a few minutes.';
  if (status === 403) return 'The token is not allowed to change this repository. Give it “Contents: Read and write” access.';
  if (status === 404) return 'Repository not found. Check the address, and that the token can see this repository.';
  if (status === 409) return 'This repository is empty. Sync from PEN DOWN on your PC first, then try again.';
  if (status === 422) return 'GitHub changed while syncing. Trying again usually fixes it.';
  return `GitHub error ${status}${msg ? ': ' + msg : ''}`;
}
class PDGitHub {
  constructor(cfg) { this.api = (cfg.api || 'https://api.github.com').replace(/\/$/, ''); this.owner = cfg.owner; this.repo = cfg.repo; this.branch = cfg.branch || ''; this.token = cfg.token; }
  async req(method, url, body) {
    const r = await fetch(this.api + url, { method, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + this.token, 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch {} const e = new Error(ghExplain(r.status, m)); e.status = r.status; throw e; }
    return r.status === 204 ? null : r.json();
  }
  base() { return `/repos/${this.owner}/${this.repo}`; }
  async check() { const i = await this.req('GET', this.base()); if (!this.branch) this.branch = i.default_branch || 'main'; return { branch: this.branch, private: i.private }; }
  async head() {
    try { const b = await this.req('GET', `${this.base()}/branches/${encodeURIComponent(this.branch)}`); return { commit: b.commit.sha, tree: b.commit.commit.tree.sha }; }
    catch (e) { if (e.status === 404 || e.status === 409) return null; throw e; }
  }
  async tree(sha) {
    const t = await this.req('GET', `${this.base()}/git/trees/${sha}?recursive=1`), map = new Map();
    for (const e of t.tree || []) if (e.type === 'blob' && syncedPath(e.path)) map.set(e.path, { sha: e.sha, size: e.size || 0 });
    return map;
  }
  async blob(sha) { const b = await this.req('GET', `${this.base()}/git/blobs/${sha}`); return b64ToBytes(b.content || ''); }
  async commit(head, changes, message) {
    const tree = [];
    const q = [...changes]; const work = async () => { while (q.length) { const c = q.shift();
      if (c.delete) { tree.push({ path: c.path, mode: '100644', type: 'blob', sha: null }); continue; }
      const bytes = c.bytes, b = isTextPath(c.path) ? await this.req('POST', `${this.base()}/git/blobs`, { content: PD_DEC.decode(bytes), encoding: 'utf-8' }) : await this.req('POST', `${this.base()}/git/blobs`, { content: bytesToB64(bytes), encoding: 'base64' });
      c.sha = b.sha; tree.push({ path: c.path, mode: '100644', type: 'blob', sha: b.sha }); } };
    await Promise.all([work(), work(), work(), work()]);
    const t = await this.req('POST', `${this.base()}/git/trees`, { base_tree: head.tree, tree });
    const cm = await this.req('POST', `${this.base()}/git/commits`, { message, tree: t.sha, parents: [head.commit] });
    await this.req('PATCH', `${this.base()}/git/refs/heads/${encodeURIComponent(this.branch)}`, { sha: cm.sha, force: false });
  }
}
function parseRepoUrl(s) { const m = String(s || '').trim().match(/(?:github\.com[/:])?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/); return m ? { owner: m[1], repo: m[2] } : null; }
const pdStamp = () => { const d = new Date(), p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}${p(d.getMinutes())}`; };

/* store: { all(), get(path), put(rec), del(path) } — rec: { path, text | bin, base, deleted, mtime, ctime, size } */
async function pdSyncVault(cfg, store, onStep = () => {}) {
  const gh = new PDGitHub(cfg);
  onStep('Checking GitHub…'); await gh.check();
  for (let attempt = 0; attempt < 3; attempt++) {
    const head = await gh.head(); if (!head) throw new Error(ghExplain(409));
    const remote = await gh.tree(head.tree);
    const local = new Map((await store.all()).map((r) => [r.path, r]));
    const download = [], push = [], conflicts = [], drop = [];
    for (const [path, rec] of local) {
      if (!syncedPath(path)) continue;
      const r = remote.get(path);
      if (rec.deleted) { if (!r) drop.push(path); else if (r.sha === rec.base) push.push({ path, delete: true }); else download.push({ path, sha: r.sha }); continue; }
      const bytes = toBytes(rec); if (bytes.length > MAX_BYTES) continue;
      const lsha = await blobShaOf(bytes);
      if (r) {
        if (r.sha === lsha) { if (rec.base !== r.sha) await store.put({ ...rec, base: r.sha, dirty: false }); }
        else if (rec.base === r.sha) push.push({ path, bytes });
        else if (lsha === rec.base) download.push({ path, sha: r.sha });
        else { push.push({ path, bytes }); const dot = path.lastIndexOf('.'), copy = (dot > path.lastIndexOf('/') ? path.slice(0, dot) : path) + ` (from GitHub ${pdStamp()})` + (dot > path.lastIndexOf('/') ? path.slice(dot) : ''); conflicts.push({ path, copy, sha: r.sha }); }
      } else if (!rec.base) push.push({ path, bytes });
      else if (lsha === rec.base) drop.push(path);
      else push.push({ path, bytes });
    }
    for (const [path, r] of remote) if (!local.has(path) && r.size <= MAX_BYTES) download.push({ path, sha: r.sha });
    const total = download.length + conflicts.length; let done = 0;
    const save = async (path, bytes, base) => { const now = Date.now(), old = await store.get(path); await store.put({ path, ...(isTextPath(path) ? { text: PD_DEC.decode(bytes) } : { bin: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) }), size: bytes.length, base, deleted: false, dirty: false, mtime: now, ctime: (old && old.ctime) || now }); };
    const q = [...download]; const work = async () => { while (q.length) { const d = q.shift(); await save(d.path, await gh.blob(d.sha), d.sha); done++; onStep(`Downloading ${done}/${total}…`); } };
    if (total) onStep(`Downloading ${total} file${total === 1 ? '' : 's'}…`);
    await Promise.all([work(), work(), work(), work(), work(), work()]);
    for (const c of conflicts) { const bytes = await gh.blob(c.sha); await save(c.copy, bytes, null); push.push({ path: c.copy, bytes }); }
    for (const p of drop) await store.del(p);
    if (push.length) {
      onStep(`Uploading ${push.length} change${push.length === 1 ? '' : 's'}…`);
      try { await gh.commit(head, push, `PEN DOWN phone sync: ${push.length} change${push.length === 1 ? '' : 's'}`); }
      catch (e) { if (e.status === 422 && attempt < 2) { onStep('GitHub changed meanwhile, syncing again…'); continue; } throw e; }
      for (const c of push) { if (c.delete) await store.del(c.path); else { const rec = await store.get(c.path); if (rec) await store.put({ ...rec, base: c.sha, dirty: false }); } }
    }
    return { pulled: download.length, pushed: push.length, conflicts: conflicts.map((c) => c.copy), removed: drop.length, branch: gh.branch };
  }
  throw new Error(ghExplain(422));
}
