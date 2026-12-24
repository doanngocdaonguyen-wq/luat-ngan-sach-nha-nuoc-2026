// Luật Ngân sách nhà nước 2026 · app shell, router, i18n, reader, search, glossary
import { Agent } from './agent.js';
import { Quiz } from './quiz.js';
import { Match } from './match.js';
import { Dashboard } from './dashboard.js';
import { getName, hasIdentity, showWelcome, renderChip } from './user.js';

import { openFeedback } from './feedback.js';

// Google Apps Script web app URL that appends feedback to the owner's Google Sheet (tools/feedback-apps-script.gs). Empty = the button stays hidden.
export const FEEDBACK_ENDPOINT = 'https://script.google.com/macros/s/AKfycbwiEQVBvP92FcRajQvo_qhzFTjD39QsMK9FpbqMlRYNsGElzMXOYMD5RosTlcOMcmWXiQ/exec';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const state = {
  lang: sessionStorage.getItem('lang') || 'vi', // every new visit starts in Vietnamese; the toggle lasts for the current tab only
  theme: localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  ui: null, law: { vi: null, en: null }, quiz: null, match: null, glossary: null,
  articles: {}, // num -> {chapter, article vi}
};

export const t = (key, vars) => {
  let s = state.ui?.[state.lang]?.[key] ?? state.ui?.vi?.[key] ?? key;
  if (vars && typeof s === 'string') for (const k in vars) s = s.replace(`{${k}}`, vars[k]);
  return s;
};
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sentence = (s) => { s = String(s).trim(); return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s; };
export const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export function toast(msg, ms = 2600) {
  const el = $('#toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(el._t); el._t = setTimeout(() => (el.hidden = true), ms);
}

async function loadJSON(path) {
  const r = await fetch(path, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

// ---------- language / theme ----------
function applyLang() {
  renderChip();
  document.documentElement.lang = state.lang;
  $$('.lang-opt').forEach((o) => o.classList.toggle('on', o.dataset.lang === state.lang));
  $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.title = state.lang === 'vi' ? 'Luật Ngân sách nhà nước 2026 · Học luật số 59/2026/QH16' : 'Law on State Budget 2026 · Learn Law 59/2026/QH16';
}
function setLang(l) {
  state.lang = l; sessionStorage.setItem('lang', l); localStorage.removeItem('lang'); applyLang(); route();
  Agent.onLang();
}
function applyTheme() { document.documentElement.dataset.theme = state.theme; }

// ---------- law helpers ----------
export function lawFor(lang = state.lang) {
  return (lang === 'en' && state.law.en) ? state.law.en : state.law.vi;
}
export function getArticle(num, lang = state.lang) {
  const law = lawFor(lang);
  for (const c of law.chapters) for (const a of c.articles) if (a.num === num) return { chapter: c, article: a };
  return null;
}
export function articleLabel(num, lang = state.lang) { return `${t('doc.article')} ${num}`; }
export function clauseLabel(num, clause, point, lang = state.lang) {
  const vi = state.lang === 'vi';
  let s = vi ? `Điều ${num}` : `Article ${num}`;
  if (clause) s = vi ? `khoản ${clause} Điều ${num}` : `Article ${num}, clause ${clause}`;
  if (point) s = vi ? `điểm ${point} khoản ${clause} Điều ${num}` : `Article ${num}, clause ${clause}, point ${point}`;
  return s;
}

// Render one article (HTML). `hl` optional: normalised query terms to mark.
export function renderArticle(entry, { hl = null, full = true } = {}) {
  const { chapter, article: a } = entry;
  const mark = (txt) => {
    let h = esc(txt);
    if (hl && hl.length) {
      // highlight on original text using diacritics-insensitive match
      const n = norm(txt);
      const spans = [];
      for (const term of hl) {
        if (term.length < 2) continue;
        let i = 0;
        while ((i = n.indexOf(term, i)) !== -1) { spans.push([i, i + term.length]); i += term.length; }
      }
      if (spans.length) {
        spans.sort((x, y) => x[0] - y[0]);
        let out = '', pos = 0;
        for (const [s, e] of spans) {
          if (s < pos) continue;
          out += esc(txt.slice(pos, s)) + '<mark>' + esc(txt.slice(s, e)) + '</mark>'; pos = e;
        }
        out += esc(txt.slice(pos)); h = out;
      }
    }
    return h;
  };
  let body = `<h2>${t('doc.article')} ${a.num}. ${mark(a.title)}</h2>`;
  if (state.lang === 'en' && state.law.en) body += `<p class="translation-note">${t('doc.translation')}</p>`;
  for (const p of a.intro) body += `<p>${mark(p)}</p>`;
  for (const k of a.clauses) {
    body += `<div class="clause" id="k${a.num}-${k.num}"><p><span class="k">${k.num}.</span>${mark(k.text)}</p>`;
    for (const x of k.extra) body += `<p class="extra">${mark(x)}</p>`;
    for (const p of k.points) {
      body += `<div class="point" id="k${a.num}-${k.num}-${p.id}"><p><span class="k">${p.id})</span>${mark(p.text)}</p>`;
      for (const x of p.extra) body += `<p class="extra">${mark(x)}</p>`;
      body += `</div>`;
    }
    body += `</div>`;
  }
  const sec = a.section ? chapter.sections.find((s) => s.num === a.section) : null;
  return `<article class="article" id="dieu-${a.num}">
    <div class="num">${t('doc.article')}<b>${a.num}</b></div>
    <div class="body">${body}</div>
  </article>`;
}

// ---------- views ----------
function viewHome() {
  const law = lawFor();
  const nArt = law.chapters.reduce((n, c) => n + c.articles.length, 0);
  const nCl = law.chapters.reduce((n, c) => n + c.articles.reduce((m, a) => m + a.clauses.length, 0), 0);
  const nQ = (state.quiz?.sets || []).reduce((n, s) => n + s.questions.length, 0);
  const nP = (state.match?.sets || []).reduce((n, s) => n + s.pairs.length, 0);
  const byNum = Object.fromEntries(law.chapters.map((c) => [c.num, c]));
  const card = (n) => { const c = byNum[n]; if (!c) return ''; const a = c.articles[0].num, b = c.articles[c.articles.length - 1].num;
    return `<a class="chapter-card" href="#/doc/${a}"><span class="roman">${t('doc.chapter')} ${n}</span><span class="ct">${esc(sentence(c.title))}</span><span class="cr">${t('doc.article')} ${a}${a !== b ? '–' + b : ''}</span></a>`; };
  const groups = [
    { key: 'home.group.base', nums: ['I', 'II', 'III'], cls: 'w3' },
    { key: 'home.group.cycle', nums: ['IV', 'V', 'VI', 'VII', 'VIII', 'IX'], cls: 'flow' },
    { key: 'home.group.other', nums: ['X', 'XI'], cls: 'w2' },
  ];
  const chapters = groups.map((g) => `<div class="cgroup"><h3>${t(g.key)}</h3><div class="csteps ${g.cls}">${g.nums.map(card).join('')}</div></div>`).join('');
  const ico = {
    quiz: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    match: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="8" height="7" rx="2"/><rect x="13" y="13" width="8" height="7" rx="2"/><path d="M11 7.5h4a2 2 0 0 1 2 2V13"/></svg>',
    agent: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>',
  };
  return `<section class="hero">
    <div>
      <h1 class="hero-title"><small>${t('home.kicker')}</small>${getName() ? `<span class="hero-hi">${t('home.hi', { name: esc(getName()) })}</span>` : ''}${t('home.title')}</h1>
      <p class="hero-lede">${t('home.lede')}</p>
      <div class="row"><a class="btn big" href="#/doc/1">${t('home.read')}</a><a class="btn big ghost" href="#/quiz">${t('home.quiz.title')}</a></div>
    </div>
    <div class="hero-art"><img src="${state.lang === 'en' ? 'img/hero_en.svg' : 'img/hero.svg'}" alt="" width="640" height="440" decoding="async"></div>
  </section>
  <div class="strip">
    <p>${t('home.strip')}</p>
    <div class="hero-facts">
      <div class="fact"><b>${law.chapters.length}</b><span>${t('home.chapters')}</span></div>
      <div class="fact"><b>${nArt}</b><span>${t('home.articles')}</span></div>
      <div class="fact"><b>${nCl}</b><span>${t('home.clauses')}</span></div>
      ${nQ ? `<div class="fact"><b>${nQ}</b><span>${t('home.questions')}</span></div>` : ''}
      ${nP ? `<div class="fact"><b>${nP}</b><span>${t('home.pairs')}</span></div>` : ''}
    </div>
  </div>
  <h2>${t('home.chapters.title')}</h2>
  ${chapters}
  <div class="home-actions">
    <a class="action-card" href="#/quiz"><span class="ic">${ico.quiz}</span><h3>${t('home.quiz.title')}</h3><p>${t('home.quiz.desc')}</p><span class="go">${t('home.go')} →</span></a>
    <a class="action-card" href="#/match"><span class="ic coral">${ico.match}</span><h3>${t('home.match.title')}</h3><p>${t('home.match.desc')}</p><span class="go">${t('home.go')} →</span></a>
    <a class="action-card" href="#/agent"><span class="ic gold">${ico.agent}</span><h3>${t('home.agent.title')}</h3><p>${t('home.agent.desc')}</p><span class="go">${t('home.open')} →</span></a>
  </div>`;
}

function viewDoc(num, hlTerms) {
  const law = lawFor();
  num = Number(num) || 1;
  const entry = getArticle(num);
  if (!entry) return `<p>${t('doc.notfound')}</p>`;
  const { chapter: c, article: a } = entry;
  const toc = law.chapters.map((ch) => `<div class="toc-chapter${ch === c ? ' open' : ''}">
      <button type="button" data-ch="${ch.num}"><span class="roman">${ch.num}</span><span>${esc(sentence(ch.title))}</span></button>
      <ul>${ch.articles.map((x) => `<li><a href="#/doc/${x.num}" class="${x.num === num ? 'on' : ''}"><b>${x.num}.</b>${esc(x.title)}</a></li>`).join('')}</ul>
    </div>`).join('');
  const prev = num > 1 ? getArticle(num - 1) : null;
  const next = getArticle(num + 1);
  const sec = a.section ? c.sections.find((s) => s.num === a.section) : null;
  const preamble = num === 1 ? `<div class="preamble">${law.preamble.map(esc).join('<br>')}</div>` : '';
  const first = c.articles[0].num === num;
  const intro = first ? `<div class="chapter-intro"><span class="roman">${t('doc.chapter')} ${c.num}</span><h2>${esc(c.title)}</h2>
      <ol start="${c.articles[0].num}">${c.articles.map((x) => `<li value="${x.num}"><a href="#/doc/${x.num}">${esc(x.title)}</a></li>`).join('')}</ol></div>` : '';
  return `<div class="reader">
    <nav class="toc" aria-label="Mục lục">${toc}</nav>
    <div class="doc">
      <div class="doc-head"><div class="crumb"><b>${t('doc.chapter')} ${c.num}</b> · ${esc(c.title)}${sec ? ` · ${t('doc.section')} ${sec.num}. ${esc(sec.title)}` : ''}</div></div>
      ${preamble}${intro}
      ${renderArticle(entry, { hl: hlTerms })}
      <div class="doc-nav">
        ${prev ? `<a href="#/doc/${prev.article.num}">← ${t('doc.article')} ${prev.article.num}. ${esc(prev.article.title)}</a>` : '<span></span>'}
        ${next ? `<a href="#/doc/${next.article.num}">${t('doc.article')} ${next.article.num}. ${esc(next.article.title)} →</a>` : '<span></span>'}
      </div>
    </div>
  </div>`;
}

function viewGlossary(q = '') {
  const items = state.glossary.filter((g) => {
    if (!q) return true;
    const n = norm(q);
    return norm(g.vi).includes(n) || norm(g.en).includes(n) || norm(g.def_vi).includes(n);
  });
  return `<div class="page-head"><div><h1>${t('gloss.title')}</h1><p>${t('gloss.lede')}</p></div></div>
  <div class="gloss-tools"><input id="gloss-q" type="search" value="${esc(q)}" placeholder="${t('gloss.filter')}" autocomplete="off"></div>
  <div class="gloss">${items.map((g) => `<div class="g">
      <div><div class="vi">${esc(state.lang === 'vi' ? g.vi : g.en)}</div><div class="en">${esc(state.lang === 'vi' ? g.en : g.vi)}</div></div>
      <div><div class="def">${esc(state.lang === 'vi' ? g.def_vi : g.def_en)}</div><div class="ref"><a href="#/doc/4">${clauseLabel(4, g.clause)}</a></div></div>
    </div>`).join('')}</div>`;
}

// ---------- router ----------
let searchHl = null;
function route() {
  const hash = location.hash || '#/';
  const [, path = '', arg = '', arg2 = ''] = hash.match(/^#\/([^/]*)\/?([^/]*)\/?(.*)$/) || [];
  const main = $('#main');
  $$('.nav a').forEach((a) => a.removeAttribute('aria-current'));
  const nav = $(`.nav a[data-nav="${path}"]`); if (nav) nav.setAttribute('aria-current', 'page');
  Quiz.leave(); Match.leave(); Dashboard.leave();
  if (path === '' ) main.innerHTML = viewHome();
  else if (path === 'doc') {
    main.innerHTML = viewDoc(arg || 1, searchHl); searchHl = null;
    $$('.toc-chapter > button', main).forEach((b) => b.addEventListener('click', () => b.parentElement.classList.toggle('open')));
    const on = $('.toc a.on', main); if (on) on.scrollIntoView({ block: 'center' });
    if (arg2) { const el = document.getElementById(arg2); if (el) { el.scrollIntoView({ block: 'center' }); el.style.background = 'var(--cobalt-soft)'; setTimeout(() => (el.style.background = ''), 1800); } }
    else window.scrollTo({ top: 0 });
  }
  else if (path === 'quiz') { main.innerHTML = ''; Quiz.mount(main, arg); window.scrollTo({ top: 0 }); }
  else if (path === 'match') { main.innerHTML = ''; Match.mount(main, arg); window.scrollTo({ top: 0 }); }
  else if (path === 'dashboard') { main.innerHTML = ''; Dashboard.mount(main); window.scrollTo({ top: 0 }); }
  else if (path === 'glossary') {
    main.innerHTML = viewGlossary();
    $('#gloss-q', main).addEventListener('input', (e) => { const v = e.target.value; const g = $('.gloss', main); g.outerHTML = viewGlossary(v).split('<div class="gloss">')[1].replace(/<\/div>$/, ''); $('#gloss-q', main).focus(); });
  }
  else if (path === 'agent') { main.innerHTML = viewHome(); Agent.open(); }
  else main.innerHTML = viewHome();
}

// ---------- search ----------
let searchIndex = null;
function buildSearchIndex() {
  const law = lawFor();
  const idx = [];
  for (const c of law.chapters) for (const a of c.articles) {
    idx.push({ num: a.num, clause: null, point: null, text: `${t('doc.article')} ${a.num}. ${a.title}`, n: norm(a.title), title: true });
    for (const p of a.intro) idx.push({ num: a.num, clause: null, point: null, text: p, n: norm(p) });
    for (const k of a.clauses) {
      idx.push({ num: a.num, clause: k.num, point: null, text: [k.text, ...k.extra].join(' '), n: norm([k.text, ...k.extra].join(' ')) });
      for (const p of k.points) idx.push({ num: a.num, clause: k.num, point: p.id, text: [p.text, ...p.extra].join(' '), n: norm([p.text, ...p.extra].join(' ')) });
    }
  }
  searchIndex = idx;
}
export function search(q, limit = 12) {
  if (!searchIndex) buildSearchIndex();
  const nq = norm(q.trim());
  if (!nq) return [];
  const mArt = nq.match(/^(?:dieu|article|art\.?)\s*(\d+)$/) || nq.match(/^(\d+)$/);
  if (mArt) { const e = getArticle(Number(mArt[1])); return e ? [{ num: e.article.num, clause: null, point: null, text: `${t('doc.article')} ${e.article.num}. ${e.article.title}`, score: 99 }] : []; }
  const terms = nq.split(/\s+/).filter(Boolean);
  const res = [];
  for (const d of searchIndex) {
    let score = 0;
    if (d.n.includes(nq)) score += 10 + (d.title ? 5 : 0);
    let all = true;
    for (const tm of terms) { if (d.n.includes(tm)) score += 1; else all = false; }
    if (!all) continue;
    if (score) res.push({ ...d, score });
  }
  res.sort((a, b) => b.score - a.score || a.num - b.num);
  return res.slice(0, limit);
}
function snippet(text, q, width = 160) {
  const n = norm(text), nq = norm(q.trim());
  let i = n.indexOf(nq); if (i < 0) i = n.indexOf(nq.split(/\s+/)[0]);
  if (i < 0) return text.slice(0, width) + (text.length > width ? '…' : '');
  const s = Math.max(0, i - 50), e = Math.min(text.length, i + width - 50);
  return (s ? '…' : '') + text.slice(s, e) + (e < text.length ? '…' : '');
}
function openSearch() { $('#search-overlay').hidden = false; const i = $('#search-input'); i.value = ''; $('#search-results').innerHTML = ''; i.focus(); }
function closeSearch() { $('#search-overlay').hidden = true; }
function initSearch() {
  $('#open-search').addEventListener('click', openSearch);
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); }
    if (e.key === 'Escape') { closeSearch(); Agent.close(); }
  });
  $('#search-overlay').addEventListener('click', (e) => { if (e.target.id === 'search-overlay') closeSearch(); });
  const input = $('#search-input'), box = $('#search-results');
  let sel = 0;
  const render = () => {
    const q = input.value; const res = search(q);
    sel = 0;
    if (!q.trim()) { box.innerHTML = ''; return; }
    if (!res.length) { box.innerHTML = `<div class="empty">${t('search.empty')}</div>`; return; }
    box.innerHTML = res.map((r, i) => `<a href="#/doc/${r.num}${r.clause ? `/k${r.num}-${r.clause}${r.point ? '-' + r.point : ''}` : ''}" class="${i === 0 ? 'sel' : ''}" data-q="${esc(q)}">
        <span class="where">${clauseLabel(r.num, r.clause, r.point)}</span><span class="snip">${esc(snippet(r.text, q))}</span></a>`).join('');
  };
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    const links = $$('a', box);
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(links.length - 1, sel + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (links[sel]) links[sel].click(); return; }
    else return;
    links.forEach((l, i) => l.classList.toggle('sel', i === sel)); links[sel]?.scrollIntoView({ block: 'nearest' });
  });
  box.addEventListener('click', (e) => {
    const a = e.target.closest('a'); if (!a) return;
    searchHl = norm(a.dataset.q).split(/\s+/).filter((x) => x.length > 1);
    closeSearch();
  });
}

// ---------- boot ----------
async function boot() {
  applyTheme();
  $('#theme-toggle').addEventListener('click', () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', state.theme); applyTheme(); });
  $('#lang-toggle').addEventListener('click', () => setLang(state.lang === 'vi' ? 'en' : 'vi'));
  $('#agent-open-top').addEventListener('click', () => Agent.open());
  const [ui, vi] = await Promise.all([loadJSON('data/ui.json'), loadJSON('data/law_vi.json')]);
  state.ui = ui; state.law.vi = vi;
  applyLang();
  // secondary data: never block first paint
  const extras = Promise.all([
    loadJSON('data/law_en.json').then((d) => (state.law.en = d)).catch(() => null),
    loadJSON('data/quiz.json').then((d) => (state.quiz = d)).catch(() => (state.quiz = { sets: [] })),
    loadJSON('data/match.json').then((d) => (state.match = d)).catch(() => (state.match = { sets: [] })),
    loadJSON('data/glossary.json').then((d) => (state.glossary = d)).catch(() => (state.glossary = [])),
  ]);
  state.ready = extras.then(() => { searchIndex = null; if (/^#\/(quiz|match|glossary|dashboard)/.test(location.hash) || location.hash === '' || location.hash === '#/' || state.lang === 'en') route(); });
  initSearch();
  Agent.init();
  renderChip();
  $('#user-chip').addEventListener('click', () => showWelcome(() => { renderChip(); route(); Agent.onLang(); }, { changing: true }));
  if (FEEDBACK_ENDPOINT) { $('#feedback-row').hidden = false; $('#feedback-link').addEventListener('click', (e) => { e.preventDefault(); openFeedback(); }); }
  if (!hasIdentity()) setTimeout(() => showWelcome(() => { renderChip(); route(); Agent.onLang(); }), 400);
  window.addEventListener('hashchange', route);
  route();
  window.addEventListener('offline', () => toast(t('offline')));
  if ('serviceWorker' in navigator) {
    // when a new version takes over, reload once so every file comes from the same version
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (navigator.serviceWorker.controller && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then((reg) => {
      reg.update().catch(() => {});
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) toast(t('updated'), 6000); });
      });
    }).catch(() => {});
  }
}
boot().catch((e) => { $('#main').innerHTML = `<p style="padding:40px;text-align:center">Không tải được dữ liệu / Could not load data: ${esc(e.message)}. <a href="">Tải lại / Reload</a></p>`; });
