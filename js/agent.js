// Pop-up assistant: diacritics-insensitive BM25 retrieval over every clause of the Law.
// Default mode answers only with verbatim quotes. Optional: user's own Anthropic API key
// (stored in localStorage) for a written answer grounded in those same quotes.
import { state, t, esc, norm, lawFor, getArticle, clauseLabel, toast } from './app.js';

const $ = (s, r = document) => r.querySelector(s);
const STOP = new Set(['la', 'cua', 'va', 'cac', 'theo', 'quy', 'dinh', 've', 'trong', 'co', 'duoc', 'nhung', 'gi', 'nao', 'the', 'bao', 'gom', 'khong', 'cho', 'tai', 'voi', 'de', 'tu', 'den', 'nay', 'do', 'khi', 'hay', 'hoac', 'thi', 'ma', 'toi', 'ban', 'xin', 'hoi', 'cho', 'biet',
  'the', 'what', 'is', 'are', 'does', 'do', 'of', 'a', 'an', 'and', 'or', 'in', 'to', 'for', 'on', 'by', 'with', 'which', 'who', 'how', 'when', 'it', 'be', 'this', 'that', 'me', 'tell', 'please', 'include', 'includes', 'mean', 'means']);

// English -> Vietnamese keyword bridge so EN questions still hit the Vietnamese index (only law terms).
const EN2VI = {
  'less revenue': 'hut thu so voi du toan', 'revenue shortfall': 'hut thu so voi du toan', 'collects less': 'hut thu', 'falls short': 'hut thu', 'fall short': 'hut thu', 'lower than planned': 'hut thu so voi du toan', 'than planned': 'so voi du toan', 'than expected': 'so voi du toan', 'more revenue': 'tang thu so voi du toan', 'extra revenue': 'tang thu', 'runs out of money': 'thieu hut tam thoi', 'run out of money': 'thieu hut tam thoi', 'short of money': 'thieu hut tam thoi', 'reserve money': 'du phong ngan sach', 'who decides': 'tham quyen quyet dinh', 'who approves': 'tham quyen quyet dinh', 'spend': 'chi', 'spending': 'chi', 'spent': 'chi', 'money': 'ngan sach', 'locality': 'dia phuong', 'localities': 'dia phuong', 'province': 'cap tinh', 'commune': 'cap xa', 'deadline': 'thoi han', 'by when': 'truoc ngay', 'used for': 'su dung',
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

// Plain Vietnamese -> the Law's own terms (normalised, no diacritics). Longest phrase wins. Only terms that exist in the Law are produced.
const VI2LAW = {
  'tien thue': 'thue', 'tien ngan sach': 'ngan sach', 'tien nha nuoc': 'ngan sach nha nuoc', 'tien cong': 'ngan sach nha nuoc', 'tien du phong': 'du phong ngan sach', 'quy du phong': 'du phong ngan sach',
  'tien de danh': 'quy du tru tai chinh', 'tien tiet kiem': 'quy du tru tai chinh', 'tien du': 'ket du ngan sach', 'con du tien': 'ket du ngan sach', 'du tien': 'ket du ngan sach',
  'thu khong du': 'hut thu so voi du toan', 'thu it hon': 'hut thu so voi du toan', 'thu thap hon': 'hut thu so voi du toan', 'nop quyet toan': 'gui bao cao quyet toan', 'nop bao cao': 'gui bao cao', 'thu giam': 'giam thu', 'thu nhieu hon': 'tang thu', 'thu vuot': 'tang thu', 'thu cao hon': 'tang thu',
  'thieu tien': 'thieu hut tam thoi', 'het tien': 'thieu hut tam thoi', 'thieu hut': 'thieu hut tam thoi', 'khong du tien': 'thieu hut tam thoi',
  'chi nhieu hon thu': 'boi chi', 'chi vuot thu': 'boi chi', 'tham hut': 'boi chi', 'am tien': 'boi chi', 'thu nhieu hon chi': 'ket du', 'thang du': 'ket du',
  'xai tien': 'chi ngan sach', 'tieu tien': 'chi ngan sach', 'xai': 'chi', 'tieu xai': 'chi', 'tieu': 'chi', 'muon tien': 'vay', 'muon no': 'vay', 'no nan': 'no', 'tra tien vay': 'tra no',
  'ke hoach thu chi': 'du toan ngan sach', 'du kien thu chi': 'du toan', 'ke hoach ngan sach': 'du toan ngan sach', 'ban ke hoach': 'du toan', 'tong ket cuoi nam': 'quyet toan', 'bao cao cuoi nam': 'quyet toan', 'ket toan': 'quyet toan', 'chot so': 'quyet toan',
  'ai quyet': 'tham quyen quyet dinh', 'ai duoc quyet': 'tham quyen quyet dinh', 'ai co quyen': 'tham quyen', 'ai duyet': 'tham quyen quyet dinh', 'ai phe duyet': 'phe duyet', 'ai lam': 'nhiem vu quyen han', 'dung de lam gi': 'duoc su dung de', 'de lam gi': 'su dung', 'dung de': 'su dung de', 'dung': 'su dung', 'xai de lam gi': 'su dung', 'viec gi': 'nhiem vu', 'trach nhiem gi': 'nhiem vu quyen han', 'phai lam gi': 'nhiem vu quyen han',
  'tinh': 'cap tinh', 'thanh pho': 'cap tinh', 'xa': 'cap xa', 'phuong': 'cap xa', 'dia phuong': 'dia phuong', 'chinh quyen dia phuong': 'ngan sach dia phuong',
  'chia tien': 'phan chia', 'chia nhu the nao': 'ty le phan chia', 'chia the nao': 'ty le phan chia', 'duoc huong bao nhieu': 'ty le phan tram huong', 'phan tram': 'ty le phan tram', 'bao nhieu phan tram': 'ty le phan tram',
  'cong khai': 'cong khai ngan sach', 'minh bach': 'cong khai', 'dan giam sat': 'giam sat cua cong dong', 'nguoi dan giam sat': 'giam sat cua cong dong', 'nguoi dan': 'cong dong',
  'cong trinh': 'du an dau tu cong', 'xay dung': 'du an dau tu cong', 'du an': 'du an dau tu cong', 'lam duong': 'du an dau tu cong', 'xay truong': 'du an dau tu cong', 'xay benh vien': 'du an dau tu cong',
  'khan cap': 'khan cap', 'thien tai': 'thien tai tham hoa dich benh', 'bao lut': 'thien tai', 'dich': 'dich benh', 'dich benh': 'dich benh',
  'luong': 'tien luong', 'tra luong': 'chi luong', 'tien luong': 'tien luong', 'tien hoc': 'giao duc dao tao', 'truong hoc': 'giao duc dao tao', 'benh vien': 'y te', 'y te': 'y te',
  'khi nao': 'thoi han', 'luc nao': 'thoi han', 'ngay nao': 'truoc ngay', 'han chot': 'thoi han', 'den bao gio': 'thoi han', 'bao lau': 'thoi han', 'thoi gian': 'thoi gian',
  'bi cam': 'hanh vi bi nghiem cam', 'khong duoc lam': 'hanh vi bi nghiem cam', 'cam': 'nghiem cam', 'vi pham': 'vi pham', 'phat': 'xu ly',
  'nam tai chinh': 'nam ngan sach', 'nam tai khoa': 'nam ngan sach', 'bat dau tu': 'bat dau', 'ket thuc': 'ket thuc',
  'quoc hoi': 'quoc hoi', 'chinh phu': 'chinh phu', 'thu tuong': 'thu tuong chinh phu', 'bo tai chinh': 'bo tai chinh', 'kho bac': 'kho bac nha nuoc', 'ngan hang nha nuoc': 'ngan hang nha nuoc viet nam', 'hoi dong nhan dan': 'hoi dong nhan dan', 'uy ban nhan dan': 'uy ban nhan dan', 'mat tran': 'mat tran to quoc viet nam', 'kiem toan': 'kiem toan nha nuoc',
  'odd': 'oda', 'von nuoc ngoai': 'von oda von vay uu dai nuoc ngoai', 'vien tro': 'vien tro', 'tai tro': 'tai tro',
  'nhom a': 'nhom a', 'nhom b': 'nhom b', 'nhom c': 'nhom c', 'du an lon': 'du an quan trong quoc gia', 'du an quoc gia': 'du an quan trong quoc gia', 'dien hat nhan': 'nha may dien hat nhan',
  'ke hoach 5 nam': 'ke hoach tai chinh 05 nam', 'ke hoach nam nam': 'ke hoach tai chinh 05 nam', '5 nam': '05 nam', 'nam nam': '05 nam', 'hang nam': 'hang nam', 'moi nam': 'hang nam',
  'bo sung': 'bo sung', 'ho tro': 'bo sung', 'cap tren cho cap duoi': 'bo sung can doi bo sung co muc tieu', 'tien cap tren': 'bo sung tu ngan sach cap tren',
};
const QWORDS = ['la gi', 'nhu the nao', 'the nao', 'ra sao', 'thi sao', 'bao gom nhung gi', 'gom nhung gi', 'nhung gi', 'cai gi', 'o dau', 'co phai', 'phai khong', 'duoc khong', 'co duoc', 'hay khong', 'giai thich', 'cho minh hoi', 'cho em hoi', 'cho toi hoi', 'minh muon biet', 'toi muon biet', 'em muon biet', 'minh muon hoi', 'cho hoi', 'hoi chut', 'hoi ti', 'ban oi', 'oi', 'nhe', 'nha', 'a', 'ah', 'vay', 'the', 'thi', 'con', 'minh', 'em', 'toi', 'tui', 'ban', 'giup', 'voi', 'please', 'what about', 'how about', 'can you', 'could you', 'tell me', 'explain', 'i want to know', 'i wonder'];
const FOLLOWUP = /^(con|the con|vay con|con ve|con voi|what about|how about|and for|and)\s/;
const GENERIC = new Set(['ngan', 'sach', 'nha', 'nuoc', 'chi', 'thu', 'cap', 'tinh', 'xa', 'trung', 'uong', 'dia', 'phuong', 'cac', 'nam', 'du', 'toan', 'quy', 'dinh', 'luat', 'so']);

let docs = null, df = null, avgLen = 0, defs = null, titles = [];
let lastCore = [];   // content tokens of the previous question, for follow-ups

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
  // 1) English terms -> Vietnamese search keys; 2) plain Vietnamese -> the Law's terms; 3) strip question words (longest phrase first)
  let n = ' ' + norm(q).replace(/[^a-z0-9%\s]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const mapped = [];
  for (const k of Object.keys(EN2VI).sort((a, b) => b.length - a.length)) { const nk = ' ' + norm(k) + ' '; if (n.includes(nk)) { n = n.split(nk).join(' ' + EN2VI[k].replace(/ /g, '_') + ' '); mapped.push(EN2VI[k]); } }
  for (const k of Object.keys(VI2LAW).sort((a, b) => b.length - a.length)) { const nk = ' ' + k + ' '; if (n.includes(nk)) { n = n.split(nk).join(' ' + VI2LAW[k].replace(/ /g, '_') + ' '); if (VI2LAW[k] !== k) mapped.push(VI2LAW[k]); } }
  for (const w of QWORDS.sort((a, b) => b.length - a.length)) { const nw = ' ' + w + ' '; while (n.includes(nw)) n = n.split(nw).join(' '); }
  n = n.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  bridge.lastMapped = [...new Set(mapped)];
  return n;
}

// Small talk: greetings, thanks, "who are you", "help" -> friendly reply (no search)
function smallTalk(q) {
  const n = norm(q).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const words = n.split(/\s+/).filter(Boolean);
  if (!n || words.length > 7) return null;
  const forms = [n, n.replace(/(.)\1{2,}/g, '$1$1'), n.replace(/(.)\1+/g, '$1')]; // hiii -> hii -> hi, helloooo -> hello
  const is = (...re) => re.some((r) => forms.some((f) => r.test(f)));
  if (is(/^(hi|hii|helo|hello|hey|yo|alo|ola|hola|chao|xin chao|chao ban|chao bot|hi ban|hello ban|chao buoi sang|chao buoi chieu|chao buoi toi|good morning|good afternoon|good evening|ban khoe khong|how are you|bạn khỏe không)\b/)) return 'greet';
  if (is(/^(cam on|thanks|thank you|thank|ok cam on|okay thanks|tuyet|hay qua|good|great|nice|ok|oke|okay|uhm|um|da|vang|hieu roi|minh hieu roi|got it|i see)\b/) && words.length <= 4) return 'thanks';
  if (is(/^(bye|tam biet|chao nhe|hen gap lai|goodbye|see you|bye bye)\b/)) return 'bye';
  if (is(/(ban la ai|ban la gi|ban ten gi|who are you|what are you|ban lam duoc gi|ban giup duoc gi|ban co the lam gi|giup gi|what can you do|help me|huong dan|cach dung|cach su dung|how to use)/)) return 'who';
  return null;
}

export function answerLocal(q) {
  if (!docs) build();
  const nq = norm(q.trim());
  const out = { article: null, def: null, hits: [], mapped: [], followup: false, ref: null };
  // explicit reference: "điểm a khoản 2 Điều 36", "khoản 3 Điều 11", "Article 36 clause 2"
  const mRef = nq.match(/(?:diem\s+([a-z]|đ)\s+)?khoan\s+(\d+)\s+dieu\s+(\d+)/) || nq.match(/article\s+(\d+)[\s,]+clause\s+(\d+)(?:[\s,]+point\s+([a-z]))?/);
  if (mRef) {
    const ref = mRef[0].startsWith('article') ? { num: +mRef[1], clause: +mRef[2], point: mRef[3] || null } : { num: +mRef[3], clause: +mRef[2], point: mRef[1] || null };
    const txt = displayText(ref.num, ref.clause, ref.point);
    if (txt) { out.ref = { ...ref, text: txt }; }
  }
  const mArt = nq.match(/(?:^|\s)(?:dieu|article|art\.?)\s*(\d+)(?:\s|$|\?|\.)/);
  if (mArt && !out.ref) { const e = getArticle(Number(mArt[1])); if (e) out.article = e; }
  let nb = bridge(q);
  out.mapped = bridge.lastMapped;
  // follow-up ("còn cấp xã thì sao?"): carry the previous question's content words
  const coreNow = nb.split(/\s+/).filter((x) => x && !STOP.has(x));
  if (lastCore.length && (FOLLOWUP.test(nq) || coreNow.length <= 1) && !mArt && !out.ref) { nb = (lastCore.join(' ') + ' ' + nb).trim(); out.followup = true; }
  lastCore = [...new Set([...(out.followup ? lastCore : []), ...coreNow])].slice(-8);
  // definition lookup (Điều 4)
  let best = null;
  const qset = new Set(nb.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean));
  const qcore = [...qset].filter((x) => !STOP.has(x));
  for (const d of defs) {
    const contained = d.toks.every((x) => qset.has(x));              // whole term appears in the question (any order)
    const inTerm = qcore.filter((x) => d.toks.includes(x));
    const anchored = inTerm.some((x) => !GENERIC.has(x));
    const covers = anchored && inTerm.length >= 2 && inTerm.length / qcore.length >= 0.6 && inTerm.length / d.toks.length >= 0.5; // question is a loose form of the term
    if ((contained || covers) && (!best || d.toks.length > best.toks.length || (contained && !best.contained))) best = { ...d, contained };
  }
  if (best) out.def = best;
  if (mArt && nq.replace(/[^a-z0-9\s]/g, '').trim().split(/\s+/).length <= 2) return out; // bare "Điều 36": show the article only
  // article whose title the question covers best (e.g. "nhiệm vụ, quyền hạn của Quốc hội")
  if (!out.article) {
    let bt = null;
    for (const ti of titles) {
      if (!ti.toks.length) continue;
      const hits = ti.toks.filter((x) => qset.has(x)); const hit = hits.length;
      const cov = hit / ti.toks.length;
      if (!hits.some((x) => !GENERIC.has(x))) continue;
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
  // keep only hits that are reasonably close to the top score; flag weak matches
  if (out.hits.length) { const top = out.hits[0].score; out.hits = out.hits.filter((h) => h.score >= top * 0.45); out.weak = top < 12; }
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
function lead(res) {
  const vi = state.lang === 'vi';
  const pretty = [];
  for (const m of res.mapped) { const d = defs.find((x) => x.n === m); if (d) pretty.push(d.term); }
  if (res.def && !pretty.includes(res.def.term)) pretty.unshift(res.def.term);
  if (res.followup) return vi ? 'Tiếp theo câu trước, mình tìm thêm trong Luật:' : 'Following on from your last question, here is what the Law says:';
  if (res.ref) return vi ? 'Đây là nguyên văn quy định bạn hỏi:' : 'Here is the exact wording of the provision you asked about:';
  if (pretty.length) return vi ? `Mình hiểu bạn đang hỏi về <b>${esc(pretty[0])}</b>. Trong Luật, từ ngữ này được dùng như sau:` : `I understand you are asking about <b>${esc(pretty[0])}</b>. Here is how the Law uses this term:`;
  if (res.article && !res.hits.length) return vi ? 'Câu hỏi của bạn ứng với một điều cụ thể. Mình trích nguyên văn:' : 'Your question matches one specific article. Quoted in full:';
  if (res.weak) return vi ? 'Mình chưa chắc đã hiểu đúng ý bạn, nhưng đây là những quy định gần nhất với câu hỏi:' : 'I am not sure I understood you fully, but these are the closest provisions:';
  return vi ? 'Mình đã tìm trong Luật, đây là các quy định liên quan (trích nguyên văn):' : 'I searched the Law; these are the relevant provisions (quoted verbatim):';
}
function renderLocal(res) {
  let h = `<p>${lead(res)}</p>`;
  if (res.ref) { h += citeHTML(res.ref.num, res.ref.clause, res.ref.point, res.ref.text); if (!res.hits.length) return h; }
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
  if (!res.def && !res.article && !res.hits.length && !res.ref) {
    const vi = state.lang === 'vi';
    const ex = t('agent.examples'); const list = Array.isArray(ex) ? ex.slice(0, 3) : [];
    h = `<p>${t('agent.none')}</p><p>${vi ? 'Bạn có thể hỏi bằng lời thường, ví dụ:' : 'You can ask in everyday words, for example:'}</p><div class="chips">${[...(vi ? ['Tiền dự phòng dùng để làm gì?', 'Nếu địa phương thu không đủ thì sao?', 'Ai quyết định xài tiền dự phòng?'] : ['What is the reserve money used for?', 'What if a locality collects less revenue than planned?', 'Who decides how the reserve is spent?'])].map((x) => `<button type="button" class="chip">${esc(x)}</button>`).join('')}</div>`;
  }
  return h;
}
function smallTalkHTML(kind) {
  const vi = state.lang === 'vi';
  const chips = (arr) => `<div class="chips">${arr.map((x) => `<button type="button" class="chip">${esc(x)}</button>`).join('')}</div>`;
  const ex = vi ? ['Tiền dự phòng dùng để làm gì?', 'Ai quyết định ngân sách hằng năm?', 'Nếu thu không đủ thì sao?', 'Năm ngân sách là khi nào?'] : ['What is the reserve money used for?', 'Who decides the annual budget?', 'What if revenue falls short?', 'When is the budget year?'];
  if (kind === 'greet') return `<p>${vi ? 'Chào bạn! Mình là trợ lý học Luật Ngân sách nhà nước 2026. Bạn cứ hỏi bằng lời thường, không cần dùng đúng thuật ngữ, mình sẽ tìm và trích nguyên văn điều, khoản liên quan. Thử một câu nhé:' : 'Hi there! I am your study assistant for the 2026 Law on State Budget. Ask in everyday words, no legal terms needed, and I will find and quote the exact articles and clauses. Try one:'}</p>${chips(ex)}`;
  if (kind === 'thanks') return `<p>${vi ? 'Không có gì! Bạn muốn hỏi tiếp điều gì không? Mình có thể đào sâu hơn, ví dụ "còn cấp xã thì sao?"' : 'You are welcome! Anything else? You can dig deeper, for example "what about the commune level?"'}</p>`;
  if (kind === 'bye') return `<p>${vi ? 'Tạm biệt, chúc bạn học tốt! Khi cần cứ mở lại mình nhé.' : 'Goodbye and happy studying! Open me again whenever you need.'}</p>`;
  return `<p>${vi ? 'Mình là trợ lý hỏi đáp của trang này. Bạn có thể: (1) hỏi bằng lời thường, ví dụ "ai quyết định xài tiền dự phòng?"; (2) gõ thẳng số điều, ví dụ "Điều 36" hoặc "khoản 3 Điều 11"; (3) hỏi tiếp câu trước, ví dụ "còn cấp xã thì sao?". Mọi câu trả lời đều trích nguyên văn Luật và có đường dẫn đến điều, khoản. Nếu bạn nhập khóa API Anthropic ở phần cài đặt (biểu tượng bánh răng), mình sẽ viết thêm phần giải thích.' : 'I am this site\'s assistant. You can: (1) ask in everyday words, e.g. "who decides how the reserve is spent?"; (2) type an article number, e.g. "Article 36" or "Article 11 clause 3"; (3) follow up on the previous question, e.g. "what about the commune level?". Every answer quotes the Law verbatim with a link to the provision. If you add your Anthropic API key in settings (gear icon), I will also write an explanation.'}</p>${chips(ex)}`;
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
  const system = `You are a friendly, personal study tutor for Vietnam's Law on State Budget No. 59/2026/QH16, talking with one student. The student often asks in everyday words without legal terms: first say in one short sentence which provision or term of the Law their question is about, then answer in plain language. Answer ONLY from the excerpts provided; if they do not answer the question, say so honestly and suggest how to rephrase. Keep every key term in the Law's exact Vietnamese wording (you may add a plain-language gloss in brackets) and cite each provision as "khoản X Điều Y" (or "Article Y, clause X" in English). Never invent terminology, numbers or provisions. Reply in ${lang}, warm and concise, 2 to 6 sentences, no bullet lists unless listing the items of a clause. End with one short follow-up question the student might want to ask next.`;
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
  const st = smallTalk(q);
  if (st) { add('bot', smallTalkHTML(st)); return; }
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
  onLang() { mode(); $('#agent-log').innerHTML = ''; history.length = 0; lastCore = []; hello(); },
  ask,
};
