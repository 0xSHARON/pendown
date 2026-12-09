#!/usr/bin/env node
/* Builds the PEN DOWN website (GitHub Pages, served from /docs) — https://0xsharon.github.io/pendown/
   The user guide is generated from the app's own Docs (renderer/docs.js), so the site and the app always match.
   Run: node scripts/build-site.js */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs');
const SITE = 'https://0xsharon.github.io/pendown/';
const REPO = 'https://github.com/0xSHARON/pendown';
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION = PKG.version;
const TODAY = new Date().toISOString().slice(0, 10);
const REL = `${REPO}/releases/latest`;
const EXE = `${REPO}/releases/latest/download/PEN-DOWN-${VERSION}-Windows-Portable.exe`;
const APK = `${REPO}/releases/latest/download/PEN-DOWN-${VERSION}-Android.apk`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slug = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- read the in-app docs ----------
function loadDocs() {
  const src = fs.readFileSync(path.join(ROOT, 'renderer/docs.js'), 'utf8').split('\nconst ON_PHONE')[0].replace(/^'use strict';/m, '');
  const ctx = { esc, globalThis: {} };
  vm.createContext(ctx);
  vm.runInContext(src + '\n;globalThis.__D = DOCS;', ctx);
  return ctx.globalThis.__D.map(([id, title, icon, intro, items]) => ({
    id, title, icon, intro,
    items: items.map((it) => ({
      h: it.h,
      b: it.b
        .replace(/<button[^>]*doc-try[^>]*>[\s\S]*?<\/button>/g, '')
        .replace(/Out of the box it is <b>D:\\+notes app\\+Vault<\/b>\./, 'With the portable Windows app it is the <b>PEN DOWN Vault</b> folder next to the .exe.')
        .replace(/from <b>D:\\+notes app\\+Phone app<\/b>/, `from the <a href="${REL}">latest release</a>`)
        .replace(/D:\\+notes app\\+Phone app/g, 'the latest release'),
    })),
  }));
}

// ---------- shared layout ----------
const NAV = [['./', 'Home'], ['features.html', 'Features'], ['guide.html', 'User guide'], ['download.html', 'Download'], ['faq.html', 'FAQ']];
const ICON = {
  star: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2l3 7h7l-5.5 4 2 7-6.5-4.5L5.5 20l2-7L2 9h7z"/></svg>',
  gh: '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>',
  win: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 5.5l7.5-1v7H3zm0 13l7.5 1v-7H3zm8.5 1.1L21 21v-8.5h-9.5zm0-15.2V11.5H21V3z"/></svg>',
  droid: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M17.6 9.48l1.84-3.18a.4.4 0 00-.69-.4l-1.87 3.23A11.4 11.4 0 0012 8.1c-1.74 0-3.4.37-4.88 1.03L5.25 5.9a.4.4 0 00-.69.4L6.4 9.48C3.3 11.15 1.2 14.3 1 18h22c-.2-3.7-2.3-6.85-5.4-8.52zM7 15.25a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5zm10 0a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5z"/></svg>',
};

function page({ file, title, desc, h1, body, schema = [], crumbs = null, ogImage = 'images/social-preview.png' }) {
  const url = SITE + (file === 'index.html' ? '' : file);
  const ld = [...schema];
  if (crumbs) ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'PEN DOWN', item: SITE }, { '@type': 'ListItem', position: 2, name: crumbs, item: url }] });
  const nav = NAV.map(([href, label]) => `<a href="${href}"${(href === file || (href === './' && file === 'index.html')) ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="author" content="0xSHARON">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#4F46E5">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="images/web/icon-32.png">
<link rel="apple-touch-icon" href="images/web/icon-180.png">
<link rel="manifest" href="site.webmanifest">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PEN DOWN">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}${ogImage}">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="640">
<meta property="og:image:alt" content="PEN DOWN — free open-source Markdown notes app, made by 0xSHARON">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${SITE}${ogImage}">
<link rel="stylesheet" href="assets/site.css">
${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="wrap top-in">
    <a class="brand" href="./"><img src="images/logo.png" width="32" height="32" alt="PEN DOWN logo"><span>PEN DOWN</span></a>
    <nav aria-label="Main">${nav}</nav>
    <a class="btn btn-ghost star" href="${REPO}" rel="noopener">${ICON.star}<span>Star on GitHub</span></a>
  </div>
</header>
<main id="main">
${h1 ? `<div class="wrap page-head"><h1>${h1}</h1></div>` : ''}
${body}
</main>
<footer class="foot">
  <div class="wrap foot-in">
    <div>
      <a class="brand" href="./"><img src="images/logo.png" width="28" height="28" alt="" loading="lazy"><span>PEN DOWN</span></a>
      <p>Free, open-source Markdown notes for Windows and Android.<br>Your notes are plain Markdown files in your vault folder.</p>
      <p class="made">PEN DOWN made by <a href="https://github.com/0xSHARON" rel="author">0xSHARON</a></p>
    </div>
    <div><h2>Product</h2><a href="features.html">Features</a><a href="download.html">Download</a><a href="guide.html">User guide</a><a href="faq.html">FAQ</a></div>
    <div><h2>Open source</h2><a href="${REPO}">Source code</a><a href="${REPO}/releases">Releases</a><a href="${REPO}/blob/main/CHANGELOG.md">Changelog</a><a href="${REPO}/blob/main/CONTRIBUTING.md">Contribute</a><a href="${REPO}/issues">Report a bug</a></div>
    <div><h2>Licence</h2><a href="${REPO}/blob/main/LICENSE">MIT licence</a><a href="${REPO}/blob/main/THIRD_PARTY_NOTICES.md">Third-party notices</a><a href="${REPO}/blob/main/SECURITY.md">Security</a></div>
  </div>
  <div class="wrap legal">© ${TODAY.slice(0, 4)} 0xSHARON · MIT licence · PEN DOWN is not affiliated with Obsidian, Notion or GitHub.</div>
</footer>
</body>
</html>
`;
}

const shot = (name, alt, cap, w = 1200, h = 750) => `<figure class="shot"><img src="images/web/${name}.webp" width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy" decoding="async"><figcaption>${cap}</figcaption></figure>`;
const phone = (name, alt) => `<img class="phone" src="images/web/phone-${name}.webp" width="412" height="853" alt="${esc(alt)}" loading="lazy" decoding="async">`;
const dlButtons = `<div class="cta">
  <a class="btn btn-main" href="${EXE}">${ICON.win}<span>Download for Windows</span></a>
  <a class="btn btn-alt" href="${APK}">${ICON.droid}<span>Get the Android app</span></a>
  <a class="btn btn-ghost" href="${REPO}">${ICON.gh}<span>View on GitHub</span></a>
</div>
<p class="small">Version ${VERSION} · Free · No account · Windows 10/11 (64-bit) and Android 6+</p>`;

// ---------- content ----------
const FEATURE_GROUPS = [
  ['Writing & editing', 'Markdown the way you like it, with the help of a modern editor.', [
    ['Four ways to view a note', 'Edit, Split (editor + live preview), Read and Map (a mind map of your headings).'],
    ['Wiki links and tags', '<code>[[Note name]]</code> links, <code>#tags</code>, backlinks and unlinked mentions, like Obsidian.'],
    ['Slash commands', 'Type <code>/</code> to insert headings, tasks, tables, callouts, charts, diagrams, sketches, files and templates.'],
    ['Autocomplete', 'Suggests words you already use, note names and tags as you type.'],
    ['Natural-language dates', 'Type <code>@next friday</code> or <code>@tomorrow</code> and it becomes a real date.'],
    ['Callouts, highlights, embeds', '<code>==highlight==</code>, <code>&gt; [!tip]</code> callouts, <code>![[Note]]</code> embeds, banners and emoji shortcodes.'],
    ['Table editing', 'Tab between cells, add rows and columns, and tidy tables with one click.'],
    ['Focus and typewriter mode', 'Hide everything but the text and keep the line you are writing in the middle of the screen.'],
  ]],
  ['Organise & find', 'A home for every note, and a way back to it in seconds.', [
    ['Obsidian-style file tree', 'Notebooks are folders. Drag notes between them, colour them, sort them, right-click for more.'],
    ['Icons and colours', 'Over 2,000 icons plus emoji for notes, notebooks and tags.'],
    ['Command palette', '<kbd>Ctrl</kbd>+<kbd>P</kbd> runs anything PEN DOWN can do. Quick open jumps to any note or heading.'],
    ['Graph view', 'See how your notes link together. Pan, zoom, pinch and filter.'],
    ['Starred and recent notes', 'Pin favourites to <kbd>Ctrl</kbd>+<kbd>1</kbd>–<kbd>9</kbd>, go back and forward through history, follow breadcrumbs.'],
    ['Templates and scratchpad', 'Start notes from your own templates; keep a scratchpad for quick thoughts.'],
  ]],
  ['Daily notes, tasks & study', 'Plan the day, track what is due and learn faster.', [
    ['Periodic notes', 'Daily, weekly, monthly, quarterly and yearly notes in your own folder pattern.'],
    ['Calendar', 'A mini calendar in the sidebar and a full calendar page showing notes and due tasks.'],
    ['Tasks everywhere', 'Checkboxes with due dates (<code>📅 2026-12-12</code>) in any note, a Tasks page and live task queries.'],
    ['Flashcards', 'Write <code>Question :: Answer</code> and review with spaced repetition.'],
    ['PDF reader', 'Read PDFs inside the app, jump to pages, copy page links and keep notes per PDF.'],
    ['Focus timer', 'A Pomodoro timer on the dashboard that alerts you when time is up — also on the phone.'],
    ['Ask your notes', 'Search your vault by question. Optional written answers with your own AI key.'],
  ]],
  ['Visualise', 'Turn notes into pictures without leaving Markdown.', [
    ['Charts', 'Bar, line, area, pie and donut charts from a few lines of text.'],
    ['Mermaid diagrams', 'Flowcharts, sequence diagrams, Gantt charts and more.'],
    ['Timelines and mind maps', 'Turn lists into timelines and any note into a mind map.'],
    ['Kanban boards', 'Boards that are still plain Markdown files. Drag cards between columns.'],
    ['Canvas', 'An infinite board for cards, notes, images and arrows, saved as standard <code>.canvas</code> files.'],
    ['Sketches', 'Draw right inside a note.'],
  ]],
  ['Look & feel', 'Make it yours — or keep it calm.', [
    ['28 themes', 'Each with its own fonts, headings, buttons and colours, in light and dark.'],
    ['Accent colours and fonts', '16 accent colours, 12 bundled fonts, 3D or neubrutalist buttons.'],
    ['Animated backgrounds', 'Aurora, Particles, Silk, Waves, Dot Grid, Galaxy, Lightfall, Iridescence and Retro Grid.'],
    ['Motion effects', 'Count-up numbers, blur-in text, spotlight cards and an activity snake — every one can be turned off.'],
    ['Dashboard', 'Quick capture, focus timer, activity grid, tasks due soon and today’s note on one screen.'],
  ]],
  ['Sync, files & more', 'Everything else a notes app needs.', [
    ['Free GitHub sync', 'Sync through your own private GitHub repository, between PCs and the phone. Conflicts are kept as copies, so nothing is lost.'],
    ['Android app', 'The full PEN DOWN on your phone with a touch layout, press-and-hold dragging and pinch to zoom.'],
    ['Attachments', 'Paste or drag images, PDFs, audio and video into notes.'],
    ['Web clipper', 'Save web pages as notes.'],
    ['Run code', 'Run JavaScript code blocks in a sandbox.'],
    ['Built-in docs', 'Press <kbd>F1</kbd> for a guide to every feature.'],
  ]],
];
const THEMES = ['PEN DOWN', 'Retroma', 'Arcade CRT', 'Minimal', 'Things', 'Blue Topaz', 'Nord', 'Dracula', 'Gruvbox', 'Solarized', 'Catppuccin', 'Rosé Pine', 'Tokyo Night', 'Everforest', 'Typewriter', 'Obsidian', 'Atom One', 'Monokai', 'GitHub', 'Notation', 'Kanagawa', 'Ayu', 'Synthwave ’84', 'Sanctum', 'Border', 'Material Ocean', 'Sakura', 'Cyberpunk'];

const FAQ = [
  ['Is PEN DOWN free?', 'Yes. PEN DOWN is completely free and open source under the MIT licence. There is no paid plan, no account and no ads.'],
  ['Where are my notes stored?', 'On your own device, as plain Markdown (.md) files in a normal folder called your vault. You can open, back up or move them with any app. Nothing is uploaded unless you turn on GitHub sync.'],
  ['Is PEN DOWN an Obsidian alternative?', 'Yes. Like Obsidian, PEN DOWN works on a folder of Markdown files with [[wiki links]], tags, a graph view, canvas and kanban boards. Many features that need community plugins in Obsidian — daily notes, tasks, flashcards, charts, kanban, a PDF reader — are built in. You can point PEN DOWN at an existing Obsidian vault.'],
  ['How does sync work?', 'PEN DOWN syncs through a private GitHub repository that you own. It is free, keeps a full history of your notes, and works between several PCs and the Android app. If the same note changes on two devices, both versions are kept.'],
  ['Does PEN DOWN work offline?', 'Yes. Everything works offline. Sync simply catches up the next time you are online.'],
  ['Is there a phone app?', 'Yes, for Android 6 and newer. It is the full PEN DOWN with every feature and theme, laid out for touch, and it syncs with the PC app. An iPhone version is not available yet.'],
  ['Is there a Mac or Linux version?', 'Not as a ready download yet. PEN DOWN is built with Electron, so you can run it from source on macOS and Linux with Node.js (npm install, then npm start).'],
  ['Does PEN DOWN collect my data?', 'No. There is no tracking and no analytics. Your notes only leave your device if you turn on GitHub sync or the optional AI search with your own API key.'],
  ['Windows says “Windows protected your PC”. Is it safe?', 'That warning appears for new apps that are not code-signed yet. The full source code is public on GitHub. Click More info → Run anyway.'],
  ['Can I import my notes from Notion or another app?', 'Any app that exports Markdown works: export to Markdown and copy the files into your vault folder. Notion, Obsidian, Bear and Logseq can all export Markdown.'],
  ['Who makes PEN DOWN?', 'PEN DOWN is made by 0xSHARON and released as open source on GitHub. Contributions, bug reports and ideas are welcome.'],
  ['How can I support PEN DOWN?', 'Star the repository on GitHub, share it with friends, report bugs and suggest features. Stars help other people find the project.'],
];

const appSchema = {
  '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'PEN DOWN', alternateName: 'PENDOWN',
  description: 'Free, open-source, privacy-focused Markdown notes app for Windows and Android with free GitHub sync, wiki links, graph view, kanban, canvas, flashcards, daily notes and a PDF reader.',
  applicationCategory: 'ProductivityApplication', applicationSubCategory: 'Note-taking', operatingSystem: 'Windows 10, Windows 11, Android 6+',
  softwareVersion: VERSION, datePublished: '2026-12-08', dateModified: TODAY, url: SITE, downloadUrl: REL, installUrl: REL,
  image: SITE + 'images/web/icon-512.png', screenshot: ['dashboard', 'note', 'canvas', 'graph', 'kanban', 'themes'].map((s) => SITE + `images/web/${s}.webp`),
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, isAccessibleForFree: true, license: `${REPO}/blob/main/LICENSE`,
  author: { '@type': 'Person', name: '0xSHARON', url: 'https://github.com/0xSHARON' }, codeRepository: REPO,
  featureList: FEATURE_GROUPS.flatMap((g) => g[2].map((f) => f[0])).join(', '),
};
const faqSchema = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
const siteSchema = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'PEN DOWN', url: SITE, author: { '@type': 'Person', name: '0xSHARON' } };

const featureGrid = (limit) => FEATURE_GROUPS.map(([t, intro, items]) => `<section class="fgroup" id="${slug(t)}">
  <h3>${t}</h3><p class="muted">${intro}</p>
  <ul class="fl">${items.slice(0, limit || items.length).map(([h, b]) => `<li><b>${h}</b><span>${b}</span></li>`).join('')}</ul>
</section>`).join('');

const faqHtml = (list) => `<div class="faq">${list.map(([q, a]) => `<details><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}</p></details>`).join('')}</div>`;

// ---------- pages ----------
function home() {
  return page({
    file: 'index.html',
    title: 'PEN DOWN — Free Open-Source Markdown Notes App for Windows & Android',
    desc: 'PEN DOWN is a free, open-source, privacy-focused Markdown notes app for Windows and Android. Obsidian-style wiki links, graph, kanban, canvas, flashcards and free GitHub sync.',
    schema: [siteSchema, appSchema],
    body: `
<section class="hero">
  <div class="wrap hero-in">
    <div class="hero-text">
      <p class="eyebrow">Open source · Made by 0xSHARON</p>
      <h1>Free Markdown notes app for <span class="grad">Windows and Android</span></h1>
      <p class="lead">PEN DOWN is a private, offline-first notes app. Your notes are plain Markdown files in your vault folder — with wiki links, a graph view, daily notes, tasks, kanban, canvas, flashcards and free sync through GitHub.</p>
      ${dlButtons}
    </div>
    <figure class="hero-shot"><img src="images/web/dashboard.webp" width="1200" height="750" alt="PEN DOWN notes app dashboard with focus timer, activity grid, tasks and today’s note" fetchpriority="high"></figure>
  </div>
</section>

<section class="strip" aria-label="Highlights">
  <div class="wrap strip-in">
    <div><b>100% free</b><span>MIT open source</span></div>
    <div><b>No account</b><span>No tracking</span></div>
    <div><b>Plain Markdown</b><span>No lock-in</span></div>
    <div><b>Works offline</b><span>Local-first</span></div>
    <div><b>Free sync</b><span>PC ↔ phone via GitHub</span></div>
  </div>
</section>

<section class="wrap sec">
  <h2>Why people choose PEN DOWN</h2>
  <div class="cards">
    <article class="card"><h3>📝 Your notes stay yours</h3><p>Every note is a <code>.md</code> file in a normal folder on your device. Open them in any editor, back them up anywhere, keep them forever — even if you stop using PEN DOWN.</p></article>
    <article class="card"><h3>🔌 55 features, no plugins</h3><p>Daily notes, tasks, kanban, canvas, flashcards, charts, Mermaid, a PDF reader, a file tree and autocomplete are built in. Turn each one on or off with a single switch.</p></article>
    <article class="card"><h3>🔄 Free sync, PC and phone</h3><p>Sync through your own private GitHub repository: no subscription, full version history, and edits made on two devices are both kept.</p></article>
    <article class="card"><h3>🎨 28 beautiful themes</h3><p>From calm Minimal and Nord to Arcade CRT and Synthwave — each with its own fonts and colours, plus optional animated backgrounds.</p></article>
  </div>
</section>

<section class="wrap sec">
  <h2>Everything you need to take notes</h2>
  <p class="lead-sm">A quick look at what is inside. See <a href="features.html">all features</a> or read the <a href="guide.html">full user guide</a>.</p>
  <div class="fgrid">${featureGrid(4)}</div>
</section>

<section class="wrap sec">
  <h2>Screenshots</h2>
  <div class="gallery">
    ${shot('note', 'A note in PEN DOWN with tables, flashcards and charts in the Catppuccin theme', 'Notes with links, tags, tables, callouts and charts')}
    ${shot('canvas', 'PEN DOWN canvas board with cards, notes and arrows', 'Canvas — an infinite board saved as a .canvas file')}
    ${shot('graph', 'Graph view showing how notes link together', 'Graph view of your linked notes')}
    ${shot('kanban', 'Kanban board in PEN DOWN that is a Markdown file', 'Kanban boards that are still Markdown')}
    ${shot('split', 'Split view editor with live preview and a timeline', 'Split view with live preview')}
    ${shot('themes', 'Theme picker with 28 themes', '28 themes, light and dark')}
    ${shot('dashboard-dark', 'Dashboard in the Tokyo Night theme with the Galaxy background', 'Dashboard in Tokyo Night')}
    ${shot('arcade', 'Arcade CRT theme with pixel fonts and scanlines', 'Arcade CRT theme')}
  </div>
</section>

<section class="sec band">
  <div class="wrap two">
    <div>
      <h2>The full app on your Android phone</h2>
      <p>The Android app is the same PEN DOWN as on Windows — every feature, page and theme — laid out for a phone: a slide-out sidebar with your notebooks, a bottom bar, press-and-hold dragging, pinch to zoom on the canvas and graph, a PDF reader, a web clipper and focus-timer alerts.</p>
      <p>It syncs your whole vault — notes, images, PDFs, canvases and icons — with your PC through the same GitHub repository.</p>
      <a class="btn btn-alt" href="${APK}">${ICON.droid}<span>Download the APK</span></a>
    </div>
    <div class="phones">${phone('home', 'PEN DOWN Android app home screen')}${phone('note-read', 'Reading a note in the PEN DOWN Android app')}${phone('home-dark', 'PEN DOWN Android app in the Tokyo Night theme')}</div>
  </div>
</section>

<section class="wrap sec">
  <h2>Free sync in three steps</h2>
  <ol class="steps">
    <li><b>Make a private repository</b><span>Create an empty private repository on GitHub, for example <code>yourname/notes</code>.</span></li>
    <li><b>Connect the PC</b><span>In PEN DOWN open <b>Settings → GitHub sync</b> and connect the repository.</span></li>
    <li><b>Connect the phone</b><span>Create a fine-grained token with <b>Contents: Read and write</b> for that one repository, paste it in the phone app and tap Connect.</span></li>
  </ol>
  <p class="small">Your notes go only to your own repository. GitHub keeps every version, so you can always get an old note back.</p>
</section>

<section class="wrap sec">
  <h2>Coming from another app?</h2>
  <div class="cards">
    <article class="card"><h3>From Obsidian</h3><p>Open your Obsidian vault folder in PEN DOWN. Notes, <code>[[wiki links]]</code>, tags, <code>.canvas</code> files and kanban boards work as they are — and daily notes, tasks, flashcards and charts are built in, no plugins needed.</p></article>
    <article class="card"><h3>From Notion</h3><p>Export your Notion workspace as Markdown and copy the files into your vault. Your notes become plain files you own, readable offline, forever.</p></article>
    <article class="card"><h3>From paper</h3><p>Start with today’s daily note (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd>), add tasks with due dates, and let the dashboard and calendar keep track.</p></article>
  </div>
</section>

<section class="wrap sec">
  <h2>28 themes</h2>
  <p class="tags">${THEMES.map((t) => `<span>${esc(t)}</span>`).join('')}</p>
</section>

<section class="wrap sec">
  <h2>Frequently asked questions</h2>
  ${faqHtml(FAQ.slice(0, 6))}
  <p><a href="faq.html">See all questions →</a></p>
</section>

<section class="wrap sec final">
  <h2>Open source, made by 0xSHARON</h2>
  <p>PEN DOWN is free and open source under the MIT licence. If you like it, a star on GitHub helps other people find it.</p>
  <div class="cta center"><a class="btn btn-main" href="${REPO}">${ICON.star}<span>Star PEN DOWN on GitHub</span></a><a class="btn btn-ghost" href="download.html"><span>Download</span></a></div>
</section>`,
  });
}

function features() {
  return page({
    file: 'features.html', crumbs: 'Features',
    title: 'PEN DOWN Features — Wiki Links, Graph, Kanban, Canvas, Flashcards & Sync',
    desc: 'Every PEN DOWN feature: Markdown editor, wiki links, graph view, daily notes, tasks, kanban, canvas, flashcards, PDF reader, charts, 28 themes and free GitHub sync.',
    h1: 'PEN DOWN features',
    schema: [appSchema],
    body: `<div class="wrap sec">
  <p class="lead">PEN DOWN puts the features you would usually add with plugins into one fast, private notes app. Each one can be turned on or off in <b>Settings → Features</b>. For how to use each feature, read the <a href="guide.html">user guide</a>.</p>
  <nav class="toc" aria-label="Feature groups">${FEATURE_GROUPS.map(([t]) => `<a href="#${slug(t)}">${t}</a>`).join('')}</nav>
  <div class="fgrid">${featureGrid()}</div>
  <h2>Themes</h2>
  <p>28 themes, each in light and dark, each with its own fonts, headings, buttons and colours:</p>
  <p class="tags">${THEMES.map((t) => `<span>${esc(t)}</span>`).join('')}</p>
  <div class="gallery">${shot('themes', 'PEN DOWN theme picker', 'The Themes page')}${shot('docs', 'Built-in docs in PEN DOWN', 'Built-in docs explain every feature (F1)')}</div>
  ${dlButtons}
</div>`,
  });
}

function guide(docs) {
  const toc = docs.map((s) => `<li><a href="#${s.id}">${esc(s.title)}</a><ul>${s.items.map((it) => `<li><a href="#${s.id}-${slug(it.h)}">${esc(it.h)}</a></li>`).join('')}</ul></li>`).join('');
  const body = docs.map((s) => `<section class="gsec" id="${s.id}">
  <h2>${esc(s.title)}</h2>
  <p class="muted">${s.intro}</p>
  ${s.items.map((it) => `<article class="gitem" id="${s.id}-${slug(it.h)}"><h3>${esc(it.h)}</h3>${it.b}</article>`).join('\n  ')}
</section>`).join('\n');
  const count = docs.reduce((n, s) => n + s.items.length, 0);
  return page({
    file: 'guide.html', crumbs: 'User guide',
    title: 'PEN DOWN User Guide — How to Use Every Feature',
    desc: `The complete PEN DOWN user guide: ${count} topics on the vault, Markdown, wiki links, daily notes, tasks, flashcards, kanban, canvas, themes, GitHub sync and the Android app.`,
    h1: 'PEN DOWN user guide',
    schema: [{ '@context': 'https://schema.org', '@type': 'TechArticle', headline: 'PEN DOWN User Guide — How to Use Every Feature', author: { '@type': 'Person', name: '0xSHARON' }, dateModified: TODAY, about: { '@type': 'SoftwareApplication', name: 'PEN DOWN' }, url: SITE + 'guide.html' }],
    body: `<div class="wrap guide">
  <aside class="gtoc"><details open><summary>Contents</summary><ol>${toc}</ol></details></aside>
  <div class="gbody">
  <p class="lead">Everything PEN DOWN can do and how to use it. This is the same guide as inside the app — press <kbd>F1</kbd> in PEN DOWN to open it there.</p>
  ${body}
  </div>
</div>`,
  });
}

function download() {
  return page({
    file: 'download.html', crumbs: 'Download',
    title: `Download PEN DOWN ${VERSION} — Free Notes App for Windows and Android`,
    desc: `Download PEN DOWN ${VERSION} free for Windows 10/11 (portable .exe, no install) and Android (APK). How to install, set up free GitHub sync and build from source.`,
    h1: 'Download PEN DOWN',
    schema: [appSchema],
    body: `<div class="wrap sec">
  <p class="lead">PEN DOWN ${VERSION} is free. No account, no sign-up, no ads.</p>
  <div class="cards dl">
    <article class="card"><h2>${ICON.win} Windows</h2><p>Windows 10 or 11, 64-bit. A portable app: nothing to install.</p><a class="btn btn-main" href="${EXE}">Download .exe</a>
      <ol><li>Download <code>PEN-DOWN-${VERSION}-Windows-Portable.exe</code>.</li><li>Put it in any folder and double-click it.</li><li>Your notes are saved in a <b>PEN DOWN Vault</b> folder next to the .exe. You can choose another folder in Settings.</li></ol>
      <p class="small">If Windows shows “Windows protected your PC”, click <b>More info → Run anyway</b>. This appears for new apps that are not code-signed yet; the source code is public.</p></article>
    <article class="card"><h2>${ICON.droid} Android</h2><p>Android 6.0 or newer.</p><a class="btn btn-alt" href="${APK}">Download APK</a>
      <ol><li>Download <code>PEN-DOWN-${VERSION}-Android.apk</code> on your phone.</li><li>Open it. Android asks to allow installing from that app (Chrome, Files or Drive) — allow it once.</li><li>Tap <b>Install</b>. Updates install over the old version and keep your notes.</li></ol>
      <p class="small">With a cable and developer mode: <code>adb install -r PEN-DOWN-${VERSION}-Android.apk</code></p></article>
  </div>
  <p>All versions and release notes: <a href="${REPO}/releases">GitHub Releases</a> · <a href="${REPO}/blob/main/CHANGELOG.md">Changelog</a></p>

  <h2>Sync your PC and phone</h2>
  <ol class="steps">
    <li><b>Create a private repository</b><span>On GitHub, make a new <b>private</b> repository for your notes.</span></li>
    <li><b>Connect PEN DOWN on the PC</b><span>Open <b>Settings → GitHub sync</b> and connect the repository.</span></li>
    <li><b>Create a token for the phone</b><span>Make a <a href="https://github.com/settings/personal-access-tokens/new" rel="nofollow noopener">fine-grained personal access token</a> with access to that one repository and <b>Contents: Read and write</b>.</span></li>
    <li><b>Connect the phone</b><span>In the Android app, type the repository (<code>yourname/notes</code>), paste the token and tap <b>Connect</b>. On Android the token is stored in the secure Keystore.</span></li>
  </ol>

  <h2>Build from source (Windows, macOS, Linux)</h2>
  <p>You need <a href="https://nodejs.org" rel="nofollow noopener">Node.js</a> and Git.</p>
  <pre><code>git clone ${REPO}.git
cd pendown
npm install
npm start</code></pre>
  <p>The Android app is in the <code>mobile</code> folder (Capacitor). See the <a href="${REPO}#-build-from-source">README</a> for details.</p>

  <h2>System requirements</h2>
  <table><thead><tr><th></th><th>Windows</th><th>Android</th></tr></thead><tbody>
    <tr><th>Version</th><td>Windows 10 or 11, 64-bit</td><td>Android 6.0 or newer</td></tr>
    <tr><th>Download size</th><td>about 95 MB</td><td>about 6 MB</td></tr>
    <tr><th>Internet</th><td colspan="2">Not needed. Only for sync and the optional AI search.</td></tr>
  </tbody></table>
</div>`,
  });
}

function faq() {
  return page({
    file: 'faq.html', crumbs: 'FAQ',
    title: 'PEN DOWN FAQ — Free, Private, Obsidian Alternative, Sync & Android',
    desc: 'Answers about PEN DOWN: is it free, where notes are stored, Obsidian alternative, how GitHub sync works, offline use, Android app, privacy and support.',
    h1: 'Frequently asked questions',
    schema: [faqSchema],
    body: `<div class="wrap sec">${faqHtml(FAQ)}<p>Another question? <a href="${REPO}/discussions">Ask on GitHub</a> or <a href="${REPO}/issues">open an issue</a>.</p></div>`,
  });
}

function notFound() {
  return page({
    file: '404.html', title: 'Page not found — PEN DOWN', desc: 'This page does not exist.', h1: 'Page not found',
    body: `<div class="wrap sec"><p>That page does not exist. Try the <a href="./">home page</a>, the <a href="guide.html">user guide</a> or <a href="download.html">download PEN DOWN</a>.</p></div>`,
  }).replace('<meta name="robots" content="index, follow, max-image-preview:large">', '<meta name="robots" content="noindex">').replace(/href="(?!https?:|#|\/)([^"]*)"/g, 'href="/pendown/$1"').replace(/src="(?!https?:)([^"]*)"/g, 'src="/pendown/$1"');
}

// ---------- write ----------
const docs = loadDocs();
const files = { 'index.html': home(), 'features.html': features(), 'guide.html': guide(docs), 'download.html': download(), 'faq.html': faq(), '404.html': notFound() };
for (const [f, html] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), html);
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[['', '1.0', 'weekly'], ['features.html', '0.9', 'monthly'], ['download.html', '0.9', 'monthly'], ['guide.html', '0.8', 'monthly'], ['faq.html', '0.7', 'monthly']].map(([p, pr, cf]) => `  <url><loc>${SITE}${p}</loc><lastmod>${TODAY}</lastmod><changefreq>${cf}</changefreq><priority>${pr}</priority></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, 'site.webmanifest'), JSON.stringify({ name: 'PEN DOWN', short_name: 'PEN DOWN', start_url: './', display: 'standalone', background_color: '#ffffff', theme_color: '#4F46E5', icons: [{ src: 'images/web/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'images/web/icon-512.png', sizes: '512x512', type: 'image/png' }] }, null, 2));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log('Built', Object.keys(files).join(', '), '+ sitemap.xml, robots.txt —', docs.reduce((n, s) => n + s.items.length, 0), 'guide topics');
