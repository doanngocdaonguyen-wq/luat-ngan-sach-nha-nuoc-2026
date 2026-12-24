// Quiz results dashboard. Attempts are stored in this browser only (localStorage), never sent anywhere.
import { state, t, esc, getArticle, clauseLabel, toast } from './app.js';
import { getName } from './user.js';

const KEY = 'quiz_attempts';
const MAX = 300;
const $ = (s, r = document) => r.querySelector(s);
const L = (o) => (o && typeof o === 'object') ? (o[state.lang] ?? o.vi) : o;
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const band = (p) => (p >= 80 ? 'good' : p >= 50 ? 'mid' : 'low');

export function loadAttempts() {
  try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
}
export function recordAttempt({ id, score, total, items }) {
  const all = loadAttempts();
  all.push({ id, ts: Date.now(), score, total, items });
  while (all.length > MAX) all.shift();
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage full or blocked: the quiz still works */ }
}

let root = null;

function setTitle(id) {
  if (id === 'random') return t('quiz.all');
  const s = (state.quiz?.sets || []).find((x) => x.id === id);
  return s ? L(s.title) : id;
}
function fmtDate(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString(state.lang === 'vi' ? 'vi-VN' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + d.toLocaleTimeString(state.lang === 'vi' ? 'vi-VN' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
}
function chapterOf(num) { const e = getArticle(num); return e ? e.chapter : null; }

function trendSVG(attempts) {
  const pts = attempts.slice(-20);
  const W = 640, H = 240, padL = 44, padR = 44, padT = 26, padB = 40;
  const iw = W - padL - padR, ih = H - padT - padB;
  const x = (i) => padL + (pts.length === 1 ? iw / 2 : (i / (pts.length - 1)) * iw);
  const y = (p) => padT + ih - (p / 100) * ih;
  const vals = pts.map((a) => pct(a.score, a.total));
  const line = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = pts.length > 1 ? `${line} L${x(pts.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z` : '';
  const grid = [0, 25, 50, 75, 100].map((g) => `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(g)}" y2="${y(g)}"/><text class="lbl" x="${padL - 8}" y="${y(g) + 4}" text-anchor="end">${g}%</text>`).join('');
  // value above every point; date below every point when there is room, otherwise every k-th point
  const step = pts.length <= 7 ? 1 : Math.ceil(pts.length / 7);
  const dots = pts.map((a, i) => {
    const v = vals[i]; const cx = x(i).toFixed(1), cy = y(v).toFixed(1);
    const dateLbl = (i % step === 0 || i === pts.length - 1) ? `<text class="lbl" x="${cx}" y="${H - 10}" text-anchor="middle">${esc(fmtDate(a.ts).split(' ')[0])}</text>` : '';
    return `<text class="val" x="${cx}" y="${(y(v) - 10).toFixed(1)}" text-anchor="middle">${v}%</text>${dateLbl}<circle class="dot" data-i="${i}" cx="${cx}" cy="${cy}" r="6" tabindex="0"/>`;
  }).join('');
  return `<div class="trend-wrap"><svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('dash.trend'))}">${grid}${area ? `<path class="area" d="${area}"/>` : ''}<path class="line" d="${line}"/>${dots}</svg><div class="trend-tip" hidden></div></div>`;
}
function bindTrend(root, attempts) {
  const pts = attempts.slice(-20); const wrap = $('.trend-wrap', root); if (!wrap) return;
  const tip = $('.trend-tip', wrap);
  const show = (dot) => {
    const a = pts[Number(dot.dataset.i)]; if (!a) return;
    tip.innerHTML = `<b>${esc(setTitle(a.id))}</b><br>${a.score}/${a.total} · ${pct(a.score, a.total)}%<br><span class="muted">${esc(fmtDate(a.ts))}</span>`;
    tip.hidden = false;
    const r = dot.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    let left = r.left - w.left + r.width / 2, top = r.top - w.top - 8;
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
    const tr = tip.getBoundingClientRect();
    if (tr.left < w.left + 4) tip.style.left = (left + (w.left + 4 - tr.left)) + 'px';
    if (tr.right > w.right - 4) tip.style.left = (left - (tr.right - (w.right - 4))) + 'px';
  };
  const hide = () => { tip.hidden = true; };
  wrap.addEventListener('mouseover', (e) => { const d = e.target.closest('.dot'); if (d) show(d); });
  wrap.addEventListener('mouseout', (e) => { if (e.target.closest('.dot')) hide(); });
  wrap.addEventListener('click', (e) => { const d = e.target.closest('.dot'); if (d) { if (tip.hidden) show(d); else hide(); } else hide(); });
  wrap.addEventListener('focusin', (e) => { const d = e.target.closest('.dot'); if (d) show(d); });
  wrap.addEventListener('focusout', hide);
}

function render() {
  const attempts = loadAttempts();
  if (!attempts.length) {
    root.innerHTML = `<div class="page-head"><div><h1>${getName() ? t('dash.hi', { name: esc(getName()) }) : t('dash.title')}</h1><p>${t('dash.lede')}</p></div></div>
      <div class="panel empty-state"><img src="${state.lang === 'en' ? 'img/hero_en.svg' : 'img/hero.svg'}" alt="" width="640" height="440"><h2>${t('dash.empty.title')}</h2><p>${t('dash.empty.desc')}</p><a class="btn big" href="#/quiz">${t('home.quiz.title')}</a></div>`;
    return;
  }
  const answered = attempts.reduce((n, a) => n + a.total, 0);
  const correct = attempts.reduce((n, a) => n + a.score, 0);
  const overall = pct(correct, answered);
  const recent = attempts.slice(-5), earlier = attempts.slice(-10, -5);
  const avg = (arr) => (arr.length ? Math.round(arr.reduce((n, a) => n + pct(a.score, a.total), 0) / arr.length) : null);
  const recentAvg = avg(recent), earlierAvg = avg(earlier);
  const delta = earlierAvg === null ? null : recentAvg - earlierAvg;

  // per set
  const bySet = new Map();
  for (const a of attempts) {
    const s = bySet.get(a.id) || { id: a.id, n: 0, best: 0, sum: 0, last: null };
    s.n++; s.best = Math.max(s.best, pct(a.score, a.total)); s.sum += pct(a.score, a.total); s.last = a; bySet.set(a.id, s);
  }
  const sets = [...bySet.values()].sort((x, y) => y.last.ts - x.last.ts);

  // per chapter + per article
  const byCh = new Map(), byArt = new Map();
  for (const a of attempts) for (const it of a.items || []) {
    const ch = chapterOf(it.num); const ck = ch ? ch.num : '?';
    const c = byCh.get(ck) || { num: ck, title: ch ? ch.title : '', seen: 0, ok: 0 }; c.seen++; if (it.ok) c.ok++; byCh.set(ck, c);
    const ar = byArt.get(it.num) || { num: it.num, seen: 0, wrong: 0, refs: new Map() }; ar.seen++;
    if (!it.ok) { ar.wrong++; const rk = `${it.clause || ''}-${it.point || ''}`; ar.refs.set(rk, (ar.refs.get(rk) || 0) + 1); }
    byArt.set(it.num, ar);
  }
  const law = state.law.vi;
  const chapters = law.chapters.map((c) => byCh.get(c.num)).filter(Boolean);
  const weak = [...byArt.values()].filter((a) => a.wrong > 0).sort((x, y) => y.wrong - x.wrong || x.num - y.num).slice(0, 8);

  root.innerHTML = `<div class="page-head"><div><h1>${getName() ? t('dash.hi', { name: esc(getName()) }) : t('dash.title')}</h1><p>${t('dash.lede')}</p></div><a class="btn" href="#/quiz">${t('dash.newquiz')}</a></div>
  <div class="dash">
    <div class="kpis">
      <div class="kpi"><b>${attempts.length}</b><span>${t('dash.attempts')}</span></div>
      <div class="kpi"><b>${answered}</b><span>${t('dash.answered')} · ${correct} ${t('dash.correct')}</span></div>
      <div class="kpi"><b>${overall}%</b><span>${t('dash.accuracy')}</span></div>
      <div class="kpi"><b>${recentAvg}%${delta === null ? '' : `<span class="delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}">${delta > 0 ? '+' : ''}${delta}</span>`}</b><span>${t('dash.recent')}</span></div>
    </div>
    <div class="dash-2">
      <div class="panel"><h2>${t('dash.trend')}</h2><p class="sub">${t('dash.trend.sub')}</p>${trendSVG(attempts)}</div>
      <div class="panel"><h2>${t('dash.weak')}</h2><p class="sub">${t('dash.weak.sub')}</p>
        ${weak.length ? `<ul class="weak">${weak.map((a) => {
          const e = getArticle(a.num); const top = [...a.refs.entries()].sort((x, y) => y[1] - x[1])[0];
          const [cl, pt] = top ? top[0].split('-') : ['', ''];
          return `<li><span><a href="#/doc/${a.num}${cl ? `/k${a.num}-${cl}${pt ? '-' + pt : ''}` : ''}">${t('doc.article')} ${a.num}. ${esc(e ? e.article.title : '')}</a>${cl ? `<small>${t('dash.mostat')} ${clauseLabel(a.num, Number(cl), pt || null)}</small>` : ''}</span><span class="cnt">${a.wrong} ${t('dash.wrongtimes')}</span></li>`;
        }).join('')}</ul>` : `<p class="muted">${t('dash.weak.none')}</p>`}
      </div>
    </div>
    <div class="dash-2">
      <div class="panel"><h2>${t('dash.bychapter')}</h2><p class="sub">${t('dash.bychapter.sub')}</p>
        <div class="bars">${chapters.map((c) => { const p = pct(c.ok, c.seen); return `<div class="bar"><span class="nm">${t('doc.chapter')} ${c.num}<small title="${esc(c.title)}">${esc(c.title)}</small></span><span class="tr"><i class="${band(p) === 'good' ? '' : band(p)}" style="width:${p}%"></i></span><span class="pc">${p}%</span></div>`; }).join('')}</div>
      </div>
      <div class="panel"><h2>${t('dash.byset')}</h2><p class="sub">${t('dash.byset.sub')}</p>
        <table class="tbl"><thead><tr><th>${t('dash.set')}</th><th class="num">${t('dash.n')}</th><th class="num">${t('dash.best')}</th><th class="num">${t('dash.avg')}</th></tr></thead>
        <tbody>${sets.map((s) => `<tr><td><a href="#/quiz/${esc(s.id)}">${esc(setTitle(s.id))}</a></td><td class="num">${s.n}</td><td class="num"><span class="pill ${band(s.best)}">${s.best}%</span></td><td class="num">${Math.round(s.sum / s.n)}%</td></tr>`).join('')}</tbody></table>
      </div>
    </div>
    <div class="panel"><h2>${t('dash.history')}</h2><p class="sub">${t('dash.history.sub')}</p>
      <table class="tbl"><thead><tr><th>${t('dash.when')}</th><th>${t('dash.set')}</th><th class="num">${t('dash.score')}</th><th class="num">%</th></tr></thead>
      <tbody>${attempts.slice(-15).reverse().map((a) => { const p = pct(a.score, a.total); return `<tr><td>${esc(fmtDate(a.ts))}</td><td>${esc(setTitle(a.id))}</td><td class="num">${a.score}/${a.total}</td><td class="num"><span class="pill ${band(p)}">${p}%</span></td></tr>`; }).join('')}</tbody></table>
    </div>
    <div class="dash-foot"><span>${t('dash.local')}</span><button type="button" class="btn ghost" id="dash-clear">${t('dash.clear')}</button></div>
  </div>`;
  bindTrend(root, attempts);
  $('#dash-clear', root).addEventListener('click', () => {
    if (!confirm(t('dash.clear.confirm'))) return;
    localStorage.removeItem(KEY);
    Object.keys(localStorage).filter((k) => k.startsWith('quiz_best_')).forEach((k) => localStorage.removeItem(k));
    toast(t('dash.cleared')); render();
  });
}

export const Dashboard = {
  mount(el) {
    root = el;
    const go = () => { if (root) render(); };
    if (state.quiz) go(); else state.ready?.then(go);
  },
  leave() { root = null; },
};
