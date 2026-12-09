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
const NAV = [['./', 'Home'], ['features.html', 'Features'], ['docs.html', 'Docs'], ['download.html', 'Download'], ['faq.html', 'FAQ']];
const ICON = {
  star: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M12 2l3 7h7l-5.5 4 2 7-6.5-4.5L5.5 20l2-7L2 9h7z"/></svg>',
  gh: '<svg viewBox="0 0 16 16" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>',
  win: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 5.5l7.5-1v7H3zm0 13l7.5 1v-7H3zm8.5 1.1L21 21v-8.5h-9.5zm0-15.2V11.5H21V3z"/></svg>',
  droid: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M17.6 9.48l1.84-3.18a.4.4 0 00-.69-.4l-1.87 3.23A11.4 11.4 0 0012 8.1c-1.74 0-3.4.37-4.88 1.03L5.25 5.9a.4.4 0 00-.69.4L6.4 9.48C3.3 11.15 1.2 14.3 1 18h22c-.2-3.7-2.3-6.85-5.4-8.52zM7 15.25a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5zm10 0a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5z"/></svg>',
  sun: '<svg class="i-sun" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/></svg><svg class="i-moon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M21 14.5A9 9 0 019.5 3a.5.5 0 00-.6-.6A10 10 0 1021.6 15.1a.5.5 0 00-.6-.6z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12h14M13 6l6 6-6 6"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M20 20l-3.5-3.5"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M4 7h16M4 12h16M4 17h10"/></svg>',
  link: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/></svg>',
};

function page({ file, title, desc, body, schema = [], crumbs = null, robots = 'index, follow, max-image-preview:large', canonical = null, extraHead = '' }) {
  const url = canonical || SITE + (file === 'index.html' ? '' : file);
  const ld = [...schema];
  if (crumbs) ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'PEN DOWN', item: SITE }, { '@type': 'ListItem', position: 2, name: crumbs, item: url }] });
  const nav = NAV.map(([href, label]) => `<a href="${href}"${(href === file || (href === './' && file === 'index.html')) ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="author" content="0xSHARON">
<meta name="robots" content="${robots}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#07081a">
<script>try{var t=localStorage.getItem('pd-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="images/web/icon-32.png">
<link rel="apple-touch-icon" href="images/web/icon-180.png">
<link rel="manifest" href="site.webmanifest">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PEN DOWN">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}images/social-preview.png">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="640">
<meta property="og:image:alt" content="PEN DOWN — free open-source Markdown notes app, made by 0xSHARON">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${SITE}images/social-preview.png">
<link rel="preload" href="images/web/dashboard.webp" as="image" type="image/webp">
<link rel="stylesheet" href="assets/site.css">
${extraHead}
${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="wrap top-in">
    <a class="brand" href="./" aria-label="PEN DOWN home"><img src="images/logo.png" width="30" height="30" alt=""><span>PEN DOWN</span></a>
    <nav class="pill-nav" aria-label="Main">${nav}</nav>
    <div class="top-act">
      <button id="themeBtn" class="icon-btn" type="button" aria-label="Switch to light mode">${ICON.sun}</button>
      <a class="star-border sm" href="${REPO}" rel="noopener"><span>${ICON.star}<b>Star</b></span></a>
    </div>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <div class="wrap foot-in">
    <div class="foot-brand">
      <a class="brand" href="./"><img src="images/logo.png" width="30" height="30" alt="" loading="lazy"><span>PEN DOWN</span></a>
      <p>Free, open-source Markdown notes for Windows and Android. Your notes are plain Markdown files in your vault folder.</p>
      <p class="made">PEN DOWN made by <a href="https://github.com/0xSHARON" rel="author">0xSHARON</a></p>
    </div>
    <div><h2>Product</h2><a href="features.html">Features</a><a href="download.html">Download</a><a href="docs.html">Docs</a><a href="faq.html">FAQ</a></div>
    <div><h2>Open source</h2><a href="${REPO}">Source code</a><a href="${REPO}/releases">Releases</a><a href="${REPO}/blob/main/CHANGELOG.md">Changelog</a><a href="${REPO}/blob/main/CONTRIBUTING.md">Contribute</a><a href="${REPO}/issues">Report a bug</a></div>
    <div><h2>Licence</h2><a href="${REPO}/blob/main/LICENSE">MIT licence</a><a href="${REPO}/blob/main/THIRD_PARTY_NOTICES.md">Third-party notices</a><a href="${REPO}/blob/main/SECURITY.md">Security</a></div>
  </div>
  <div class="wrap legal"><span>© ${TODAY.slice(0, 4)} 0xSHARON · MIT licence</span><span>PEN DOWN is not affiliated with Obsidian, Notion or GitHub.</span></div>
</footer>
<script src="assets/site.js" defer></script>
</body>
</html>
`;
}

const dl = (cls = '') => `<div class="cta ${cls}">
  <a class="btn btn-main magnet" href="${EXE}">${ICON.win}<span>Download for Windows</span></a>
  <a class="btn btn-glass magnet" href="${APK}">${ICON.droid}<span>Get the Android app</span></a>
</div>`;
const winFrame = (img, alt, eager = false) => `<div class="tilt frame"><div class="frame-bar"><i></i><i></i><i></i><span>PEN DOWN</span></div><img src="images/web/${img}.webp" width="1200" height="750" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}><span class="glare"></span></div>`;
const phone = (name, alt, cls = '') => `<div class="phone tilt ${cls}"><img src="images/web/phone-${name}.webp" width="412" height="853" alt="${esc(alt)}" loading="lazy" decoding="async"><span class="glare"></span></div>`;
const head = (eyebrow, h2, sub = '') => `<div class="sec-head rv"><p class="eyebrow">${eyebrow}</p><h2>${h2}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div>`;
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
const faqHtml = (list) => `<div class="faq">${list.map(([q, a], i) => `<details class="rv" data-delay="${i * 40}"><summary><h3>${esc(q)}</h3><span class="pm" aria-hidden="true"></span></summary><p>${esc(a)}</p></details>`).join('')}</div>`;
const marquee = (words, rev = false) => `<div class="marquee${rev ? ' rev' : ''}" aria-hidden="true"><div class="mq-track">${[0, 1].map(() => `<div class="mq-set">${words.map((w) => `<span>${esc(w)}</span>`).join('')}</div>`).join('')}</div></div>`;
const KEYWORDS = ['Plain Markdown', 'Wiki links', 'Graph view', 'Daily notes', 'Tasks', 'Kanban', 'Canvas', 'Flashcards', 'PDF reader', 'Mermaid', 'Charts', 'Mind maps', 'Focus timer', 'GitHub sync', 'Android app', 'Web clipper', 'Templates', 'Command palette', '28 themes', 'Offline-first'];
const guideCount = (docs) => docs.reduce((n, s) => n + s.items.length, 0);

// ---------- pages ----------
function home(docs) {
  return page({
    file: 'index.html',
    title: 'PEN DOWN — Free Open-Source Markdown Notes App for Windows & Android',
    desc: 'PEN DOWN is a free, open-source, privacy-focused Markdown notes app for Windows and Android. Obsidian-style wiki links, graph, kanban, canvas, flashcards and free GitHub sync.',
    schema: [siteSchema, appSchema],
    body: `
<section class="hero">
  <canvas class="fx-bg" data-fx="aurora" aria-hidden="true"></canvas>
  <div class="hero-grid" aria-hidden="true"></div>
  <div class="wrap hero-in">
    <a class="badge rv" href="${REL}"><span class="dot"></span><span class="shiny">v${VERSION} — now the full app on Android</span>${ICON.arrow}</a>
    <h1 data-blur>The free Markdown notes app <span class="nowrap">for <span class="rot" data-rotate="Windows &amp; Android|students|writers|developers|deep thinkers">Windows &amp; Android</span></span></h1>
    <p class="lead rv" data-delay="250">Private, offline-first and open source. Your notes are plain Markdown files in your vault folder — with wiki links, a graph view, daily notes, tasks, kanban, canvas, flashcards and free sync through GitHub.</p>
    <div class="rv" data-delay="380">${dl('center')}</div>
    <p class="small rv" data-delay="450">Free forever · No account · Windows 10/11 and Android 6+ · <a href="${REPO}">${ICON.gh} Open source</a></p>
    <div class="hero-shot rv" data-delay="520">${winFrame('dashboard', 'PEN DOWN notes app dashboard with focus timer, activity grid, tasks and today’s note', true)}
      <div class="float f1"><b>🔥 12-day streak</b><span>Activity grid</span></div>
      <div class="float f2"><b>⏱ 25:00</b><span>Focus timer</span></div>
      <div class="float f3"><b>✓ Synced</b><span>GitHub · just now</span></div>
    </div>
  </div>
</section>

<section class="mq-sec" aria-label="Features at a glance">${marquee(KEYWORDS)}</section>

<section class="wrap stats" aria-label="PEN DOWN in numbers">
  <div><b data-count="55">55</b><span>built-in features</span></div>
  <div><b data-count="28">28</b><span>themes, light &amp; dark</span></div>
  <div><b data-count="${guideCount(docs)}">${guideCount(docs)}</b><span>docs topics</span></div>
  <div><b data-count="0" data-suffix=" $">0 $</b><span>forever, no ads</span></div>
</section>

<section class="wrap sec">
  ${head('Why PEN DOWN', 'Everything a notes app should be.<br><span class="grad">Nothing it shouldn’t.</span>', 'All the power people add to other apps with plugins — built in, fast and private.')}
  <div class="bento">
    <article class="spot b-wide rv"><div class="b-text"><span class="b-ico">📝</span><h3>Your notes stay yours</h3><p>Every note is a <code>.md</code> file in a normal folder. Open it in any editor, back it up anywhere, keep it forever — no account, no lock-in.</p></div><pre class="b-code" aria-hidden="true"><span class="c1"># Today</span>
- [ ] Revise <span class="c2">[[Cell Biology]]</span> 📅 2026-12-12
- [x] Ship <span class="c3">#pendown</span> v${VERSION}
&gt; [!tip] Plain text lasts forever.</pre></article>
    <article class="spot rv" data-delay="80"><span class="b-ico">🔌</span><h3>55 features, zero plugins</h3><p>Daily notes, tasks, kanban, canvas, flashcards, charts, Mermaid, PDF reader — one switch each.</p></article>
    <article class="spot rv" data-delay="160"><span class="b-ico">🔒</span><h3>Private by default</h3><p>No tracking, no analytics. Nothing leaves your device unless you turn sync on.</p></article>
    <article class="spot b-tall rv"><span class="b-ico">📱</span><h3>Same app on your phone</h3><p>Every feature and theme on Android, made for touch.</p><div class="b-phone">${phone('home', 'PEN DOWN Android home screen')}</div></article>
    <article class="spot b-wide rv" data-delay="80"><div class="b-text"><span class="b-ico">🕸</span><h3>See how ideas connect</h3><p>Link notes with <code>[[wiki links]]</code> and explore them in a live graph. Backlinks, outline and a connections map are always one click away.</p></div><img class="b-img" src="images/web/graph.webp" width="1200" height="750" alt="PEN DOWN graph view of linked notes" loading="lazy"></article>
    <article class="spot rv" data-delay="160"><span class="b-ico">🔄</span><h3>Free sync</h3><p>Your own private GitHub repo. Full history. Both edits kept on conflicts.</p></article>
    <article class="spot rv"><span class="b-ico">🎨</span><h3>28 themes</h3><p>Minimal to Arcade CRT, with animated backgrounds you can switch off.</p></article>
    <article class="spot rv" data-delay="80"><span class="b-ico">📅</span><h3>Daily notes &amp; tasks</h3><p>Today’s note in one key, due dates, a calendar and live task lists.</p></article>
    <article class="spot rv" data-delay="160"><span class="b-ico">🧠</span><h3>Study tools</h3><p>Flashcards with spaced repetition, a PDF reader and a focus timer.</p></article>
  </div>
</section>

<section class="wrap sec">
  ${head('Tour', 'One app. Every way you think.')}
  <div class="showcase rv">
    <div class="tabs" role="tablist" aria-label="Screenshots">
      ${[['Notes', 'note'], ['Canvas', 'canvas'], ['Graph', 'graph'], ['Kanban', 'kanban'], ['Split view', 'split'], ['Themes', 'themes'], ['Arcade CRT', 'arcade']].map(([l], i) => `<button role="tab" id="t${i}" aria-controls="p${i}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${l}</button>`).join('')}
    </div>
    <div class="panes">
      ${[['note', 'A note with tables, flashcards and charts in the Catppuccin theme', 'Notes with links, tags, tables, callouts and charts.'], ['canvas', 'Canvas board with cards, notes and arrows', 'An infinite canvas saved as a standard .canvas file.'], ['graph', 'Graph view of linked notes', 'A live graph of every link in your vault.'], ['kanban', 'Kanban board that is a Markdown file', 'Kanban boards that are still plain Markdown.'], ['split', 'Split editor with live preview and a timeline', 'Write on the left, see the finished page on the right.'], ['themes', 'Theme picker with 28 themes', '28 themes, each with its own fonts and colours.'], ['arcade', 'Arcade CRT theme with pixel fonts and scanlines', 'Arcade CRT: pixel fonts, scanlines and glow.']].map(([img, alt, cap], i) => `<figure role="tabpanel" id="p${i}" aria-labelledby="t${i}" class="${i === 0 ? 'show' : ''}">${winFrame(img, alt)}<figcaption>${cap}</figcaption></figure>`).join('')}
    </div>
  </div>
</section>

<section class="sec phone-sec">
  <canvas class="fx-bg" data-fx="dotgrid" aria-hidden="true"></canvas>
  <div class="wrap two">
    <div class="rv">
      <p class="eyebrow">Android</p>
      <h2>The whole of PEN DOWN, <span class="grad">in your pocket.</span></h2>
      <p class="sub">Not a cut-down companion — the same app, every page and theme, laid out for touch.</p>
      <ul class="ticks">
        <li>Slide-out notebooks, bottom bar and the back button</li>
        <li>Press and hold to drag cards and notes; pinch to zoom</li>
        <li>PDF reader, web clipper and focus-timer alerts</li>
        <li>Syncs notes, images, PDFs and canvases with your PC</li>
      </ul>
      <a class="btn btn-main magnet" href="${APK}">${ICON.droid}<span>Download the APK</span></a>
    </div>
    <div class="phones rv" data-delay="150">${phone('note-read', 'Reading a note in the PEN DOWN Android app', 'p-l')}${phone('home-dark', 'PEN DOWN Android app in the Tokyo Night theme', 'p-c')}${phone('tasks', 'Tasks in the PEN DOWN Android app', 'p-r')}</div>
  </div>
</section>

<section class="wrap sec">
  ${head('Sync', 'Free sync in three steps.', 'No subscription, no third-party cloud. Just a private GitHub repository that you own.')}
  <ol class="steps">
    <li class="spot rv"><span class="num">1</span><h3>Make a private repo</h3><p>Create an empty <b>private</b> repository on GitHub, like <code>yourname/notes</code>.</p></li>
    <li class="spot rv" data-delay="100"><span class="num">2</span><h3>Connect your PC</h3><p>Open <b>Settings → GitHub sync</b> in PEN DOWN and connect it.</p></li>
    <li class="spot rv" data-delay="200"><span class="num">3</span><h3>Connect your phone</h3><p>Paste a fine-grained token in the Android app and tap <b>Connect</b>.</p></li>
  </ol>
</section>

<section class="wrap sec">
  ${head('Switching', 'Coming from another app?')}
  <div class="cards3">
    <article class="spot rv"><h3>From Obsidian</h3><p>Open your vault folder. Notes, <code>[[wiki links]]</code>, tags, <code>.canvas</code> files and kanban boards work as they are — daily notes, tasks and flashcards are built in.</p></article>
    <article class="spot rv" data-delay="100"><h3>From Notion</h3><p>Export your workspace as Markdown and copy the files into your vault. Your notes become plain files you own, readable offline.</p></article>
    <article class="spot rv" data-delay="200"><h3>From paper</h3><p>Start with today’s daily note (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd>), add tasks with due dates and let the dashboard keep track.</p></article>
  </div>
</section>

<section class="sec themes-sec">
  <div class="wrap">${head('Make it yours', '28 themes. Light and dark.')}</div>
  ${marquee(THEMES.slice(0, 14))}${marquee(THEMES.slice(14), true)}
</section>

<section class="wrap sec narrow">
  ${head('FAQ', 'Questions, answered.')}
  ${faqHtml(FAQ.slice(0, 6))}
  <p class="center"><a class="more" href="faq.html">All questions ${ICON.arrow}</a></p>
</section>

<section class="final">
  <canvas class="fx-bg" data-fx="aurora" aria-hidden="true"></canvas>
  <div class="wrap final-in rv">
    <h2>Put your pen down.<br><span class="grad">Start writing.</span></h2>
    <p class="sub">Free and open source under the MIT licence, made by 0xSHARON. A star on GitHub helps other people find PEN DOWN.</p>
    <div class="cta center"><a class="star-border magnet" href="${REPO}"><span>${ICON.star}<b>Star PEN DOWN on GitHub</b></span></a><a class="btn btn-glass magnet" href="download.html"><span>Download</span>${ICON.arrow}</a></div>
  </div>
</section>`,
  });
}

function pageHero(eyebrow, h1, sub) {
  return `<section class="phero"><canvas class="fx-bg" data-fx="aurora" aria-hidden="true"></canvas><div class="wrap"><p class="eyebrow rv">${eyebrow}</p><h1 data-blur>${h1}</h1>${sub ? `<p class="sub rv" data-delay="200">${sub}</p>` : ''}</div></section>`;
}

function features() {
  return page({
    file: 'features.html', crumbs: 'Features',
    title: 'PEN DOWN Features — Wiki Links, Graph, Kanban, Canvas, Flashcards & Sync',
    desc: 'Every PEN DOWN feature: Markdown editor, wiki links, graph view, daily notes, tasks, kanban, canvas, flashcards, PDF reader, charts, 28 themes and free GitHub sync.',
    schema: [appSchema],
    body: `${pageHero('Features', 'Everything, <span class="grad">built in.</span>', 'The features you would usually add with plugins, in one fast, private notes app. Turn each on or off in Settings → Features.')}
<div class="wrap sec">
  <nav class="chips rv" aria-label="Feature groups">${FEATURE_GROUPS.map(([t]) => `<a href="#${slug(t)}">${t}</a>`).join('')}</nav>
  ${FEATURE_GROUPS.map(([t, intro, items]) => `<section class="fsec" id="${slug(t)}">
    <div class="fsec-head rv"><h2>${t}</h2><p class="sub">${intro}</p></div>
    <div class="fgrid">${items.map(([h, b], i) => `<article class="spot rv" data-delay="${(i % 3) * 70}"><h3>${h}</h3><p>${b}</p></article>`).join('')}</div>
  </section>`).join('')}
  <section class="fsec" id="themes"><div class="fsec-head rv"><h2>Themes</h2><p class="sub">28 themes, each in light and dark, each with its own fonts, headings, buttons and colours.</p></div>
  <p class="chips static rv">${THEMES.map((t) => `<span>${esc(t)}</span>`).join('')}</p>
  <div class="two-shots">${['themes', 'docs'].map((s, i) => `<figure class="rv" data-delay="${i * 100}">${winFrame(s, s === 'themes' ? 'PEN DOWN theme picker' : 'Built-in docs in PEN DOWN')}<figcaption>${s === 'themes' ? 'The Themes page' : 'Built-in docs — press F1'}</figcaption></figure>`).join('')}</div></section>
  <div class="rv center">${dl('center')}<p><a class="more" href="docs.html">Read the docs ${ICON.arrow}</a></p></div>
</div>`,
  });
}

function docsPage(docs) {
  const count = guideCount(docs);
  const nav = docs.map((s) => `<li class="top-li"><a href="#${s.id}">${esc(s.title)}</a><ul>${s.items.map((it) => `<li><a href="#${s.id}-${slug(it.h)}">${esc(it.h)}</a></li>`).join('')}</ul></li>`).join('');
  const body = docs.map((s, i) => {
    const prev = docs[i - 1], next = docs[i + 1];
    return `<section class="dsec" id="${s.id}">
  <div class="dsec-head"><span class="dnum">${String(i + 1).padStart(2, '0')}</span><h2>${esc(s.title)}<a class="anchor" href="#${s.id}" aria-label="Copy link to ${esc(s.title)}">${ICON.link}</a></h2></div>
  <p class="dintro">${s.intro}</p>
  ${s.items.map((it) => `<article class="ditem" id="${s.id}-${slug(it.h)}"><h3>${esc(it.h)}<a class="anchor" href="#${s.id}-${slug(it.h)}" aria-label="Copy link to ${esc(it.h)}">${ICON.link}</a></h3>${it.b}</article>`).join('\n  ')}
  <nav class="pn" aria-label="Previous and next section">${prev ? `<a class="spot" href="#${prev.id}"><small>Previous</small><b>← ${esc(prev.title)}</b></a>` : '<span></span>'}${next ? `<a class="spot nx" href="#${next.id}"><small>Next</small><b>${esc(next.title)} →</b></a>` : ''}</nav>
</section>`;
  }).join('\n');
  return page({
    file: 'docs.html', crumbs: 'Docs',
    title: 'PEN DOWN Docs — How to Use Every Feature',
    desc: `PEN DOWN documentation: ${count} topics on the vault, Markdown, wiki links, daily notes, tasks, flashcards, kanban, canvas, themes, GitHub sync and the Android app.`,
    schema: [{ '@context': 'https://schema.org', '@type': 'TechArticle', headline: 'PEN DOWN Docs — How to Use Every Feature', author: { '@type': 'Person', name: '0xSHARON' }, dateModified: TODAY, about: { '@type': 'SoftwareApplication', name: 'PEN DOWN' }, url: SITE + 'docs.html' }],
    body: `<div class="progress" aria-hidden="true"></div>
<div class="wrap docs">
  <aside class="dside" aria-label="Docs contents">
    <label class="dsearch">${ICON.search}<input id="docSearch" type="search" placeholder="Search the docs" aria-label="Search the docs" autocomplete="off"><kbd>/</kbd></label>
    <ol>${nav}</ol>
    <div class="dside-foot"><a href="${REPO}/issues/new/choose">Something missing? Ask on GitHub</a></div>
  </aside>
  <div class="dmain">
    <div class="dhero">
      <p class="eyebrow">Docs · ${count} topics</p>
      <h1>PEN DOWN docs</h1>
      <p class="sub">Everything PEN DOWN can do and how to use it. This is the same guide that is built into the app — press <kbd>F1</kbd> in PEN DOWN to open it there.</p>
      <button id="docMenu" class="btn btn-glass dmenu" type="button" aria-expanded="false">${ICON.menu}<span>Contents</span></button>
      <div class="dcards">${docs.slice(0, 6).map((s) => `<a class="spot" href="#${s.id}"><b>${esc(s.title)}</b><span>${s.items.length} topics</span></a>`).join('')}</div>
    </div>
    <p id="noHits" class="nohits" hidden>No topics match. Try another word, or <a href="${REPO}/discussions">ask on GitHub</a>.</p>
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
    schema: [appSchema],
    body: `${pageHero(`Version ${VERSION}`, 'Download <span class="grad">PEN DOWN</span>', 'Free. No account, no sign-up, no ads.')}
<div class="wrap sec">
  <div class="dl-cards">
    <article class="spot rv"><div class="dl-ico">${ICON.win}</div><h2>Windows</h2><p class="muted">Windows 10 or 11, 64-bit · about 95 MB · portable, nothing to install</p>
      <a class="btn btn-main magnet" href="${EXE}">${ICON.win}<span>Download .exe</span></a>
      <ol><li>Download <code>PEN-DOWN-${VERSION}-Windows-Portable.exe</code>.</li><li>Put it in any folder and double-click it.</li><li>Notes are saved in a <b>PEN DOWN Vault</b> folder next to the .exe — change it in Settings.</li></ol>
      <p class="note">If Windows shows “Windows protected your PC”, click <b>More info → Run anyway</b>. It appears for new apps that are not code-signed yet; the source code is public.</p></article>
    <article class="spot rv" data-delay="100"><div class="dl-ico">${ICON.droid}</div><h2>Android</h2><p class="muted">Android 6.0 or newer · about 6 MB</p>
      <a class="btn btn-main magnet" href="${APK}">${ICON.droid}<span>Download APK</span></a>
      <ol><li>Download <code>PEN-DOWN-${VERSION}-Android.apk</code> on your phone.</li><li>Open it and allow installing from that app (Chrome, Files or Drive) once.</li><li>Tap <b>Install</b>. Updates keep your notes.</li></ol>
      <p class="note">With a cable: <code>adb install -r PEN-DOWN-${VERSION}-Android.apk</code></p></article>
  </div>
  <p class="center rv">All versions and release notes: <a href="${REPO}/releases">GitHub Releases</a> · <a href="${REPO}/blob/main/CHANGELOG.md">Changelog</a></p>

  ${head('Sync', 'Connect your PC and phone')}
  <ol class="steps four">
    <li class="spot rv"><span class="num">1</span><h3>Private repository</h3><p>On GitHub, make a new <b>private</b> repository for your notes.</p></li>
    <li class="spot rv" data-delay="80"><span class="num">2</span><h3>Connect the PC</h3><p>Open <b>Settings → GitHub sync</b> in PEN DOWN and connect the repository.</p></li>
    <li class="spot rv" data-delay="160"><span class="num">3</span><h3>Token for the phone</h3><p>Make a <a href="https://github.com/settings/personal-access-tokens/new" rel="nofollow noopener">fine-grained token</a> for that one repository with <b>Contents: Read and write</b>.</p></li>
    <li class="spot rv" data-delay="240"><span class="num">4</span><h3>Connect the phone</h3><p>Type <code>yourname/notes</code>, paste the token and tap <b>Connect</b>. It is kept in the Android Keystore.</p></li>
  </ol>

  <div class="two-col">
    <section class="rv">${head('Source', 'Build from source')}<p>Runs on Windows, macOS and Linux. You need <a href="https://nodejs.org" rel="nofollow noopener">Node.js</a> and Git.</p>
<pre><code>git clone ${REPO}.git
cd pendown
npm install
npm start</code></pre>
      <p class="muted">The Android app is in the <code>mobile</code> folder (Capacitor). See the <a href="${REPO}#-build-from-source">README</a>.</p></section>
    <section class="rv" data-delay="100">${head('Requirements', 'System requirements')}
      <table><thead><tr><th></th><th>Windows</th><th>Android</th></tr></thead><tbody>
        <tr><th>Version</th><td>10 or 11, 64-bit</td><td>6.0 or newer</td></tr>
        <tr><th>Size</th><td>about 95 MB</td><td>about 6 MB</td></tr>
        <tr><th>Internet</th><td colspan="2">Not needed — only for sync and the optional AI search.</td></tr>
      </tbody></table></section>
  </div>
</div>`,
  });
}

function faq() {
  return page({
    file: 'faq.html', crumbs: 'FAQ',
    title: 'PEN DOWN FAQ — Free, Private, Obsidian Alternative, Sync & Android',
    desc: 'Answers about PEN DOWN: is it free, where notes are stored, Obsidian alternative, how GitHub sync works, offline use, Android app, privacy and support.',
    schema: [faqSchema],
    body: `${pageHero('FAQ', 'Questions, <span class="grad">answered.</span>')}
<div class="wrap sec narrow">${faqHtml(FAQ)}<p class="center rv">Another question? <a href="${REPO}/discussions">Ask on GitHub</a> or <a href="${REPO}/issues">open an issue</a>.</p></div>`,
  });
}

function guideRedirect() {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>PEN DOWN Docs</title><meta name="robots" content="noindex, follow"><link rel="canonical" href="${SITE}docs.html"><meta http-equiv="refresh" content="0; url=docs.html"><script>location.replace('docs.html'+location.hash)</script></head><body><p>The user guide is now the <a href="docs.html">PEN DOWN docs</a>.</p></body></html>\n`;
}

function notFound() {
  return page({
    file: '404.html', title: 'Page not found — PEN DOWN', desc: 'This page does not exist.', robots: 'noindex',
    body: `${pageHero('404', 'Page <span class="grad">not found.</span>', 'That page does not exist. Try the home page, the docs or the download page.')}<div class="wrap sec center"><div class="cta center"><a class="btn btn-main" href="./">Home</a><a class="btn btn-glass" href="docs.html">Docs</a><a class="btn btn-glass" href="download.html">Download</a></div></div>`,
  }).replace(/(href|src)="(?!https?:|#|\/|data:)([^"]*)"/g, '$1="/pendown/$2"');
}

// ---------- write ----------
const docs = loadDocs();
const files = { 'index.html': home(docs), 'features.html': features(), 'docs.html': docsPage(docs), 'download.html': download(), 'faq.html': faq(), '404.html': notFound(), 'guide.html': guideRedirect() };
for (const [f, html] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), html);
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[['', '1.0', 'weekly'], ['features.html', '0.9', 'monthly'], ['download.html', '0.9', 'monthly'], ['docs.html', '0.9', 'monthly'], ['faq.html', '0.7', 'monthly']].map(([p, pr, cf]) => `  <url><loc>${SITE}${p}</loc><lastmod>${TODAY}</lastmod><changefreq>${cf}</changefreq><priority>${pr}</priority></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, 'site.webmanifest'), JSON.stringify({ name: 'PEN DOWN', short_name: 'PEN DOWN', start_url: './', display: 'standalone', background_color: '#07081a', theme_color: '#07081a', icons: [{ src: 'images/web/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'images/web/icon-512.png', sizes: '512x512', type: 'image/png' }] }, null, 2));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log('Built', Object.keys(files).join(', '), '+ sitemap.xml, robots.txt —', guideCount(docs), 'docs topics');
