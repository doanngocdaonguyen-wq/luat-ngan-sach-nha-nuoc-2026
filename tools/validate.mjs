// CI integrity check (Node >= 18, no dependencies).
// 1. every data file parses; 2. VI law has 103 articles; 3. EN law mirrors VI structure exactly;
// 4. every quiz answer and every matching pair is verbatim in the cited provision; 5. UI strings exist in both languages.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (f) => JSON.parse(readFileSync(join(root, 'data', f), 'utf8'));
let errors = 0;
const fail = (m) => { errors++; console.error('ERROR', m); };

const vi = load('law_vi.json'), en = load('law_en.json'), quiz = load('quiz.json'), match = load('match.json'), ui = load('ui.json'), gloss = load('glossary.json');

const ART = {};
for (const c of vi.chapters) for (const a of c.articles) ART[a.num] = a;
const nums = Object.keys(ART).map(Number).sort((a, b) => a - b);
if (nums.length !== 103 || nums[0] !== 1 || nums[102] !== 103) fail(`expected articles 1..103, got ${nums.length}`);

// EN parity
const shape = (law) => law.chapters.map((c) => [c.sections.length, c.articles.map((a) => [a.num, a.intro.length, a.clauses.map((k) => [k.num, k.extra.length, k.points.map((p) => [p.id, p.extra.length])])])]);
if (JSON.stringify(shape(vi)) !== JSON.stringify(shape(en))) fail('law_en.json structure differs from law_vi.json');
const units = (law) => { const out = []; for (const c of law.chapters) for (const a of c.articles) { out.push(a.title, ...a.intro); for (const k of a.clauses) { out.push(k.text, ...k.extra); for (const p of k.points) out.push(p.text, ...p.extra); } } return out; };
const U = units(vi), E = units(en);
const untranslated = U.filter((t, i) => t === E[i]).length;
if (untranslated) fail(`${untranslated} units identical in VI and EN (untranslated)`);

const ws = (s) => String(s).replace(/\s+/g, ' ').trim().toLowerCase().replace(/…$/, '').trim();
function prov(ref) {
  const a = ART[ref.num]; if (!a) return null;
  if (!ref.clause) return ws([a.title, ...a.intro, ...a.clauses.map((k) => [k.text, ...k.extra, ...k.points.map((p) => p.text)].join(' '))].join(' '));
  const k = a.clauses.find((x) => x.num === ref.clause); if (!k) return null;
  if (ref.point) { const p = k.points.find((x) => x.id === ref.point); return p ? ws([a.title, k.text, p.text, ...p.extra].join(' ')) : null; }
  const pts = k.points.map((p) => [p.text, ...p.extra].join(' '));
  return ws([a.title, k.text, ...k.extra, ...k.points.map((p, i) => `${p.id}) ${pts[i]}`), ...pts].join(' '));
}
let nq = 0;
for (const s of quiz.sets) for (const q of s.questions) {
  nq++;
  if (q.options.length !== 4 || q.answer < 0 || q.answer > 3) fail(`${q.id}: options/answer`);
  const p = prov(q.ref); if (!p) { fail(`${q.id}: bad ref ${JSON.stringify(q.ref)}`); continue; }
  if (!p.includes(ws(q.options[q.answer].vi))) fail(`${q.id}: answer not verbatim in provision`);
  for (const o of q.options) if (!o.vi || !o.en) fail(`${q.id}: option missing vi/en`);
  if (!q.q.vi || !q.q.en) fail(`${q.id}: question missing vi/en`);
  if (!q.hint?.vi || !q.hint?.en) fail(`${q.id}: hint missing vi/en`);
  else for (const l of ['vi', 'en']) if (ws(q.hint[l]).includes(ws(q.options[q.answer][l]))) fail(`${q.id}: hint gives away the answer (${l})`);
}
let np = 0;
for (const s of match.sets) for (const pr of s.pairs) {
  np++;
  const p = prov(pr.ref); if (!p) { fail(`${s.id}: bad ref ${JSON.stringify(pr.ref)}`); continue; }
  if (!p.includes(ws(pr.left.vi)) && !p.includes(ws(pr.right.vi))) fail(`${s.id}: pair not verbatim: ${pr.left.vi}`);
  if (!p.includes(ws(pr.right.vi))) fail(`${s.id}: right card not verbatim: ${pr.right.vi}`);
}
for (const k of Object.keys(ui.vi)) if (!(k in ui.en)) fail(`ui.en missing key ${k}`);
for (const k of Object.keys(ui.en)) if (!(k in ui.vi)) fail(`ui.vi missing key ${k}`);
if (gloss.length !== 48) fail(`glossary expected 48 entries, got ${gloss.length}`);

console.log(`articles=${nums.length} units=${U.length} questions=${nq} pairs=${np} glossary=${gloss.length} errors=${errors}`);
process.exit(errors ? 1 : 0);
