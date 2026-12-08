/* PEN DOWN — themes. Each theme sets the app's colour variables for light and dark mode,
   plus optional fonts, button style and effects (ideas from Obsidian community themes, especially Retroma). */
'use strict';

// Bundled fonts (SIL Open Font License, from Fontsource) — files live in renderer/fonts
const FONT_FILES = {
  'VT323': [400], 'Press Start 2P': [400], 'Space Grotesk': [400, 700], 'Atkinson Hyperlegible': [400, 700],
  'Fraunces': [400, 700], 'Courier Prime': [400, 700], 'Special Elite': [400], 'Caveat': [400, 700],
  'IBM Plex Mono': [400, 700], 'Inter': [400, 600, 700], 'Lora': [400, 700], 'JetBrains Mono': [400, 700]
};
const FONT_CHOICES = [
  ['', 'Theme default'], ['system', 'Segoe UI (Windows)'], ['Inter', 'Inter'], ['Atkinson Hyperlegible', 'Atkinson Hyperlegible'],
  ['Space Grotesk', 'Space Grotesk'], ['Fraunces', 'Fraunces (serif)'], ['Lora', 'Lora (serif)'], ['Courier Prime', 'Courier Prime (typewriter)'],
  ['Special Elite', 'Special Elite (old typewriter)'], ['Caveat', 'Caveat (handwriting)'], ['IBM Plex Mono', 'IBM Plex Mono'],
  ['JetBrains Mono', 'JetBrains Mono'], ['Cascadia Code', 'Cascadia Code (Windows)'], ['VT323', 'VT323 (terminal)'], ['Press Start 2P', 'Press Start 2P (8-bit)']
];
const fontStack = (f, kind) => {
  if (!f) return '';
  if (f === 'system') return '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';
  const mono = /Mono|Code|Courier|VT323|Press Start|Special Elite/.test(f);
  return `"${f}", ${mono || kind === 'mono' ? '"Cascadia Code", Consolas, monospace' : /Fraunces|Lora/.test(f) ? 'Georgia, serif' : '"Segoe UI", system-ui, sans-serif'}`;
};
function fontFaceCss() {
  return Object.entries(FONT_FILES).map(([name, ws]) => ws.map((w) => {
    const file = name.toLowerCase().replace(/ /g, '-') + '-latin-' + w + '-normal.woff2';
    return `@font-face{font-family:"${name}";font-weight:${w};font-style:normal;font-display:swap;src:url("fonts/${file}") format("woff2");}`;
  }).join('')).join('\n');
}

// 16 accent colours (Retroma style). [id, label, hex, oklch hue]
const ACCENTS = [
  ['red', 'Red', '#E5484D', 25], ['orange', 'Orange', '#F76B15', 48], ['amber', 'Amber', '#E09B13', 75], ['yellow', 'Yellow', '#C9A20A', 95],
  ['lime', 'Lime', '#7CB518', 125], ['green', 'Green', '#30A46C', 155], ['teal', 'Teal', '#12A594', 180], ['cyan', 'Cyan', '#05A2C2', 210],
  ['sky', 'Sky', '#0E95D9', 230], ['blue', 'Blue', '#3E63DD', 262], ['indigo', 'Indigo', '#5B5BD6', 280], ['violet', 'Violet', '#8E4EC6', 300],
  ['purple', 'Purple', '#AB4ABA', 320], ['pink', 'Pink', '#D6409F', 345], ['brown', 'Brown', '#AD7F58', 60], ['gray', 'Gray', '#6F6E77', 280]
];


// Retroma-style colour schemes: how the other colours relate to the accent hue
const SCHEMES = { analogous: [0, 30, -30, 60, -60, 90, -90, 15], split: [0, 150, 210, 30, 180, 120, 240, -30], triadic: [0, 120, 240, 60, 180, 300, 30, 150], mono: [0, 0, 0, 0, 0, 0, 0, 0] };

// Full palette from one hue, using OKLCH (how Retroma builds its colours)
function huePalette(h, chroma = 1, scheme = 'analogous', flip = false) {
  const c = (x) => (x * chroma).toFixed(3), o = (l, ch, hh = h) => `oklch(${l}% ${c(ch)} ${((hh % 360) + 360) % 360})`;
  const off = (SCHEMES[scheme] || SCHEMES.analogous).map((x) => (flip ? -x : x));
  const mono = scheme === 'mono';
  const hues = (l, ch) => off.map((d, i) => o(mono ? l - 4 + (i % 4) * 4 : l, mono ? ch * (0.5 + (i % 3) * 0.25) : ch, h + d));
  return {
    light: { bg: o(96.5, .018), side: o(93.5, .028), panel: o(97.5, .012), card: o(99, .008), line: o(88, .03), line2: o(82, .04), text: o(24, .04), text2: o(34, .04), muted: o(48, .045), soft: o(94, .025), accent: o(57, .17), accentInk: o(47, .16), accentSoft: o(92, .05), codeBg: o(22, .03),
      ink: { h: [o(45, .16), o(45, .15, h + off[1]), o(45, .14, h + off[2])], link: o(48, .16), tag: o(48, .15, h + off[1]), code: o(48, .15, h + off[2]), quote: o(62, .15), mark: o(90, .09, h + off[3]), sel: o(62, .17, h + off[1]), hues: hues(68, .14), names: hues(55, .16) } },
    dark: { bg: o(21, .025), side: o(18, .025), panel: o(23, .025), card: o(26, .03), line: o(31, .03), line2: o(38, .04), text: o(94, .02), text2: o(84, .03), muted: o(68, .04), soft: o(28, .03), accent: o(74, .15), accentInk: o(83, .12), accentSoft: o(33, .07), codeBg: o(15, .02),
      ink: { h: [o(80, .14), o(80, .13, h + off[1]), o(80, .12, h + off[2])], link: o(80, .13), tag: o(80, .12, h + off[1]), code: o(80, .12, h + off[2]), quote: o(70, .14), mark: o(42, .09, h + off[3]), sel: o(72, .15, h + off[1]), hues: hues(72, .13), names: hues(80, .13) } }
  };
}

// P(...) = one mode's colours. K(...) = its ink: heading colours, links, tags, code, quotes, highlights, tree colours
const P = (bg, side, panel, card, line, line2, text, text2, muted, accent, x = {}) => ({ bg, side, panel, card, line, line2, text, text2, muted, soft: x.soft || side, accent, accentInk: x.accentInk || accent, accentSoft: x.accentSoft || '', codeBg: x.codeBg || '', codeText: x.codeText || '', green: x.green, orange: x.orange, red: x.red });
const K = (h1, h2, h3, link, tag, code, quote, mark, hues, names) => ({ h: [h1, h2, h3], link, tag, code, quote, mark, sel: hues[0], hues, names: names || hues });
const both = (light, dark, inkL, inkD) => ({ light: { ...light, ink: inkL }, dark: { ...dark, ink: inkD || inkL } });

// Each theme: colours for light and dark, ink, default fonts/buttons/corners/tree, and its own CSS ("&" = this theme)
const THEMES = [
  { id: 'pendown', name: 'PEN DOWN', by: 'The default look', desc: 'Calm paper greys with an indigo accent and colourful notebook boxes.', pal: null },

  { id: 'retroma', name: 'Retroma', by: 'Retroma', desc: 'Retro arcade and vintage software. One accent colour builds the whole palette; chunky 3D buttons, stamped quotes.', pal: 'hue',
    def: { accent: 'orange', scheme: 'analogous', font: 'Atkinson Hyperlegible', display: 'Space Grotesk', buttons: '3d', radius: 'round' },
    css: `& .md h1 { display: inline-block; border-bottom: 4px solid var(--accent); padding-bottom: 2px; }
      & .md h2::before { content: '▸ '; color: var(--accent); }
      & .md blockquote { background: var(--card); border: 2px solid var(--line2); border-left: 6px solid var(--quote); box-shadow: 4px 4px 0 var(--line2); }
      & .callout { border: 2px solid color-mix(in srgb, var(--accent) 45%, transparent); box-shadow: 3px 3px 0 color-mix(in srgb, var(--accent) 35%, transparent); }
      & .note-card.active { box-shadow: 0 4px 0 var(--accent); }
      & .md a.tag { background: color-mix(in srgb, var(--tagc) 15%, transparent); border: 1.5px solid color-mix(in srgb, var(--tagc) 50%, transparent); border-radius: 6px; padding: 0 6px; }` },

  { id: 'arcade', name: 'Arcade CRT', by: 'Retroma (arcade preset)', desc: 'Green phosphor terminal: pixel fonts, scanlines, glow and a blinking cursor. Best in dark mode.', pal: both(
      P('#F2F0E6', '#E7E4D6', '#F7F5EC', '#FFFFF7', '#D9D5C3', '#C9C4AE', '#1A1A1A', '#2D2D2D', '#5E5A4C', '#D7263D'),
      P('#0A0F0A', '#060906', '#0C130C', '#101810', '#1B2A1B', '#2A422A', '#A6FFA6', '#86E886', '#4F9F4F', '#39FF14', { accentInk: '#7DFF5E', accentSoft: '#173317', codeBg: '#050805', codeText: '#7DFF5E', green: '#39FF14', orange: '#FFB000', red: '#FF3B3B' }),
      K('#D7263D', '#1F6FEB', '#2D7D46', '#D7263D', '#1F6FEB', '#2D7D46', '#D7263D', '#FFE45C', ['#D7263D', '#1F6FEB', '#E09B13', '#2D7D46', '#7A3EC8', '#0E8C8C', '#C2410C', '#4B5563']),
      K('#39FF14', '#FFB000', '#00E5FF', '#39FF14', '#FFB000', '#00E5FF', '#39FF14', '#1F5F1F', ['#39FF14', '#FFB000', '#00E5FF', '#FF3BD4', '#B6FF00', '#FF6B35', '#7DF9FF', '#FFE45C'])),
    def: { font: 'VT323', display: 'Press Start 2P', mono: 'VT323', size: 18, buttons: 'brutal', radius: 'sharp', crt: true, glow: true, dark: true },
    css: `& .md h1, & .md h2, & .md h3, & .title-input { text-transform: uppercase; letter-spacing: .04em; }
      & .md h1 { font-size: 22px; } & .md h2 { font-size: 17px; } & .md h3 { font-size: 14px; }
      & .md h1::before, & .md h2::before { content: '> '; color: var(--accent); }
      & .md > :last-child::after { content: '█'; color: var(--accent); margin-left: 4px; animation: pd-blink 1s steps(1) infinite; }
      & .md blockquote { background: transparent; border: 1px dashed var(--line2); border-left: 4px solid var(--quote); }
      & ::selection { background: var(--accent); color: #000; }` },

  { id: 'minimal', name: 'Minimal', by: 'Minimal', desc: 'Quiet neutral greys, no borders, plain file tree, roomy text. Lets your writing lead.', pal: both(
      P('#FFFFFF', '#F6F6F6', '#FFFFFF', '#FFFFFF', '#EBEBEB', '#E0E0E0', '#222222', '#3D3D3D', '#6F6F6F', '#705DCF'),
      P('#1E1E1E', '#262626', '#1E1E1E', '#262626', '#333333', '#3F3F3F', '#DADADA', '#BABABA', '#8A8A8A', '#8A7CF0'),
      K('#222222', '#222222', '#3D3D3D', '#705DCF', '#705DCF', '#B4357B', '#D0D0D0', '#FFF3A3', ['#9E9E9E', '#8C8C8C', '#A8A8A8', '#7A7A7A', '#B0B0B0', '#909090', '#A0A0A0', '#858585'], ['#3D3D3D', '#3D3D3D', '#3D3D3D', '#3D3D3D', '#3D3D3D', '#3D3D3D', '#3D3D3D', '#3D3D3D']),
      K('#E8E8E8', '#E0E0E0', '#CFCFCF', '#A99CF5', '#A99CF5', '#E58FBF', '#4A4A4A', '#4A4321', ['#6E6E6E', '#7A7A7A', '#666666', '#828282', '#5E5E5E', '#747474', '#6A6A6A', '#7E7E7E'], ['#D0D0D0', '#D0D0D0', '#D0D0D0', '#D0D0D0', '#D0D0D0', '#D0D0D0', '#D0D0D0', '#D0D0D0'])),
    def: { font: 'Inter', tree: 'plain' },
    css: `& #list, & #right, & .toolbar, & #status { border-color: transparent; }
      & .md { line-height: 1.85; } & .md h1, & .md h2, & .md h3, & .title-input { font-weight: 600; letter-spacing: -.01em; }
      & .note-card.active { border-color: transparent; background: var(--soft); }
      & .md blockquote { background: transparent; border-radius: 0; padding: 2px 16px; }
      & .callout { background: var(--soft); }
      & .md a.wikilink { background: transparent; text-decoration: underline; text-decoration-color: var(--line2); text-underline-offset: 3px; }` },

  { id: 'things', name: 'Things', by: 'Things', desc: 'Like the Things to-do app: round checkboxes, blue section headings, soft pills.', pal: both(
      P('#FFFFFF', '#F5F6F8', '#FFFFFF', '#FFFFFF', '#E6E8EC', '#DADDE3', '#1D1D1F', '#3A3D42', '#6E7781', '#2E7BF6'),
      P('#1C1D21', '#24262B', '#1F2024', '#26282D', '#33363C', '#3E4148', '#E6E7EA', '#C9CBD0', '#9097A0', '#4A90F7'),
      K('#1D1D1F', '#2E7BF6', '#1D1D1F', '#2E7BF6', '#6E7781', '#D1406B', '#2E7BF6', '#FFF0A8', ['#2E7BF6', '#F5A623', '#E5484D', '#30A46C', '#8E4EC6', '#12A594', '#F76B15', '#6E7781']),
      K('#F2F2F4', '#4A90F7', '#E6E7EA', '#6AA6FF', '#9097A0', '#FF7AA2', '#4A90F7', '#4D4217', ['#4A90F7', '#F5A623', '#FF6369', '#3DD68C', '#B07EE8', '#2EC4B6', '#FF8A3D', '#9097A0'])),
    def: { font: 'Inter', radius: 'soft' },
    css: `& .md li.task input, & .task-row input { appearance: none; width: 17px; height: 17px; border: 1.5px solid var(--muted); border-radius: 50%; background: var(--card); }
      & .md li.task input:checked, & .task-row input:checked { background: var(--accent); border-color: var(--accent); box-shadow: inset 0 0 0 3px var(--card); }
      & .md h2 { font-size: 16px; padding-bottom: 5px; border-bottom: 1px solid var(--line); }
      & .title-input { font-weight: 800; }
      & .chip, & .md a.tag { background: var(--soft); border-color: transparent; border-radius: 99px; padding: 1px 9px; }` },

  { id: 'bluetopaz', name: 'Blue Topaz', by: 'Blue Topaz', desc: 'Gradient headings, floating cards with soft shadows and blue-tinted surfaces.', pal: both(
      P('#F7F9FC', '#EDF2F8', '#F9FBFD', '#FFFFFF', '#DDE5EF', '#CDD8E6', '#1F2A37', '#334155', '#5B6B7F', '#3A7BD5'),
      P('#1B2230', '#161C27', '#1D2533', '#222B3B', '#2C3647', '#3A465A', '#E2E8F0', '#CBD5E1', '#94A3B8', '#5EA2FF'),
      K('#3A7BD5', '#00A3C4', '#6C5CE7', '#3A7BD5', '#00A3C4', '#C2410C', '#3A7BD5', '#D6ECFF', ['#3A7BD5', '#00A3C4', '#6C5CE7', '#00B894', '#E17055', '#FDCB6E', '#E84393', '#0984E3']),
      K('#5EA2FF', '#38D9F5', '#A29BFE', '#7DB6FF', '#38D9F5', '#FFB38A', '#5EA2FF', '#22405F', ['#5EA2FF', '#38D9F5', '#A29BFE', '#55EFC4', '#FAB1A0', '#FFEAA7', '#FD79A8', '#74B9FF'])),
    def: { radius: 'soft' },
    css: `& .md h1, & .title-input { background: linear-gradient(90deg, var(--h1c), var(--h3c)); -webkit-background-clip: text; background-clip: text; color: transparent; }
      & .md blockquote { border-left: 4px solid var(--quote); background: var(--accent-soft); }
      & .box, & .th-card, & .minical { box-shadow: 0 10px 24px -14px color-mix(in srgb, var(--accent) 55%, transparent); border-color: transparent; }
      & .note-card.active { box-shadow: 0 8px 20px -10px color-mix(in srgb, var(--accent) 60%, transparent); }
      & .md hr { border: 0; height: 2px; background: linear-gradient(90deg, var(--h1c), var(--h2c), transparent); }` },

  { id: 'nord', name: 'Nord', by: 'Nord', desc: 'Arctic frost blues with an aurora rule line; quiet borders and cool headings.', pal: both(
      P('#ECEFF4', '#E5E9F0', '#F2F4F8', '#F7F8FB', '#D8DEE9', '#CBD2DE', '#2E3440', '#3B4252', '#5E6779', '#5E81AC', { green: '#6E8F55', orange: '#B5603F', red: '#A3434D' }),
      P('#2E3440', '#272C36', '#313744', '#3B4252', '#3B4252', '#4C566A', '#ECEFF4', '#D8DEE9', '#A3ADBF', '#88C0D0', { codeBg: '#242933', green: '#A3BE8C', orange: '#D08770', red: '#BF616A' }),
      K('#5E81AC', '#4C7A93', '#3B4252', '#5E81AC', '#8F5C8A', '#A3434D', '#88C0D0', '#E8DDB5', ['#BF616A', '#D08770', '#EBCB8B', '#A3BE8C', '#88C0D0', '#B48EAD', '#8FBCBB', '#5E81AC'], ['#A3434D', '#B5603F', '#9A7B2E', '#6E8F55', '#3E7F91', '#8F5C8A', '#4F8F8D', '#5E81AC']),
      K('#88C0D0', '#81A1C1', '#8FBCBB', '#88C0D0', '#B48EAD', '#EBCB8B', '#81A1C1', '#4C566A', ['#BF616A', '#D08770', '#EBCB8B', '#A3BE8C', '#88C0D0', '#B48EAD', '#8FBCBB', '#81A1C1'])),
    def: { font: 'Inter' },
    css: `& .md blockquote { background: transparent; border-radius: 0; border-left-width: 3px; }
      & .md hr { border: 0; height: 3px; border-radius: 3px; background: linear-gradient(90deg, #BF616A, #D08770, #EBCB8B, #A3BE8C, #88C0D0, #B48EAD); }
      & .md h1, & .md h2 { font-weight: 600; }
      & .toolbar { background: var(--panel); }` },

  { id: 'dracula', name: 'Dracula', by: 'Dracula', desc: 'Pink, purple and cyan on night purple, with markdown-style # heading markers. Alucard by day.', pal: both(
      P('#FFFBEB', '#F5F1E1', '#FFFCF0', '#FFFFFF', '#E6E1CF', '#D9D3BE', '#1F1F1F', '#3A3A3A', '#635D97', '#644AC9', { green: '#14710A', orange: '#A34D14', red: '#CB3A2A' }),
      P('#282A36', '#21222C', '#2B2D3A', '#303241', '#343746', '#44475A', '#F8F8F2', '#E2E2DC', '#9AA0C4', '#BD93F9', { accentInk: '#FF79C6', codeBg: '#1E1F29', green: '#50FA7B', orange: '#FFB86C', red: '#FF5555' }),
      K('#A3144D', '#644AC9', '#036A96', '#14710A', '#A34D14', '#A3144D', '#644AC9', '#F5E6A8', ['#A3144D', '#644AC9', '#036A96', '#14710A', '#A34D14', '#846E15', '#CB3A2A', '#635D97']),
      K('#FF79C6', '#BD93F9', '#8BE9FD', '#50FA7B', '#FFB86C', '#F1FA8C', '#BD93F9', '#5A4A1E', ['#FF79C6', '#BD93F9', '#8BE9FD', '#50FA7B', '#FFB86C', '#F1FA8C', '#FF5555', '#6272A4'])),
    def: { display: 'Space Grotesk', mono: 'JetBrains Mono' },
    css: `& .md h1::before { content: '# '; opacity: .45; } & .md h2::before { content: '## '; opacity: .45; } & .md h3::before { content: '### '; opacity: .45; }
      & .md a.wikilink { background: transparent; text-decoration: underline; text-underline-offset: 3px; }
      & .md blockquote { background: transparent; font-style: italic; border-left-width: 3px; border-radius: 0; }
      & .md li::marker { color: var(--accent-ink); }` },

  { id: 'gruvbox', name: 'Gruvbox', by: 'Gruvbox', desc: 'Warm retro groove: labelled headings, chunky 3D buttons, monospace titles.', pal: both(
      P('#FBF1C7', '#F2E5BC', '#FCF4D2', '#FDF6D8', '#E5D5A6', '#D5C4A1', '#3C3836', '#504945', '#7C6F64', '#AF3A03', { green: '#79740E', orange: '#AF3A03', red: '#9D0006' }),
      P('#282828', '#1D2021', '#2A2827', '#32302F', '#3C3836', '#504945', '#EBDBB2', '#D5C4A1', '#A89984', '#FE8019', { accentInk: '#FABD2F', codeBg: '#1D2021', green: '#B8BB26', orange: '#FE8019', red: '#FB4934' }),
      K('#9D0006', '#B57614', '#427B58', '#076678', '#8F3F71', '#AF3A03', '#B57614', '#F2D98B', ['#CC241D', '#D65D0E', '#D79921', '#98971A', '#689D6A', '#458588', '#B16286', '#928374'], ['#9D0006', '#AF3A03', '#B57614', '#79740E', '#427B58', '#076678', '#8F3F71', '#7C6F64']),
      K('#FB4934', '#FABD2F', '#8EC07C', '#83A598', '#D3869B', '#FE8019', '#FABD2F', '#5C4A12', ['#FB4934', '#FE8019', '#FABD2F', '#B8BB26', '#8EC07C', '#83A598', '#D3869B', '#A89984'])),
    def: { display: 'IBM Plex Mono', mono: 'IBM Plex Mono', buttons: '3d', radius: 'sharp' },
    css: `& .md h1 { display: inline-block; background: var(--h1c); color: var(--bg); padding: 2px 10px; }
      & .md h2 { border-left: 5px solid var(--h2c); padding-left: 10px; }
      & .md blockquote { border-left-width: 5px; border-radius: 0; }
      & .callout { border-left: 5px solid currentColor; border-radius: 0; }` },

  { id: 'solarized', name: 'Solarized', by: 'Solarized', desc: 'The classic precision scheme: yellow, orange, blue and cyan headings over cream or teal-black.', pal: both(
      P('#FDF6E3', '#EEE8D5', '#FEF9EA', '#FFFBF0', '#E4DDC8', '#D6CFB8', '#073642', '#24434F', '#657B83', '#268BD2', { green: '#859900', orange: '#CB4B16', red: '#DC322F' }),
      P('#002B36', '#00212B', '#03303C', '#073642', '#0A3F4C', '#155563', '#EEE8D5', '#CFC9B8', '#93A1A1', '#2AA198', { codeBg: '#00212B', green: '#859900', orange: '#CB4B16', red: '#DC322F' }),
      K('#CB4B16', '#B58900', '#268BD2', '#268BD2', '#D33682', '#2AA198', '#6C71C4', '#F3E3A6', ['#DC322F', '#CB4B16', '#B58900', '#859900', '#2AA198', '#268BD2', '#6C71C4', '#D33682']),
      K('#B58900', '#CB4B16', '#2AA198', '#268BD2', '#D33682', '#859900', '#6C71C4', '#3B4A1A', ['#DC322F', '#CB4B16', '#B58900', '#859900', '#2AA198', '#268BD2', '#6C71C4', '#D33682'])),
    def: { mono: 'IBM Plex Mono', noteFont: 'Lora' },
    css: `& .md h1 { border-bottom: 2px solid var(--line2); padding-bottom: 4px; }
      & .md blockquote { background: transparent; border-radius: 0; color: var(--quote); }
      & .md hr { border-top: 2px dotted var(--line2); }` },

  { id: 'catppuccin', name: 'Catppuccin', by: 'AnuPpuccin', desc: 'Soothing pastels with rainbow headings, pill tags and extra-round corners. Latte by day, Mocha by night.', pal: both(
      P('#EFF1F5', '#E6E9EF', '#F2F4F8', '#F7F8FB', '#DCE0E8', '#CCD0DA', '#4C4F69', '#5C5F77', '#6C6F85', '#8839EF', { green: '#40A02B', orange: '#FE640B', red: '#D20F39' }),
      P('#1E1E2E', '#181825', '#1E1E2E', '#24273A', '#313244', '#45475A', '#CDD6F4', '#BAC2DE', '#A6ADC8', '#CBA6F7', { accentInk: '#F5C2E7', codeBg: '#11111B', green: '#A6E3A1', orange: '#FAB387', red: '#F38BA8' }),
      K('#D20F39', '#FE640B', '#40A02B', '#1E66F5', '#8839EF', '#EA76CB', '#8839EF', '#F4E1B5', ['#D20F39', '#FE640B', '#DF8E1D', '#40A02B', '#179299', '#1E66F5', '#8839EF', '#EA76CB']),
      K('#F38BA8', '#FAB387', '#A6E3A1', '#89B4FA', '#CBA6F7', '#F5C2E7', '#CBA6F7', '#4A3F5C', ['#F38BA8', '#FAB387', '#F9E2AF', '#A6E3A1', '#94E2D5', '#89B4FA', '#CBA6F7', '#F5C2E7'])),
    def: { font: 'Inter', radius: 'soft' },
    css: `& .md a.tag, & .chip[data-tag] { background: color-mix(in srgb, var(--tagc) 16%, transparent); border-color: transparent; border-radius: 99px; padding: 1px 9px; }
      & .md blockquote { border-left-width: 4px; border-radius: 14px; }
      & .callout { border: 1.5px solid color-mix(in srgb, var(--accent) 30%, transparent); border-radius: 16px; }
      & .note-card { border-radius: 16px; }
      & .md hr { border: 0; height: 3px; border-radius: 3px; background: linear-gradient(90deg, var(--t0), var(--t1), var(--t2), var(--t3), var(--t4), var(--t5), var(--t6)); }` },

  { id: 'rosepine', name: 'Rosé Pine', by: 'Rosé Pine', desc: 'All natural pine, faux fur and a bit of soho: serif headings, italic quotes, rose and iris.', pal: both(
      P('#FAF4ED', '#F2E9E1', '#FBF6F0', '#FFFAF3', '#E8DFD5', '#DFDAD9', '#575279', '#575279', '#797593', '#B4637A', { green: '#286983', orange: '#D7827E', red: '#B4637A' }),
      P('#191724', '#1F1D2E', '#1C1A29', '#26233A', '#26233A', '#403D52', '#E0DEF4', '#C8C5DE', '#908CAA', '#EBBCBA', { accentInk: '#C4A7E7', codeBg: '#1F1D2E', green: '#9CCFD8', orange: '#F6C177', red: '#EB6F92' }),
      K('#B4637A', '#907AA9', '#286983', '#907AA9', '#D7827E', '#56949F', '#907AA9', '#F0DEC8', ['#B4637A', '#EA9D34', '#D7827E', '#286983', '#56949F', '#907AA9', '#C9A1A0', '#797593']),
      K('#EBBCBA', '#C4A7E7', '#9CCFD8', '#C4A7E7', '#F6C177', '#9CCFD8', '#C4A7E7', '#403D52', ['#EB6F92', '#F6C177', '#EBBCBA', '#31748F', '#9CCFD8', '#C4A7E7', '#E0B4B2', '#908CAA'])),
    def: { display: 'Fraunces', noteFont: 'Lora', radius: 'soft' },
    css: `& .md h1, & .md h2, & .md h3, & .title-input { font-weight: 500; }
      & .md blockquote { font-family: var(--display); font-style: italic; font-size: 1.06em; background: transparent; border-left-width: 2px; border-radius: 0; }
      & .md a.wikilink { background: transparent; border-bottom: 1px solid currentColor; border-radius: 0; }` },

  { id: 'tokyonight', name: 'Tokyo Night', by: 'Tokyo Night', desc: 'Neon city lights: glowing headings and cards, blue and magenta on deep night.', pal: both(
      P('#E1E2E7', '#D5D6DB', '#E6E7EC', '#F0F0F4', '#C8C9D0', '#B8BAC4', '#343B58', '#3E4566', '#6172B0', '#2E7DE9', { green: '#587539', orange: '#B15C00', red: '#F52A65' }),
      P('#1A1B26', '#16161E', '#1F2335', '#24283B', '#292E42', '#3B4261', '#C0CAF5', '#A9B1D6', '#7F89B4', '#7AA2F7', { accentInk: '#BB9AF7', codeBg: '#16161E', green: '#9ECE6A', orange: '#FF9E64', red: '#F7768E' }),
      K('#2E7DE9', '#9854F1', '#007197', '#2E7DE9', '#9854F1', '#F52A65', '#9854F1', '#D8DCF0', ['#F52A65', '#B15C00', '#8C6C3E', '#587539', '#007197', '#2E7DE9', '#9854F1', '#6172B0']),
      K('#7AA2F7', '#BB9AF7', '#7DCFFF', '#7AA2F7', '#BB9AF7', '#FF9E64', '#BB9AF7', '#3D3A5E', ['#F7768E', '#FF9E64', '#E0AF68', '#9ECE6A', '#7DCFFF', '#7AA2F7', '#BB9AF7', '#2AC3DE'])),
    def: { display: 'Space Grotesk', mono: 'JetBrains Mono' },
    css: `& .md h1, & .md h2 { text-shadow: 0 0 14px color-mix(in srgb, currentColor 50%, transparent); }
      & .note-card.active, & .th-card.on { box-shadow: 0 0 0 1px var(--accent), 0 0 22px -6px var(--accent); }
      & .md blockquote { background: color-mix(in srgb, var(--quote) 9%, transparent); border-radius: 0 10px 10px 0; }` },

  { id: 'everforest', name: 'Everforest', by: 'Everforest', desc: 'Green and earthy, made for long sessions: leafy headings, soft round corners, serif notes.', pal: both(
      P('#FDF6E3', '#F4F0D9', '#FEF9EB', '#FFFBEF', '#E6E2CC', '#D8D3BA', '#5C6A72', '#4F5B62', '#829181', '#8DA101', { green: '#8DA101', orange: '#F57D26', red: '#F85552' }),
      P('#2D353B', '#272E33', '#2F383E', '#343F44', '#3D484D', '#475258', '#D3C6AA', '#C5B9A0', '#9DA9A0', '#A7C080', { codeBg: '#232A2E', green: '#A7C080', orange: '#E69875', red: '#E67E80' }),
      K('#5E7A0B', '#35A77C', '#DFA000', '#3A94C5', '#DF69BA', '#F57D26', '#8DA101', '#EEF2C4', ['#F85552', '#F57D26', '#DFA000', '#8DA101', '#35A77C', '#3A94C5', '#DF69BA', '#829181']),
      K('#A7C080', '#83C092', '#DBBC7F', '#7FBBB3', '#D699B6', '#E69875', '#A7C080', '#4B5A3A', ['#E67E80', '#E69875', '#DBBC7F', '#A7C080', '#83C092', '#7FBBB3', '#D699B6', '#9DA9A0'])),
    def: { font: 'Atkinson Hyperlegible', noteFont: 'Lora', radius: 'soft' },
    css: `& .md h1::before { content: '🌿 '; }
      & .md h2 { border-bottom: 1px dashed var(--line2); padding-bottom: 4px; }
      & .md blockquote { border-left-width: 4px; border-radius: 0 14px 14px 0; }` },

  { id: 'typewriter', name: 'Typewriter', by: 'Typewriter / Retroma fonts', desc: 'Lined paper, typewriter letters, centred titles and a red ribbon accent.', pal: both(
      P('#F4EFE4', '#ECE5D6', '#F7F3EA', '#FBF8F1', '#DDD4C0', '#CFC4AC', '#2B2620', '#3D362D', '#6E6456', '#9B2C2C'),
      P('#1F1C18', '#191714', '#221F1A', '#29251F', '#38332B', '#4A443A', '#E9E1D1', '#D6CCB9', '#A79C89', '#E07A5F'),
      K('#2B2620', '#9B2C2C', '#3D362D', '#9B2C2C', '#5B4B8A', '#9B2C2C', '#9B2C2C', '#F1E1A6', ['#9B2C2C', '#B7791F', '#2F855A', '#2B6CB0', '#6B46C1', '#B83280', '#4A5568', '#975A16']),
      K('#E9E1D1', '#E07A5F', '#D6CCB9', '#E07A5F', '#B8A4E3', '#E07A5F', '#E07A5F', '#4A3F22', ['#E07A5F', '#E2B868', '#81B29A', '#7FA7D9', '#B8A4E3', '#E58BB5', '#A79C89', '#D4A373'])),
    def: { font: 'Courier Prime', display: 'Special Elite', mono: 'Courier Prime', buttons: 'brutal', radius: 'sharp' },
    css: `& .md { background-image: repeating-linear-gradient(transparent 0 calc(1.7em - 1px), color-mix(in srgb, var(--line2) 60%, transparent) calc(1.7em - 1px) 1.7em); }
      & .md h1, & .title-input { text-align: center; }
      & .md a.wikilink { background: transparent; text-decoration: underline wavy var(--accent); text-underline-offset: 4px; }
      & .md blockquote { background: transparent; border: 1px dashed var(--line2); border-left: 3px solid var(--quote); }` },

  { id: 'obsidian', name: 'Obsidian', by: 'Obsidian default theme', desc: 'Obsidian’s own look: charcoal greys, violet accent, underlined links and pill tags.', pal: both(
      P('#FFFFFF', '#F6F6F6', '#FAFAFA', '#FFFFFF', '#E3E3E3', '#D4D4D4', '#222222', '#363636', '#6C6C6C', '#7F6DF2'),
      P('#1E1E1E', '#262626', '#202020', '#262626', '#363636', '#444444', '#DADADA', '#BABABA', '#999999', '#A88BFA', { codeBg: '#1A1A1A' }),
      K('#222222', '#222222', '#363636', '#7F6DF2', '#7F6DF2', '#C14D8B', '#7F6DF2', '#FFF3A3', ['#E93147', '#EC7500', '#E0AC00', '#08B94E', '#00BFBC', '#086DDD', '#7852EE', '#D53984']),
      K('#DADADA', '#DADADA', '#BABABA', '#A88BFA', '#A88BFA', '#E58FBF', '#A88BFA', '#5C4F1E', ['#FB464C', '#E9973F', '#E0DE71', '#44CF6E', '#53DFDD', '#027AFF', '#A882FF', '#FA99CD'])),
    def: { font: 'Inter' },
    css: `& .md a.wikilink { background: transparent; text-decoration: underline; text-underline-offset: 3px; text-decoration-color: color-mix(in srgb, var(--linkc) 50%, transparent); }
      & .md a.tag { background: color-mix(in srgb, var(--accent) 14%, transparent); border-radius: 99px; padding: 1px 8px; }
      & .md blockquote { background: transparent; border-left: 2px solid var(--accent); border-radius: 0; }` },

  { id: 'atom', name: 'Atom One', by: 'Atom', desc: 'The Atom editor’s One Dark / One Light: coder colours and monospace code.', pal: both(
      P('#FAFAFA', '#EAEAEB', '#F3F3F4', '#FFFFFF', '#DBDBDC', '#CACACC', '#383A42', '#4F525D', '#696C77', '#4078F2', { green: '#50A14F', orange: '#C18401', red: '#E45649' }),
      P('#282C34', '#21252B', '#252930', '#2C313A', '#333842', '#3E4451', '#ABB2BF', '#9DA5B4', '#7F8796', '#61AFEF', { codeBg: '#21252B', green: '#98C379', orange: '#D19A66', red: '#E06C75' }),
      K('#E45649', '#C18401', '#50A14F', '#4078F2', '#A626A4', '#0184BC', '#A626A4', '#F4E7B5', ['#E45649', '#C18401', '#986801', '#50A14F', '#0184BC', '#4078F2', '#A626A4', '#696C77']),
      K('#E06C75', '#E5C07B', '#98C379', '#61AFEF', '#C678DD', '#56B6C2', '#C678DD', '#4B4430', ['#E06C75', '#D19A66', '#E5C07B', '#98C379', '#56B6C2', '#61AFEF', '#C678DD', '#ABB2BF'])),
    def: { font: 'Inter', mono: 'JetBrains Mono' },
    css: `& .md h1 { border-bottom: 1px solid var(--line); padding-bottom: 6px; }
      & .md :not(pre) > code { background: var(--soft); border: 1px solid var(--line); }
      & .md blockquote { background: transparent; border-radius: 0; }` },

  { id: 'monokai', name: 'Monokai', by: 'Monokai', desc: 'Hot pink, lime and yellow on dark olive; monospace headings and sharp edges.', pal: both(
      P('#FAF4F2', '#EDE7E5', '#F5EFED', '#FFFBF9', '#E0DAD8', '#D3CDCC', '#29242A', '#403E41', '#72696A', '#E14775', { green: '#269D69', orange: '#E16032', red: '#E14775' }),
      P('#272822', '#1E1F1C', '#24251F', '#2F302A', '#3B3C35', '#49483E', '#F8F8F2', '#E6E6DE', '#90908A', '#F92672', { accentInk: '#A6E22E', codeBg: '#1E1F1C', green: '#A6E22E', orange: '#FD971F', red: '#F92672' }),
      K('#E14775', '#269D69', '#CC7A0A', '#1C8CA8', '#7058BE', '#E16032', '#E14775', '#F5E2A8', ['#E14775', '#E16032', '#CC7A0A', '#269D69', '#1C8CA8', '#7058BE', '#72696A', '#B84A88']),
      K('#F92672', '#A6E22E', '#E6DB74', '#66D9EF', '#AE81FF', '#FD971F', '#F92672', '#5A5420', ['#F92672', '#FD971F', '#E6DB74', '#A6E22E', '#66D9EF', '#AE81FF', '#75715E', '#F8F8F2'])),
    def: { display: 'JetBrains Mono', mono: 'JetBrains Mono', radius: 'sharp' },
    css: `& .md h1, & .md h2 { font-weight: 800; letter-spacing: -.01em; }
      & .md h3 { text-transform: uppercase; letter-spacing: .08em; font-size: 14px; }
      & .md a.wikilink { background: transparent; border-bottom: 1px dotted currentColor; border-radius: 0; }
      & .md blockquote { background: transparent; border-left-width: 3px; border-radius: 0; }` },

  { id: 'github', name: 'GitHub', by: 'GitHub / Primer', desc: 'Reads like a GitHub README: underlined section headings, grey quotes, blue links.', pal: both(
      P('#FFFFFF', '#F6F8FA', '#FFFFFF', '#FFFFFF', '#D0D7DE', '#C3CBD3', '#1F2328', '#31363C', '#656D76', '#0969DA', { green: '#1A7F37', orange: '#9A6700', red: '#CF222E' }),
      P('#0D1117', '#010409', '#0D1117', '#161B22', '#30363D', '#3D444D', '#E6EDF3', '#C9D1D9', '#8D96A0', '#2F81F7', { codeBg: '#161B22', green: '#3FB950', orange: '#D29922', red: '#F85149' }),
      K('#1F2328', '#1F2328', '#1F2328', '#0969DA', '#0969DA', '#1F2328', '#D0D7DE', '#FFF8C5', ['#CF222E', '#BC4C00', '#9A6700', '#1A7F37', '#1B7C83', '#0969DA', '#8250DF', '#BF3989']),
      K('#E6EDF3', '#E6EDF3', '#E6EDF3', '#4493F8', '#4493F8', '#E6EDF3', '#3D444D', '#3B3216', ['#F85149', '#DB6D28', '#D29922', '#3FB950', '#39C5CF', '#2F81F7', '#A371F7', '#DB61A2'])),
    def: { font: 'system', mono: 'Cascadia Code' },
    css: `& .md h1, & .md h2 { border-bottom: 1px solid var(--line); padding-bottom: .3em; font-weight: 600; }
      & .md blockquote { background: transparent; border-left: .25em solid var(--quote); border-radius: 0; color: var(--muted); padding: 0 1em; }
      & .md a.wikilink { background: transparent; } & .md a.wikilink:hover { text-decoration: underline; }
      & .md :not(pre) > code { background: color-mix(in srgb, var(--muted) 16%, transparent); border-radius: 6px; }
      & .callout { background: transparent; border-left: .25em solid var(--accent); border-radius: 0; }
      & .callout.tip, & .callout.success { border-left-color: var(--green); } & .callout.warning, & .callout.todo { border-left-color: var(--orange); } & .callout.danger, & .callout.bug { border-left-color: var(--red); }` },

  { id: 'notation', name: 'Notation', by: 'Notation (Notion-like)', desc: 'Feels like Notion: big titles, grey callouts, plain sidebar, understated links.', pal: both(
      P('#FFFFFF', '#F7F7F5', '#FBFBFA', '#FFFFFF', '#EDEDEC', '#E3E2E0', '#37352F', '#454340', '#787774', '#2383E2', { green: '#448361', orange: '#D9730D', red: '#D44C47' }),
      P('#191919', '#202020', '#1C1C1C', '#252525', '#2F2F2F', '#3A3A3A', '#D4D4D4', '#BEBEBE', '#8C8C8C', '#2E8BEA', { green: '#4DAB9A', orange: '#FFA344', red: '#FF7369' }),
      K('#37352F', '#37352F', '#37352F', '#37352F', '#787774', '#EB5757', '#37352F', '#FBF3DB', ['#D44C47', '#D9730D', '#CB912F', '#448361', '#337EA9', '#9065B0', '#C14C8A', '#9F6B53'], ['#37352F', '#37352F', '#37352F', '#37352F', '#37352F', '#37352F', '#37352F', '#37352F']),
      K('#D4D4D4', '#D4D4D4', '#D4D4D4', '#D4D4D4', '#8C8C8C', '#FF7369', '#D4D4D4', '#59563B', ['#FF7369', '#FFA344', '#FFDC49', '#4DAB9A', '#529CCA', '#9A6DD7', '#E255A1', '#937264'], ['#D4D4D4', '#D4D4D4', '#D4D4D4', '#D4D4D4', '#D4D4D4', '#D4D4D4', '#D4D4D4', '#D4D4D4'])),
    def: { font: 'Inter', tree: 'plain' },
    css: `& .title-input { font-size: 40px; font-weight: 700; }
      & .md h1 { font-size: 30px; font-weight: 600; } & .md h2 { font-size: 23px; font-weight: 600; } & .md h3 { font-size: 19px; font-weight: 600; }
      & .callout { background: var(--soft); border-radius: 4px; padding-left: 44px; position: relative; }
      & .callout::before { content: '💡'; position: absolute; left: 14px; top: 10px; }
      & .md blockquote { background: transparent; border-left: 3px solid currentColor; border-radius: 0; }
      & .md a.wikilink { background: transparent; text-decoration: underline; text-decoration-color: var(--line2); text-underline-offset: 3px; font-weight: 500; }
      & .note-card.active { border-color: transparent; background: var(--soft); }` },

  { id: 'kanagawa', name: 'Kanagawa', by: 'Kanagawa', desc: 'Inspired by Hokusai’s Great Wave: ink blues, autumn reds and sakura pink, serif headings.', pal: both(
      P('#F2ECBC', '#E7DBA0', '#F5EFC6', '#F9F4D3', '#DCD5AC', '#C7C09C', '#545464', '#43436C', '#716E61', '#4D699B', { green: '#6F894E', orange: '#CC6D00', red: '#C84053' }),
      P('#1F1F28', '#16161D', '#1F1F28', '#2A2A37', '#363646', '#54546D', '#DCD7BA', '#C8C093', '#727169', '#7E9CD8', { accentInk: '#957FB8', codeBg: '#16161D', green: '#98BB6C', orange: '#FFA066', red: '#E46876' }),
      K('#4D699B', '#C84053', '#624C83', '#4D699B', '#B35B79', '#CC6D00', '#4D699B', '#E8D58E', ['#C84053', '#CC6D00', '#77713F', '#6F894E', '#597B75', '#4D699B', '#624C83', '#B35B79']),
      K('#7E9CD8', '#E46876', '#957FB8', '#7FB4CA', '#D27E99', '#FFA066', '#7E9CD8', '#49443C', ['#E46876', '#FFA066', '#E6C384', '#98BB6C', '#7AA89F', '#7E9CD8', '#957FB8', '#D27E99'])),
    def: { display: 'Fraunces', noteFont: 'Lora' },
    css: `& .md h1 { border-bottom: 2px solid var(--h1c); padding-bottom: 4px; font-weight: 600; }
      & .md hr { border: 0; height: 10px; background: radial-gradient(circle at 10px -4px, transparent 9px, var(--accent) 10px, transparent 11px) 0 0 / 20px 10px repeat-x; opacity: .6; }
      & .md blockquote { background: transparent; border-radius: 0; }` },

  { id: 'ayu', name: 'Ayu', by: 'Ayu', desc: 'Bright and modern: warm orange on near-white, or golden on deep ink.', pal: both(
      P('#FCFCFC', '#F3F4F5', '#FAFAFA', '#FFFFFF', '#E7E8E9', '#D9DADB', '#5C6166', '#4A4F55', '#8A9199', '#FA8D3E', { accentInk: '#E87A28', green: '#86B300', orange: '#FA8D3E', red: '#F07171' }),
      P('#0B0E14', '#0D1017', '#0F131A', '#131721', '#1B1F29', '#272D38', '#BFBDB6', '#ACB6BF', '#6C7380', '#E6B450', { codeBg: '#0D1017', green: '#AAD94C', orange: '#FF8F40', red: '#F07178' }),
      K('#FA8D3E', '#399EE6', '#4CBF99', '#399EE6', '#A37ACC', '#F07171', '#FA8D3E', '#FDEBC8', ['#F07171', '#FA8D3E', '#F2AE49', '#86B300', '#4CBF99', '#399EE6', '#A37ACC', '#8A9199']),
      K('#E6B450', '#59C2FF', '#95E6CB', '#59C2FF', '#D2A6FF', '#F07178', '#E6B450', '#3D3218', ['#F07178', '#FF8F40', '#E6B450', '#AAD94C', '#95E6CB', '#59C2FF', '#D2A6FF', '#6C7380'])),
    def: { font: 'Inter' },
    css: `& .note-card.active { border-color: transparent; border-left: 3px solid var(--accent); border-radius: 4px; background: var(--soft); }
      & .md h2 { padding-left: 10px; border-left: 3px solid var(--h2c); }
      & .md blockquote { background: transparent; border-radius: 0; }` },

  { id: 'synthwave', name: 'Synthwave ’84', by: 'Synthwave / Cyber themes', desc: 'Neon pink and cyan on purple night, sunset-gradient titles and glowing panels.', pal: both(
      P('#FBF3FF', '#F2E6FA', '#F8EFFD', '#FFFFFF', '#E8D7F2', '#D9C3E8', '#2A1B3D', '#3B2A52', '#7A6890', '#D6249F', { green: '#1A9C77', orange: '#D9622B', red: '#D6249F' }),
      P('#241B2F', '#1A1423', '#262335', '#2A2139', '#34294F', '#495495', '#F4EEE4', '#E2D7F0', '#A59BC2', '#FF7EDB', { accentInk: '#36F9F6', codeBg: '#1A1423', green: '#72F1B8', orange: '#F97E72', red: '#FE4450' }),
      K('#D6249F', '#7B2FF7', '#0A9396', '#7B2FF7', '#D6249F', '#D9622B', '#D6249F', '#FFE3F5', ['#D6249F', '#D9622B', '#C99400', '#1A9C77', '#0A9396', '#3A5BD9', '#7B2FF7', '#B1349A']),
      K('#FF7EDB', '#36F9F6', '#FEDE5D', '#36F9F6', '#FF7EDB', '#F97E72', '#FF7EDB', '#4E2C5C', ['#FF7EDB', '#F97E72', '#FEDE5D', '#72F1B8', '#36F9F6', '#6D77FF', '#C792EA', '#FE4450'])),
    def: { display: 'Space Grotesk', font: 'Inter', glow: false, dark: true },
    css: `& .title-input { background: linear-gradient(90deg, #FF7EDB, #F97E72, #FEDE5D); -webkit-background-clip: text; background-clip: text; color: transparent; }
      &.dark .md h1, &.dark .md h2 { text-shadow: 0 0 6px currentColor, 0 0 18px color-mix(in srgb, currentColor 60%, transparent); }
      & .md hr { border: 0; height: 2px; background: linear-gradient(90deg, #FF7EDB, #36F9F6); box-shadow: 0 0 10px #FF7EDB; }
      &.dark .box, &.dark .note-card.active, &.dark .minical, &.dark .tree.boxed .t-body { box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 60%, transparent), 0 0 24px -8px var(--accent); }` },

  { id: 'sanctum', name: 'Sanctum', by: 'Sanctum', desc: 'Elegant and bookish: serif type, centred titles, small caps and ornamental dividers.', pal: both(
      P('#FAF8F4', '#F2EEE6', '#FCFAF6', '#FFFEFB', '#E6E0D3', '#D9D1C0', '#2A2622', '#3B3631', '#7A7266', '#A07A3C'),
      P('#16161A', '#111114', '#18181C', '#1D1D22', '#2A2A30', '#38383F', '#E8E4DC', '#D0CBC1', '#8E8A82', '#C9A35E'),
      K('#2A2622', '#7A5A28', '#3B3631', '#7A5A28', '#7A7266', '#7A5A28', '#C9B48A', '#F3E7C9', ['#B9A27A', '#A89070', '#C2AE88', '#9C8A6C', '#B5A07E', '#A6946F', '#BFA983', '#968468'], ['#5C4A2E', '#5C4A2E', '#5C4A2E', '#5C4A2E', '#5C4A2E', '#5C4A2E', '#5C4A2E', '#5C4A2E']),
      K('#E8E4DC', '#C9A35E', '#D0CBC1', '#C9A35E', '#8E8A82', '#C9A35E', '#6B5A3A', '#4A3F26', ['#8C7A55', '#7D6E52', '#94825D', '#746650', '#88765A', '#7A6B4E', '#907E5C', '#6E6150'], ['#E0CFA6', '#E0CFA6', '#E0CFA6', '#E0CFA6', '#E0CFA6', '#E0CFA6', '#E0CFA6', '#E0CFA6'])),
    def: { display: 'Fraunces', noteFont: 'Lora', font: 'Inter', tree: 'plain', radius: 'sharp' },
    css: `& .md { line-height: 1.85; }
      & .md h1, & .title-input { text-align: center; font-weight: 400; letter-spacing: .01em; }
      & .md h2 { font-variant: small-caps; letter-spacing: .06em; font-weight: 500; }
      & .md h3 { font-style: italic; font-weight: 500; }
      & .md hr { border: 0; text-align: center; overflow: visible; height: 1em; }
      & .md hr::after { content: '❧'; color: var(--accent); font-size: 1.3em; }
      & .md blockquote { background: transparent; text-align: center; font-family: var(--display); font-style: italic; border: 0; }` },

  { id: 'border', name: 'Border', by: 'Border', desc: 'Every pane floats in its own rounded, outlined card with gaps between them.', pal: both(
      P('#E9ECF2', '#F4F5F9', '#F7F8FB', '#FFFFFF', '#D4D9E3', '#BCC3D1', '#1E2230', '#323848', '#5F6779', '#6366F1'),
      P('#0E1014', '#181B22', '#1A1D25', '#1E2129', '#2C3040', '#3B4155', '#E6E8EF', '#C9CEDA', '#8D94A8', '#818CF8'),
      K('#1E2230', '#6366F1', '#323848', '#6366F1', '#EC4899', '#0EA5E9', '#6366F1', '#FEF08A', ['#EF4444', '#F97316', '#EAB308', '#22C55E', '#06B6D4', '#3B82F6', '#8B5CF6', '#EC4899']),
      K('#E6E8EF', '#A5B4FC', '#C9CEDA', '#A5B4FC', '#F9A8D4', '#7DD3FC', '#818CF8', '#4A4520', ['#F87171', '#FB923C', '#FACC15', '#4ADE80', '#22D3EE', '#60A5FA', '#A78BFA', '#F472B6'])),
    def: { display: 'Space Grotesk', buttons: '3d', radius: 'soft' },
    css: `& #app { background: var(--bg); padding-right: 8px; }
      & #sidebar, & #list, & #main, & #right { margin: 8px 0 8px 8px; border: 2px solid var(--line2) !important; border-radius: 18px; overflow: hidden; }
      & #right { margin-right: 0; }
      & #status { border-top: 0; background: transparent; }` },

  { id: 'material', name: 'Material Ocean', by: 'Material themes', desc: 'Material Design depth: shadows instead of borders, ocean blues at night.', pal: both(
      P('#FAFAFA', '#EEEEEE', '#F5F5F5', '#FFFFFF', '#E0E0E0', '#D3D3D3', '#212121', '#424242', '#6E7B85', '#00838F', { green: '#91B859', orange: '#F76D47', red: '#E53935' }),
      P('#0F111A', '#090B10', '#0F111A', '#1A1C25', '#1F2233', '#2B2F40', '#E0E6F5', '#A6ACCD', '#717CB4', '#82AAFF', { codeBg: '#090B10', green: '#C3E88D', orange: '#F78C6C', red: '#FF5370' }),
      K('#212121', '#00838F', '#6182B8', '#6182B8', '#7C4DFF', '#E53935', '#00838F', '#FFF59D', ['#E53935', '#F76D47', '#F6A434', '#91B859', '#39ADB5', '#6182B8', '#7C4DFF', '#FF5370']),
      K('#E0E6F5', '#89DDFF', '#C792EA', '#82AAFF', '#C792EA', '#F78C6C', '#89DDFF', '#3A3A20', ['#FF5370', '#F78C6C', '#FFCB6B', '#C3E88D', '#89DDFF', '#82AAFF', '#C792EA', '#F07178'])),
    def: { font: 'Inter' },
    css: `& .box, & .th-card, & .minical, & .tree.boxed .t-body, & .tree.boxed .t-head { border-color: transparent; box-shadow: 0 2px 6px rgba(0,0,0,.16), 0 8px 24px -12px rgba(0,0,0,.3); }
      & .note-card.active { border-color: transparent; box-shadow: 0 3px 10px rgba(0,0,0,.22); }
      & .btn.primary { text-transform: uppercase; letter-spacing: .06em; font-size: 12px; }
      & .md h1, & .title-input { font-weight: 400; }` },

  { id: 'sakura', name: 'Sakura', by: 'Sakura / spring themes', desc: 'Cherry blossom pinks, blossom headings and a petal-fade divider.', pal: both(
      P('#FFF7FA', '#FCEEF3', '#FFF9FB', '#FFFFFF', '#F6DCE5', '#EECAD8', '#3A2A31', '#4F3B44', '#8C6F7B', '#D9467A'),
      P('#1F1A1D', '#191517', '#221C20', '#2A2227', '#3A2E35', '#4D3D46', '#F3E6EC', '#DCC8D2', '#A88E9A', '#F48FB1'),
      K('#C2185B', '#AD5389', '#7B5C8E', '#C2185B', '#AD5389', '#C2185B', '#F48FB1', '#FFE0EC', ['#F48FB1', '#F8BBD0', '#CE93D8', '#B39DDB', '#F7A6B8', '#FFAB91', '#E1A3C8', '#C5A3D9'], ['#AD1457', '#C2185B', '#8E24AA', '#5E35B1', '#AD1457', '#BF360C', '#8E3A6E', '#6A3F8E']),
      K('#F48FB1', '#E1A3C8', '#CE93D8', '#F48FB1', '#E1A3C8', '#F8BBD0', '#F48FB1', '#5C2E40', ['#F48FB1', '#F8BBD0', '#CE93D8', '#B39DDB', '#F7A6B8', '#FFAB91', '#E1A3C8', '#C5A3D9'])),
    def: { display: 'Fraunces', noteFont: 'Lora', radius: 'soft' },
    css: `& .md h1::before { content: '🌸 '; }
      & .md blockquote { border-left-width: 3px; background: color-mix(in srgb, var(--quote) 10%, transparent); border-radius: 0 16px 16px 0; }
      & .md hr { border: 0; height: 1px; background: linear-gradient(90deg, transparent, var(--accent), transparent); }
      & .md a.tag { background: color-mix(in srgb, var(--tagc) 14%, transparent); border-radius: 99px; padding: 1px 8px; }` },

  { id: 'cyberpunk', name: 'Cyberpunk', by: 'Cybertron / cyberpunk themes', desc: 'Night City yellow and cyan, cut-corner panels and uppercase headings.', pal: both(
      P('#F5F3E6', '#EBE8D2', '#F8F7EC', '#FFFFF5', '#DAD6B8', '#C9C4A0', '#111111', '#222222', '#5C5A48', '#D10D4B'),
      P('#0A0A0F', '#050507', '#0E0E14', '#13131B', '#22222E', '#33334A', '#F0F0E6', '#D8D8CC', '#8A8A9E', '#FCEE0A', { accentInk: '#00F0FF', codeBg: '#050507', green: '#00FF9C', orange: '#FF9F1C', red: '#FF003C' }),
      K('#D10D4B', '#0077B6', '#111111', '#0077B6', '#D10D4B', '#D10D4B', '#D10D4B', '#FFF27A', ['#D10D4B', '#0077B6', '#B8A800', '#00996B', '#7B2CBF', '#E85D04', '#111111', '#00A3A3']),
      K('#FCEE0A', '#00F0FF', '#FF003C', '#00F0FF', '#FF2E97', '#FCEE0A', '#FF003C', '#4A4400', ['#FCEE0A', '#00F0FF', '#FF003C', '#00FF9C', '#FF2E97', '#FF9F1C', '#B026FF', '#F0F0E6'])),
    def: { display: 'Space Grotesk', font: 'Inter', mono: 'JetBrains Mono', radius: 'sharp', dark: true },
    css: `& .md h1, & .md h2, & .title-input { text-transform: uppercase; letter-spacing: .06em; }
      & .md h1 { border-left: 6px solid var(--accent); padding-left: 12px; }
      & .btn, & .mc-btn, & .t-tools button { clip-path: polygon(0 0, 100% 0, 100% 68%, 86% 100%, 0 100%); }
      & .box, & .minical, & .tree.boxed .t-body, & .th-card, & .note-card.active { clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%); }
      & .md blockquote { border-left-width: 4px; background: color-mix(in srgb, var(--quote) 10%, transparent); border-radius: 0; }` }
];
const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];

// Settings, with the theme's defaults underneath
function themeOpts() {
  const t = themeById(S.settings.theme || 'pendown'), d = t.def || {}, c = S.settings.themeCustom || {};
  const pick = (k, fallback) => (c[k] !== undefined && c[k] !== '' ? c[k] : d[k] !== undefined ? d[k] : fallback);
  return { t, accent: pick('accent', ''), scheme: pick('scheme', 'analogous'), flip: !!pick('flip', false), font: pick('font', ''), display: pick('display', ''), mono: pick('mono', ''), noteFont: pick('noteFont', ''), size: +pick('size', 0) || 0, buttons: pick('buttons', 'flat'), radius: pick('radius', 'round'), tree: d.tree || 'boxes', crt: !!pick('crt', false), glow: !!pick('glow', false), gray: !!pick('gray', false) };
}

function paletteFor(t, o) {
  const acc = ACCENTS.find((a) => a[0] === (o && o.accent));
  if (t.pal === 'hue') return huePalette(acc ? acc[3] : 48, acc && acc[0] === 'gray' ? 0.15 : 1, (o && o.scheme) || 'analogous', o && o.flip);
  return t.pal || null;
}
// Black or white text on top of the accent colour
function onAccent(col) {
  let m = String(col).match(/^oklch\(([\d.]+)%/);
  if (m) return +m[1] > 66 ? '#111' : '#fff';
  m = String(col).match(/^#([0-9a-f]{6})$/i);
  if (!m) return '#fff';
  const n = parseInt(m[1], 16), lin = (v) => { v /= 255; return v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L > 0.4 ? '#111' : '#fff';
}
const varBlock = (p, accHex) => {
  if (!p) return accHex ? `--accent:${accHex};--accent-ink:${accHex};--accent-soft:color-mix(in srgb, ${accHex} 16%, var(--card));--on-accent:${onAccent(accHex)};` : '';
  const accent = accHex || p.accent, k = p.ink || {};
  let v = `--bg:${p.bg};--side:${p.side};--panel:${p.panel};--card:${p.card};--line:${p.line};--line2:${p.line2};--text:${p.text};--text2:${p.text2};--muted:${p.muted};--soft:${p.soft};--accent:${accent};--accent-ink:${accHex || p.accentInk};--accent-soft:${accHex || !p.accentSoft ? `color-mix(in srgb, ${accent} 18%, ${p.card})` : p.accentSoft};--on-accent:${onAccent(accent)};`;
  if (p.codeBg) v += `--code-bg:${p.codeBg};`;
  if (p.codeText) v += `--code-text:${p.codeText};`;
  for (const s of ['green', 'orange', 'red']) if (p[s]) v += `--${s}:${p[s]};--${s}-soft:color-mix(in srgb, ${p[s]} 16%, ${p.card});`;
  if (k.h) v += `--h1c:${k.h[0]};--h2c:${k.h[1]};--h3c:${k.h[2]};--linkc:${accHex || k.link};--tagc:${k.tag};--codec:${k.code};--quote:${k.quote};--mark:${k.mark};--selc:${k.sel};`;
  if (k.hues) k.hues.forEach((h, i) => (v += `--t${i}:${h};`));
  if (k.names) k.names.forEach((h, i) => (v += `--n${i}:${h};`));
  return v;
};

function applyTheme() {
  const o = themeOpts(), t = o.t;
  const pal = paletteFor(t, o);
  const acc = ACCENTS.find((a) => a[0] === o.accent);
  const accHex = acc && t.pal !== 'hue' ? acc[2] : '';
  let css = fontFaceCss() + '\n';
  if (pal || accHex) css += `html body:not(.dark){${varBlock(pal && pal.light, accHex)}}\nhtml body.dark{${varBlock(pal && pal.dark, accHex)}}\n`;
  const ff = fontStack(o.font), fd = fontStack(o.display || o.font), fm = fontStack(o.mono, 'mono');
  if (ff || fd || fm) css += `html body{${ff ? '--font:' + ff + ';' : ''}${fd ? '--display:' + fd + ';' : ''}${fm ? '--mono:' + fm + ';' : ''}}\n`;
  if (o.noteFont) css += `html body .md, html body textarea.editor{font-family:${fontStack(o.noteFont)};}\n`;
  if (o.size) css += `html body .md{font-size:${o.size + 1.5}px;} html body textarea.editor{font-size:${o.size}px;}\n`;
  if (o.font === 'VT323') css += 'html body{font-size:17px;} html body .nav-item, html body .t-row{font-size:16px;}\n';
  if (t.css) css += t.css.split('&').join('html body.theme-' + t.id) + '\n';
  let st = document.getElementById('themeStyle');
  if (!st) { st = document.createElement('style'); st.id = 'themeStyle'; document.head.appendChild(st); }
  st.textContent = css;
  const b = document.body.classList;
  [...b].filter((c) => /^(theme-|btn-|radius-|fx-)/.test(c)).forEach((c) => b.remove(c));
  b.add('theme-' + t.id, 'btn-' + o.buttons, 'radius-' + o.radius);
  if (o.crt) b.add('fx-crt'); if (o.glow) b.add('fx-glow'); if (o.gray) b.add('fx-gray');
}

// Light / dark: by hand, follow Windows, or by time of day
function autoDark() {
  const a = S.settings.themeAuto || 'off';
  if (a === 'system') return matchMedia('(prefers-color-scheme: dark)').matches;
  if (a === 'time') { const h = new Date().getHours(), day = +(S.settings.dayStart ?? 7), night = +(S.settings.nightStart ?? 19); return h < day || h >= night; }
  return null;
}
async function checkAutoDark() {
  const d = autoDark();
  if (d !== null && d !== !!S.settings.dark) { await saveSettings({ dark: d }); renderAll(); }
}
setInterval(checkAutoDark, 60000);
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', checkAutoDark); } catch {}

async function setTheme(id) {
  const t = themeById(id);
  const patch = { theme: id, themeCustom: {}, treeStyle: '' };
  if (t.def && t.def.dark !== undefined && (S.settings.themeAuto || 'off') === 'off') patch.dark = t.def.dark;
  await saveSettings(patch);
  renderAll();
  toast(t.name + ' theme on');
}
async function setCustom(k, v) {
  const c = { ...(S.settings.themeCustom || {}) };
  c[k] = v;
  await saveSettings({ themeCustom: c });
  renderAll();
}

/* ---------- Themes page ---------- */
function themePreview(t, mode) {
  const pal = paletteFor(t, { accent: (t.def && t.def.accent) || '', scheme: (t.def && t.def.scheme) || 'analogous' });
  const p = pal ? pal[mode] : mode === 'dark'
    ? { bg: '#1B1B1F', side: '#16161A', card: '#232329', line: '#2E2E35', text: '#ECECF0', muted: '#9A9AA5', accent: '#8B80FF' }
    : { bg: '#F6F6F3', side: '#EDEDE8', card: '#FFFFFF', line: '#E4E4DE', text: '#1C1C1A', muted: '#5E5E57', accent: '#4F46E5' };
  const ff = fontStack((t.def && (t.def.display || t.def.font)) || '') || 'inherit';
  return `<div class="tp" style="background:${p.bg};color:${p.text}">
    <div class="tp-side" style="background:${p.side};border-color:${p.line}"><i style="background:${p.accent}"></i><i style="background:${p.muted}"></i><i style="background:${p.muted}"></i><i style="background:${p.muted}"></i></div>
    <div class="tp-main"><b style="font-family:${ff}">Aa</b><span style="background:${p.text}"></span><span style="background:${p.muted};width:70%"></span><span style="background:${p.muted};width:50%"></span>
      <em style="background:${p.card};border-color:${p.line}"><u style="background:${p.accent}"></u></em></div></div>`;
}

function renderThemes(m) {
  const o = themeOpts(), cur = o.t.id, c = S.settings.themeCustom || {};
  const auto = S.settings.themeAuto || 'off';
  const seg = (name, val, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(val) === String(v) ? 'on' : ''}" data-th="${name}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const sel = (name, val, opts) => `<select data-thsel="${name}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${val === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const sw = (name, on, label) => `<div class="mention"><span>${label}</span><button class="switch" role="switch" aria-checked="${on}" data-thsw="${name}" aria-label="${label}"></button></div>`;
  m.innerHTML = `<div class="page"><div class="page-in">
    <div><h1>Themes</h1><div class="lead">${THEMES.length} themes, each with its own colours, fonts, headings, buttons and notebook colours, in light and dark. Pick one, then fine-tune it below. Ideas come from Obsidian’s community themes, like Retroma.</div></div>
    <div class="box"><h2>Light or dark</h2>
      <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center">
        ${seg('mode', auto !== 'off' ? auto : S.settings.dark ? 'dark' : 'light', [['light', 'Light'], ['dark', 'Dark'], ['system', 'Follow Windows'], ['time', 'Day & night']])}
        ${auto === 'time' ? `<span class="th-time">Light from <input type="number" min="0" max="23" value="${S.settings.dayStart ?? 7}" data-thnum="dayStart">:00 to <input type="number" min="0" max="23" value="${S.settings.nightStart ?? 19}" data-thnum="nightStart">:00, dark the rest of the time</span>` : ''}
      </div></div>
    <div class="th-grid">${THEMES.map((t) => `<button class="th-card${t.id === cur ? ' on' : ''}" data-theme="${t.id}">
      <div class="th-prev">${themePreview(t, 'light')}${themePreview(t, 'dark')}</div>
      <div class="th-meta"><b>${esc(t.name)}</b>${t.id === cur ? '<span class="th-on">In use</span>' : ''}</div>
      <div class="th-desc">${esc(t.desc)}</div>
      <div class="th-by">Inspired by ${esc(t.by)}</div></button>`).join('')}</div>
    <div class="box th-custom"><h2>Customise ${esc(o.t.name)} <button class="link" data-th="reset" data-v="1">Reset to theme defaults</button></h2>
      <div class="th-row"><span>Accent colour${o.t.pal === 'hue' ? ' <small>(tints the whole theme)</small>' : ''}</span>
        <div class="th-acc"><button class="acc-def${!c.accent && !(o.t.def && o.t.def.accent) ? ' on' : ''}" data-th="accent" data-v="" title="Theme colour">Auto</button>${ACCENTS.map(([id, l, hex]) => `<button class="acc${o.accent === id ? ' on' : ''}" style="background:${hex}" data-th="accent" data-v="${id}" title="${l}" aria-label="${l}"></button>`).join('')}</div></div>
      ${o.t.pal === 'hue' ? `<div class="th-row"><span>Colour scheme <small>(how the other colours relate to the accent)</small></span><span style="display:flex;gap:8px;align-items:center">${seg('scheme', o.scheme, [['analogous', 'Analogous'], ['split', 'Split complementary'], ['triadic', 'Triadic'], ['mono', 'Monochrome']])}<label style="font-size:12px;display:flex;gap:4px;align-items:center"><input type="checkbox" data-thchk="flip" ${o.flip ? 'checked' : ''}>Flip</label></span></div>` : ''}
      <div class="th-row"><span>File tree</span>${seg('tree', S.settings.treeStyle || o.tree, [['boxes', 'Coloured boxes'], ['plain', 'Plain list']])}</div>
      <div class="th-row"><span>App font</span>${sel('font', c.font || '', FONT_CHOICES)}</div>
      <div class="th-row"><span>Headings font</span>${sel('display', c.display || '', FONT_CHOICES)}</div>
      <div class="th-row"><span>Note text font</span>${sel('noteFont', c.noteFont || '', FONT_CHOICES)}</div>
      <div class="th-row"><span>Note text size</span><span style="display:flex;align-items:center;gap:10px"><input type="range" min="12" max="22" value="${o.size || 14}" data-thrange="size"><b class="th-sz">${o.size || 14}px</b></span></div>
      <div class="th-row"><span>Corners</span>${seg('radius', o.radius, [['sharp', 'Sharp'], ['round', 'Round'], ['soft', 'Extra round']])}</div>
      <div class="th-row"><span>Buttons</span>${seg('buttons', o.buttons, [['flat', 'Flat'], ['3d', '3D (tactile)'], ['brutal', 'Neubrutalist']])}</div>
      <div class="th-sample"><button class="btn">Sample button</button><button class="btn primary">Primary</button><span class="chip">#tag</span></div>
      <h2 style="margin-top:14px">Effects</h2>
      ${sw('crt', o.crt, 'CRT scanlines and vignette')}
      ${sw('glow', o.glow, 'CRT text glow')}
      ${sw('gray', o.gray, 'Grayscale (no colour)')}
    </div>
  </div></div>`;
  $$('[data-theme]', m).forEach((b) => (b.onclick = () => setTheme(b.dataset.theme)));
  $$('[data-th]', m).forEach((b) => (b.onclick = async () => {
    const k = b.dataset.th, v = b.dataset.v;
    if (k === 'mode') {
      if (v === 'light' || v === 'dark') await saveSettings({ themeAuto: 'off', dark: v === 'dark' });
      else { await saveSettings({ themeAuto: v }); const d = autoDark(); if (d !== null) await saveSettings({ dark: d }); }
      return renderAll();
    }
    if (k === 'reset') { await saveSettings({ themeCustom: {}, treeStyle: '' }); return renderAll(); }
    if (k === 'tree') { await saveSettings({ treeStyle: v }); return renderAll(); }
    setCustom(k, v);
  }));
  $$('[data-thsel]', m).forEach((s) => (s.onchange = () => setCustom(s.dataset.thsel, s.value)));
  $$('[data-thchk]', m).forEach((s) => (s.onchange = () => setCustom(s.dataset.thchk, s.checked)));
  $$('[data-thsw]', m).forEach((s) => (s.onclick = () => setCustom(s.dataset.thsw, s.getAttribute('aria-checked') !== 'true')));
  $$('[data-thnum]', m).forEach((s) => (s.onchange = async () => { await saveSettings({ [s.dataset.thnum]: Math.max(0, Math.min(23, +s.value || 0)) }); checkAutoDark(); }));
  const r = $('[data-thrange]', m);
  if (r) { r.oninput = () => { $('.th-sz', m).textContent = r.value + 'px'; }; r.onchange = () => setCustom('size', +r.value); }
}
EXTRA_VIEWS.themes = (m) => renderThemes(m);
