/* Small helpers so the PC app's themes.js works unchanged on the phone. */
'use strict';
const LS_KEY = 'pendown.settings';
const S = { settings: (() => { try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch { return {}; } })(), notes: new Map() };
const EXTRA_VIEWS = {};
const featureOn = () => true;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
async function saveSettings(patch) { Object.assign(S.settings, patch); try { localStorage.setItem(LS_KEY, JSON.stringify(S.settings)); } catch {} }
let toastTimer = 0;
function toast(msg) {
  const t = document.getElementById('toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
function renderAll() { if (typeof render === 'function') render(); }
