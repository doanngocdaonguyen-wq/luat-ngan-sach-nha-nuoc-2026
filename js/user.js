// Visitor identity: a chosen name or a random alias from the wheel. Stored in this browser only (localStorage).
import { state, t, esc, toast } from './app.js';

const KEY_NAME = 'user_name', KEY_ALIAS = 'user_alias';
// Random handles like "user7k2p": a fresh set is generated each time the wheel opens; the chosen one is stored as text.
const CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
function handle() { const n = 3 + Math.floor(Math.random() * 3); let s = 'user'; for (let i = 0; i < n; i++) s += CHARS[Math.floor(Math.random() * CHARS.length)]; return s; }
let wheelNames = [];
function freshNames() { wheelNames = Array.from({ length: 12 }, handle); return wheelNames; }
const COLORS = ['#1D4ED8', '#F05A4F', '#F2B544', '#2E9E6B', '#7FA6FF', '#0B2545', '#8FB0FF', '#C63F36', '#D9981F', '#36B47C', '#1740B5', '#EEF4FF'];
const $ = (s, r = document) => r.querySelector(s);

export function getName() {
  const n = localStorage.getItem(KEY_NAME); if (n) return n;
  return localStorage.getItem(KEY_ALIAS) || '';
}
export function isAlias() { return !localStorage.getItem(KEY_NAME) && localStorage.getItem(KEY_ALIAS) !== null; }
export function hasIdentity() { return !!getName(); }
function setName(n) { localStorage.setItem(KEY_NAME, n); localStorage.removeItem(KEY_ALIAS); }
function setAlias(name) { localStorage.setItem(KEY_ALIAS, name); localStorage.removeItem(KEY_NAME); }
export function clearIdentity() { localStorage.removeItem(KEY_NAME); localStorage.removeItem(KEY_ALIAS); }

// first-name style greeting: "Isabella" from "Nguyễn Thị Isabella" is wrong for Vietnamese names, so use the whole name as given
export function greetName() { return getName(); }

let overlay = null, onDone = null;
function close() { if (overlay) { overlay.remove(); overlay = null; } document.body.style.overflow = ''; const f = onDone; onDone = null; if (f) f(); }

function wheelSVG(names) {
  const n = names.length, R = 150, cx = 160, cy = 160;
  let paths = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2;
    const x0 = cx + R * Math.cos(a0), y0 = cy + R * Math.sin(a0), x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1);
    const mid = (a0 + a1) / 2; const tx = cx + R * 0.62 * Math.cos(mid), ty = cy + R * 0.62 * Math.sin(mid);
    const light = ['#F2B544', '#7FA6FF', '#8FB0FF', '#EEF4FF', '#D9981F', '#36B47C'].includes(COLORS[i % COLORS.length]);
    paths += `<path d="M${cx},${cy} L${x0.toFixed(1)},${y0.toFixed(1)} A${R},${R} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)} Z" fill="${COLORS[i % COLORS.length]}" stroke="#fff" stroke-width="2"/>`;
    paths += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="${light ? '#0B2545' : '#fff'}" font-size="10" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate(${(mid * 180 / Math.PI).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})">${esc(names[i])}</text>`;
  }
  return `<svg class="wheel-svg" viewBox="0 0 320 320" width="320" height="320" aria-hidden="true"><g class="wheel-rot" style="transform-origin:160px 160px">${paths}<circle cx="${cx}" cy="${cy}" r="22" fill="#fff" stroke="#0B2545" stroke-width="3"/></g><polygon points="160,4 148,30 172,30" fill="#0B2545"/></svg>`;
}

function render(step, data = {}) {
  const vi = state.lang === 'vi';
  const names = step === 'wheel' && !data.keep ? freshNames() : wheelNames;
  let body = '';
  if (step === 'choose') body = `
    <h2 id="welcome-title">${t('welcome.title')}</h2>
    <p>${t('welcome.lede')}</p>
    <div class="welcome-options">
      <button type="button" class="welcome-opt" data-act="incognito"><span class="wo-ic">🎡</span><b>${t('welcome.incognito')}</b><span>${t('welcome.incognito.desc')}</span></button>
      <button type="button" class="welcome-opt" data-act="name"><span class="wo-ic">✍️</span><b>${t('welcome.name')}</b><span>${t('welcome.name.desc')}</span></button>
    </div>
    <p class="muted welcome-note">${t('welcome.note')}</p>`;
  else if (step === 'name') body = `
    <h2 id="welcome-title">${t('welcome.name.title')}</h2>
    <form class="welcome-form" id="welcome-form"><input id="welcome-input" maxlength="40" autocomplete="given-name" placeholder="${esc(t('welcome.name.ph'))}" value="${esc(data.value || '')}" required><button class="btn" type="submit">${t('welcome.start')}</button></form>
    <p><button type="button" class="linkish" data-act="back">${t('welcome.back')}</button></p>`;
  else if (step === 'wheel') body = `
    <h2 id="welcome-title">${t('welcome.wheel.title')}</h2>
    <div class="wheel-wrap">${wheelSVG(names)}</div>
    <p class="wheel-result" id="wheel-result" aria-live="polite">${data.done ? t('welcome.wheel.result', { name: `<b>${esc(names[data.idx])}</b>` }) : '&nbsp;'}</p>
    <div class="row welcome-actions">
      ${data.done ? `<button type="button" class="btn" data-act="accept">${t('welcome.start')}</button><button type="button" class="btn ghost" data-act="spin">${t('welcome.wheel.again')}</button>` : `<button type="button" class="btn" data-act="spin" ${data.spinning ? 'disabled' : ''}>${t('welcome.wheel.spin')}</button>`}
      <button type="button" class="btn ghost" data-act="back">${t('welcome.back')}</button>
    </div>`;
  $('.welcome', overlay).innerHTML = body;
  if (step === 'name') setTimeout(() => $('#welcome-input')?.focus(), 30);
}

function spin() {
  const names = wheelNames; const n = names.length;
  const idx = Math.floor(Math.random() * n);
  const rot = $('.wheel-rot', overlay); if (!rot) return;
  // land the chosen slice under the pointer at the top: slice i spans [i/n, (i+1)/n] turns clockwise from the top
  const target = 360 * 6 + (360 - ((idx + 0.5) / n) * 360);
  rot.style.transition = 'none'; rot.style.transform = 'rotate(0deg)';
  void rot.getBoundingClientRect();
  rot.style.transition = 'transform 4.2s cubic-bezier(.12,.72,.08,1)'; rot.style.transform = `rotate(${target}deg)`;
  overlay.dataset.idx = String(idx);
  $('[data-act="spin"]', overlay)?.setAttribute('disabled', '');
  setTimeout(() => { if (!overlay) return; render('wheel', { done: true, idx, keep: true }); const r = $('.wheel-rot', overlay); if (r) { r.style.transition = 'none'; r.style.transform = `rotate(${target % 360}deg)`; } }, 4300);
}

export function showWelcome(done, { changing = false } = {}) {
  if (overlay) return;
  onDone = done || null;
  overlay = document.createElement('div');
  overlay.className = 'overlay welcome-overlay';
  overlay.innerHTML = `<div class="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title"></div>`;
  document.body.appendChild(overlay); document.body.style.overflow = 'hidden';
  render('choose');
  overlay.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'incognito') { render('wheel', {}); return; }
    if (act === 'name') { render('name', { value: localStorage.getItem(KEY_NAME) || '' }); return; }
    if (act === 'back') { render('choose'); return; }
    if (act === 'spin') { spin(); return; }
    if (act === 'accept') { setAlias(wheelNames[Number(overlay.dataset.idx)]); toast(t('welcome.hello', { name: getName() })); close(); return; }
    if (act === 'forget') { clearIdentity(); close(); return; }
  });
  overlay.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = ($('#welcome-input', overlay)?.value || '').trim().replace(/\s+/g, ' ');
    if (!v) return;
    setName(v); toast(t('welcome.hello', { name: v })); close();
  });
  if (changing) {
    const p = document.createElement('p'); p.className = 'welcome-forget';
    p.innerHTML = `<button type="button" class="linkish" data-act="forget">${t('welcome.forget')}</button>`;
    $('.welcome', overlay).insertAdjacentElement('afterend', p); $('.welcome', overlay).appendChild(p);
  }
}

// Header chip showing the current name; click to change
export function renderChip() {
  const el = $('#user-chip'); if (!el) return;
  const n = getName();
  el.hidden = !n;
  if (n) { el.innerHTML = `<span class="uc-ic" aria-hidden="true">${isAlias() ? '🎡' : '👤'}</span><span class="uc-name">${esc(n)}</span>`; el.title = t('welcome.change'); el.setAttribute('aria-label', `${t('welcome.change')}: ${n}`); }
}
