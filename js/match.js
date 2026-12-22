// Drag-to-match. Pointer-events drag (mouse + touch) with tap-to-place fallback and keyboard support.
import { state, t, esc, clauseLabel } from './app.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const L = (o) => (o && typeof o === 'object') ? (o[state.lang] ?? o.vi) : o;
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const bestKey = (id) => `match_best_${id}`;
const ROUND = 6;

let root = null, run = null, picked = null;

function setup() {
  const sets = state.match?.sets || [];
  root.innerHTML = `<div class="page-head"><div><h1>${t('match.title')}</h1><p>${t('match.lede')}</p></div></div>
  <div class="match-setup">${sets.map((s) => {
    const best = localStorage.getItem(bestKey(s.id));
    return `<div class="qset"><h3>${esc(L(s.title))}</h3><div class="meta">${s.pairs.length} ${t('match.pairs')}${s.desc ? ' · ' + esc(L(s.desc)) : ''}</div>${best ? `<div class="best">${t('match.best') || t('quiz.best')}: ${best}</div>` : ''}<a class="btn" href="#/match/${s.id}">${t('match.start')}</a></div>`;
  }).join('')}</div>`;
}
function start(id) {
  const s = (state.match?.sets || []).find((x) => x.id === id);
  if (!s) { location.hash = '#/match'; return; }
  const pairs = shuffle(s.pairs).slice(0, ROUND).map((p, i) => ({ ...p, id: i }));
  run = { set: s, pairs, placed: {}, checked: false, correct: 0 };
  render();
}
function render() {
  const { set, pairs, placed, checked } = run;
  const inPool = pairs.filter((p) => !Object.values(placed).includes(p.id));
  const order = run.poolOrder || (run.poolOrder = shuffle(pairs.map((p) => p.id)));
  root.innerHTML = `<div class="match">
    <div class="page-head"><div><h1>${esc(L(set.title))}</h1><p>${esc(L(set.desc) || '')}</p></div></div>
    <div class="match-grid">
      <div class="match-col"><h3>${t('match.left')}</h3>${pairs.map((p) => {
        const pid = placed[p.id];
        let cls = pid !== undefined ? ' filled' : '';
        if (checked && pid !== undefined) cls += pid === p.id ? ' ok' : ' bad';
        const card = pid !== undefined ? cardHTML(pairs.find((x) => x.id === pid)) : '';
        return `<div class="slot${cls}" data-slot="${p.id}" tabindex="0"><div class="term">${esc(L(p.left))}</div><div class="drop" data-empty="${t('match.drop')}">${card}</div>${checked ? `<div class="muted" style="font-size:12px"><a href="#/doc/${p.ref.num}${p.ref.clause ? `/k${p.ref.num}-${p.ref.clause}` : ''}">${clauseLabel(p.ref.num, p.ref.clause, p.ref.point)}</a></div>` : ''}</div>`;
      }).join('')}</div>
      <div class="match-col"><h3>${t('match.right')}</h3><div class="pool" data-empty="${t('match.poolempty')}">${order.filter((id) => inPool.some((p) => p.id === id)).map((id) => cardHTML(pairs.find((p) => p.id === id))).join('')}</div></div>
    </div>
    <div class="match-foot">
      <div class="row"><a class="btn ghost" href="#/match">${t('match.back')}</a><button type="button" class="btn ghost" id="reset">${t('match.reset')}</button></div>
      <div class="row">${checked ? `<span>${t('match.score')}: <b>${run.correct}/${pairs.length}</b> · ${run.correct === pairs.length ? t('match.perfect') : t('match.fix')}</span>` : ''}<button type="button" class="btn" id="check" ${Object.keys(placed).length < pairs.length ? 'disabled' : ''}>${t('match.check')}</button></div>
    </div>
  </div>`;
  $('#check', root).addEventListener('click', check);
  $('#reset', root).addEventListener('click', () => { run.placed = {}; run.checked = false; run.poolOrder = null; render(); });
  bindDrag();
}
function cardHTML(p) { return `<div class="card" data-card="${p.id}" tabindex="0" role="button">${esc(L(p.right))}</div>`; }
function place(cardId, slotId) {
  if (run.checked) { run.checked = false; }
  for (const k of Object.keys(run.placed)) if (run.placed[k] === cardId) delete run.placed[k];
  if (slotId !== null) {
    if (run.placed[slotId] !== undefined) { /* displaced card returns to pool */ }
    run.placed[slotId] = cardId;
  }
  picked = null; render();
}
function check() {
  run.checked = true;
  run.correct = run.pairs.filter((p) => run.placed[p.id] === p.id).length;
  const label = `${run.correct}/${run.pairs.length}`;
  const prev = localStorage.getItem(bestKey(run.set.id));
  if (!prev || run.correct > Number(prev.split('/')[0])) localStorage.setItem(bestKey(run.set.id), label);
  render();
}

// ----- drag with pointer events -----
function bindDrag() {
  const cards = $$('.card', root);
  for (const c of cards) {
    c.addEventListener('pointerdown', onDown);
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapCard(c); } });
    c.addEventListener('click', (e) => { if (!c._dragged) tapCard(c); c._dragged = false; });
  }
  for (const s of $$('.slot', root)) {
    s.addEventListener('click', (e) => { const inCard = e.target.closest('.card'); if (inCard && picked === null) return; if (picked !== null) place(picked, Number(s.dataset.slot)); });
    s.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && picked !== null) { e.preventDefault(); place(picked, Number(s.dataset.slot)); } });
  }
  $('.pool', root).addEventListener('click', (e) => { if (e.target.closest('.card')) return; if (picked !== null) place(picked, null); });
}
function tapCard(c) {
  const id = Number(c.dataset.card);
  if (picked === id) { picked = null; c.classList.remove('picked'); return; }
  picked = id; $$('.card', root).forEach((x) => x.classList.toggle('picked', x === c));
}
function onDown(e) {
  if (e.button && e.button !== 0) return;
  const card = e.currentTarget; const id = Number(card.dataset.card);
  const startX = e.clientX, startY = e.clientY; let ghost = null, moved = false;
  const r = card.getBoundingClientRect();
  const move = (ev) => {
    if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
    if (!moved) {
      moved = true; card._dragged = true;
      ghost = card.cloneNode(true); ghost.classList.add('dragging'); ghost.style.width = r.width + 'px'; ghost.style.left = r.left + 'px'; ghost.style.top = r.top + 'px'; document.body.appendChild(ghost);
      card.classList.add('placeholder');
    }
    ghost.style.transform = `translate(${ev.clientX - startX}px, ${ev.clientY - startY}px) scale(1.02)`;
    const under = document.elementFromPoint(ev.clientX, ev.clientY);
    $$('.slot', root).forEach((s) => s.classList.toggle('over', !!under && s.contains(under)));
  };
  const up = (ev) => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    if (!moved) return;
    const under = document.elementFromPoint(ev.clientX, ev.clientY);
    const slot = under && under.closest ? under.closest('.slot') : null;
    const pool = under && under.closest ? under.closest('.pool') : null;
    ghost?.remove(); card.classList.remove('placeholder');
    $$('.slot', root).forEach((s) => s.classList.remove('over'));
    if (slot) place(id, Number(slot.dataset.slot));
    else if (pool) place(id, null);
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}

export const Match = {
  mount(el, id) {
    root = el;
    const go = () => { if (!state.match) { root.innerHTML = '<p class="muted">…</p>'; return; } id ? start(id) : setup(); };
    if (state.match) go(); else state.ready?.then(go);
  },
  leave() { root = null; run = null; picked = null; },
};
