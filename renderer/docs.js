/* PEN DOWN — Docs: every feature explained, with how to use it. Opens from the book icon, Ctrl+P > Docs, or F1. */
'use strict';

const kb = (...keys) => keys.map((k) => `<kbd>${k}</kbd>`).join('+');
const cd = (s) => `<code>${esc(s)}</code>`;
const ex = (s) => `<pre class="doc-ex">${esc(s)}</pre>`;
const tryBtn = (act, label, extra = '') => `<button class="btn sm doc-try" data-act="${act}" ${extra}>${label} →</button>`;

// Each section: [id, title, icon path, intro, items]; each item: { h, f (feature id, optional), b (HTML) }
const DOCS = [
  ['start', 'Getting started', 'M12 2l3 7h7l-5.5 4 2 7-6.5-4.5L5.5 20l2-7L2 9h7z', 'PEN DOWN is a notes app that keeps everything as plain Markdown files on your PC, like Obsidian. Nothing is locked in: you can open the files with any editor.', [
    { h: 'Your vault', b: `<p>All your notes live in one folder called your <b>vault</b>. Out of the box it is <b>D:\\notes app\\Vault</b>. Every note is a ${cd('.md')} file and every notebook is a folder.</p><p>Change it in <b>Settings → General → Vault folder</b> (Open shows it in Explorer, Change… picks another folder).</p>${tryBtn('go-settings', 'Open Settings')}` },
    { h: 'Notebooks and notes', b: `<p><b>Notebooks</b> are folders. Make one with the folder-plus button above the file tree, then make notes inside it. Notebooks can hold other notebooks (for example ${cd('01 Daily / 2026 / 12-December')}).</p><p><b>New note:</b> ${kb('Ctrl', 'N')}, the pen button above the file tree, or the <b>+ New</b> button above the note list. It goes into the notebook you have selected.</p>` },
    { h: 'Saving', b: `<p>There is no save button you need to remember: PEN DOWN saves as you type. ${kb('Ctrl', 'S')} saves straight away if you want to be sure. The status bar shows <b>Saved</b>.</p>` },
    { h: 'Edit, Split, Read and Map', b: `<p>The switch at the top of every note changes how you see it:</p><ul><li><b>Edit</b> — the Markdown text you type.</li><li><b>Split</b> — text on the left, the finished page on the right.</li><li><b>Read</b> — the finished page with clickable links, tasks and charts.</li><li><b>Map</b> — the note as a mind map of its headings and lists.</li></ul><p>${kb('Ctrl', 'E')} flips between Edit and Read.</p>` },
    { h: 'The screen, left to right', b: `<ul><li><b>Icon strip</b> (far left) — pages like Dashboard, Tasks, Calendar, Themes, Docs and Settings. Hover an icon for its name.</li><li><b>Sidebar</b> — search, recent notes, the file tree of notebooks, tags and the mini calendar.</li><li><b>Note list</b> — the notes in the notebook or filter you picked (can be hidden in Settings).</li><li><b>Note</b> — the open note.</li><li><b>Right panel</b> — connections graph, backlinks, links and the outline of headings.</li><li><b>Status bar</b> (bottom) — save state, word counts, focus timer and panel buttons.</li></ul>` }
  ]],
  ['write', 'Writing in Markdown', 'M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4z', 'Markdown is plain text with a few symbols for formatting. You never have to learn it all: the Insert menu and / commands write it for you.', [
    { h: 'Basics', b: `${ex('# Big heading\n## Smaller heading\n**bold**  *italic*  ~~struck~~  ==highlight==  `code`\n- bullet\n1. numbered\n> quote\n---   (a line across the page)')}` },
    { h: 'Links between notes', b: `<p>Type ${cd('[[')} and the name of a note: ${cd('[[Biology]]')}. Suggestions pop up as you type. If the note does not exist yet the link shows dashed — click it to create the note.</p><p>Link to a heading with ${cd('[[Biology#Cells]]')}. Every note shows who links to it under <b>Backlinks</b> in the right panel.</p>` },
    { h: 'Tags', b: `<p>Write ${cd('#study')} anywhere in a note. Tags appear in the sidebar; click one to see every note with it. Type ${cd('#')} and a few letters to pick a tag you already use.</p>` },
    { h: 'Tasks (checkboxes)', f: 'tasks', b: `${ex('- [ ] Revise chapter 3 📅 2026-12-12\n- [x] Done task')}<p>Click a box in Read mode to tick it. Add a due date with ${cd('📅 2026-12-12')} or ${cd('due:2026-12-12')}.</p>` },
    { h: 'Callouts', b: `${ex('> [!tip] Good to know\n> Callouts are coloured boxes.\n\n> [!warning] Careful\n> Types: note, tip, success, warning, todo, danger, bug')}` },
    { h: 'Tables', f: 'tables', b: `${ex('| Subject | Hours |\n| --- | --- |\n| Biology | 3 |')}<p>Inside a table, ${kb('Tab')} / ${kb('Shift', 'Tab')} jump between cells and line the columns up; ${kb('Enter')} adds a row.</p>` },
    { h: 'Images, files and embeds', f: 'embed', b: `<p>Paste a screenshot (${kb('Ctrl', 'V')}) or drag files onto a note. Show another note inside this one with ${cd('![[Note name]]')}.</p>` },
    { h: 'Banner image', b: `<p>The picture button in the note toolbar adds a banner across the top of a note: pick one of the colour banners, or an image from a web address.</p>` }
  ]],
  ['editor', 'Editor tools', 'M4 6h16M4 12h10M4 18h7', 'Small helpers that make typing faster.', [
    { h: 'Insert menu and / commands', f: 'slash', b: `<p>Click <b>＋ Insert</b> in the toolbar, or type ${cd('/')} at the start of a word, to insert: headings, tasks, lists, quotes, callouts, code, tables, dividers, links, today’s date, the time, flashcards, task queries, charts, timelines, diagrams, mind maps, sketches, files, embeds and templates. Keep typing to filter, ${kb('Enter')} to pick.</p>` },
    { h: 'Word suggestions', f: 'wordcomplete', b: `<p>While you type, PEN DOWN suggests words you already use and the names of your notes. ${kb('Tab')} accepts. Picking a note name makes it a link.</p>` },
    { h: 'Natural-language dates', f: 'nldates', b: `<p>Type ${cd('@today')}, ${cd('@tomorrow')}, ${cd('@next friday')} or ${cd('@in 3 days')} followed by a space and it turns into a real date like 2026-12-11.</p>` },
    { h: 'Emoji', f: 'emoji', b: `<p>Type a colon and a word, like ${cd(':rocket')}, and pick from the list.</p>` },
    { h: 'Paste a link over text', f: 'pastelink', b: `<p>Select some words and paste a web address: they become a link.</p>` },
    { h: 'Move and duplicate lines', f: 'lines', b: `<p>${kb('Alt', '↑')} / ${kb('Alt', '↓')} move the current line; ${kb('Alt', 'Shift', '↓')} duplicates it.</p>` },
    { h: 'Tidy up a note', f: 'tidy', b: `<p>${kb('Ctrl', 'P')} → <b>Tidy up this note</b> fixes spacing, bullets, gaps around headings and trailing spaces.</p>` },
    { h: 'Focus mode', f: 'typewriter', b: `<p>${kb('Ctrl', 'Shift', 'F')} hides everything but the note and uses a calmer, larger font. Press it again to come back.</p>` }
  ]],
  ['organize', 'Organising', 'M3 6h6l2 2h10v11H3z', 'Ways to keep notes findable.', [
    { h: 'File tree', f: 'tree', b: `<p>The NOTEBOOKS area works like Obsidian’s file explorer. Click a folder to open or close it and see the notes, PDFs, images and canvases inside. The note you open is highlighted and its folders open automatically.</p><ul><li><b>Drag</b> a note onto a folder to move it there.</li><li>Buttons above the tree: new note, new notebook, sort (name, last edited, created), show the open note, collapse all.</li><li>Each top-level notebook has its own coloured box. Switch to a plain list on the Themes page (Customise → File tree).</li></ul>` },
    { h: 'Right-click menus', f: 'filemenu', b: `<p>Right-click a note, notebook, tag or file for: new note here, new notebook inside, rename, move, change icon & colour, show in Explorer, open with another app, delete (to the Recycle Bin).</p>` },
    { h: 'Icons and colours', f: 'icons', b: `<p>Right-click → <b>Change icon & colour…</b> to give a note, notebook or tag one of 2,000+ icons or any emoji, and a colour. Tick <b>Colour the name too</b> to colour its name as well. A notebook’s colour also colours its box in the file tree.</p>` },
    { h: 'Starred notes', f: 'quickstar', b: `<p>Click the star in the note toolbar. Starred notes are under the star icon, and ${kb('Ctrl', '1')} to ${kb('Ctrl', '9')} open them in order.</p>` },
    { h: 'Recent notes', f: 'recent', b: `<p>The notes you opened last are at the top of the sidebar.</p>` },
    { h: 'Templates', f: 'templ', b: `<p>Any note in a folder called <b>Templates</b> is a template. Use one with ${kb('Ctrl', 'P')} → <b>New note from template</b> or / → Insert a template. These are filled in for you: ${cd('{{date}}')}, ${cd('{{title}}')}, ${cd('{{time}}')}, ${cd('{{weekday}}')}, ${cd('{{longdate}}')}, ${cd('{{yesterday}}')}, ${cd('{{tomorrow}}')}. A template with “daily” in its name is used for daily notes.</p>` },
    { h: 'Scratchpad', f: 'scratch', b: `<p>${kb('Ctrl', 'Shift', 'J')} or the pencil icon opens a quick text panel for thoughts you have not sorted yet. It is saved on its own and is not a note.</p>${tryBtn('scratch', 'Open scratchpad')}` },
    { h: 'Rainbow notebooks', f: 'rainbow', b: `<p>Every notebook name gets its own colour automatically, unless you picked one yourself.</p>` }
  ]],
  ['daily', 'Daily notes & calendar', 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4', 'A note for every day, week, month, quarter and year — and a calendar to find them.', [
    { h: 'Today’s note', f: 'journal', b: `<p>${kb('Ctrl', 'Shift', 'D')}, the calendar-check icon, or the <b>Today</b> button on the mini calendar opens today’s daily note, made from your daily template if you have one.</p>${tryBtn('open-today', 'Open today’s note')}` },
    { h: 'Mini calendar', f: 'minical', b: `<p>Under the notebooks. Click a <b>day</b> for its daily note, <b>W49</b> for that week’s note, and <b>Dec / Q4 / 2026</b> for the monthly, quarterly and yearly notes. ‹ › change month, « » change year, the target button jumps back to the open note’s month.</p><p>It finds notes you already have by the date in their name (for example ${cd('2026-12-07-Monday')}), wherever they are. Dots under a day show how many notes you edited that day.</p>` },
    { h: 'Calendar page', f: 'journal', b: `<p>A full month view: daily notes, notes you edited and tasks due on each day.</p>${tryBtn('go-calendar', 'Open the calendar')}` },
    { h: 'Quick capture', f: 'capture', b: `<p>The box at the top of the dashboard. Type a thought and press Enter to drop it into today’s note. Start with ${cd('[]')} to make it a task; paste a link to save the link.</p>` },
    { h: 'On this day', f: 'echo', b: `<p>The dashboard shows notes written on this date in earlier months and years.</p>` }
  ]],
  ['tasks', 'Tasks', 'M9 11l3 3 8-8M4 6h2M4 12h2M4 18h2', 'Every checkbox in every note, in one place.', [
    { h: 'Writing tasks', f: 'tasks', b: `${ex('- [ ] Send report due:2026-12-12\n- [ ] Revise chapter 3 📅 2026-12-15')}<p>Tasks can be in any note. Dates make them show in <b>Due soon</b> on the dashboard, on the calendar, and in date order on the Tasks page.</p>${tryBtn('go-tasks', 'Open Tasks')}` },
    { h: 'Live task lists (queries)', f: 'query', b: `<p>A code block named ${cd('tasks')} becomes a live, tickable list of matching tasks from all your notes:</p>${ex('```tasks\n#study folder:Work report\n```')}<p>Filters: ${cd('#tag')} (or ${cd('tag:study')}), ${cd('folder:Work')}, any words the task must contain, and ${cd('done')} to include finished tasks.</p><p>A block named ${cd('query')} lists matching <i>notes</i> instead, newest first, with the same filters.</p>` }
  ]],
  ['study', 'Study', 'M2 6l10-4 10 4-10 4zM6 8v6c0 2 3 4 6 4s6-2 6-4V8', 'Tools for learning and reading.', [
    { h: 'Flashcards', f: 'flash', b: `<p>Write a card on one line: ${cd('What is the powerhouse of the cell? :: Mitochondria')}. Cards are collected from every note. Review them from the Flashcards page; cards you know come back less often (spaced repetition). The dashboard shows how many are due.</p>${tryBtn('go-cards', 'Review flashcards')}` },
    { h: 'PDF reader', f: 'pdf', b: `<p>Add PDFs on the PDFs page (or drop them in your vault). Each PDF opens beside its own notes panel. Link to an exact page from any note with ${cd('[[Book.pdf#page=12]]')}.</p>${tryBtn('go-pdfs', 'Open PDFs')}` },
    { h: 'Focus timer', f: 'focus', b: `<p>A 25-minute focus / 5-minute break timer. Start it from the dashboard’s Focus card or the status bar. The card counts down live with Pause, Resume and Reset. Each finished session is added to today’s total and logged in your daily note under <b>Focus log</b>.</p>` },
    { h: 'Ask your notes', f: 'ai', b: `<p>Ask a question in plain words; PEN DOWN finds the parts of your notes that answer it. Add your own Claude API key on that page to get a written answer that cites your notes. Only your question and the matching excerpts are sent, never your whole vault. The key is stored encrypted by Windows.</p>${tryBtn('go-ask', 'Ask your notes')}` }
  ]],
  ['visual', 'Charts, diagrams & boards', 'M3 3v18h18M7 15l4-4 3 3 5-6', 'Turn text into pictures. All of these stay plain text in your note.', [
    { h: 'Charts', f: 'charts', b: `${ex('```chart\ntype: bar\ntitle: Study hours\nlabels: Mon, Tue, Wed, Thu, Fri\nHours: 2, 3, 1.5, 4, 2\nTarget: 3, 3, 3, 3, 3\n```')}<p>Types: ${cd('bar')}, ${cd('line')}, ${cd('area')}, ${cd('pie')}, ${cd('donut')}. Each extra line is a series: a name, a colon, then numbers.</p>` },
    { h: 'Timelines', f: 'timeline', b: `${ex('```timeline\n2026-01-10 | Started course | First lecture\n2026-03-01 | Midterm\n```')}` },
    { h: 'Mind maps', f: 'mindmap', b: `${ex('```mindmap\nMain idea\n- Branch one\n  - Detail\n- Branch two\n```')}<p>Or switch any note to <b>Map</b> to see its headings and lists as a mind map.</p>` },
    { h: 'Diagrams (Mermaid)', f: 'mermaid', b: `${ex('```mermaid\nflowchart LR\n  A[Idea] --> B[Draft]\n  B --> C{Good?}\n  C -->|Yes| D[Publish]\n  C -->|No| B\n```')}<p>Also sequence diagrams, Gantt charts, class diagrams and more — see mermaid.js.org for the full syntax.</p>` },
    { h: 'Sketches', f: 'draw', b: `<p>/ → <b>Sketch</b> opens a drawing board inside the note: pen, shapes, arrows and text. Click the sketch later to edit it.</p>` },
    { h: 'Kanban boards', f: 'kanban', b: `<p>${kb('Ctrl', 'P')} → <b>New Kanban board</b>, or turn any note into one. Each ${cd('## heading')} is a column and each list item is a card you can drag. It is still a Markdown file underneath.</p>` },
    { h: 'Canvas', f: 'canvas', b: `<p>An endless board for ideas. Add text cards, notes, images and web links; drag from the dots on a card’s edge to draw arrows between them; group cards in coloured frames; resize from the corner. ${kb('Ctrl', 'Z')} / ${kb('Ctrl', 'Y')} undo and redo. <b>Present</b> shows each group as a slide. Saved as standard ${cd('.canvas')} files that Obsidian can open too.</p>${tryBtn('go-canvases', 'Open Canvas')}` },
    { h: 'Graph view', b: `<p>Every note as a dot, joined by its links. Drag to move around, scroll to zoom, click a dot to open the note. The right panel shows a small graph of the open note’s connections.</p>${tryBtn('go-graph', 'Open the graph')}` }
  ]],
  ['dev', 'Developer tools', 'M8 9l-4 3 4 3M16 9l4 3-4 3M13 6l-2 12', 'For code and the web.', [
    { h: 'Run code blocks', f: 'run', b: `${ex('```js\nconst days = 7 * 24;\nconsole.log(days);\n```')}<p>In Read mode, click <b>Run</b> on a JavaScript block to see its output underneath. It runs in a sealed sandbox with no access to your files or the app, and stops after 5 seconds.</p>` },
    { h: 'In-app browser & web clipper', f: 'web', b: `<p>Click a web link in a note to open it beside your notes (${kb('Ctrl')}+click opens your normal browser). In the browser bar: <b>Save page as note</b> makes a note in <b>Clippings</b> with the page text and source; <b>Selection to note</b> saves only the text you selected. ${kb('Ctrl', 'P')} → <b>Open a web page</b> to type an address or a search.</p>` },
    { h: 'GitHub sync', f: 'git', b: `<p>Back up your vault to a private GitHub repository and keep two PCs in step.</p><ol><li>Make an empty <b>private</b> repository on github.com.</li><li><b>Settings → GitHub sync</b>: paste its address and click Connect. Windows asks you to sign in to GitHub once.</li><li>PEN DOWN then syncs automatically (pick how often) and when you close it. <b>Sync now</b> syncs straight away; the status bar shows the sync state.</li></ol><p>If a note changed in both places, GitHub’s version is kept as a separate note named “… (from GitHub date)” so nothing is lost.</p>${tryBtn('go-settings', 'Set up sync')}` }
  ]],
  ['phone', 'Phone app (Android)', 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2', 'PEN DOWN for Android keeps your vault on your phone and syncs it with your PC through the same GitHub repository.', [
    { h: 'Install it', b: `<ol><li>Download <b>PEN-DOWN-Android.apk</b> from the <a href="https://github.com/0xSHARON/pendown/releases/latest">latest release</a> on your phone, or copy it over with a USB cable.</li><li>Open it on the phone. Android asks to allow installing apps from that source (Files, Drive or Chrome) — allow it once.</li><li>Tap <b>Install</b>, then open PEN DOWN.</li></ol><p>Updates install over the old version and keep your notes.</p>` },
    { h: 'Connect it to your PC', f: 'git', b: `<ol><li>On the PC, set up <b>Settings → GitHub sync</b> first, so your vault is on GitHub.</li><li>On GitHub, make a <b>fine-grained token</b> (github.com → Settings → Developer settings → Fine-grained tokens → Generate new token). Repository access: <b>Only select repositories</b> → your vault. Permissions → Repository permissions → <b>Contents: Read and write</b>.</li><li>In the phone app, type the repository (for example ${cd('yourname/notes')}) and paste the token, then tap <b>Connect</b>. Your notes download.</li></ol>` },
    { h: 'How syncing works', b: `<ul><li>The phone syncs when you open it, a few seconds after you change something, when you leave the app, and when you tap the sync chip at the top.</li><li>The PC syncs on its own schedule (Settings → GitHub sync → Sync automatically) and when it opens and closes.</li><li>If the same note was changed on both before syncing, both versions are kept: yours keeps the name and the other is saved as “Note (from GitHub date time)”.</li><li>Deleting a note on one device deletes it on the other after both have synced.</li><li>The phone syncs your whole vault: notes, images, PDFs, canvases, icons and colours.</li></ul>` },
    { h: 'What the phone app can do', b: `<ul><li><b>Home</b>: quick capture into today’s note, today’s tasks, a month calendar (tap a day for its daily note), tasks due soon and recent notes.</li><li><b>Notes</b>: your notebooks as coloured folders; tap + to write a new note; ⋯ for new notebooks and sorting.</li><li><b>Read and edit</b>: links between notes, tags, tickable tasks, callouts and flashcards; the pencil switches to editing with a formatting bar (headings, bold, tasks, [[links]], tags, quotes, due dates).</li><li><b>Search</b>, a <b>Tasks</b> list by due date, and all 28 <b>themes</b> in light, dark or the phone’s setting.</li><li>Daily notes follow the same folder pattern as the PC (for example ${cd('01 Daily / 2026 / 12-December / 2026-12-08-Tuesday')}).</li></ul>` }
  ]],
  ['files', 'Files & attachments', 'M14 3H6v18h12V7zM14 3v4h4', 'Images, PDFs and other files in your vault.', [
    { h: 'Attachments', f: 'attach', b: `<p>Paste a screenshot or drag files into a note: they are saved in your vault’s <b>Attachments</b> folder and shown in the note. Change the folder in <b>Settings → Attachments</b>.</p>` },
    { h: 'Files page and clean-up', f: 'cleanup', b: `<p>The Files page lists every non-note file in your vault. Its <b>Clean up</b> tab finds files no note uses, broken links, empty notes and notes nothing links to, so you can tidy them.</p>${tryBtn('go-files', 'Open Files')}` }
  ]],
  ['nav', 'Finding & moving around', 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5', 'Get anywhere fast.', [
    { h: 'Command palette', b: `<p>${kb('Ctrl', 'P')} lists everything PEN DOWN can do. Type a few letters and press ${kb('Enter')}.</p><button class="btn sm doc-try" data-doc="palette">Open the palette →</button>` },
    { h: 'Quick open', b: `<p>${kb('Ctrl', 'O')} finds a note by name. Start with ${cd('#')} to jump straight to any heading in any note.</p>` },
    { h: 'Search', b: `<p>The search box at the top of the sidebar searches the text of every note as you type. ${kb('Enter')} opens the first result, ${kb('Esc')} clears it.</p>` },
    { h: 'Back and forward', f: 'history', b: `<p>${kb('Alt', '←')} and ${kb('Alt', '→')}, or the arrows in the note toolbar, like a web browser.</p>` },
    { h: 'Breadcrumbs', f: 'crumbs', b: `<p>The trail above each note — notebook › sub-notebook › note › heading — is clickable.</p>` },
    { h: 'Start page', f: 'homepage', b: `<p><b>Settings → General → Open on startup</b>: the dashboard, today’s note or the last note you had open.</p>` },
    { h: 'More room', f: 'panels', b: `<p>${kb('Ctrl', '\\')} hides the left side; ${kb('Ctrl', 'Shift', '\\')} hides the right panel. The note list can be hidden in Settings for a two-column layout like Obsidian.</p>` }
  ]],
  ['dash', 'Dashboard', 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z', 'Your home page.', [
    { h: 'What is on it', b: `<ul><li><b>Quick capture</b> — type a thought, Enter saves it to today’s note.</li><li><b>Numbers</b> — notes, words, open tasks, flashcards due (they count up when you open the page).</li><li><b>Focus</b> — the live focus timer with Start / Pause / Resume / Reset.</li><li><b>Activity</b> — your last 18 weeks of writing, with your streak. The snake explores every empty day, then eats your busy days, then the grid grows back.</li><li><b>Due soon</b> — tasks due in the next week; tick them here.</li><li><b>Recently edited</b>, <b>Today’s daily note</b>, <b>Notebooks</b> and <b>On this day</b>.</li></ul>${tryBtn('go-dashboard', 'Open the dashboard')}` }
  ]],
  ['look', 'Themes & effects', 'M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2.5a1.5 1.5 0 0 0-1 2.6A1.5 1.5 0 0 1 12 22z', 'Make PEN DOWN look the way you like.', [
    { h: 'Themes', f: 'themes', b: `<p>28 themes (Retroma, Nord, Dracula, Gruvbox, Catppuccin, Tokyo Night, GitHub, Notation, Sanctum, Cyberpunk and more), each with a light and a dark version and its own fonts, headings, buttons and notebook colours. Click a card to use it.</p>${tryBtn('go-themes', 'Open Themes')}` },
    { h: 'Light or dark', b: `<p>On the Themes page: Light, Dark, <b>Follow Windows</b>, or <b>Day & night</b> (switches at the hours you choose). The sun/moon icon in the left strip flips it by hand.</p>` },
    { h: 'Customise', f: 'themes', b: `<p>Under the theme cards: accent colour (16), colour scheme (Retroma), file tree style, app / headings / note fonts (12 built in), note text size, corners, buttons (flat, 3D, neubrutalist), and effects (CRT scanlines, CRT glow, grayscale). <b>Reset to theme defaults</b> undoes it all.</p>` },
    { h: 'Motion & effects', f: 'bits', b: `<p>Animations rebuilt from ideas in React Bits: animated backgrounds (Aurora, Particles, Silk, Waves, Dot Grid, Galaxy, Lightfall, Iridescence, Retro Grid) on the dashboard or behind the whole app with glass panels; Count Up numbers; Blur Text headings; Scroll Reveal; Spotlight cards with glowing edges; glare and tilt; dock icons; a sliding mode switch; springy checkboxes; bouncing toasts; the activity snake; optional Click Spark.</p><p>Turn each on or off — or all motion at once — under <b>Themes → Motion & effects</b>.</p>` }
  ]],
  ['status', 'Status bar', 'M3 17h18v4H3z', 'The thin bar at the bottom.', [
    { h: 'What it shows', b: `<ul><li><b>Saved</b> and GitHub sync state.</li><li>Words, characters and reading time of the open note; selected words; line and column while editing.</li><li>Reading progress while reading; words added this session.</li><li>The note’s file path (click to copy) and a clock.</li><li>The focus timer, and buttons to hide the left side or right panel.</li></ul><p>Each item can be turned off on the Features page.</p>` }
  ]],
  ['settings', 'Settings & Features', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'Turn things on and off.', [
    { h: 'Features page', b: `<p>Every built-in feature (most are inspired by popular Obsidian plugins) with a switch. Turn off what you do not use to keep PEN DOWN simple.</p>${tryBtn('go-features', 'Open Features')}` },
    { h: 'Settings page', b: `<p>GitHub sync, vault folder, start page, dark mode, daily note template, file tree options, note list column, attachments folder and keyboard shortcuts. ${kb('Ctrl', ',')} opens it.</p>${tryBtn('go-settings', 'Open Settings')}` },
    { h: 'Where things are kept', b: `<ul><li>Notes and files: your vault folder, as plain files.</li><li>Icons, colours and the scratchpad: the hidden ${cd('.jotter')} folder inside your vault (so they sync with GitHub too).</li><li>App settings: your Windows user profile.</li><li>Nothing leaves your PC unless you use GitHub sync or Ask your notes with a key.</li></ul>` }
  ]],
  ['keys', 'Keyboard shortcuts', 'M2 6h20v12H2zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10', 'Everything you can do without the mouse.', [
    { h: 'Shortcuts', b: `<table class="doc-keys">${[
      [['Ctrl', 'P'], 'Command palette'], [['Ctrl', 'O'], 'Quick open a note (# for headings)'], [['Ctrl', 'N'], 'New note'], [['Ctrl', 'S'], 'Save now'],
      [['Ctrl', 'E'], 'Edit ↔ Read'], [['F2'], 'Rename note'], [['Ctrl', 'Shift', 'D'], 'Today’s daily note'], [['Ctrl', 'Shift', 'F'], 'Focus mode'],
      [['Ctrl', 'Shift', 'J'], 'Scratchpad'], [['Ctrl', '\\'], 'Hide / show left side'], [['Ctrl', 'Shift', '\\'], 'Hide / show right panel'], [['Ctrl', ','], 'Settings'],
      [['Alt', '←'], 'Back'], [['Alt', '→'], 'Forward'], [['Ctrl', '1…9'], 'Open starred note 1–9'], [['F1'], 'These docs'],
      [['Ctrl', 'B'], 'Bold'], [['Ctrl', 'I'], 'Italic'], [['Alt', '↑ / ↓'], 'Move line'], [['Alt', 'Shift', '↓'], 'Duplicate line'],
      [['Tab'], 'Accept a suggestion / next table cell'], [['/'], 'Insert menu'], [['Esc'], 'Close a dialog or menu']
    ].map(([k, d]) => `<tr><td>${kb(...k)}</td><td>${d}</td></tr>`).join('')}</table>` }
  ]]
];

// On the phone the docs describe the phone: long-press instead of right-click, the top and bottom bars
// instead of keyboard shortcuts, and no PC-only sections.
const ON_PHONE = () => api.platform === 'android';
const PHONE_ITEMS = {
  'Your vault': `<p>On your phone, the vault lives inside PEN DOWN. Connect it to the same GitHub repository as your PC (<b>Settings → GitHub sync</b>) and your notes, images, PDFs and canvases stay in step on both.</p>${tryBtn('go-settings', 'Open Settings')}`,
  'The screen, left to right': `<ul><li><b>Top bar</b> — ☰ opens your notebooks and pages, then the current page’s name, a sync spinner, 🔍 to jump to a note, ＋ for a new note and ⋯ for every command.</li><li><b>Sidebar</b> (☰) — search, recent notes, the file tree, tags and the mini calendar.</li><li><b>Bottom bar</b> — Home (dashboard), Notes, Today, Tasks and More (every page, connections, the note list and Sync now).</li><li>The Android <b>back button</b> goes back through notes and pages and closes menus.</li></ul>`,
  'In-app browser & web clipper': `<p>Tap a web link in a note to choose <b>Open the page</b> or <b>Save page as note</b>, which saves the page text into <b>Clippings</b> with its source.</p>`,
  'Command palette': `<p>⋯ in the top bar lists everything PEN DOWN can do. Type a few letters and tap the one you want.</p><button class="btn sm doc-try" data-doc="palette">Open the palette →</button>`,
  'Quick open': `<p>🔍 in the top bar finds a note by name. Start with ${cd('#')} to jump straight to any heading in any note.</p>`,
  'Back and forward': `<p>The Android back button goes back through the notes and pages you visited.</p>`,
  'Install it': `<p>You are using it! Updates install over this version and keep your notes.</p>`
};
const PHONE_HIDE = new Set(['More room', 'Focus mode', 'Move and duplicate lines']);
const PHONE_HIDE_SECTIONS = new Set(['status', 'keys']);
const phoneText = (h) => h.replace(/Right-click/g, 'Long-press').replace(/right-click/g, 'long-press').replace(/ \(<kbd>Ctrl<\/kbd>\+click opens your normal browser\)/g, '')
  .replace(/<kbd>Ctrl<\/kbd>\+<kbd>P<\/kbd>/g, '⋯').replace(/<kbd>Ctrl<\/kbd>\+<kbd>N<\/kbd>/g, '＋ (top bar)').replace(/<kbd>Ctrl<\/kbd>\+<kbd>O<\/kbd>/g, '🔍 (top bar)')
  .replace(/<kbd>Ctrl<\/kbd>\+<kbd>Shift<\/kbd>\+<kbd>D<\/kbd>/g, '<b>Today</b> in the bottom bar').replace(/<kbd>Ctrl<\/kbd>\+<kbd>,<\/kbd>/g, '<b>More → Settings</b>')
  .replace(/, show in Explorer, open with another app/g, '').replace(/show in Explorer, /g, '').replace(/drag files onto a note/g, 'use Attach in the editor').replace(/Drag<\/b> a note onto a folder/g, 'Press and hold</b> a note, then drag it onto a folder').replace(/press <b>F1<\/b>|Press F1|<kbd>F1<\/kbd>/g, 'More → Docs');
function phoneDocs() {
  return DOCS.filter(([id]) => !PHONE_HIDE_SECTIONS.has(id)).map(([id, t, ic, intro, items]) => [id, t, ic, phoneText(intro), items.filter((it) => !PHONE_HIDE.has(it.h)).map((it) => ({ ...it, b: PHONE_ITEMS[it.h] || phoneText(it.b) }))]);
}

function renderDocs(m) {
  const q = (S.docQuery || '').trim().toLowerCase();
  const strip = (h) => h.replace(/<[^>]+>/g, ' ');
  const sections = (ON_PHONE() ? phoneDocs() : DOCS).map(([id, title, ic, intro, items]) => {
    const list = items.filter((it) => !q || (title + ' ' + it.h + ' ' + strip(it.b)).toLowerCase().includes(q));
    return { id, title, ic, intro, list, show: list.length > 0 };
  }).filter((s) => s.show);
  const off = (f) => f && !featureOn(f) ? `<span class="doc-off" title="This feature is switched off">Off · <a href="#" data-act="go-features">turn on in Features</a></span>` : '';
  const mark = (html) => { if (!q || q.length < 2) return html; const re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'); return html.replace(/>([^<]+)</g, (a, t) => '>' + t.replace(re, '<mark>$1</mark>') + '<'); };
  m.innerHTML = `<div class="page docs"><div class="docs-in">
    <nav class="doc-toc" aria-label="Contents"><div class="doc-toc-h">CONTENTS</div>${sections.map((s) => `<a href="#" data-doc-go="${s.id}">${icon(s.ic, 14)}<span>${esc(s.title)}</span></a>`).join('')}</nav>
    <div class="doc-body">
      <div><h1>Docs</h1><div class="lead">Everything PEN DOWN can do, and how to use it. ${FEATURES.filter((f) => f[5]).length} features, all explained.</div></div>
      <label class="search doc-search">${icon('search', 15)}<input id="docQ" placeholder="Search the docs: tasks, flashcards, sync, shortcuts…" value="${esc(S.docQuery || '')}" aria-label="Search the docs"></label>
      ${sections.map((s) => `<section class="doc-sec" id="doc-${s.id}"><h2>${icon(s.ic, 18)}${esc(s.title)}</h2><p class="doc-intro">${s.intro}</p>
        ${s.list.map((it) => `<div class="doc-item"><h3>${esc(it.h)} ${off(it.f)}</h3>${mark(it.b)}</div>`).join('')}</section>`).join('') || '<div class="empty">Nothing in the docs matches that. Try another word.</div>'}
    </div></div></div>`;
  const qi = $('#docQ', m);
  qi.oninput = () => { S.docQuery = qi.value; const pos = qi.selectionStart; renderDocs(m); const n = $('#docQ', m); n.focus(); n.setSelectionRange(pos, pos); };
  $$('[data-doc-go]', m).forEach((a) => (a.onclick = (e) => { e.preventDefault(); const el = $('#doc-' + a.dataset.docGo, m); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  $$('[data-doc="palette"]', m).forEach((b) => (b.onclick = () => palette()));
  const page = $('.page', m), toc = $$('[data-doc-go]', m);
  page.onscroll = () => { let cur = toc[0]; for (const a of toc) { const el = $('#doc-' + a.dataset.docGo, m); if (el && el.getBoundingClientRect().top < 140) cur = a; } toc.forEach((a) => a.classList.toggle('on', a === cur)); };
  page.onscroll();
  if (S.docJump) { const el = $('#doc-' + S.docJump, m); S.docJump = null; if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 30); }
}
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-doc-sec]'); if (b) S.docJump = b.dataset.docSec; }, true);
EXTRA_VIEWS.docs = (m) => renderDocs(m);
document.addEventListener('keydown', (e) => { if (e.key === 'F1') { e.preventDefault(); go('docs'); } });
