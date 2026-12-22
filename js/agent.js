// Pop-up assistant: diacritics-insensitive BM25 retrieval over every clause of the Law.
// Default mode answers only with verbatim quotes. Optional: user's own Anthropic API key
// (stored in localStorage) for a written answer grounded in those same quotes.
import { state, t, esc, norm, lawFor, getArticle, clauseLabel, toast } from './app.js';

const $ = (s, r = document) => r.querySelector(s);
const STOP = new Set(['la', 'cua', 'va', 'cac', 'theo', 'quy', 'dinh', 've', 'trong', 'co', 'duoc', 'nhung', 'gi', 'nao', 'the', 'bao', 'gom', 'khong', 'cho', 'tai', 'voi', 'de', 'tu', 'den', 'nay', 'do', 'khi', 'hay', 'hoac', 'thi', 'ma', 'toi', 'ban', 'xin', 'hoi', 'cho', 'biet',
  'the', 'what', 'is', 'are', 'does', 'do', 'of', 'a', 'an', 'and', 'or', 'in', 'to', 'for', 'on', 'by', 'with', 'which', 'who', 'how', 'when', 'it', 'be', 'this', 'that', 'me', 'tell', 'please', 'include', 'includes', 'mean', 'means']);

// English -> Vietnamese keyword bridge so EN questions still hit the Vietnamese index (only law terms).
const EN2VI = {
  'state budget deficit': 'boi chi ngan sach nha nuoc', 'budget deficit': 'boi chi ngan sach', 'deficit': 'boi chi',
  'budget reserve': 'du phong ngan sach', 'contingency reserve': 'du phong ngan sach', 'budget estimate': 'du toan ngan sach', 'budget settlement': 'quyet toan ngan sach', 'budget finalization': 'quyet toan ngan sach',
  'financial reserve fund': 'quy du tru tai chinh', 'off-budget state financial fund': 'quy tai chinh nha nuoc ngoai ngan sach', 'state budget fund': 'quy ngan sach nha nuoc', 'central budget': 'ngan sach trung uong', 'local budget': 'ngan sach dia phuong',
  'development investment expenditure': 'chi dau tu phat trien', 'public investment expenditure': 'chi dau tu cong', 'recurrent expenditure': 'chi thuong xuyen', 'interest payment': 'chi tra no lai', 'principal repayment': 'tra no goc',
  'balancing transfer': 'so bo sung can doi ngan sach', 'targeted transfer': 'so bo sung co muc tieu', 'budget estimate unit': 'don vi du toan ngan sach', 'level i budget estimate unit': 'don vi du toan cap i', 'budget-using unit': 'don vi su dung ngan sach',
  'investment policy': 'chu truong dau tu', 'investment decision': 'quyet dinh dau tu', 'public investment project': 'du an dau tu cong', 'emergency public investment project': 'du an dau tu cong khan cap', 'public investment programme': 'chuong trinh dau tu cong', 'public investment program': 'chuong trinh dau tu cong',
  'national target programme': 'chuong trinh muc tieu quoc gia', 'national target program': 'chuong trinh muc tieu quoc gia', 'project of national importance': 'du an quan trong quoc gia', 'five-year financial plan': 'ke hoach tai chinh 05 nam', '5-year financial plan': 'ke hoach tai chinh 05 nam',
  'managing agency': 'co quan chu quan', 'finance authority': 'co quan tai chinh', 'revenue collecting agency': 'co quan thu ngan sach', 'budget management decentralization': 'phan cap quan ly ngan sach', 'budget management decentralisation': 'phan cap quan ly ngan sach',
  'outstanding capital construction debt': 'no dong xay dung co ban', 'public investment capital': 'von dau tu cong', 'pre-feasibility study report': 'bao cao nghien cuu tien kha thi', 'feasibility study report': 'bao cao nghien cuu kha thi', 'investment policy proposal report': 'bao cao de xuat chu truong dau tu',
  'national reserve expenditure': 'chi du tru quoc gia', 'aid expenditure': 'chi vien tro', 'budget surplus': 'ket du ngan sach', 'budget year': 'nam ngan sach', 'settlement adjustment period': 'thoi gian chinh ly quyet toan', 'surplus': 'boi thu', 'budget': 'ngan sach', 'state budget': 'ngan sach nha nuoc', 'central': 'trung uong', 'local': 'dia phuong',
  'estimate': 'du toan', 'estimates': 'du toan', 'settlement': 'quyet toan', 'finalization': 'quyet toan', 'finalisation': 'quyet toan', 'audit': 'kiem toan', 'accounting': 'ke toan',
  'recurrent': 'thuong xuyen', 'expenditure': 'chi', 'expenditures': 'chi', 'revenue': 'thu', 'revenues': 'thu', 'investment': 'dau tu', 'public investment': 'dau tu cong',
  'reserve': 'du phong', 'contingency': 'du phong', 'financial reserve fund': 'quy du tru tai chinh', 'national reserve': 'du tru quoc gia',
  'national assembly': 'quoc hoi', 'standing committee': 'uy ban thuong vu quoc hoi', 'government': 'chinh phu', 'prime minister': 'thu tuong chinh phu', 'ministry of finance': 'bo tai chinh',
  "people's council": 'hoi dong nhan dan', "people's committee": 'uy ban nhan dan', 'state treasury': 'kho bac nha nuoc', 'state audit': 'kiem toan nha nuoc',
  'year': 'nam', 'budget year': 'nam ngan sach', 'five-year': '05 nam', 'financial plan': 'ke hoach tai chinh', 'disclosure': 'cong khai', 'supervision': 'giam sat', 'transparency': 'cong khai',
  'borrowing': 'vay', 'loan': 'vay', 'debt': 'no', 'interest': 'lai', 'principal': 'no goc', 'aid': 'vien tro', 'oda': 'oda', 'tax': 'thue', 'fee': 'phi', 'charge': 'le phi',
  'investment policy': 'chu truong dau tu', 'investment decision': 'quyet dinh dau tu', 'project': 'du an', 'programme': 'chuong trinh', 'program': 'chuong trinh', 'national target': 'muc tieu quoc gia', 'national importance': 'quan trong quoc gia',
  'group a': 'nhom a', 'group b': 'nhom b', 'group c': 'nhom c', 'emergency': 'khan cap', 'feasibility': 'kha thi', 'pre-feasibility': 'tien kha thi', 'proposal': 'de xuat',
  'carry over': 'chuyen nguon', 'carryover': 'chuyen nguon', 'advance': 'ung truoc', 'temporary': 'tam cap', 'adjust': 'dieu chinh', 'adjustment': 'dieu chinh', 'allocation': 'phan bo', 'allocate': 'phan bo', 'assign': 'giao',
  'balancing': 'can doi', 'balance': 'can doi', 'targeted': 'co muc tieu', 'transfer': 'bo sung', 'additional funding': 'bo sung', 'sharing': 'phan chia', 'ratio': 'ty le', 'percentage': 'ty le phan tram',
  'decentralization': 'phan cap', 'decentralisation': 'phan cap', 'stability period': 'thoi ky on dinh', 'norm': 'dinh muc', 'norms': 'dinh muc', 'standard': 'tieu chuan', 'regime': 'che do',
  'public service unit': 'don vi su nghiep cong lap', 'public non-business unit': 'don vi su nghiep cong lap', 'budget unit': 'don vi du toan', 'budget-using unit': 'don vi su dung ngan sach',
  'off-budget': 'ngoai ngan sach', 'fund': 'quy', 'ppp': 'doi tac cong tu', 'effect': 'hieu luc', 'in force': 'hieu luc', 'transitional': 'chuyen tiep', 'penalty': 'xu ly vi pham', 'violation': 'vi pham',
  'inspection': 'kiem tra', 'monitoring': 'theo doi', 'evaluation': 'danh gia', 'appraisal': 'tham dinh', 'approve': 'phe duyet', 'approval': 'phe duyet', 'ratify': 'phe chuan', 'decide': 'quyet dinh',
  'principle': 'nguyen tac', 'principles': 'nguyen tac', 'prohibited': 'cam', 'prohibition': 'cam', 'responsibility': 'trach nhiem', 'duties': 'nhiem vu', 'powers': 'quyen han', 'rights': 'quyen', 'obligations': 'nghia vu',
  'salary': 'tien luong', 'wage': 'tien luong', 'land': 'dat', 'lottery': 'xo so', 'customs': 'xuat khau nhap khau', 'export': 'xuat khau', 'import': 'nhap khau', 'vat': 'gia tri gia tang', 'value added': 'gia tri gia tang', 'corporate income': 'thu nhap doanh nghiep', 'personal income': 'thu nhap ca nhan',
  'hanoi': 'ha noi', 'ho chi minh': 'ho chi minh', 'commune': 'cap xa', 'province': 'cap tinh', 'provincial': 'cap tinh', 'database': 'co so du lieu', 'bank': 'ngan hang', 'policy bank': 'ngan hang chinh sach',
};

let docs = null, df = null, avgLen = 0, defs = null, titles = [];

function tokens(s) {
  const w = norm(s).replace(/[^a-z0-9%\s]/g, ' ').split(/\s+/).filter((x) => x && !STOP.has(x));
  const out = [...w];
  for (let i = 0; i + 1 < w.length; i++) out.push(w[i] + '_' + w[i + 1]);
  return out;
}
function build() {
  const law = state.law.vi; // retrieval always on the authentic Vietnamese text
  docs = []; df = new Map(); defs = []; titles = [];
  const add = (num, clause, point, text, title) => {
    const tk = tokens(text + ' ' + (title || ''));
    const tf = new Map(); for (const x of tk) tf.set(x, (tf.get(x) || 0) + 1);
    for (const x of tf.keys()) df.set(x, (df.get(x) || 0) + 1);
    docs.push({ num, clause, point, text, tf, len: tk.length });
  };
  for (const c of law.chapters) for (const a of c.articles) {
    titles.push({ num: a.num, toks: norm(a.title).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((x) => x && !STOP.has(x)) });
    const intro = a.intro.join(' ');
    if (intro) add(a.num, null, null, intro, a.title);
    for (const k of a.clauses) {
      const full = [k.text, ...k.extra, ...k.points.map((p) => `${p.id}) ${[p.text, ...p.extra].join(' ')}`)].join(' ');
      add(a.num, k.num, null, full, a.title);
      for (const p of k.points) if (p.text.length > 60) add(a.num, k.num, p.id, [p.text, ...p.extra].join(' '), a.title);
    }
    if (a.num === 4) for (const k of a.clauses) {
      const m = k.text.match(/^(.+?)\s+(là|bao gồm)[\s:]/);
      if (m) defs.push({ term: m[1], n: norm(m[1]), toks: norm(m[1]).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean), clause: k.num });
    }
  }
  avgLen = docs.reduce((s, d) => s + d.len, 0) / docs.length;
}
function bm25(q, k1 = 1.4, b = 0.75) {
  if (!docs) build();
  const qt = [...new Set(tokens(q))];
  const N = docs.length;
  const res = [];
  for (const d of docs) {
    let s = 0;
    for (const x of qt) {
      const f = d.tf.get(x); if (!f) continue;
      const n = df.get(x) || 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      const w = x.includes('_') ? 2.2 : 1;
      s += w * idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / avgLen));
    }
    if (s > 0) res.push([s, d]);
  }
  res.sort((a, b) => b[0] - a[0]);
  return res;
}
function bridge(q) {
  // translate known English terms to Vietnamese search keys (longest first)
  let n = norm(q);
  const keys = Object.keys(EN2VI).sort((a, b) => b.length - a.length);
  for (const k of keys) { const nk = norm(k); if (n.includes(nk)) n = n.split(nk).join(' ' + EN2VI[k] + ' '); }
  return n;
}

export function answerLocal(q) {
  if (!docs) build();
  const nq = norm(q.trim());
  const out = { article: null, def: null, hits: [] };
  const mArt = nq.match(/(?:^|\s)(?:dieu|article|art\.?)\s*(\d+)(?:\s|$|\?|\.)/);
  if (mArt) { const e = getArticle(Number(mArt[1])); if (e) out.article = e; }
  const nb = bridge(q);
  // definition lookup (Điều 4)
  let best = null;
  const qset = new Set(nb.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean));
  const qcore = [...qset].filter((x) => !STOP.has(x));
  for (const d of defs) {
    const contained = d.toks.every((x) => qset.has(x));              // whole term appears in the question (any order)
    const covers = qcore.length >= 2 && qcore.every((x) => d.toks.includes(x)); // question is a shorter form of the term
    if ((contained || covers) && (!best || d.toks.length > best.toks.length || (contained && !best.contained))) best = { ...d, contained };
  }
  if (best) out.def = best;
  if (mArt && nq.replace(/[^a-z0-9\s]/g, '').trim().split(/\s+/).length <= 2) return out; // bare "Điều 36": show the article only
  // article whose title the question covers best (e.g. "nhiệm vụ, quyền hạn của Quốc hội")
  if (!out.article) {
    let bt = null;
    for (const ti of titles) {
      if (!ti.toks.length) continue;
      const hit = ti.toks.filter((x) => qset.has(x)).length;
      const cov = hit / ti.toks.length;
      if (cov >= 0.75 && hit >= 2 && (!bt || cov > bt.cov || (cov === bt.cov && hit > bt.hit))) bt = { num: ti.num, cov, hit };
    }
    if (bt) out.article = getArticle(bt.num);
  }
  const ranked = bm25(nb);
  const seen = new Set();
  for (const [s, d] of ranked) {
    if (out.article && d.num === out.article.article.num) continue; // already shown whole
    const key = `${d.num}-${d.clause}`;
    if (seen.has(key)) continue; seen.add(key);
    if (out.def && d.num === 4 && d.clause === out.def.clause) continue;
    out.hits.push({ score: s, ...d });
    if (out.hits.length >= (out.article || out.def ? 2 : 4)) break;
  }
  // keep only hits that are reasonably close to the top score
  if (out.hits.length) { const top = out.hits[0].score; out.hits = out.hits.filter((h) => h.score >= top * 0.45); }
  return out;
}

// Returns the displayed text (VI or unofficial EN) for a hit, matched by position.
function displayText(num, clause, point) {
  const e = getArticle(num);
  if (!e) return '';
  const a = e.article;
  if (!clause) return a.intro.join(' ');
  const k = a.clauses.find((x) => x.num === clause); if (!k) return '';
  if (point) { const p = k.points.find((x) => x.id === point); return p ? [p.text, ...p.extra].join(' ') : ''; }
  return [k.text, ...k.extra, ...k.points.map((p) => `${p.id}) ${[p.text, ...p.extra].join(' ')}`)].join(' ');
}
function clip(s, n = 420) { return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s; }
function citeHTML(num, clause, point, text) {
  const href = `#/doc/${num}${clause ? `/k${num}-${clause}${point ? '-' + point : ''}` : ''}`;
  return `<div class="cite"><span class="where"><a href="${href}">${clauseLabel(num, clause, point)}</a></span><q>${esc(clip(text))}</q>${text.length > 420 ? `<p class="more"><a href="${href}">${t('agent.readmore')} ${num}</a></p>` : ''}</div>`;
}
function renderLocal(res) {
  let h = '';
  if (res.def) {
    const e = getArticle(4); const k = e.article.clauses.find((x) => x.num === res.def.clause);
    h += `<p>${t('agent.def')}</p>` + citeHTML(4, k.num, null, [k.text, ...k.extra, ...k.points.map((p) => `${p.id}) ${p.text}`)].join(' '));
  }
  if (res.article) {
    const a = res.article.article;
    const body = [...a.intro, ...a.clauses.map((k) => `${k.num}. ${[k.text, ...k.extra, ...k.points.map((p) => `${p.id}) ${[p.text, ...p.extra].join(' ')}`)].join(' ')}`)].join(' ');
    h += `<p>${t('agent.article')} ${a.num}. ${esc(a.title)}</p>` + citeHTML(a.num, null, null, body);
  }
  if (res.hits.length) {
    h += `<p>${t('agent.found')}</p>`;
    for (const x of res.hits) h += citeHTML(x.num, x.clause, x.point, displayText(x.num, x.clause, x.point));
  }
  if (!h) h = `<p>${t('agent.none')}</p>`;
  return h;
}

// ---------- API mode ----------
const KEY = 'anthropic_api_key', MODEL = 'anthropic_model';
async function answerAPI(q, res, history) {
  const key = localStorage.getItem(KEY); const model = localStorage.getItem(MODEL) || 'claude-sonnet-5-6';
  const ctx = [];
  if (res.def) { const e = getArticle(4, 'vi'); const k = e.article.clauses.find((x) => x.num === res.def.clause); ctx.push(`[khoản ${k.num} Điều 4] ${[k.text, ...k.extra].join(' ')}`); }
  if (res.article) { const a = getArticle(res.article.article.num, 'vi').article; ctx.push(`[Điều ${a.num}. ${a.title}] ${[...a.intro, ...a.clauses.map((k) => `${k.num}. ${[k.text, ...k.extra, ...k.points.map((p) => `${p.id}) ${[p.text, ...p.extra].join(' ')}`)].join(' ')}`)].join(' ')}`); }
  for (const h of res.hits) ctx.push(`[${clauseLabel(h.num, h.clause, h.point, 'vi')}] ${h.text}`);
  const lang = state.lang === 'vi' ? 'Vietnamese' : 'English';
  const system = `You are a study assistant for Vietnam's Law on State Budget No. 59/2026/QH16. Answer ONLY from the excerpts provided; if they do not answer the question, say so. Quote the Law's exact Vietnamese wording for every key term and cite the provision as "khoản X Điều Y" (or "Article Y, clause X" in English). Never invent terminology or provisions. Reply in ${lang}, concise, plain prose, no bullet lists unless listing items of a clause.`;
  const messages = [...history.slice(-6), { role: 'user', content: `Trích dẫn từ Luật:\n${ctx.join('\n\n')}\n\nCâu hỏi: ${q}` }];
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model, max_tokens: 900, system, messages }),
  });
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json();
  return j.content?.map((c) => c.text || '').join('') || '';
}

// ---------- UI ----------
const history = [];
function add(role, html) {
  const log = $('#agent-log'); const el = document.createElement('div'); el.className = `msg ${role}`; el.innerHTML = html; log.appendChild(el); log.scrollTop = log.scrollHeight; return el;
}
function hello() {
  const ex = t('agent.examples'); const list = Array.isArray(ex) ? ex : [];
  add('bot', `<p>${t('agent.hello')}</p><div class="chips">${list.map((x) => `<button type="button" class="chip">${esc(x)}</button>`).join('')}</div>`);
}
async function ask(q) {
  q = q.trim(); if (!q) return;
  add('user', esc(q));
  history.push({ role: 'user', content: q });
  const res = answerLocal(q);
  const useAPI = !!localStorage.getItem(KEY);
  if (!useAPI || (!res.hits.length && !res.def && !res.article)) { add('bot', renderLocal(res)); return; }
  const el = add('bot', `<p class="thinking">…</p>`);
  try {
    const text = await answerAPI(q, res, history);
    history.push({ role: 'assistant', content: text });
    el.innerHTML = text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') + renderLocal(res);
  } catch (e) {
    el.innerHTML = `<p>${esc(t('agent.apierror', { status: e.message }))}</p>` + renderLocal(res);
  }
  $('#agent-log').scrollTop = $('#agent-log').scrollHeight;
}
function mode() { $('#agent-mode').textContent = localStorage.getItem(KEY) ? t('agent.mode.api') : t('agent.mode.local'); }

export const Agent = {
  init() {
    $('#agent-fab').addEventListener('click', () => Agent.open());
    $('#agent-close').addEventListener('click', () => Agent.close());
    $('#agent-settings').addEventListener('click', () => { const b = $('#agent-settings-box'); b.hidden = !b.hidden; $('#api-key').value = localStorage.getItem(KEY) || ''; $('#api-model').value = localStorage.getItem(MODEL) || 'claude-sonnet-5-6'; });
    $('#api-save').addEventListener('click', () => { const k = $('#api-key').value.trim(); if (k) localStorage.setItem(KEY, k); else localStorage.removeItem(KEY); localStorage.setItem(MODEL, $('#api-model').value.trim() || 'claude-sonnet-5-6'); $('#agent-settings-box').hidden = true; mode(); toast(t('agent.saved')); });
    $('#api-clear').addEventListener('click', () => { localStorage.removeItem(KEY); $('#api-key').value = ''; $('#agent-settings-box').hidden = true; mode(); toast(t('agent.cleared')); });
    $('#agent-form').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#agent-input'); const q = i.value; i.value = ''; ask(q); });
    $('#agent-log').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip'); if (chip) { ask(chip.textContent); return; }
      const a = e.target.closest('a[href^="#/doc"]'); if (a && innerWidth < 720) Agent.close();
    });
    mode(); hello();
  },
  open() { $('#agent-panel').hidden = false; $('#agent-fab').setAttribute('aria-expanded', 'true'); setTimeout(() => $('#agent-input').focus(), 50); },
  close() { $('#agent-panel').hidden = true; $('#agent-fab').setAttribute('aria-expanded', 'false'); },
  onLang() { mode(); $('#agent-log').innerHTML = ''; history.length = 0; hello(); },
  ask,
};
