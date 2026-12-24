// Multiple-choice quiz. Every question carries a ref {num, clause, point}; feedback quotes that provision.
import { state, t, esc, getArticle, clauseLabel } from './app.js';
import { recordAttempt } from './dashboard.js';
import { getName } from './user.js';

const $ = (s, r = document) => r.querySelector(s);
const L = (o) => (o && typeof o === 'object') ? (o[state.lang] ?? o.vi) : o;
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const bestKey = (id) => `quiz_best_${id}`;

let root = null, run = null;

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
function start(id) {
  const sets = state.quiz?.sets || [];
  let qs, title;
  if (id === 'random') { qs = shuffle(sets.flatMap((s) => s.questions)).slice(0, 20); title = t('quiz.all'); }
  else { const s = sets.find((x) => x.id === id); if (!s) { location.hash = '#/quiz'; return; } qs = shuffle(s.questions); title = L(s.title); }
  run = { id, title, qs: qs.map((q) => ({ ...q, order: shuffle([0, 1, 2, 3]) })), i: 0, answers: [], done: false };
  render();
}
function render() {
  const { qs, i, answers } = run;
  if (i >= qs.length) return result();
  const q = qs[i]; const answered = answers[i];
  const letters = ['A', 'B', 'C', 'D'];
  root.innerHTML = `<div class="quiz">
    <div class="progress"><i style="width:${(i / qs.length) * 100}%"></i></div>
    <div class="qcard">
      <div class="qn">${esc(run.title)} · ${t('quiz.q')} ${i + 1} ${t('quiz.of')} ${qs.length}</div>
      <p class="qtext">${esc(L(q.q))}</p>
      <div class="opts">${q.order.map((oi, pos) => {
        let cls = '';
        if (answered !== undefined) { if (oi === q.answer) cls = 'correct'; else if (oi === answered) cls = 'wrong'; }
        return `<button type="button" class="opt ${cls}" data-oi="${oi}" ${answered !== undefined ? 'disabled' : ''}><span class="letter">${letters[pos]}</span><span>${esc(L(q.options[oi]))}</span></button>`;
      }).join('')}</div>
      <div id="fb"></div>
    </div>
    <div class="qfoot"><a class="btn ghost" href="#/quiz">${t('quiz.quit')}</a><span id="nextbox"></span></div>
  </div>`;
  if (answered !== undefined) feedback(q, answered);
  $('.opts', root).addEventListener('click', (e) => {
    const b = e.target.closest('.opt'); if (!b || run.answers[run.i] !== undefined) return;
    const oi = Number(b.dataset.oi); run.answers[run.i] = oi; render();
  });
}
function feedback(q, chosen) {
  const ok = chosen === q.answer;
  const txt = refText(q.ref);
  $('#fb', root).innerHTML = `<div class="feedback ${ok ? 'ok' : 'bad'}">
    <span class="verdict">${ok ? t('quiz.correct') : t('quiz.wrong')}</span>
    ${ok ? '' : `<div>${t('quiz.answer')} <b>${esc(L(q.options[q.answer]))}</b></div>`}
    ${q.note ? `<p>${esc(L(q.note))}</p>` : ''}
    <div class="cite"><span class="where">${clauseLabel(q.ref.num, q.ref.clause, q.ref.point)}</span>${esc(txt.length > 600 ? txt.slice(0, 600).replace(/\s+\S*$/, '') + '…' : txt)}</div>
    <p style="margin:8px 0 0"><a href="${refLink(q.ref)}">${t('quiz.readref')} →</a></p>
  </div>`;
  const last = run.i === run.qs.length - 1;
  $('#nextbox', root).innerHTML = `<button type="button" class="btn" id="next">${last ? t('quiz.finish') : t('quiz.next')}</button>`;
  $('#next', root).addEventListener('click', () => { run.i++; render(); window.scrollTo({ top: 0 }); });
  $('#next', root).focus();
}
function result() {
  const { qs, answers, id } = run;
  const score = answers.filter((a, i) => a === qs[i].answer).length;
  const label = `${score}/${qs.length}`;
  const prev = localStorage.getItem(bestKey(id));
  if (!prev || score > Number(prev.split('/')[0])) localStorage.setItem(bestKey(id), label);
  if (!run.recorded) { run.recorded = true; recordAttempt({ id, score, total: qs.length, items: qs.map((q, i) => ({ num: q.ref.num, clause: q.ref.clause || null, point: q.ref.point || null, ok: answers[i] === q.answer })) }); }
  root.innerHTML = `<div class="quiz"><div class="qcard result">
    <div class="qn">${esc(run.title)}</div>
    <h1>${getName() ? t('quiz.result.hi', { name: esc(getName()) }) : t('quiz.result')}</h1>
    <div class="score">${score}<small>/${qs.length}</small></div>
    <div class="row" style="justify-content:center;margin-top:18px"><a class="btn" href="#/quiz/${id}" id="again">${t('quiz.again')}</a><a class="btn ghost" href="#/quiz">${t('quiz.back')}</a><a class="btn ghost" href="#/dashboard">${t('quiz.dash')}</a></div>
    <div class="review">${qs.map((q, i) => `<div class="r ${answers[i] === q.answer ? 'ok' : 'bad'}"><span>${esc(L(q.q))}<br><small class="muted">${esc(L(q.options[q.answer]))} · <a href="${refLink(q.ref)}">${clauseLabel(q.ref.num, q.ref.clause, q.ref.point)}</a></small></span></div>`).join('')}</div>
  </div></div>`;
  $('#again', root).addEventListener('click', (e) => { e.preventDefault(); start(id); window.scrollTo({ top: 0 }); });
}

export const Quiz = {
  mount(el, id) {
    root = el;
    const go = () => { if (!state.quiz) { root.innerHTML = '<p class="muted">…</p>'; return; } id ? start(id) : setup(); };
    if (state.quiz) go(); else state.ready?.then(go);
  },
  leave() { root = null; run = null; },
};
