// Live-site smoke test: fetches the deployed page and every data file, checks they load and parse.
// Usage: node tools/smoke.mjs https://doanngocdaonguyen-wq.github.io/luat-ngan-sach-nha-nuoc-2026/
const base = (process.argv[2] || '').replace(/\/?$/, '/');
if (!base.startsWith('http')) { console.error('usage: node tools/smoke.mjs <site-url>'); process.exit(2); }
let errors = 0;
const check = async (path, test) => {
  try {
    const r = await fetch(base + path, { cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const body = await r.text();
    const msg = test ? test(body) : null;
    if (msg) throw new Error(msg);
    console.log('ok  ', path, `(${body.length} bytes)`);
  } catch (e) { errors++; console.error('FAIL', path, e.message); }
};
await check('', (b) => (b.includes('id="main"') && b.includes('js/app.js') ? null : 'index.html missing app shell'));
for (const f of ['css/style.css', 'js/app.js', 'js/agent.js', 'js/quiz.js', 'js/match.js', 'sw.js', 'manifest.webmanifest']) await check(f);
await check('data/law_vi.json', (b) => { const j = JSON.parse(b); return j.chapters?.length === 11 ? null : 'law_vi chapters != 11'; });
await check('data/law_en.json', (b) => { const j = JSON.parse(b); return j.chapters?.length === 11 ? null : 'law_en chapters != 11'; });
await check('data/quiz.json', (b) => (JSON.parse(b).sets?.length ? null : 'no quiz sets'));
await check('data/match.json', (b) => (JSON.parse(b).sets?.length ? null : 'no match sets'));
await check('data/ui.json', (b) => (JSON.parse(b).vi && JSON.parse(b).en ? null : 'ui languages missing'));
await check('data/glossary.json', (b) => (JSON.parse(b).length === 48 ? null : 'glossary != 48'));
console.log(errors ? `SMOKE FAILED (${errors})` : 'SMOKE PASSED');
process.exit(errors ? 1 : 0);
