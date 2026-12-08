/* PEN DOWN — PDF reader built on PDF.js, the same on Windows and Android: scroll through pages,
   jump to a page, copy a page link like [[Book.pdf#page=12]], and keep notes in a panel beside it. */
'use strict';
(() => {
  /* ---------- PDF reader (pdf.js), with the same notes panel as the PC ---------- */
  let pdfjs = null;
  const loadPdfJs = async () => { if (pdfjs) return pdfjs; pdfjs = await import('./vendor/pdfjs/pdf.min.js'); pdfjs.GlobalWorkerOptions.workerSrc = './vendor/pdfjs/pdf.worker.min.js'; return pdfjs; };
  window.renderPdfView = async function (m) {
    const { path, page } = S.pdf || {};
    if (!path) { S.view = 'pdfs'; return renderAll(); }
    const np = pdfNotePath(path), note = S.notes.get(np);
    m.innerHTML = `<div class="toolbar"><button class="btn sm" data-act="go-pdfs">${icon('back', 14)}PDFs</button><div class="crumb"><b>${esc(pdfName(path))}</b></div>
      <label class="pdf-pg">Page <input id="pdfPage" type="number" min="1" value="${page || 1}"> <span id="pdfOf"></span></label><button class="btn sm" id="pdfLink">Copy page link</button>${api.platform === 'android' ? '' : '<button class="btn sm" id="pdfOpen">Open in another app</button>'}<button class="btn sm" id="pdfNotesBtn">Notes</button></div>
      <div class="pdf-wrap"><div id="pdfPages" class="pdf-pages"><div class="empty">Opening…</div></div>
        <div id="pdfSide" class="pdf-side"><div class="pdf-side-h"><b>Notes</b><button class="btn sm" id="pdfAddPage">+ Note for page</button></div>
        <textarea class="editor" id="pdfNotes" placeholder="Write notes while you read.">${esc(note ? note.content : `# Notes on ${pdfName(path)}\n\n`)}</textarea></div></div>`;
    const ta = $('#pdfNotes'), host = $('#pdfPages'), pg = $('#pdfPage');
    let timer = null; ta.oninput = () => { clearTimeout(timer); timer = setTimeout(() => writeNote(np, ta.value), 600); };
    const cur = () => Math.max(1, +pg.value || 1), link = () => `[[${pdfName(path)}#page=${cur()}]]`;
    $('#pdfLink').onclick = async () => { try { await navigator.clipboard.writeText(link()); } catch {} toast('Copied ' + link() + ' — paste it in any note'); };
    $('#pdfAddPage').onclick = () => { ta.value += (ta.value && !ta.value.endsWith('\n') ? '\n' : '') + `- p.${cur()} ${link()} `; ta.oninput(); ta.focus(); };
    $('#pdfNotesBtn').onclick = () => { const sd = $('#pdfSide'); sd.classList.toggle('open'); sd.classList.toggle('closed'); };
    if ($('#pdfOpen')) $('#pdfOpen').onclick = () => api.openFile(path);
    try {
      const lib = await loadPdfJs(), bytes = await api.readBytes(path);
      if (!bytes) { host.innerHTML = '<div class="empty">This PDF could not be read. If it was just added on another device, sync first.</div>'; return; }
      const doc = await lib.getDocument({ data: new Uint8Array(bytes) }).promise;
      $('#pdfOf').textContent = 'of ' + doc.numPages; host.innerHTML = '';
      const width = Math.min(host.clientWidth - 16, 1000), dpr = Math.min(2, devicePixelRatio || 1), slots = [];
      for (let i = 1; i <= doc.numPages; i++) { const d = document.createElement('div'); d.className = 'pdf-page'; d.dataset.page = i; d.style.minHeight = Math.round(width * 1.3) + 'px'; host.appendChild(d); slots.push(d); }
      const drawn = new Set();
      const draw = async (i) => {
        if (drawn.has(i)) return; drawn.add(i);
        const pgObj = await doc.getPage(i), vp0 = pgObj.getViewport({ scale: 1 }), scale = width / vp0.width, vp = pgObj.getViewport({ scale: scale * dpr });
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = width + 'px'; c.style.height = (vp.height / dpr) + 'px';
        await pgObj.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        const slot = slots[i - 1]; slot.style.minHeight = ''; slot.innerHTML = ''; slot.appendChild(c);
      };
      const io = new IntersectionObserver((ents) => ents.forEach((en) => { const i = +en.target.dataset.page; if (en.isIntersecting) { draw(i); if (en.intersectionRatio > 0.3) { pg.value = i; S.pdf.page = i; } } }), { root: host, rootMargin: '600px 0px', threshold: [0, 0.3] });
      slots.forEach((s) => io.observe(s));
      const jump = (n) => { n = Math.min(doc.numPages, Math.max(1, n)); draw(n).then(() => slots[n - 1].scrollIntoView({ block: 'start' })); };
      pg.onchange = () => jump(cur()); pg.onkeydown = (e) => { if (e.key === 'Enter') jump(cur()); };
      if ((page || 1) > 1) jump(page);
    } catch (e) { host.innerHTML = `<div class="empty">Could not open this PDF (${esc(e.message || e)}).</div>`; }
  };

})();
