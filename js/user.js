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

const SLICE = ['#1D4ED8', '#60A5FA', '#0B2545', '#93C5FD', '#2563EB', '#BFDBFE', '#1E3A8A', '#7FA6FF', '#1740B5', '#DBEAFE', '#3B82F6', '#8FB0FF'];
const DARK = new Set(['#1D4ED8', '#0B2545', '#2563EB', '#1E3A8A', '#1740B5', '#3B82F6']);
function wheelSVG(names) {
  const n = names.length, R = 140, cx = 170, cy = 170;
  let slices = '', labels = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2;
    const x0 = cx + R * Math.cos(a0), y0 = cy + R * Math.sin(a0), x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1);
    const fill = SLICE[i % SLICE.length];
    slices += `<path d="M${cx},${cy} L${x0.toFixed(1)},${y0.toFixed(1)} A${R},${R} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)} Z" fill="${fill}" stroke="#FFFFFF" stroke-width="2"/>`;
    // label written along the radius, reading outward; slices on the left half are flipped so the text is never upside down
    const deg = ((i + 0.5) / n) * 360 - 90;
    const flip = deg > 90 || deg < -90;
    labels += `<text x="${flip ? cx - 52 : cx + 52}" y="${cy}" transform="rotate(${deg} ${cx} ${cy})${flip ? ` rotate(180 ${cx} ${cy})` : ''}" fill="${DARK.has(fill) ? '#FFFFFF' : '#0B2545'}" font-size="12" font-weight="700" text-anchor="${flip ? 'end' : 'start'}" dominant-baseline="middle" letter-spacing=".02em">${esc(names[i])}</text>`;
  }
  // rim with "bulbs"
  let bulbs = '';
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI; bulbs += `<circle cx="${(cx + 153 * Math.cos(a)).toFixed(1)}" cy="${(cy + 153 * Math.sin(a)).toFixed(1)}" r="4.5" fill="${i % 2 ? '#FFFFFF' : '#F2B544'}"/>`; }
  return `<svg class="wheel-svg" viewBox="0 0 340 340" width="340" height="340" aria-hidden="true">
    <circle cx="${cx}" cy="${cy}" r="160" fill="#0B2545"/>
    <circle cx="${cx}" cy="${cy}" r="146" fill="#1740B5"/>
    <g class="wheel-rot" style="transform-origin:${cx}px ${cy}px">${slices}${labels}</g>
    ${bulbs}
    <g class="wheel-hub" data-act="spin" role="button" tabindex="0" style="cursor:pointer">
      <circle cx="${cx}" cy="${cy}" r="42" fill="#FFFFFF" stroke="#0B2545" stroke-width="4"/>
      <circle cx="${cx}" cy="${cy}" r="34" fill="#EEF4FF"/>
      <text x="${cx}" y="${cy + 1}" text-anchor="middle" dominant-baseline="middle" font-size="17" font-weight="700" fill="#1D4ED8" class="wheel-hub-text">${esc(t('welcome.wheel.spin').replace('!', ''))}</text>
    </g>
    <polygon points="${cx},34 ${cx - 15},4 ${cx + 15},4" fill="#F05A4F" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round"/>
  </svg>`;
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
      ${data.done ? `<button type="button" class="btn" data-act="accept">${t('welcome.start')}</button><button type="button" class="btn ghost" data-act="spin">${t('welcome.wheel.again')}</button>` : `<span class="muted">${t('welcome.wheel.hint')}</span>`}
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
  overlay.querySelectorAll('[data-act="spin"]').forEach((b) => { b.setAttribute('disabled', ''); b.style.pointerEvents = 'none'; });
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
  overlay.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('wheel-hub')) { e.preventDefault(); spin(); } });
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
