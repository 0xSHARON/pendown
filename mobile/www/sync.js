/* PEN DOWN phone — sync with the same GitHub repository the PC uses, through the GitHub API.
   Each note remembers the Git blob id it had at the last sync ("base"), so the phone can tell
   what changed on the phone, what changed on GitHub, and what changed in both (a conflict).
   Conflicts work like on the PC: your phone's version keeps the name, GitHub's version is saved
   next to it as "Note (from GitHub 2026-12-08 0915).md", so nothing is ever lost. */
'use strict';

const enc = new TextEncoder(), dec = new TextDecoder();

async function gitBlobSha(text) {
  const body = enc.encode(text), head = enc.encode('blob ' + body.length + '\0');
  const all = new Uint8Array(head.length + body.length); all.set(head); all.set(body, head.length);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-1', all));
  return [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const b64ToText = (b64) => dec.decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

// Which files the phone keeps: Markdown notes, not app folders or the trash
const SYNCED = (p) => /\.md$/i.test(p) && !/^(\.git|\.trash|\.obsidian|node_modules)\//.test(p) && !/(^|\/)\.jotter\//.test(p);

class GitHubSync {
  constructor(cfg) {
    this.api = (cfg.api || 'https://api.github.com').replace(/\/$/, '');
    this.owner = cfg.owner; this.repo = cfg.repo; this.branch = cfg.branch || ''; this.token = cfg.token;
  }
  async req(method, url, body) {
    const r = await fetch(this.api + url, {
      method, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + this.token, 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined, cache: 'no-store'
    });
    if (!r.ok) {
      let msg = ''; try { msg = (await r.json()).message || ''; } catch {}
      const e = new Error(explain(r.status, msg)); e.status = r.status; throw e;
    }
    return r.status === 204 ? null : r.json();
  }
  async check() {
    const info = await this.req('GET', `/repos/${this.owner}/${this.repo}`);
    if (!this.branch) this.branch = info.default_branch || 'main';
    return { branch: this.branch, private: info.private, canPush: !info.permissions || info.permissions.push !== false };
  }
  async head() {
    try {
      const b = await this.req('GET', `/repos/${this.owner}/${this.repo}/branches/${encodeURIComponent(this.branch)}`);
      return { commit: b.commit.sha, tree: b.commit.commit.tree.sha };
    } catch (e) { if (e.status === 404 || e.status === 409) return null; throw e; }
  }
  async remoteFiles(treeSha) {
    const t = await this.req('GET', `/repos/${this.owner}/${this.repo}/git/trees/${treeSha}?recursive=1`);
    const map = new Map();
    for (const e of t.tree || []) if (e.type === 'blob' && SYNCED(e.path)) map.set(e.path, e.sha);
    return { map, truncated: !!t.truncated };
  }
  async blob(sha) { const b = await this.req('GET', `/repos/${this.owner}/${this.repo}/git/blobs/${sha}`); return b64ToText(b.content); }
  async commit(head, changes, message) {
    // changes: [{ path, content } | { path, delete: true }]
    const tree = [];
    await pool(changes, 4, async (c) => {
      if (c.delete) { tree.push({ path: c.path, mode: '100644', type: 'blob', sha: null }); return; }
      const b = await this.req('POST', `/repos/${this.owner}/${this.repo}/git/blobs`, { content: c.content, encoding: 'utf-8' });
      c.sha = b.sha; tree.push({ path: c.path, mode: '100644', type: 'blob', sha: b.sha });
    });
    const t = await this.req('POST', `/repos/${this.owner}/${this.repo}/git/trees`, { base_tree: head.tree, tree });
    const cm = await this.req('POST', `/repos/${this.owner}/${this.repo}/git/commits`, { message, tree: t.sha, parents: [head.commit] });
    await this.req('PATCH', `/repos/${this.owner}/${this.repo}/git/refs/heads/${encodeURIComponent(this.branch)}`, { sha: cm.sha, force: false });
    return cm.sha;
  }
}

function explain(status, msg) {
  if (status === 401) return 'GitHub did not accept the token. It may be wrong or expired — make a new one in Settings.';
  if (status === 403 && /rate limit/i.test(msg)) return 'GitHub says too many requests for now. Try again in a few minutes.';
  if (status === 403) return 'The token is not allowed to change this repository. Give it “Contents: Read and write” access.';
  if (status === 404) return 'Repository not found. Check the name, and that the token can see it.';
  if (status === 409) return 'This repository is empty. Sync from PEN DOWN on your PC first, then try again.';
  if (status === 422) return 'GitHub changed while syncing. Trying again usually fixes it.';
  return `GitHub error ${status}${msg ? ': ' + msg : ''}`;
}
async function pool(items, n, fn) {
  const q = [...items]; const run = async () => { while (q.length) await fn(q.shift()); };
  await Promise.all(Array.from({ length: Math.min(n, q.length) }, run));
}
const stamp = () => { const d = new Date(), p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}${p(d.getMinutes())}`; };

/* store: { all(): [{path, content, base, deleted, mtime}], put(rec), del(path) }
   Returns a summary of what happened. */
async function syncVault(cfg, store, onStep = () => {}) {
  const gh = new GitHubSync(cfg);
  onStep('Checking GitHub…');
  await gh.check();
  for (let attempt = 0; attempt < 3; attempt++) {
    const head = await gh.head();
    if (!head) throw new Error(explain(409));
    const { map: remote } = await gh.remoteFiles(head.tree);
    const local = new Map((await store.all()).map((r) => [r.path, r]));
    const download = [], push = [], conflicts = [], dropLocal = [];

    for (const [path, rec] of local) {
      const rsha = remote.get(path);
      if (rec.deleted) {
        if (!rsha) dropLocal.push(path);
        else if (rsha === rec.base) push.push({ path, delete: true });
        else download.push({ path, sha: rsha }); // changed on GitHub after you deleted it here: bring it back
        continue;
      }
      const lsha = await gitBlobSha(rec.content);
      if (rsha) {
        if (rsha === lsha) { if (rec.base !== rsha) await store.put({ ...rec, base: rsha }); }
        else if (rec.base === rsha) push.push({ path, content: rec.content });
        else if (lsha === rec.base) download.push({ path, sha: rsha });
        else { // changed in both places
          push.push({ path, content: rec.content });
          const name = path.replace(/\.md$/i, '') + ` (from GitHub ${stamp()}).md`;
          conflicts.push({ path, copy: name, sha: rsha });
        }
      } else if (!rec.base) push.push({ path, content: rec.content }); // new on the phone
      else if (lsha === rec.base) dropLocal.push(path); // deleted on the PC
      else push.push({ path, content: rec.content }); // deleted on the PC but edited here: keep it
    }
    for (const [path, sha] of remote) if (!local.has(path)) download.push({ path, sha });

    let done = 0; const total = download.length + conflicts.length;
    if (total) onStep(`Downloading ${total} note${total === 1 ? '' : 's'}…`);
    await pool(download, 6, async (d) => { const content = await gh.blob(d.sha); await store.put({ path: d.path, content, base: d.sha, deleted: false, mtime: Date.now() }); done++; onStep(`Downloading ${done}/${total}…`); });
    for (const c of conflicts) {
      const content = await gh.blob(c.sha);
      await store.put({ path: c.copy, content, base: null, deleted: false, mtime: Date.now() });
      push.push({ path: c.copy, content });
    }
    for (const p of dropLocal) await store.del(p);

    if (push.length) {
      onStep(`Uploading ${push.length} change${push.length === 1 ? '' : 's'}…`);
      try {
        await gh.commit(head, push, `PEN DOWN phone sync: ${push.length} change${push.length === 1 ? '' : 's'}`);
      } catch (e) {
        if (e.status === 422 && attempt < 2) { onStep('GitHub changed meanwhile, syncing again…'); continue; }
        throw e;
      }
      for (const c of push) {
        if (c.delete) await store.del(c.path);
        else { const rec = (await store.all()).find((r) => r.path === c.path); if (rec) await store.put({ ...rec, base: c.sha }); }
      }
    }
    return { pulled: download.length, pushed: push.length, conflicts: conflicts.map((c) => c.copy), removed: dropLocal.length, branch: gh.branch };
  }
  throw new Error(explain(422));
}

// Accepts "owner/repo", "https://github.com/owner/repo(.git)" or "git@github.com:owner/repo.git"
function parseRepo(s) {
  const m = String(s || '').trim().match(/(?:github\.com[/:])?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  return m ? { owner: m[1], repo: m[2] } : null;
}

if (typeof module !== 'undefined') module.exports = { syncVault, gitBlobSha, parseRepo, SYNCED };
