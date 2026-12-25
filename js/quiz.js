// Multiple-choice quiz. Every question carries a ref {num, clause, point}; feedback quotes that provision, and a hint {vi, en}.
// Two modes, chosen before each run: 'each' shows the answer after every question, 'end' shows right and wrong only after the whole set is submitted.
import { state, t, esc, getArticle, clauseLabel } from './app.js';
import { recordAttempt } from './dashboard.js';
import { getName } from './user.js';

const $ = (s, r = document) => r.querySelector(s);
const L = (o) => (o && typeof o === 'object') ? (o[state.lang] ?? o.vi) : o;
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const bestKey = (id) => `quiz_best_${id}`;

const LETTERS = ['A', 'B', 'C', 'D'];

let root = null, run = null, paused = null;

function refText(ref) {
  const e = getArticle(ref.num); if (!e) return '';
  const a = e.article;
  if (!ref.clause) return [...a.intro, ...a.clauses.map((k) => `${k.num}. ${k.text}`)].join(' ');
  const k = a.clauses.find((x) => x.num === ref.clause); if (!k) return '';
  if (ref.point) { const p = k.points.find((x) => x.id === ref.point); return p ? [p.text, ...p.extra].join(' ') : ''; }
  return [k.text, ...k.extra, ...k.points.map((p) => `${p.id}) ${[p.text, ...p.extra].join(' ')}`)].join(' ');
}
function refLink(ref) { return `#/doc/${ref.num}${ref.clause ? `/k${ref.num}-${ref.clause}${ref.point ? '-' + ref.point : ''}` : ''}`; }

function setup() {
  const sets = state.quiz?.sets || [];
  const all = sets.flatMap((s) => s.questions);
  const cards = sets.map((s) => card(s.id, L(s.title), s.questions.length, L(s.desc)));
  cards.push(card('random', t('quiz.all'), Math.min(20, all.length), t('quiz.random')));
  root.innerHTML = `<div class="page-head"><div><h1>${t('quiz.title')}</h1><p>${t('quiz.lede')}</p></div></div><div class="quiz-setup">${cards.join('')}</div>`;
}
function card(id, title, n, desc) {
  const best = localStorage.getItem(bestKey(id));
  return `<div class="qset"><h3>${esc(title)}</h3><div class="meta">${n} ${t('quiz.questions')}${desc ? ' · ' + esc(desc) : ''}</div>${best ? `<div class="best">${t('quiz.best')}: ${best}</div>` : ''}<a class="btn" href="#/quiz/${id}">${t('quiz.start')}</a></div>`;
}
function findSet(id) {
  const sets = state.quiz?.sets || [];
  if (id === 'random') return { title: t('quiz.all'), n: Math.min(20, sets.flatMap((s) => s.questions).length) };
  const s = sets.find((x) => x.id === id);
  return s ? { title: L(s.title), n: s.questions.length } : null;
}
function chooseMode(id) {
  const s = findSet(id); if (!s) { location.hash = '#/quiz'; return; }
  const option = (mode, icon) => `<button type="button" class="mode" data-mode="${mode}"><span class="mode-ic" aria-hidden="true">${icon}</span><b>${t(`quiz.mode.${mode}`)}</b><span>${t(`quiz.mode.${mode}.desc`)}</span></button>`;
  const svg = (d) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  root.innerHTML = `<div class="quiz"><div class="qcard">
    <div class="qn">${esc(s.title)} · ${s.n} ${t('quiz.questions')}</div>
    <h1 class="mode-title">${t('quiz.mode.title')}</h1>
    <div class="modes">
      ${option('each', svg('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16 9.5"/>'))}
      ${option('end', svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 .9.9L6 5.2M3.5 12l.9.9L6 11.2M3.5 18l.9.9L6 17.2"/>'))}
    </div>
  </div><div class="qfoot"><a class="btn ghost" href="#/quiz">${t('quiz.back')}</a></div></div>`;
  $('.modes', root).addEventListener('click', (e) => { const b = e.target.closest('.mode'); if (b) { start(id, b.dataset.mode); window.scrollTo({ top: 0 }); } });
}
function start(id, mode) {
  const sets = state.quiz.sets;
  const qs = id === 'random' ? shuffle(sets.flatMap((s) => s.questions)).slice(0, 20) : shuffle(sets.find((x) => x.id === id).questions);
  run = { id, mode, lang: state.lang, qs: qs.map((q) => ({ ...q, order: shuffle([0, 1, 2, 3]) })), i: 0, answers: [], hints: [], warned: false, finished: false };
  render();
}
function go(i) { run.i = i; run.warned = false; render(); window.scrollTo({ top: 0 }); }
function render() {
  if (run.finished) return result();
  const { qs, i, answers, mode } = run;
  const q = qs[i]; const answered = answers[i];
  const each = mode === 'each', locked = each && answered !== undefined;
  const done = each ? i : qs.filter((_, k) => answers[k] !== undefined).length;
  root.innerHTML = `<div class="quiz">
    <div class="progress"><i style="width:${(done / qs.length) * 100}%"></i></div>
    ${each ? '' : `<nav class="qmap">${qs.map((_, k) => `<button type="button" data-go="${k}" class="${answers[k] !== undefined ? 'done' : ''}" aria-label="${t('quiz.goto', { n: k + 1 })}" ${k === i ? 'aria-current="step"' : ''}>${k + 1}</button>`).join('')}</nav>`}
    <div class="qcard">
      <div class="qn">${esc(findSet(run.id).title)} · ${t('quiz.q')} ${i + 1} ${t('quiz.of')} ${qs.length}</div>
      <p class="qtext">${esc(L(q.q))}</p>
      <div class="opts">${q.order.map((oi, pos) => {
        let cls = '';
        if (locked) { if (oi === q.answer) cls = 'correct'; else if (oi === answered) cls = 'wrong'; }
        else if (oi === answered) cls = 'chosen';
        return `<button type="button" class="opt ${cls}" data-oi="${oi}" ${each ? '' : `aria-pressed="${oi === answered}"`} ${locked ? 'disabled' : ''}><span class="letter">${LETTERS[pos]}</span><span>${esc(L(q.options[oi]))}</span></button>`;
      }).join('')}</div>
      ${q.hint && !locked ? `<div class="qhint"><button type="button" class="linkish" id="hint-btn" aria-controls="hint-text"></button><p id="hint-text">${esc(L(q.hint))}</p></div>` : ''}
      <div id="fb"></div>
    </div>
    <div class="qfoot"><a class="btn ghost" href="#/quiz">${t('quiz.quit')}</a><span class="row" id="nextbox"></span></div>
    <p class="qwarn" id="qwarn" role="status"></p>
  </div>`;
  if (q.hint && !locked) bindHint();
  if (locked) feedback(q, answered);
  if (!each) bindEndMode();
  $('.opts', root).addEventListener('click', (e) => {
    const b = e.target.closest('.opt'); if (!b || locked) return;
    const oi = Number(b.dataset.oi); run.answers[run.i] = oi; run.warned = false; render();
    if (!each) $(`.opt[data-oi="${oi}"]`, root).focus({ preventScroll: true });
  });
}
function bindHint() {
  const btn = $('#hint-btn', root), text = $('#hint-text', root);
  const paint = () => {
    const open = !!run.hints[run.i];
    text.hidden = !open; btn.setAttribute('aria-expanded', String(open)); btn.textContent = t(open ? 'quiz.hint.hide' : 'quiz.hint.show');
  };
  btn.addEventListener('click', () => { run.hints[run.i] = !run.hints[run.i]; paint(); });
  paint();
}
// 'end' mode: free movement between questions, choices can be changed, nothing is marked until the set is submitted.
function bindEndMode() {
  const { qs, i, answers } = run;
  const left = qs.filter((_, k) => answers[k] === undefined).length;
  const last = i === qs.length - 1;
  const submit = `<button type="button" class="btn" id="submit">${t(run.warned ? 'quiz.submit.anyway' : 'quiz.submit')}</button>`;
  $('#nextbox', root).innerHTML = `${i ? `<button type="button" class="btn ghost" data-go="${i - 1}">${t('quiz.prev')}</button>` : ''}${last ? '' : `<button type="button" class="btn${left ? '' : ' ghost'}" data-go="${i + 1}">${t('quiz.next')}</button>`}${last || !left ? submit : ''}`;
  if (run.warned) $('#qwarn', root).textContent = t('quiz.unanswered', { n: left });
  root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.go))));
  $('#submit', root)?.addEventListener('click', () => {
    if (left && !run.warned) { run.warned = true; render(); $('#submit', root).focus(); return; }
    finish();
  });
}
function finish() {
  const { qs, answers, id } = run;
  run.finished = true;
  run.score = qs.filter((q, i) => answers[i] === q.answer).length;
  const prev = localStorage.getItem(bestKey(id));
  if (!prev || run.score > Number(prev.split('/')[0])) localStorage.setItem(bestKey(id), `${run.score}/${qs.length}`);
  recordAttempt({ id, score: run.score, total: qs.length, items: qs.map((q, i) => ({ num: q.ref.num, clause: q.ref.clause || null, point: q.ref.point || null, ok: answers[i] === q.answer })) });
  render(); window.scrollTo({ top: 0 });
}
function citeHTML(ref) {
  const txt = refText(ref);
  return `<div class="cite"><span class="where">${clauseLabel(ref.num, ref.clause, ref.point)}</span>${esc(txt.length > 600 ? txt.slice(0, 600).replace(/\s+\S*$/, '') + '…' : txt)}</div>`;
}
function feedback(q, chosen) {
  const ok = chosen === q.answer;
  $('#fb', root).innerHTML = `<div class="feedback ${ok ? 'ok' : 'bad'}">
    <span class="verdict">${ok ? t('quiz.correct') : t('quiz.wrong')}</span>
    ${ok ? '' : `<div>${t('quiz.answer')} <b>${esc(L(q.options[q.answer]))}</b></div>`}
    ${q.note ? `<p>${esc(L(q.note))}</p>` : ''}
    ${citeHTML(q.ref)}
    <p style="margin:8px 0 0"><a href="${refLink(q.ref)}">${t('quiz.readref')} →</a></p>
  </div>`;
  const last = run.i === run.qs.length - 1;
  $('#nextbox', root).innerHTML = `<button type="button" class="btn" id="next">${last ? t('quiz.finish') : t('quiz.next')}</button>`;
  $('#next', root).addEventListener('click', () => (last ? finish() : go(run.i + 1)));
  $('#next', root).focus();
}
function result() {
  const { qs, answers, id, score } = run;
  root.innerHTML = `<div class="quiz"><div class="qcard result">
    <div class="qn">${esc(findSet(id).title)}</div>
    <h1>${getName() ? t('quiz.result.hi', { name: esc(getName()) }) : t('quiz.result')}</h1>
    <div class="score">${score}<small>/${qs.length}</small></div>
    <div class="row" style="justify-content:center;margin-top:18px"><a class="btn" href="#/quiz/${id}" id="again">${t('quiz.again')}</a><a class="btn ghost" href="#/quiz">${t('quiz.back')}</a><a class="btn ghost" href="#/dashboard">${t('quiz.dash')}</a></div>
    <div class="review">${qs.map((q, i) => {
      const ok = answers[i] === q.answer;
      const yours = ok ? '' : `${t('quiz.yours')} ${answers[i] === undefined ? t('quiz.none') : esc(L(q.options[answers[i]]))}<br>`;
      return `<div class="r ${ok ? 'ok' : 'bad'}"><div>${i + 1}. ${esc(L(q.q))}
        <div class="muted">${yours}${t('quiz.answer')} <b>${esc(L(q.options[q.answer]))}</b> · <a href="${refLink(q.ref)}">${clauseLabel(q.ref.num, q.ref.clause, q.ref.point)}</a></div>
        <details><summary>${t('quiz.quote')}</summary>${citeHTML(q.ref)}</details></div></div>`;
    }).join('')}</div>
  </div></div>`;
  $('#again', root).addEventListener('click', (e) => { e.preventDefault(); run = null; chooseMode(id); window.scrollTo({ top: 0 }); });
}

export const Quiz = {
  mount(el, id) {
    root = el;
    const back = paused; paused = null;
    const open = () => {
      if (!state.quiz) { root.innerHTML = '<p class="muted">…</p>'; return; }
      if (!id) setup();
      else if (back && back.id === id && back.lang !== state.lang) { run = back.run; run.lang = state.lang; render(); } // language switched mid-quiz: keep the answers
      else chooseMode(id);
    };
    if (state.quiz) open(); else state.ready?.then(open);
  },
  leave() { paused = run ? { id: run.id, lang: run.lang, run } : null; root = null; run = null; },
};
