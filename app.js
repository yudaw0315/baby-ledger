'use strict';
/* =========================================================
   欸！你很記帳ㄟ！ — 可愛記帳小幫手（iPhone 主畫面網頁 App）
   資料只存在這支手機（localStorage），可匯出備份
   ========================================================= */
const KEY = 'babyLedger.v1';
const VERSION = '1.7.0';

/* ---------------- 小工具 ---------------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('zh-TW');
const money = n => (n < 0 ? '-' : '') + '$' + fmt(Math.abs(n));
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => dstr(new Date());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, k) => { const d = parseD(s); d.setDate(d.getDate() + k); return dstr(d); };
const ymAdd = (ym, k) => { let [y, m] = ym.split('-').map(Number); m += k; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return `${y}-${pad(m)}`; };
const dim = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
/* 每月區間：從 MSD 號算到隔月 MSD-1 號（例如發薪日 11 號 → 12/11～1/10 算「12月」）。
   ym 一律代表「這一期開始的那個月」。MSD = 1 就是一般的月曆月份。 */
let MSD = 11;
const periodOf = s => +s.slice(8, 10) >= MSD ? s.slice(0, 7) : ymAdd(s.slice(0, 7), -1);
const curYm = () => periodOf(todayStr());
const pStart = ym => `${ym}-${pad(MSD)}`;
const pEnd = ym => MSD === 1 ? `${ym}-${pad(dim(ym))}` : `${ymAdd(ym, 1)}-${pad(MSD - 1)}`;
const ymLabel = ym => { const [y, m] = ym.split('-').map(Number); return `${y}年${m}月`; };
const mLabel = ym => `${+ym.slice(5)}月`;
const WD = ['日', '一', '二', '三', '四', '五', '六'];
const dayLabel = s => { const d = parseD(s); return `${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`; };
const dayShort = s => { const d = parseD(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 86400000);
const pDays = ym => daysBetween(pStart(ym), pEnd(ym)) + 1;
const pRange = ym => `${dayShort(pStart(ym))}～${dayShort(pEnd(ym))}`;
const sum = arr => arr.reduce((a, r) => a + r.amount, 0);
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const compact = n => n >= 10000 ? (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + '萬' : fmt(n);

/* ---------------- 預設資料 ---------------- */
const DEFAULT_CATS = {
  expense: [
    { id: 'food', name: '伙食', emoji: '🍱', color: '#FFB677' },
    { id: 'drink', name: '飲料點心', emoji: '🧋', color: '#E3B48A' },
    { id: 'beauty', name: '變美', emoji: '💄', color: '#FF8FB8' },
    { id: 'clothes', name: '服飾', emoji: '👗', color: '#C9A0FF' },
    { id: 'daily', name: '生活必需品', emoji: '🧻', color: '#7FD3C4' },
    { id: 'transport', name: '車馬費', emoji: '🚌', color: '#7DB8FF' },
    { id: 'home', name: '居住水電', emoji: '🏠', color: '#A3CF7E' },
    { id: 'phone', name: '電話網路', emoji: '📱', color: '#8EC5FC' },
    { id: 'fun', name: '娛樂', emoji: '🎮', color: '#FFD25E' },
    { id: 'social', name: '交際送禮', emoji: '🎁', color: '#FF9E9E' },
    { id: 'health', name: '醫療保健', emoji: '💊', color: '#86D8E8' },
    { id: 'learn', name: '學習進修', emoji: '📚', color: '#B5A8FF' },
    { id: 'insure', name: '保險', emoji: '🛡️', color: '#9AD9A0' },
    { id: 'travel', name: '旅遊', emoji: '✈️', color: '#F5A3D7' },
    { id: 'loan', name: '貸款', emoji: '🏦', color: '#9BB7D4' },
    { id: 'family', name: '孝親費', emoji: '👪', color: '#FFB3A7' },
    { id: 'pet', name: '寵物', emoji: '🐶', color: '#E8C08F' },
    { id: 'sub', name: '訂閱', emoji: '📺', color: '#A8A4FF' },
    { id: 'other', name: '其他', emoji: '🍀', color: '#C9C2C6' },
  ],
  income: [
    { id: 'salary', name: '薪水', emoji: '💰', color: '#FFC94D' },
    { id: 'bonus', name: '獎金', emoji: '🎉', color: '#FF9EC4' },
    { id: 'part', name: '兼職外快', emoji: '💼', color: '#8FD3B6' },
    { id: 'pocket', name: '零用錢', emoji: '🧧', color: '#FF8A80' },
    { id: 'invest', name: '利息股利', emoji: '📈', color: '#7DB8FF' },
    { id: 'other_in', name: '其他收入', emoji: '✨', color: '#C7B8FF' },
  ],
};
const NOTE_HINTS = {
  food: ['早餐', '午餐', '晚餐', '宵夜'], drink: ['手搖飲', '咖啡', '甜點', '零食'],
  beauty: ['保養品', '化妝品', '剪髮', '美甲', '染燙'], clothes: ['衣服', '鞋子', '包包', '飾品'],
  daily: ['衛生紙', '洗衣精', '沐浴用品', '日用品'], transport: ['捷運', '公車', '計程車', '加油', '停車', '高鐵'],
  home: ['房租', '電費', '水費', '瓦斯'], phone: ['電話費', '網路費'], fun: ['電影', '遊戲', '影音訂閱', '唱歌'],
  social: ['聚餐', '生日禮物', '紅包'], health: ['看醫生', '藥品', '保健食品'], learn: ['書', '課程'],
  insure: ['保險費'], travel: ['住宿', '交通', '門票', '伴手禮'],
  salary: ['薪水'], bonus: ['年終', '績效獎金'], part: ['兼職', '接案'], pocket: ['零用錢', '紅包'],
  invest: ['利息', '股利'], other_in: ['發票中獎', '退款', '二手拍賣'],
};
const COLORS = ['#FFB677', '#E3B48A', '#FF8FB8', '#C9A0FF', '#7FD3C4', '#7DB8FF', '#A3CF7E', '#8EC5FC', '#FFD25E', '#FF9E9E', '#86D8E8', '#B5A8FF', '#9AD9A0', '#F5A3D7', '#FFC94D', '#C9C2C6'];
const EMOJIS = ['🏦', '💳', '👪', '📺', '🧾', '🚗', '🍱', '🍜', '🍔', '🍰', '🧋', '☕', '🍺', '🍓', '💄', '💅', '💇‍♀️', '👗', '👠', '👜', '🧴', '🧻', '🛒', '🚌', '🚇', '🚕', '⛽', '🛵', '🏠', '💡', '📱', '💻', '🎮', '🎬', '🎤', '🎁', '🎉', '💊', '🏥', '📚', '✏️', '🛡️', '✈️', '🏖️', '🐶', '🐱', '👶', '💝', '🧸', '🎀', '💰', '💼', '🧧', '📈', '✨', '🍀', '⭐', '🌸', '🎨', '🏋️', '🚗', '🧾'];
const CF = 'https://cdn.jsdelivr.net/npm/@chinese-fonts/';
const FONTS = [
  { id: 'yozai', name: '悠哉字體・粗', desc: '少女手寫・預設', family: 'Yozai', css: CF + 'yozai@3.0.0/dist/Yozai-Bold/result.css', thick: '.1px' },
  { id: 'yozaim', name: '悠哉字體・中', desc: '少女手寫・細一點', family: 'Yozai Medium', css: CF + 'yozai@3.0.0/dist/Yozai-Medium/result.css', thick: '.35px' },
  { id: 'xiaolai', name: '小賴字體', desc: '可愛手寫・歪歪的', family: 'Xiaolai SC', css: CF + 'xiaolai@3.0.0/dist/Xiaolai/result.css', thick: '.45px' },
  { id: 'marker', name: '霞鶩漫黑', desc: '麥克筆手寫', family: 'LXGW Marker Gothic', css: CF + 'lxgwmanhei@3.0.0/dist/LXGWMarkerGothic/result.css', thick: '.3px' },
  { id: 'huninn', name: '粉圓體', desc: '圓圓正正的', family: 'Huninn', css: '', thick: '.45px' },
];
const fontOf = id => FONTS.find(f => f.id === id) || FONTS[0];
function loadFont(f) {
  if (!f.css || document.querySelector(`link[data-font="${f.id}"]`)) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = f.css; l.dataset.font = f.id; document.head.appendChild(l);
}
/* 俏皮歪歪字：每個字轉一點點、上下跳一點點 */
const WOB_R = [-4, 3, -2, 4, -3, 2, -1, 3, -4, 2], WOB_Y = [1, -1.5, .5, -1, 1.5, -.5, 0, -1, 1, -1.5];
function wob(text, seed = 0) {
  return [...String(text)].map((ch, i) => ch === ' ' ? ' ' : `<span class="w" style="--r:${WOB_R[(i + seed) % 10]}deg;--y:${WOB_Y[(i + seed) % 10]}px;--i:${i}">${esc(ch)}</span>`).join('');
}
const THEMES = [
  { id: 'pink', name: '草莓粉', color: '#FF7EB3' }, { id: 'lavender', name: '薰衣草', color: '#A98BFF' },
  { id: 'mint', name: '薄荷綠', color: '#45C9A5' }, { id: 'peach', name: '蜜桃橘', color: '#FF9C6B' },
  { id: 'sky', name: '天空藍', color: '#6BB6FF' },
];

function defaultState() {
  return {
    v: 1,
    cats: JSON.parse(JSON.stringify(DEFAULT_CATS)),
    records: [],
    transfers: [], // 現金 ↔ LINE錢包 的匯款（不算收入也不算支出）
    fixed: [],
    budgets: {},
    notices: [],
    settings: {
      font: 'yozai', theme: 'pink', sysNotify: false,
      monthStart: 11, // 每月從幾號開始算（發薪日區間）
      dailyRemind: true, remindTime: '21:00',
      billRemind: true, leadDays: 1,
      budgetRemind: true, alertPct: 80,
      monthReport: true,
      dance: 'mix', // 點小人物跳哪支舞（mix＝輪流）
    },
    meta: { created: todayStr(), lastCheck: '', lastReport: ymAdd(curYm(), -1), onboarded: false, lastCat: { expense: 'food', income: 'salary' }, lastAcct: { expense: 'cash', income: 'cash' }, hideInstall: false, lastNudge: '', catsV: 2 },
  };
}
function migrate(s) {
  const d = defaultState();
  s.settings = { ...d.settings, ...(s.settings || {}) };
  if (!FONTS.some(f => f.id === s.settings.font)) s.settings.font = 'yozai';
  s.settings.monthStart = Math.min(28, Math.max(1, Math.round(+s.settings.monthStart) || 1));
  const catsV = (s.meta && s.meta.catsV) || 1;
  s.meta = { ...d.meta, ...(s.meta || {}) };
  s.meta.lastCat = { ...d.meta.lastCat, ...(s.meta.lastCat || {}) };
  s.meta.lastAcct = { ...d.meta.lastAcct, ...(s.meta.lastAcct || {}) };
  s.cats = s.cats && s.cats.expense && s.cats.income ? s.cats : d.cats;
  if (catsV < 2) { // v1.3 新增的預設分類（貸款、孝親費、寵物、訂閱），放在「其他」前面；刪掉的就不會再跑回來
    const ex = s.cats.expense;
    for (const id of ['loan', 'family', 'pet', 'sub']) {
      const c = DEFAULT_CATS.expense.find(x => x.id === id);
      if (ex.some(x => x.id === id || x.name === c.name)) continue;
      const oi = ex.findIndex(x => x.id === 'other');
      oi >= 0 ? ex.splice(oi, 0, { ...c }) : ex.push({ ...c });
    }
    s.meta.catsV = 2;
  }
  for (const k of ['records', 'transfers', 'fixed', 'notices']) if (!Array.isArray(s[k])) s[k] = [];
  if (!s.budgets || typeof s.budgets !== 'object') s.budgets = {};
  return s;
}
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return migrate(JSON.parse(raw)); } catch (e) { console.warn(e); }
  return defaultState();
}
let S = load();
MSD = S.settings.monthStart;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('⚠️ 儲存失敗，手機空間可能不足'); }
}

const ui = { tab: 'home', month: curYm(), selDay: todayStr(), calMode: 'cal', statsType: 'expense' };

/* ---------------- 分類 ---------------- */
const fallbackId = type => type === 'expense' ? 'other' : 'other_in';
function cat(type, id) {
  const list = S.cats[type] || [];
  return list.find(c => c.id === id) || list.find(c => c.id === fallbackId(type)) || { id, name: '其他', emoji: '🍀', color: '#C9C2C6' };
}
const ico = c => `<span class="cat-ico" style="background:${c.color}45">${c.emoji}</span>`;

/* ---------------- 計算 ---------------- */
const recsOf = ym => { const a = pStart(ym), b = pEnd(ym); return S.records.filter(r => r.date >= a && r.date <= b); };
function budgetFor(ym) {
  const keys = Object.keys(S.budgets).filter(k => k <= ym).sort();
  return keys.length ? S.budgets[keys[keys.length - 1]] : {};
}
function setBudget(ym, catId, val) {
  if (!S.budgets[ym]) S.budgets[ym] = { ...budgetFor(ym) };
  if (val > 0) S.budgets[ym][catId] = val; else delete S.budgets[ym][catId];
}
function isPaid(f, ym) { const p = f.paid && f.paid[ym]; return !!p && p !== 'skip' && S.records.some(r => r.id === p); }
function fixedIn(ym, type) {
  return S.fixed.filter(f => (!type || f.type === type) && periodOf(f.created) <= ym &&
    (f.active || (f.endYm && (ym < f.endYm || (ym === f.endYm && isPaid(f, ym))))));
}
// 這一期裡的繳費日：日期比開始日小的，落在隔月（例如 11 號開始，5 號繳房租 → 隔月 5 號）
function dueDate(f, ym) {
  if (f.day === -1) return `${ym}-${pad(dim(ym))}`;
  const m = f.day >= MSD ? ym : ymAdd(ym, 1);
  return `${m}-${pad(Math.min(f.day, dim(m)))}`;
}
const dayText = d => d === -1 ? '月底' : `${d}號`;

function monthStats(ym) {
  const recs = recsOf(ym);
  const exp = recs.filter(r => r.type === 'expense'), inc = recs.filter(r => r.type === 'income');
  const expense = sum(exp), income = sum(inc);
  const fxE = fixedIn(ym, 'expense'), fxI = fixedIn(ym, 'income');
  const fixedExp = fxE.reduce((a, f) => a + f.amount, 0), fixedInc = fxI.reduce((a, f) => a + f.amount, 0);
  const budget = budgetFor(ym);
  const budgetTotal = Object.entries(budget).filter(([k]) => S.cats.expense.some(c => c.id === k)).reduce((a, [, v]) => a + (+v || 0), 0);
  const plannedExp = fixedExp + budgetTotal;
  const plannedInc = income; // 預計另外算帳：本月收入（照實際記到的收入）− 預計支出（自己加的項目＋固定支出）＝ 預計結餘
  const varExp = sum(exp.filter(r => !r.fixedId));
  return { ym, recs, exp, inc, expense, income, balance: income - expense, fxE, fxI, fixedExp, fixedInc, budget, budgetTotal, plannedExp, plannedInc, plannedBal: plannedInc - plannedExp, varExp };
}
function catPlan(st, catId) { return (+st.budget[catId] || 0) + st.fxE.filter(f => f.catId === catId).reduce((a, f) => a + f.amount, 0); }
function catActual(st, catId) { return sum(st.exp.filter(r => r.catId === catId)); }
function byCat(list, type) {
  const m = {};
  for (const r of list) m[r.catId] = (m[r.catId] || 0) + r.amount;
  return Object.entries(m).map(([id, v]) => ({ c: cat(type, id), v })).sort((a, b) => b.v - a.v);
}
/* ---------------- 錢包（現金／LINE錢包） ---------------- */
const WALLETS = { cash: { name: '現金', emoji: '💵' }, line: { name: 'LINE錢包', emoji: '💚' } };
const otherW = w => w === 'cash' ? 'line' : 'cash';
const acctOf = r => r.acct === 'line' ? 'line' : 'cash'; // 以前沒選付款方式的紀錄都算現金
const trsOf = ym => { const a = pStart(ym), b = pEnd(ym); return S.transfers.filter(t => t.date >= a && t.date <= b); };
// 錢包餘額是一直累計的，不會每個月歸零：收入＋匯進來−匯出去−付款。兩個錢包加起來＝累計存下
function walletStats(w, skipId) {
  const rs = S.records.filter(r => r.id !== skipId && acctOf(r) === w), ts = S.transfers.filter(t => t.id !== skipId);
  const inc = sum(rs.filter(r => r.type === 'income')), exp = sum(rs.filter(r => r.type === 'expense'));
  const tin = sum(ts.filter(t => t.from !== w)), tout = sum(ts.filter(t => t.from === w));
  return { inc, exp, tin, tout, bal: inc + tin - tout - exp };
}
function daysLeftInMonth(ym) { return ym === curYm() ? daysBetween(todayStr(), pEnd(ym)) + 1 : 0; }
function daysElapsed(ym) { const c = curYm(); return ym === c ? daysBetween(pStart(ym), todayStr()) + 1 : (ym < c ? pDays(ym) : 0); }

/* ---------------- 吉祥物：Q 版全身小人物（照使用者的頭像：貓耳、灰黑頭髮、紅緞帶＋兩顆金鈴鐺；45×52 點陣） ---------------- */
// 每個部位是 [x, y, '一列一列的點陣（/ 分隔）']，一個字母一種顏色，. 是透明
const PXC = {c:'#2A1E24',o:'#8E4B3B',e:'#4E5B5C',f:'#363C46',g:'#67757B',L:'#93A2A7',d:'#F9C6A8',h:'#EFA88C',K:'#FF9DA6',l:'#FBF5F4',k:'#F4889A',r:'#E2647A',m:'#2B2A3A',W:'#FFFFFF',M:'#A2493F',I:'#56688A',R:'#EC5A66',1:'#4DB2FF',2:'#A8DDFF',3:'#2E86D6',n:'#E0262E',q:'#8A1F25',y:'#F3B53F',B:'#FFF1A6',u:'#C77A2A',C:'#7A4418',P:'#3E4A7C',p:'#2C3461',S:'#FF6F82',s:'#D84A60',Z:'#E3A9BE',T:'#7FD3FF',O:'#FFD23F',Q:'#FF6F9C',U:'#9C7BFF'};
const PXP = {
  shadow: [12,49,'.ZZZZZZZZZZZZZZZZZZZ./ZZZZZZZZZZZZZZZZZZZZZ/....ZZZZZZZZZZZZZ....'],
  legL: [14,42,'..ccccc/..cPPpc/..cPPpc/..cPPpc/..cSSpc/.cSSSSc/csssssc/.cccccc'],
  legR: [24,42,'ccccc../cpPPc../cpPPc../cpPPc../cpSSc../cSSSSc./csssssc/cccccc.'],
  head: [6,2,'c...............................c/ccc...........................ccc/.clc.................c.......clc./.cllcc..............cc.....ccllc./.cllllcc....ccccccccec...ccllllc./.clkllllccccegeeeeeeeecccllllklc./.clkkklcggLLgggggggeeeeeeclkkklc./.cllkkkgLLgggggggggggeeeeekkkllc./.cllkkkkggeeeeeeegggggeeekkkkllc./..clrrrgeeeeeeeeeeeggggeeerrrlc../..ccrrgeeeeeeeeeeeeegggeeeerrcc../..ceggeeeeeeeeeeeeeeeggeeeeeeec../..ceeeeeeeeeeeeeefeeeeeeeeeeeec../..ceeeeeeefeeefeefeeefeeeeeeeec../..ceeeeeeefeeefeefeeefeeeeeeeec../..ceeeeeeefeeefefhfeefeeeeeeeec../..ceeeeeeeffefhffdfefhfeeeeeeec../..cffffeefhhffdhhdhffdhfeeffffc../..cffffeefddfhdddddfhddfeeffffc../..cffffefhddhddddddhdddhfeffffc../...cffffhdddddddddddddddhffffc.../..cfffffdddddddddddddddddfffffc../.cfffffhdddddddddddddddddhfffffc./.ccccffdddddddddddddddddddffccfc./cc...ohdddddddddddddddddddho..ccc/......odKKdddddddddddddKKho....../.......oddddddddddddddddho......./.......oddddddddddddddddho......./........ooddddddddddddhoo......../..........ooddddddddhoo........../............ooooooooo............'],
  body: [12,32,'....ccccccccccccc..../...c22cc22222cc22c.../..c211cnnc1cnnc112c../.c2111cnnnqnnnc1112c./.c1111cnnc1cnnc1113c./.c1111cc11111cc1113c./.c1111111n1n1111113c./.c1111111q1q1111113c./c2111111n111n1111112c/c1111111q111q1111113c/c3333333333333333333c/ccccccccccccccccccccc'],
  bell: [18,37,'.CCC.CCC./CByyCByyC/CyyuCyyuC/.CuC.CuC.'],
  legLs: [10,42,'......cccc/.....cPPpc/....cPPpc./...cPPPpc./.ccSSpcc../csSSsc..../ccsscc..../..cc......'],
  legRs: [25,42,'cccc....../cpPPc...../.cpPPc..../.cpPPPc.../..ccpSScc./....csSSsc/....ccsscc/......cc..'],
  armLd: [8,33,'.....c./...ccc./..c13c./..c113c/..c13c./..c13c./.c113c./.c22c../.oddc../odddo../odddo../.ooo...'],
  armRd: [30,33,'.c...../.ccc.../.c31c../c311c../.c31c../.c31c../.c311c./..c22c./..cddo./..odddo/..odddo/...ooo.'],
  armLu: [4,23,'.oo......../oddo......./oddo......./odddc....../.od2c....../.c213c...../.c1113c..../..c1113c.../...c1113c../....c1113c./....c11113c/.....c113c./......c3c../.......c...'],
  armRu: [30,23,'........oo./.......oddo/.......oddo/......cdddo/......c2do./.....c312c./....c3111c./...c3111c../..c3111c.../.c3111c..../c31111c..../.c311c...../..c3c....../...c.......'],
  armRu2: [30,21,'.....ooo./....odddo/....odddo/.....oddo/....c2do./....c32c./...c311c./...c31c../..c311c../..c311c../.c311c.../.c311c.../c311c..../.c31c..../..cc...../...c.....'],
  armLw: [6,21,'.ooo...../odddo..../odddo..../oddo...../.od2c..../.c23c..../.c113c.../..c13c.../..c113c../..c113c../...c113c./...c113c./....c113c/....c13c./.....cc../.....c...'],
  armLout: [3,33,'.ooccccccccc/oddd2111113c/oddd2111113c/oooocccccccc'],
  armLfling: [1,34,'............c/..........ccc/........cc3c./.......c113c./.....cc13cc../...cc113c..../..od213c...../.odddcc....../odddo......../.ooo.........'],
  armLhip: [8,34,'..cccc./..c13c./.c113c./c113c../c13c.../c13c.../.c13c../..c2doo/...cddo/....odo/.....o.'],
  armLcheek: [7,27,'....o../...odoo/...oddo/...oddo/...c2c./..c13c./..c13c./..c113c/.c1113c/.c1113c/c1113c./ccc3c../...c...'],
  armLpalm: [6,28,'oooo..../oddo..../oddo..../.odo..../.c2c..../.c3c..../.c13cccc/c111113c/c111113c/c11113c./ccc3cc../...c....'],
  armLheart: [10,34,'.ccc......../.c13c......./c1113cc...../c111113ccooo/cc3cccc12ddo/..c....ccooo'],
  armRout: [30,33,'cccccccccoo./c3111112dddo/c3111112dddo/ccccccccoooo'],
  armRfling: [31,34,'c............/ccc........../.c3cc......../.c311c......./..cc31cc...../....c311cc.../.....c312do../......ccdddo./........odddo/.........ooo.'],
  armRhip: [30,34,'.cccc../.c31c../.c311c./..c311c/...c31c/...c31c/..c31c./ood2c../oddc.../odo..../.o.....'],
  armRcheek: [31,27,'..o..../oodo.../oddo.../oddo.../.c2c.../.c31c../.c31c../c311c../c3111c./c3111c./.c3111c/..c3ccc/...c...'],
  armRpalm: [31,28,'....oooo/....oddo/....oddo/....odo./....c2c./....c3c./cccc31c./c311111c/c311111c/.c31111c/..cc3ccc/....c...'],
  armRheart: [23,34,'........ccc./.......c31c./.....cc3111c/ooocc311111c/odd21cccc3cc/ooocc....c..']
};
const PXE = {ok:[[15,22,'mmm/mWm/mmm/mIm'],[27,22,'mmm/mWm/mmm/mIm']],blink:[[15,24,'mmm'],[27,24,'mmm']],happy:[[15,23,'.m./m.m'],[27,23,'.m./m.m']],hello:[[15,22,'mmm/mWm/mmm/mIm'],[27,23,'.m./m.m']],wow:[[14,22,'.mm./mWmm/mmWm/.mm.'],[27,22,'.mm./mWmm/mmWm/.mm.']],worried:[[14,20,'...m/.mm./..../.mmm/.mWm/.mmm/.mIm'],[27,20,'m.../.mm./..../mmm./mWm./mmm./mIm.']],cry:[[15,23,'mm./..m/mm.'],[27,23,'.mm/m../.mm']],cool:[[15,23,'ccc/mIm'],[27,23,'ccc/mIm']]};
const PXM = {ok:[[20,28,'M...M/.MMM.']],happy:[[20,28,'MMMMM/MRRRM/.MMM.']],hello:[[20,28,'MMMMM/MRRRM/.MMM.']],wow:[[21,28,'.M./MRM/.M.']],worried:[[20,28,'.MMM./M...M']],cry:[[20,28,'.MMM./MRRRM/MMMMM']],dance:[[20,28,'MMMMM/MRRRM/.MMM.']],flat:[[21,29,'MMM']]};
const PXX = {tear:[[14,26,'T/T/T'],[30,26,'T/T/T']],sweat:[[34,15,'..c../.cTc./cTTWc/cTTTc/.ccc.']],stars:[[1,11,'..O../..O../OOWOO/..O../..O..'],[38,5,'..O../..O../OOWOO/..O../..O..'],[39,22,'.O./OWO/.O.']],heart:[[36,8,'.QQ.QQ./QQQQQQQ/QQQQQQQ/.QQQQQ./..QQQ../...Q...']],note:[[37,12,'...UUU/...UUU/...U../...U../.UUU../UUUU../.UU...'],[1,14,'...UUU/...UUU/...U../...U../.UUU../UUUU../.UU...']],speedR:[[39,24,'TTTTT./....../..TTTT/....../TTT.../....../.TTTT.']],speedL:[[0,24,'.TTTTT/....../TTTT../....../...TTT/....../.TTTT.']],sparkle:[[36,10,'.O./OWO/.O.'],[5,16,'.O./OWO/.O.']]};
const pxCache = {};
function pxG(list, cls, attrs = '') {
  const key = JSON.stringify(list);
  let inner = pxCache[key];
  if (inner === undefined) {
    const d = {};
    for (const [x0, y0, rows] of list) rows.split('/').forEach((r, j) => {
      for (let i = 0; i < r.length;) {
        const ch = r[i]; let n = 1;
        while (r[i + n] === ch) n++;
        if (ch !== '.') d[ch] = (d[ch] || '') + `M${x0 + i} ${y0 + j}h${n}v1h${-n}z`;
        i += n;
      }
    });
    inner = pxCache[key] = Object.entries(d).map(([c, path]) => `<path fill="${PXC[c]}"${c === 'Z' ? ' opacity=".6"' : ''} d="${path}"/>`).join('');
  }
  return `<g${cls ? ` class="${cls}"` : ''}${attrs}>${inner}</g>`;
}
function pig(mood = 'happy', size = 80) {
  const m = PXE[mood] && mood !== 'blink' ? mood : 'happy';
  const H = ' opacity="0"', up = { hello: [0, 1], happy: [1, 1], wow: [1, 1] }[m] || [0, 0];
  const fx = { cry: pxG(PXX.tear, 'px-tear'), worried: pxG(PXX.sweat, 'px-sweat'), wow: pxG(PXX.stars, 'px-stars'), happy: pxG(PXX.heart, 'px-heart') }[m] || '';
  // 靜態時（報告圖片、減少動態）就是第一格的樣子；CSS 動畫一格一格換手、換腳、眨眼、跳舞、搖鈴鐺
  return `<svg class="mascot px m-${m}" width="${size}" height="${Math.round(size * 52 / 45)}" viewBox="0 0 45 52" shape-rendering="crispEdges" aria-hidden="true">${pxG([PXP.shadow], 'px-shadow')}<g class="px-all">${pxG([PXP.legL], 'px-leg l')}${pxG([PXP.legR], 'px-leg r')}<g class="px-up">${pxG([PXP.body])}${pxG([PXP.bell], 'px-bell')}${pxG([PXP.head])}${pxG(PXE[m], 'px-eyes')}${pxG(PXE.blink, 'px-blink', H)}${pxG(PXM[m], 'px-mouth')}${pxG([...PXE.happy, ...PXM.dance], 'px-dface', H)}${pxG([PXP.armLd], 'px-arm l d', up[0] ? H : '')}${pxG([PXP.armLu], 'px-arm l u', up[0] ? '' : H)}${pxG([PXP.armRd], 'px-arm r d', up[1] ? H : '')}${pxG([PXP.armRu], 'px-arm r u', up[1] ? '' : H)}${m === 'hello' ? pxG([PXP.armRu2], 'px-arm r u2', H) : ''}${m === 'cry' || m === 'worried' ? fx : ''}</g>${m === 'wow' || m === 'happy' ? fx : ''}${pxG(PXX.note, 'px-note', H)}</g></svg>`;
}
/* ---------------- 舞步：每支舞是一串畫格。之後有新的迷因舞，在 DANCES 加一段就好（App 會自動更新） ---------------- */
// 畫格欄位：a 左右手（d 放下、u 舉高、w 揮手、out 平舉、fling 往下甩、hip 插腰、cheek 捧臉、palm 肩膀旁手掌、heart 比心）
//          l 左右腳（s 站、side 伸出去；後面的數字＝抬高幾格）、x 整隻橫移、y 跳（負數往上）、b 身體位移、h 頭再偏
//          f 眼睛,嘴巴、fx 特效、g 殘影位置（閃現用）、t 這格停幾拍；mirror: true 會自動補上換邊的另一半
const DANCES = [
  { id: 'flash', name: '閃身步', icon: '⚡', ms: 130, loops: 2, mirror: true, msg: '⚡ 閃身步！下班開溜～', frames: [
    { a: ['hip', 'hip'], f: 'cool,flat', t: 2 },                                                       // 站好，一臉正經
    { a: ['hip', 'hip'], l: ['side', 's'], b: [1, 0], h: [1, 0], f: 'cool,flat' },                       // 一腳往旁邊伸、身體往後靠
    { a: ['fling', 'out'], l: ['s', 'side'], x: -4, g: 0, b: [-1, 0], h: [-1, 1], f: 'cool,flat', fx: 'speedR' }, // 咻！整個人閃過去
    { a: ['hip', 'hip'], x: -4, f: 'cool,flat', t: 2 },                                                // 站直，若無其事
    { a: ['hip', 'hip'], x: -4, l: ['s', 'side'], b: [-1, 0], h: [-1, 0], f: 'cool,flat' },
    { a: ['out', 'fling'], l: ['side', 's'], g: -4, b: [1, 0], h: [1, 1], f: 'cool,flat', fx: 'speedL' },  // 再閃回來
    { a: ['hip', 'hip'], f: 'cool,flat', t: 2 },
  ] },
  { id: 'kick', name: '浪子踢球', icon: '⚽', ms: 150, loops: 2, mirror: true, msg: '⚽ 浪子踢球！射門～', frames: [
    { a: ['hip', 'hip'], f: 'cool,flat', t: 2 },
    { a: ['out', 'd'], l: ['side3', 's'], b: [2, 0], h: [1, 0], f: 'wow,wow' },                         // 腳往旁邊踢、上半身往另一邊閃
    { a: ['out', 'd'], l: ['side2', 's'], b: [2, 1], h: [2, 0], f: 'cool,flat', t: 2 },
    { a: ['hip', 'hip'], f: 'cool,flat' },
  ] },
  { id: 'bear', name: '狗熊哆嗦毛', icon: '🐻', ms: 70, loops: 1, msg: '🐻 狗熊哆嗦毛～抖抖抖', frames: [
    ...Array.from({ length: 24 }, (_, i) => ({ a: ['d', 'd'], b: [i % 2 ? 1 : -1, 2], h: [i % 2, 0], f: i < 12 ? 'cool,flat' : 'wow,wow' })), // 蹲低全身抖
    { a: ['u', 'u'], y: -2, f: 'happy,dance', fx: 'sparkle', t: 6 },
  ] },
  { id: 'love', name: 'Love Options', icon: '💕', ms: 230, loops: 2, msg: '💕 Love Options～', frames: [
    { a: ['cheek', 'cheek'], b: [0, 1], h: [-1, 0], f: 'happy,happy' },                                // 捧臉頰、小蹲、歪頭
    { a: ['cheek', 'cheek'], y: -1, h: [1, 0], f: 'hello,happy' },                                      // 小跳、往另一邊歪、眨眼
    { a: ['palm', 'palm'], x: 1, l: ['s', 's1'], f: 'ok,dance', fx: 'sparkle' },                         // 手掌在肩膀旁打開、往旁邊踏
    { a: ['cheek', 'cheek'], x: 1, b: [0, 1], f: 'happy,happy' },
    { a: ['palm', 'palm'], x: -1, l: ['s1', 's'], f: 'ok,dance', fx: 'sparkle' },
    { a: ['cheek', 'cheek'], x: -1, b: [0, 1], h: [-1, 0], f: 'happy,happy' },
    { a: ['heart', 'heart'], y: -1, f: 'happy,dance', fx: 'heart', t: 2 },                              // 胸前比愛心
  ] },
  { id: 'cheer', name: '歡呼舞', icon: '🎉', ms: 165, loops: 2, msg: '🎉 歡呼舞！存到錢了～', frames: [
    { a: ['u', 'd'], b: [-1, 0], l: ['s', 's1'] }, { a: ['d', 'd'], b: [0, 1] }, { a: ['d', 'u'], b: [1, 0], l: ['s1', 's'] }, { a: ['d', 'd'], b: [0, 1] },
    { a: ['u', 'u'], y: -2, fx: 'note' }, { a: ['d', 'd'], b: [0, 1] }, { a: ['u', 'd'], b: [-1, 0] }, { a: ['d', 'u'], b: [1, 0] },
  ] },
];
const FX_FLIP = { speedR: 'speedL', speedL: 'speedR' };
function mirrorFrame(f) {
  return { ...f, a: [...f.a].reverse(), l: f.l && [...f.l].reverse(), x: -(f.x || 0), g: f.g == null ? f.g : -f.g,
    b: f.b && [-f.b[0], f.b[1]], h: f.h && [-f.h[0], f.h[1]], fx: f.fx && f.fx.split(' ').map(k => FX_FLIP[k] || k).join(' ') };
}
function danceFrames(d) { return d.mirror ? [...d.frames, ...d.frames.map(mirrorFrame)] : d.frames; }
function poseSVG(fr) {
  const [eye, mouth] = (fr.f || 'happy,dance').split(','), x = fr.x || 0, y = fr.y || 0, [bx, by] = fr.b || [0, 0], [hx, hy] = fr.h || [0, 0], L = fr.l || ['s', 's'];
  const arm = (s, k) => PXP[k === 'w' ? (s === 'L' ? 'armLw' : 'armRu2') : 'arm' + s + k] || PXP['arm' + s + 'd'];
  const leg = (s, k) => { const m = /^(s|side)(\d*)$/.exec(k) || ['', 's', '']; return `<g transform="translate(0 ${-(+m[2] || 0)})">${pxG([PXP['leg' + s + (m[1] === 'side' ? 's' : '')]])}</g>`; };
  const fig = `${leg('L', L[0])}${leg('R', L[1])}<g transform="translate(${bx} ${by})">${pxG([PXP.body])}${pxG([PXP.bell])}<g transform="translate(${hx} ${hy})">${pxG([PXP.head])}${pxG(PXE[eye] || PXE.happy)}${pxG(PXM[mouth] || PXM.dance)}</g>${pxG([arm('L', fr.a[0])])}${pxG([arm('R', fr.a[1])])}</g>`;
  return `<g transform="translate(${x} 0)"${y ? ' opacity=".45"' : ''}>${pxG([PXP.shadow])}</g>${fr.g == null ? '' : `<g transform="translate(${fr.g} ${y})" opacity=".3">${fig}</g>`}<g transform="translate(${x} ${y})">${fig}${(fr.fx || '').split(' ').filter(Boolean).map(k => pxG(PXX[k] || [])).join('')}</g>`;
}
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function stopDance(svg) { if (!svg || !svg.__orig) return; clearTimeout(svg.__dt); svg.innerHTML = svg.__orig; svg.__orig = null; svg.classList.remove('jsdance'); }
function playDance(svg, id) {
  const d = DANCES.find(x => x.id === id) || DANCES[0];
  if (!svg) return d;
  if (svg.__orig) clearTimeout(svg.__dt); else svg.__orig = svg.innerHTML;
  svg.classList.add('jsdance');
  const fr = danceFrames(d), still = reduceMotion(), n = still ? 1 : fr.length * d.loops; let i = 0;
  const step = () => {
    if (i >= n) { stopDance(svg); return; }
    const f = fr[i % fr.length]; svg.innerHTML = poseSVG(f); i++;
    svg.__dt = setTimeout(step, still ? 1500 : d.ms * (f.t || 1));
  };
  step();
  return d;
}
let danceN = 0;
function pickDance() {
  const pick = S.settings.dance || 'mix';
  return pick !== 'mix' && DANCES.some(d => d.id === pick) ? pick : DANCES[danceN++ % DANCES.length].id;
}

const MSGS = {
  hello: ['嗨～一起來記帳吧！🐱', '按下面的 ＋ 記第一筆吧～'],
  happy: ['今天也是存錢小天才 ✨', '錢錢乖乖待在撲滿裡～', '照這樣下去月底可以吃大餐！', '好棒棒，花得很聰明 💕'],
  ok: ['花得剛剛好，繼續保持 💪', '要記得留點錢給月底的自己唷', '不錯不錯，穩穩的～'],
  worried: ['預算快用完了…省一點點好嗎 🥺', '錢包開始緊張了！', '這幾天先少喝一杯飲料？'],
  cry: ['嗚嗚超支了…下個月一起加油 😭', '撲滿瘦了一圈 QQ', '沒關係，有記帳就是很棒的開始！'],
  wow: ['存到錢了！你是最棒的 🎉'],
};
function moodOf(st) {
  if (!S.records.length) return 'hello';
  if (st.plannedExp <= 0) return st.balance >= 0 ? 'happy' : 'worried';
  const p = st.expense / st.plannedExp;
  return p < .6 ? 'happy' : p < .85 ? 'ok' : p <= 1 ? 'worried' : 'cry';
}
function pickMsg(mood) { const a = MSGS[mood] || MSGS.happy; return a[new Date().getDate() % a.length]; }
function pigTap(el) {
  const m = $('.mascot', el); if (!m) return;
  const d = playDance(m, pickDance());
  const b = $('.hero .bubble'); if (b) b.textContent = d.msg;
  for (let i = 0; i < 3; i++) {
    const h = document.createElement('span'); h.className = 'pig-heart'; h.textContent = ['🎵', d.icon, '🎶'][i];
    h.style.left = (30 + i * 16) + 'px'; h.style.top = '10px'; h.style.setProperty('--dx', (i - 1) * 18 + 'px');
    h.style.animationDelay = i * 90 + 'ms';
    el.appendChild(h); setTimeout(() => h.remove(), 1300);
  }
  if (navigator.vibrate) navigator.vibrate(12);
}

/* ---------------- 固定收支 ---------------- */
function fixedStatus(f, ym) {
  const p = f.paid && f.paid[ym];
  if (p && p !== 'skip' && S.records.some(r => r.id === p)) return { st: 'paid', rid: p };
  if (p) return { st: 'skip' };
  const due = dueDate(f, ym), t = todayStr();
  if (ym > curYm()) return { st: 'future', due };
  if (due < f.created) return { st: 'before', due };
  const left = daysBetween(t, due);
  if (left < 0) return { st: 'overdue', due, left };
  return { st: left <= S.settings.leadDays ? 'soon' : 'upcoming', due, left };
}
function addRecordRaw(o) {
  const r = { id: uid(), type: o.type, amount: Math.round(o.amount), catId: o.catId, date: o.date, note: o.note || '', acct: o.acct === 'line' ? 'line' : 'cash', createdAt: Date.now() };
  if (o.fixedId) r.fixedId = o.fixedId;
  S.records.push(r);
  return r;
}
// 固定收支只是「預計」：不會自動記帳。按「繳了／入帳」會打開記一筆，先帶入預計金額，實際多少就改多少。
function payFixed(id, ym) {
  const f = S.fixed.find(x => x.id === id); if (!f) return;
  openEntry({ fixedId: f.id, ym });
}

/* ---------------- 通知 ---------------- */
function pushNotice(icon, title, body, sys = true, key = '', go = '') {
  if (key && S.notices.some(n => n.key === key)) return false;
  S.notices.unshift({ id: uid(), icon, title, body, time: Date.now(), read: false, key, go });
  S.notices = S.notices.slice(0, 60);
  save();
  if (sys) sysNotify(title, body, key);
  return true;
}
async function sysNotify(title, body, tag) {
  if (!S.settings.sysNotify || !('Notification' in window) || Notification.permission !== 'granted') return;
  const opt = { body, tag: tag || uid(), icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' };
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) { await reg.showNotification(title, opt); return; }
  } catch (e) { /* fallthrough */ }
  try { new Notification(title, opt); } catch (e) { /* ignore */ }
}
function budgetCheck(before, after, catId, ym) {
  if (!S.settings.budgetRemind || ym !== curYm()) return;
  const ths = [S.settings.alertPct, 100];
  const hit = (b, a, plan) => { let h = 0; if (plan > 0) for (const x of ths) if (b < plan * x / 100 && a >= plan * x / 100) h = x; return h; };
  // catId 為 null（例如繳固定支出）時只看整月，不跳分類提醒
  const c = cat('expense', catId);
  const planC = catId ? catPlan(after, catId) : 0, bC = catId ? catActual(before, catId) : 0, aC = catId ? catActual(after, catId) : 0;
  const hc = hit(bC, aC, planC), ht = hit(before.expense, after.expense, after.plannedExp);
  const alerts = [];
  if (hc === 100) alerts.push({ mood: 'cry', icon: c.emoji, title: `「${c.name}」超出預算了！`, body: `預計 ${money(planC)}，已經花了 ${money(aC)}，超支 ${money(aC - planC)} 🥺`, key: `bud:${ym}:${catId}:100` });
  else if (hc) alerts.push({ mood: 'worried', icon: c.emoji, title: `「${c.name}」預算用了 ${Math.round(aC / planC * 100)}%`, body: `預計 ${money(planC)}，還剩 ${money(planC - aC)} 可以花喔`, key: `bud:${ym}:${catId}:${hc}` });
  if (ht === 100) alerts.push({ mood: 'cry', icon: '🚨', title: '這個月的實際支出超過預計了！', body: `預計 ${money(after.plannedExp)}，已花 ${money(after.expense)}，超出 ${money(after.expense - after.plannedExp)}`, key: `tot:${ym}:100` });
  else if (ht) alerts.push({ mood: 'worried', icon: '⚠️', title: `本月預計支出已用 ${Math.round(after.expense / after.plannedExp * 100)}%`, body: `還剩 ${money(after.plannedExp - after.expense)}，月底前要省著點花喔`, key: `tot:${ym}:${ht}` });
  const fresh = alerts.filter(a => pushNotice(a.icon, a.title, a.body, true, a.key, 'plan'));
  if (fresh.length) {
    const a = fresh[fresh.length - 1];
    setTimeout(() => openModal(`${pig(a.mood, 100)}<h3 class="sticker">${wob(a.title)}</h3><p>${esc(a.body)}${fresh.length > 1 ? `<br>${esc(fresh[0].title)}` : ''}</p><div class="btn-row"><button class="btn ghost" data-act="close">知道了 💪</button><button class="btn" data-act="tab" data-tab="plan">看預計</button></div>`), 450);
  } else {
    // 已經超過預計還繼續花：每記一筆都再提醒一次（小提示，不跳大視窗）
    const msgs = [];
    if (catId && planC > 0 && aC > planC && aC > bC) msgs.push(`${c.emoji} ${esc(c.name)}已超出預計 ${money(aC - planC)}`);
    if (after.plannedExp > 0 && after.expense > after.plannedExp && after.expense > before.expense) msgs.push(`🚨 這個月已超出預計 ${money(after.expense - after.plannedExp)}`);
    if (msgs.length) setTimeout(() => toast(`⚠️ ${msgs.join('<br>')}`, 3200), 1300);
  }
}
function dailyCheck(force) {
  const t = todayStr(), cym = curYm();
  if (!force && S.meta.lastCheck === t) return;
  if (S.settings.billRemind) {
    for (const f of S.fixed.filter(x => x.type === 'expense' && x.active)) {
      const s = fixedStatus(f, cym);
      if (s.st === 'soon') pushNotice('📅', s.left === 0 ? `今天要繳「${f.name}」喔` : `「${f.name}」再 ${s.left} 天要繳`, `預計 ${money(f.amount)}・${dayLabel(s.due)}，繳完記得記下實際金額`, true, `bill:${f.id}:${t}`, 'home');
      else if (s.st === 'overdue') pushNotice('⏰', `「${f.name}」還沒記帳喔`, `繳費日是 ${dayLabel(s.due)}，繳了記得在首頁按「繳了」記下實際金額`, true, `billod:${f.id}:${cym}`, 'home');
    }
  }
  if (S.settings.monthReport) {
    if (t === pEnd(cym)) pushNotice('🗓️', '今天是這個月的最後一天囉！', `${pRange(cym)} 花了多少、存了多少，來看看吧～`, true, `monthend:${cym}`, 'stats');
    const prev = ymAdd(cym, -1);
    if (S.meta.lastReport < prev && recsOf(prev).length) {
      S.meta.lastReport = prev;
      pushNotice('🎉', `${ymLabel(prev)}成績單出爐！`, '點我看看上個月的收支結算', true, `report:${prev}`, `report:${prev}`);
      setTimeout(() => showReport(prev), 700);
    }
  }
  S.meta.lastCheck = t;
  save();
}
function reminderTick() {
  const now = new Date(), t = todayStr();
  const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  if (S.meta.lastCheck !== t) { dailyCheck(); render(); }
  if (S.settings.dailyRemind && hm >= S.settings.remindTime && S.meta.lastNudge !== t && !S.records.some(r => r.date === t)) {
    S.meta.lastNudge = t;
    pushNotice('✏️', '今天記帳了嗎？', '花了什麼都記下來，我幫你顧荷包 🐱', true, `daily:${t}`, 'add');
    if (ui.tab === 'home') render();
  }
}
const unreadCount = () => S.notices.filter(n => !n.read).length;

/* ---------------- 行事曆提醒 (.ics) ---------------- */
const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
function icsFold(line) {
  const enc = new TextEncoder(); const out = []; let cur = '', bytes = 0;
  for (const ch of line) { const b = enc.encode(ch).length; if (bytes + b > 73) { out.push(cur); cur = ' ' + ch; bytes = 1 + b; } else { cur += ch; bytes += b; } }
  out.push(cur); return out.join('\r\n');
}
const icsDT = (ds, hm) => ds.replace(/-/g, '') + 'T' + hm.replace(':', '') + '00';
function appUrl() { return location.protocol.startsWith('http') ? location.origin + location.pathname : ''; }
function buildICS(events) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BabyLedger//ZH-TW', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:欸！你很記帳ㄟ！提醒'];
  for (const e of events) {
    L.push('BEGIN:VEVENT', `UID:${e.uid}@baby-ledger`, `DTSTAMP:${stamp}`, `DTSTART:${icsDT(e.date, e.time)}`, 'DURATION:PT15M',
      `RRULE:${e.rrule}`, `SUMMARY:${icsEsc(e.title)}`, `DESCRIPTION:${icsEsc(e.desc)}`);
    if (appUrl()) L.push(`URL:${appUrl()}`);
    for (const tr of e.alarms) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(e.title)}`, `TRIGGER:${tr}`, 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(icsFold).join('\r\n') + '\r\n';
}
function billEvent(f) {
  const cym = curYm(); let due = dueDate(f, cym);
  if (due < todayStr()) due = dueDate(f, ymAdd(cym, 1));
  const lead = +S.settings.leadDays;
  return {
    uid: `bill-${f.id}`, date: due, time: '10:00', rrule: f.day === -1 ? 'FREQ=MONTHLY;BYMONTHDAY=-1' : `FREQ=MONTHLY;BYMONTHDAY=${f.day}`,
    title: `💸 繳費提醒：${f.name} ${money(f.amount)}`, desc: `每月${dayText(f.day)}要繳「${f.name}」${money(f.amount)}，繳完記得打開「欸！你很記帳ㄟ！」記一下喔！`,
    alarms: lead > 0 ? [`-P${lead}D`, 'PT0S'] : ['PT0S'],
  };
}
function calendarEvents(kind, id) {
  const cym = curYm();
  if (kind === 'daily') return [{ uid: 'daily-reminder', date: todayStr(), time: S.settings.remindTime, rrule: 'FREQ=DAILY', title: '🐱 欸！記帳時間到囉！', desc: '今天花了什麼呢？打開「欸！你很記帳ㄟ！」記一下吧～', alarms: ['PT0S'] }];
  if (kind === 'report') return [{ uid: 'month-report', date: pEnd(cym), time: '20:00', rrule: `FREQ=MONTHLY;BYMONTHDAY=${MSD === 1 ? -1 : MSD - 1}`, title: '🎉 這個月結算時間！', desc: '這個月存了多少錢呢？打開「欸！你很記帳ㄟ！」看看成績單吧！', alarms: ['PT0S'] }];
  if (kind === 'bill') { const f = S.fixed.find(x => x.id === id); return f ? [billEvent(f)] : []; }
  if (kind === 'bills') return S.fixed.filter(f => f.type === 'expense' && f.active).map(billEvent);
  return [];
}
function addToCalendar(kind, id) {
  const evs = calendarEvents(kind, id);
  if (!evs.length) { toast('還沒有固定支出可以加喔'); return; }
  const text = buildICS(evs);
  const name = { daily: '每日記帳提醒', report: '月底結算提醒', bill: '繳費提醒', bills: '固定支出繳費提醒' }[kind] + '.ics';
  if (isIOS()) {
    // iPhone：主畫面 App 裡不能直接開行事曆檔，所以開一個小頁面（Safari）讓你按「加入行事曆」
    const page = 'calendar.html#' + encodeURIComponent(text);
    const w = window.open(page, '_blank');
    if (!w) location.href = page;
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  setTimeout(() => openModal(`<div style="font-size:46px">📅</div><h3 class="sticker">${wob('加到行事曆')}</h3><p>已下載提醒檔（.ics），打開它就能加入行事曆 🔔</p>
    <button class="btn block" data-act="close">好的</button>`), 300);
}
/* ---------------- 圖層：sheet / modal / toast ---------------- */
const sheets = {};
function openSheet(name, renderFn, cls = '') {
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="sheet ${cls}"><div class="grab"></div><div class="sheet-body"></div></div>`;
  ov.addEventListener('click', e => { if (e.target === ov) closeLayer(ov); });
  $('.sheet-body', ov).innerHTML = renderFn();
  $('#layer').appendChild(ov);
  sheets[name] = { ov, renderFn };
  ov.dataset.name = name;
  document.body.style.overflow = 'hidden';
  addSwipeClose(ov);
  return ov;
}
function refreshSheet(name) {
  const s = sheets[name]; if (!s || !s.ov.isConnected) return;
  const sh = $('.sheet', s.ov), top = sh.scrollTop;
  $('.sheet-body', s.ov).innerHTML = s.renderFn();
  sh.scrollTop = top;
}
function openModal(html) {
  const ov = document.createElement('div');
  ov.className = 'overlay center';
  ov.innerHTML = `<div class="modal">${html}</div>`;
  ov.addEventListener('click', e => { if (e.target === ov) closeLayer(ov); });
  $('#layer').appendChild(ov);
  document.body.style.overflow = 'hidden';
  return ov;
}
function closeLayer(ov) {
  ov = ov || $('#layer').lastElementChild;
  if (!ov || ov.classList.contains('closing')) return;
  ov.classList.add('closing');
  if (ov.dataset.name) delete sheets[ov.dataset.name];
  setTimeout(() => { ov.remove(); if (!$('#layer').children.length) { document.body.style.overflow = ''; if (window.__swPending) setTimeout(applyUpdate, 300); } }, 190);
}
function addSwipeClose(ov) {
  const sh = $('.sheet', ov); let y0 = null, dy = 0;
  sh.addEventListener('touchstart', e => { if (sh.scrollTop <= 0 && e.target.closest('.grab, .sheet-h')) { y0 = e.touches[0].clientY; dy = 0; } }, { passive: true });
  sh.addEventListener('touchmove', e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = `translateY(${dy}px)`; }, { passive: true });
  sh.addEventListener('touchend', () => { if (y0 === null) return; sh.style.transform = ''; if (dy > 90) closeLayer(ov); y0 = null; });
}
function confirmBox(title, text, okText, onOk, danger) {
  const ov = openModal(`<div style="font-size:44px">${danger ? '🥺' : '🐱'}</div><h3 class="sticker">${wob(title)}</h3><p>${text}</p>
    <div class="btn-row"><button class="btn ghost" data-act="close">取消</button><button class="btn ${danger ? 'danger' : ''}" id="cb-ok">${okText}</button></div>`);
  $('#cb-ok', ov).addEventListener('click', () => { closeLayer(ov); onOk(); });
}
let toastTimer;
function toast(html, ms = 1900) {
  const t = $('#toast'); t.innerHTML = html; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
function burst() {
  const b = $('.tab-add').getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top;
  const em = ['💖', '✨', '🪙', '💗', '⭐'];
  for (let i = 0; i < 9; i++) {
    const s = document.createElement('span'); s.className = 'burst'; s.textContent = em[i % em.length];
    s.style.left = (x - 11) + 'px'; s.style.top = (y - 10) + 'px';
    s.style.setProperty('--dx', (Math.random() * 220 - 110) + 'px'); s.style.setProperty('--dy', (-80 - Math.random() * 170) + 'px'); s.style.setProperty('--r', (Math.random() * 120 - 60) + 'deg');
    document.body.appendChild(s); setTimeout(() => s.remove(), 1050);
  }
}

/* ---------------- 共用元件 ---------------- */
function monthSw() {
  const isCur = ui.month === curYm();
  return `<div class="month-sw"><button class="mbtn" data-act="mprev" aria-label="上個月">‹</button>
    <button class="mlabel thick" data-act="mnow">${ymLabel(ui.month)}${isCur ? '' : '<small>回本月</small>'}${MSD > 1 ? `<span class="mrange">${pRange(ui.month)}</span>` : ''}</button>
    <button class="mbtn" data-act="mnext" aria-label="下個月">›</button></div>`;
}
function recRow(r, showDate) {
  const c = cat(r.type, r.catId), e = r.type === 'expense';
  const sub = [showDate ? dayShort(r.date) : '', esc(r.note)].filter(Boolean).join('・');
  return `<div class="rec" data-act="rec" data-id="${r.id}">${ico(c)}<div class="mid"><div class="nm">${esc(c.name)}${r.fixedId ? '<span class="tag">固定</span>' : ''}${acctOf(r) === 'line' ? '<span class="tag g">LINE</span>' : ''}</div>${sub ? `<div class="nt">${sub}</div>` : ''}</div><div class="amt num ${e ? 'neg' : 'pos'}">${e ? '-' : '+'}$${fmt(r.amount)}</div></div>`;
}
// 匯款列：w 有給的話，從那個錢包的角度顯示 ＋／−
function trRow(t, showDate, w) {
  const a = WALLETS[t.from], b = WALLETS[otherW(t.from)], sign = !w ? '' : t.from === w ? '-' : '+';
  const sub = [showDate ? dayShort(t.date) : '', esc(t.note)].filter(Boolean).join('・');
  return `<div class="rec" data-act="tredit" data-id="${t.id}"><span class="cat-ico" style="background:var(--green-soft)">🔁</span><div class="mid"><div class="nm">${a.name} → ${b.name}</div>${sub ? `<div class="nt">${sub}</div>` : ''}</div><div class="amt num ${sign === '-' ? 'neg' : sign ? 'pos' : 'tr'}">${sign}$${fmt(t.amount)}</div></div>`;
}
const anyRow = (x, showDate, w) => x.type === 'transfer' ? trRow(x, showDate, w) : recRow(x, showDate);
const sortRecs = list => list.slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
function progCls(p) { return p > 1 ? 'over' : p >= S.settings.alertPct / 100 ? 'warn' : 'ok'; }
function header(title, extra = '') { return `<div class="hdr"><h1><span class="sticker">${wob(title)}</span></h1>${extra}</div>`; }
function bellGear() { const u = unreadCount(); return `<button class="icon-btn" data-act="bell" aria-label="通知">🔔${u ? `<span class="badge">${u > 9 ? '9+' : u}</span>` : ''}</button><button class="icon-btn" data-act="settings" aria-label="設定">⚙️</button>`; }

/* ---------------- 首頁 ---------------- */
function renderHome() {
  const ym = ui.month, st = monthStats(ym), isCur = ym === curYm(), t = todayStr();
  const mood = moodOf(st);
  const allInc = sum(S.records.filter(r => r.type === 'income')), allExp = sum(S.records.filter(r => r.type === 'expense'));
  let h = `<div class="hdr"><h1 class="app-name"><span class="sticker">${wob('欸！你很記帳ㄟ！')}</span><span class="heart">💗</span></h1>${bellGear()}</div>${monthSw()}`;

  h += `<div class="hero"><div class="hero-top"><div class="hero-l"><div class="lbl">${isCur ? '本月' : mLabel(ym)}結餘</div><div class="big num">${money(st.balance)}</div></div><div class="hero-r" data-act="pigtap" data-mood="${mood}" role="button" aria-label="摸摸我">${pig(mood, 86)}</div></div>
    <div class="bubble">${pickMsg(mood)}</div>
    <div class="row"><div class="pill">實際收入<b class="num">${money(st.income)}</b></div><div class="pill">實際支出<b class="num">${money(st.expense)}</b></div></div>
    ${allInc ? `<div class="savings">💰 累計存下 ${money(allInc - allExp)}</div>` : ''}</div>`;

  if (isCur && isIOS() && !isStandalone() && !S.meta.hideInstall)
    h += `<div class="banner pink"><span class="bi">📲</span><span class="grow">把我加到主畫面，用起來就像真的 App，也才能收到通知喔！</span><button data-act="install">教我</button></div>`;
  if (isCur && !S.records.some(r => r.date === t) && S.records.length && new Date().getHours() >= +S.settings.remindTime.slice(0, 2))
    h += `<div class="banner"><span class="bi">✏️</span><span class="grow">今天還沒記帳喔～花了什麼呢？</span><button data-act="add">記一筆</button></div>`;

  if (isCur) h += walletCardHTML();

  // 預計 vs 實際
  h += `<div class="card"><div class="card-t">🎯 <span class="grow thick">預計 vs 實際支出</span><button class="more" data-act="tab" data-tab="plan">看預計</button></div>`;
  if (st.plannedExp > 0) {
    const p = st.expense / st.plannedExp, left = st.plannedExp - st.expense;
    h += `<div class="prog ${progCls(p)}"><i style="width:${Math.min(100, p * 100).toFixed(1)}%"></i></div>
      <div class="plan-nums"><div>預計支出<b class="num">${money(st.plannedExp)}</b></div><div>實際支出<b class="num">${money(st.expense)}</b></div><div>${left >= 0 ? '剩餘預算' : '超出預算'}<b class="num ${left >= 0 ? '' : 'neg'}">${money(Math.abs(left))}</b></div></div>`;
    if (isCur) {
      const varLeft = st.budgetTotal - st.varExp, dl = daysLeftInMonth(ym);
      if (st.budgetTotal > 0 && varLeft > 0) h += `<div class="tip">🍀 照預計，接下來 ${dl} 天每天還能花 <b class="num">${money(varLeft / dl)}</b></div>`;
      else if (st.budgetTotal > 0) h += `<div class="tip over">🥺 這個月的變動花費已超出預計 ${money(-varLeft)}，先省一點點～</div>`;
    }
    h += `<div class="formula tight" style="margin-top:12px"><div class="fbox">💰 本月收入<b class="num">${money(st.income)}</b></div><span class="op">−</span><div class="fbox">🎯 預計支出<b class="num">${money(st.plannedExp)}</b></div><span class="op">=</span><div class="fbox res">✨ 預計結餘<b class="num">${money(st.plannedBal)}</b></div></div>
    <div class="small muted" style="margin-top:8px;line-height:1.5">💡 預計另外算帳：本月收入照你實際記的收入，預計支出是你在「🎯 預計」加的項目＋固定支出。</div>`;
  } else {
    h += `<div class="empty">${pig('hello', 64)}還沒設定預計支出喔～<br>設定好每個分類要花多少，我會幫你盯預算！</div><button class="btn block" data-act="tab" data-tab="plan" style="margin-top:8px">去設定預計 🎯</button>`;
  }
  h += `</div>`;

  // 今日 / 最近
  if (isCur) {
    const tr = sortRecs([...S.records, ...S.transfers].filter(r => r.date === t));
    const te = sum(tr.filter(r => r.type === 'expense'));
    h += `<div class="card"><div class="card-t">☀️ <span class="grow thick">今天 ${dayShort(t)}（${WD[new Date().getDay()]}）</span><span class="small muted">花了 <b class="neg num">${money(te)}</b></span></div>`;
    h += tr.length ? tr.map(r => anyRow(r)).join('') : `<div class="empty">今天還沒有紀錄～<br>按下面的 <b style="color:var(--pri-deep)">＋</b> 記第一筆吧！</div>`;
    h += `</div>`;
  } else {
    const rr = sortRecs([...st.recs, ...trsOf(ym)]).slice(0, 6);
    h += `<div class="card"><div class="card-t">🧾 <span class="grow thick">${mLabel(ym)}最近紀錄</span><button class="more" data-act="tab" data-tab="cal">看全部</button></div>`;
    h += rr.length ? rr.map(r => anyRow(r, true)).join('') : `<div class="empty">這個月沒有紀錄喔</div>`;
    h += `</div>`;
  }

  // 固定收支
  const fx = [...st.fxE, ...st.fxI].sort((a, b) => dueDate(a, ym).localeCompare(dueDate(b, ym)));
  const paidN = fx.filter(f => fixedStatus(f, ym).st === 'paid').length;
  h += `<div class="card"><div class="card-t">📌 <span class="grow thick">每月固定收支</span>${fx.length ? `<span class="small muted">已入帳 ${paidN}/${fx.length}</span>` : ''}</div>`;
  h += fx.length ? fx.map(f => fixedRow(f, ym)).join('') : `<div class="empty">像房租、電話費、訂閱、薪水<br>加進來，到期會提醒你，繳了再記實際金額 ✨</div><button class="add-line" data-act="fxnew" data-type="expense">＋ 新增固定支出</button>`;
  h += `</div>`;

  // 本月花費前三
  const top = byCat(st.exp, 'expense').slice(0, 3);
  if (top.length) {
    h += `<div class="card"><div class="card-t">🏆 <span class="grow thick">${isCur ? '本月' : mLabel(ym)}花費排行</span><button class="more" data-act="tab" data-tab="stats">更多統計</button></div>`;
    h += top.map((x, i) => `<div class="legend-row">${ico(x.c)}<div class="mid"><div class="top"><span>${['🥇', '🥈', '🥉'][i]} ${esc(x.c.name)}</span><b class="num">${money(x.v)}</b></div><div class="prog thin"><i style="width:${(x.v / top[0].v * 100).toFixed(1)}%;background:${x.c.color}"></i></div></div></div>`).join('');
    h += `</div>`;
  }
  return h;
}
function walletCardHTML() {
  const box = w => `<button class="wallet ${w}" data-act="wallet" data-w="${w}"><span>${WALLETS[w].emoji} ${WALLETS[w].name}</span><b class="num ${walletStats(w).bal < 0 ? 'neg' : ''}">${money(walletStats(w).bal)}</b><small>看怎麼算 ›</small></button>`;
  return `<div class="card"><div class="card-t">👛 <span class="grow thick">我的錢包</span><span class="small muted">現在剩多少</span></div>
    <div class="wallets">${box('cash')}${box('line')}</div>
    <button class="add-line" data-act="trnew">🔁 把現金匯到 LINE錢包</button></div>`;
}
// 點錢包：這個餘額是怎麼算出來的＋最近進出
let WV = 'cash';
function walletHTML() {
  const w = WV, o = WALLETS[otherW(w)], x = walletStats(w);
  const list = sortRecs([...S.records.filter(r => acctOf(r) === w), ...S.transfers]);
  const line = (t, v, sg) => `<div class="kv"><span>${t}</span><b class="num">${v ? sg : ''}${money(v)}</b></div>`;
  return `<div class="sheet-h"><h2 class="sticker">${wob(WALLETS[w].name)}</h2><button class="x-btn" data-act="close" aria-label="關閉">✕</button></div>
    <div class="card"><div class="w-big"><span>${WALLETS[w].emoji} 現在剩</span><b class="num ${x.bal < 0 ? 'neg' : ''}">${money(x.bal)}</b></div>
      ${line(`💰 收入存進${WALLETS[w].name}`, x.inc, '+')}${line(`🔁 從${o.name}匯進來`, x.tin, '+')}${line(`🔁 匯到${o.name}`, x.tout, '−')}${line(`💸 用${WALLETS[w].name}付款`, x.exp, '−')}
      <div class="pv-note">從開始記帳累計到現在，不會每個月歸零。${w === 'cash' ? '以前沒選付款方式的紀錄都算現金，點下面那筆就能改。' : ''}</div></div>
    <button class="btn block" data-act="trnew" data-from="${w}" style="margin-bottom:14px">🔁 匯到${o.name}</button>
    <div class="card"><div class="card-t">🧾 <span class="grow thick">最近進出</span></div>${list.length ? list.slice(0, 30).map(r => anyRow(r, true, w)).join('') : '<div class="empty">還沒有進出紀錄～</div>'}</div>`;
}
function fixedRow(f, ym) {
  const c = cat(f.type, f.catId), s = fixedStatus(f, ym), inc = f.type === 'income';
  let chip;
  switch (s.st) {
    case 'paid': chip = `<button class="chip paid" data-act="rec" data-id="${s.rid}">${inc ? '已入帳' : '已繳'} ✓</button>`; break;
    case 'skip': chip = `<button class="chip" data-act="fxpay" data-id="${f.id}" data-ym="${ym}">略過・補記</button>`; break;
    case 'future': chip = `<span class="chip">${dayShort(s.due)}</span>`; break;
    case 'before': chip = `<button class="chip" data-act="fxpay" data-id="${f.id}" data-ym="${ym}">補記</button>`; break;
    case 'overdue': chip = `<button class="chip act" data-act="fxpay" data-id="${f.id}" data-ym="${ym}">${inc ? '入帳了' : '繳了'} ✓</button>`; break;
    default: chip = `<button class="chip ${s.st === 'soon' ? 'soon' : ''}" data-act="fxpay" data-id="${f.id}" data-ym="${ym}">${s.left === 0 ? '今天' : s.left === 1 ? '明天' : s.left + '天後'}・${inc ? '入帳' : '繳了'}</button>`;
  }
  const rec = s.st === 'paid' ? S.records.find(r => r.id === s.rid) : null;
  const sub = `每月${dayText(f.day)}・預計 ${money(f.amount)}${s.st === 'overdue' ? '・<span class="neg">已過繳費日</span>' : ''}`;
  const shown = rec ? rec.amount : f.amount;
  return `<div class="fx">${ico(c)}<div class="mid" data-act="fxedit" data-id="${f.id}"><div class="nm">${esc(f.name)} ${rec ? `<b class="num ${inc ? 'pos' : ''}" style="font-size:14px">${inc ? '+' : ''}${money(shown)}</b>` : ''}</div><div class="sub">${sub}</div></div>${chip}</div>`;
}

/* ---------------- 明細 / 日曆 ---------------- */
function renderCal() {
  const ym = ui.month, st = monthStats(ym), t = todayStr();
  if (periodOf(ui.selDay) !== ym) ui.selDay = ym === curYm() ? t : pStart(ym);
  let h = header('收支明細', bellGear()) + monthSw();
  h += `<div class="strip"><div>收入<b class="num pos">${money(st.income)}</b></div><div>支出<b class="num neg">${money(st.expense)}</b></div><div>結餘<b class="num">${money(st.balance)}</b></div></div>`;
  h += `<div class="seg"><button class="${ui.calMode === 'cal' ? 'on' : ''}" data-act="calmode" data-mode="cal">📅 日曆</button><button class="${ui.calMode === 'list' ? 'on' : ''}" data-act="calmode" data-mode="list">📋 清單</button></div>`;
  if (ui.calMode === 'cal') {
    const n = pDays(ym), p0 = pStart(ym), first = parseD(p0).getDay();
    const dayExp = {}, dayInc = {}, dayVar = {};
    for (const r of st.recs) {
      const m = r.type === 'expense' ? dayExp : dayInc; m[r.date] = (m[r.date] || 0) + r.amount;
      if (r.type === 'expense' && !r.fixedId) dayVar[r.date] = (dayVar[r.date] || 0) + r.amount;
    }
    const max = Math.max(1, ...Object.values(dayVar));
    let g = WD.map((w, i) => `<div class="wd ${i === 0 ? 'sun' : ''}">${w}</div>`).join('');
    for (let i = 0; i < first; i++) g += `<div class="d blank"></div>`;
    for (let i = 0; i < n; i++) {
      const ds = addDays(p0, i), v = dayExp[ds] || 0, dd = +ds.slice(8);
      // 跨月的區間：第一天和每月 1 號標上月份，看得出換月了
      const d = i === 0 || dd === 1 ? `<span class="mo">${+ds.slice(5, 7)}月</span>${dd}` : dd;
      const lv = v ? Math.max(1, Math.min(3, Math.ceil((dayVar[ds] || 0) / max * 3))) : 0;
      const bg = ['', 'var(--pri-soft)', 'color-mix(in srgb, var(--pri) 30%, #fff)', 'color-mix(in srgb, var(--pri) 48%, #fff)'][lv];
      g += `<button class="d ${ds === t ? 'today' : ''} ${ds === ui.selDay ? 'sel' : ''} ${ds > t ? 'future' : ''}" data-act="day" data-date="${ds}" ${bg ? `style="background:${bg}"` : ''}>${d}${v ? `<span class="v">${compact(v)}</span>` : ''}${dayInc[ds] ? '<span class="inc"></span>' : ''}</button>`;
    }
    h += `<div class="card"><div class="calg">${g}</div></div>`;
    const dr = sortRecs([...st.recs, ...trsOf(ym)].filter(r => r.date === ui.selDay));
    const de = sum(dr.filter(r => r.type === 'expense')), di = sum(dr.filter(r => r.type === 'income'));
    h += `<div class="card"><div class="card-t">🗓️ <span class="grow thick">${dayLabel(ui.selDay)}</span><span class="small muted">支出 <b class="neg num">${money(de)}</b>${di ? `　收入 <b class="pos num">${money(di)}</b>` : ''}</span></div>`;
    h += dr.length ? dr.map(r => anyRow(r)).join('') : `<div class="empty">這天沒有紀錄～</div>`;
    h += `<button class="add-line" data-act="add" data-date="${ui.selDay}">＋ 記在這一天</button></div>`;
  } else {
    const all = sortRecs([...st.recs, ...trsOf(ym)]);
    if (!all.length) h += `<div class="card"><div class="empty">${pig('hello', 70)}這個月還沒有紀錄喔～</div></div>`;
    else {
      const days = [...new Set(all.map(r => r.date))];
      h += `<div class="card" style="padding-top:6px">` + days.map(d => {
        const rs = all.filter(r => r.date === d), e = sum(rs.filter(r => r.type === 'expense'));
        return `<div class="day-h"><b>${dayLabel(d)}</b><span>支出 ${money(e)}</span></div>` + rs.map(r => anyRow(r)).join('');
      }).join('') + `</div>`;
    }
  }
  return h;
}

/* ---------------- 統計 ---------------- */
function donut(items, total, size = 200) {
  const r = 72, c = 2 * Math.PI * r; let off = 0, segs = '';
  if (!total) segs = `<circle r="${r}" cx="100" cy="100" fill="none" stroke="var(--pri-softer)" stroke-width="30"/>`;
  else for (const it of items) {
    const len = it.v / total * c, gap = items.length > 1 ? Math.min(2.2, len / 2) : 0;
    segs += `<circle r="${r}" cx="100" cy="100" fill="none" stroke="${it.c.color}" stroke-width="30" stroke-dasharray="${(len - gap).toFixed(2)} ${(c - len + gap).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 100 100)"/>`;
    off += len;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 200 200" style="animation:pop .5s ease">${segs}</svg>`;
}
function dailyBars(ym, st) {
  const n = pDays(ym), p0 = pStart(ym), vals = Array(n).fill(0), t = todayStr();
  st.exp.filter(r => !r.fixedId).forEach(r => vals[daysBetween(p0, r.date)] += r.amount);
  const max = Math.max(...vals, 1), W = n * 12, H = 110;
  let s = '';
  vals.forEach((v, i) => {
    const x = i * 12 + 2.5, hgt = v ? Math.max(4, v / max * (H - 14)) : 3, ds = addDays(p0, i);
    s += `<rect x="${x}" y="${H - hgt}" width="7" height="${hgt}" rx="3.5" fill="${v ? (ds === t ? 'var(--pri-deep)' : 'var(--pri)') : 'var(--pri-soft)'}"><title>${dayShort(ds)} ${money(v)}</title></rect>`;
  });
  const de = daysElapsed(ym);
  if (de && st.varExp) {
    const avg = st.varExp / de, y = H - Math.min(1, avg / max) * (H - 14);
    s += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--orange)" stroke-width="1.5" stroke-dasharray="4 4"/><text x="${W}" y="${y - 4}" text-anchor="end" font-size="10" fill="var(--orange)">日均 ${fmt(avg)}</text>`;
  }
  [0, 5, 10, 15, 20, 25, n - 1].forEach(i => { const ds = addDays(p0, i), dd = +ds.slice(8); s += `<text x="${i * 12 + 6}" y="${H + 14}" text-anchor="middle" font-size="9.5" fill="var(--muted)">${i === 0 || ds.slice(0, 7) !== ym ? dayShort(ds) : dd}</text>`; });
  return `<svg class="chart" viewBox="0 -6 ${W} ${H + 22}">${s}</svg>`;
}
function trendChart(ym) {
  const months = Array.from({ length: 6 }, (_, i) => ymAdd(ym, i - 5)).map(m => ({ m, ...monthStats(m) }));
  const max = Math.max(1, ...months.map(x => Math.max(x.income, x.expense)));
  const W = 330, H = 130, gw = W / 6; let s = '';
  months.forEach((x, i) => {
    const cx = i * gw + gw / 2, hi = x.income / max * (H - 26), he = x.expense / max * (H - 26);
    s += `<rect x="${cx - 18}" y="${H - hi}" width="16" height="${Math.max(hi, 2)}" rx="5" fill="#7EDDB5"/>`;
    s += `<rect x="${cx + 2}" y="${H - he}" width="16" height="${Math.max(he, 2)}" rx="5" fill="var(--pri)"/>`;
    s += `<text x="${cx}" y="${H + 15}" text-anchor="middle" font-size="11" fill="${x.m === ym ? 'var(--pri-deep)' : 'var(--muted)'}">${mLabel(x.m)}</text>`;
    if (x.income || x.expense) s += `<text x="${cx}" y="${H - Math.max(hi, he) - 6}" text-anchor="middle" font-size="9.5" fill="${x.balance >= 0 ? 'var(--green)' : 'var(--red)'}">${x.balance >= 0 ? '+' : '-'}${compact(Math.abs(x.balance))}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H + 20}">${s}</svg><div class="small muted center" style="margin-top:6px"><span style="color:#3DBE8B">●</span> 收入　<span style="color:var(--pri)">●</span> 支出　數字＝當月結餘</div>`;
}
function renderStats() {
  const ym = ui.month, st = monthStats(ym), type = ui.statsType;
  const list = type === 'expense' ? st.exp : st.inc, total = sum(list), items = byCat(list, type);
  let h = header('統計分析', bellGear()) + monthSw();
  h += `<div class="seg"><button class="${type === 'expense' ? 'on' : ''}" data-act="stype" data-type="expense">支出</button><button class="${type === 'income' ? 'on' : ''}" data-act="stype" data-type="income">收入</button></div>`;
  h += `<div class="card"><div class="donut-wrap">${donut(items, total)}<div class="donut-center"><span class="t">${type === 'expense' ? '總支出' : '總收入'}</span><span class="v num">${money(total)}</span></div></div>`;
  h += items.length ? items.map(x => `<div class="legend-row">${ico(x.c)}<div class="mid"><div class="top"><span>${esc(x.c.name)}<span class="pct">${(x.v / total * 100).toFixed(1)}%</span></span><b class="num">${money(x.v)}</b></div><div class="prog thin"><i style="width:${(x.v / items[0].v * 100).toFixed(1)}%;background:${x.c.color}"></i></div></div></div>`).join('')
    : `<div class="empty">這個月還沒有${type === 'expense' ? '支出' : '收入'}紀錄喔</div>`;
  h += `</div>`;

  if (type === 'expense') {
    const ratio = x => x.plan ? x.act / x.plan : -1;
    const rows = S.cats.expense.map(c => ({ c, plan: catPlan(st, c.id), act: catActual(st, c.id) })).filter(x => x.plan || x.act).sort((a, b) => ratio(b) - ratio(a) || b.act - a.act);
    h += `<div class="card"><div class="card-t">🎯 <span class="grow thick">各分類 預計 vs 實際</span><button class="more" data-act="tab" data-tab="plan">調整</button></div>`;
    h += rows.length ? rows.map(x => {
      const p = x.plan ? x.act / x.plan : 0, d = x.plan - x.act;
      return `<div class="cmp-row"><div class="top">${ico(x.c)}<span class="grow">${esc(x.c.name)}</span><b class="num">${money(x.act)}</b></div>
        ${x.plan ? `<div class="prog thin ${progCls(p)}"><i style="width:${Math.min(100, p * 100).toFixed(1)}%"></i></div><div class="bot"><span>預計 ${money(x.plan)}・${Math.round(p * 100)}%</span><span class="${d < 0 ? 'neg' : ''}">${d >= 0 ? '還剩 ' + money(d) : '超支 ' + money(-d)}</span></div>` : `<div class="bot"><span>沒有設定預計支出</span></div>`}</div>`;
    }).join('') : `<div class="empty">還沒有資料</div>`;
    h += `</div>`;
    h += `<div class="card"><div class="card-t">📆 <span class="grow thick">每日花費</span><span class="small muted">不含固定支出</span></div>${dailyBars(ym, st)}</div>`;
  }
  h += `<div class="card"><div class="card-t">📈 <span class="grow thick">近 6 個月收支</span></div>${trendChart(ym)}</div>`;
  const de = daysElapsed(ym), big = st.exp.slice().sort((a, b) => b.amount - a.amount)[0];
  h += `<div class="card"><div class="card-t">🔎 <span class="grow thick">本月小結</span></div>
    <div class="kv"><span>日均花費（不含固定）</span><b class="num">${de ? money(st.varExp / de) : '-'}</b></div>
    <div class="kv"><span>最大一筆</span><b>${big ? `${cat('expense', big.catId).emoji} ${esc(big.note || cat('expense', big.catId).name)} ${money(big.amount)}` : '-'}</b></div>
    <div class="kv"><span>記帳筆數</span><b class="num">${st.recs.length} 筆</b></div>
    <div class="kv"><span>有記帳的天數</span><b class="num">${new Set(st.recs.map(r => r.date)).size} 天</b></div>
    <div class="kv"><span>固定支出 / 變動支出</span><b class="num">${money(st.expense - st.varExp)} / ${money(st.varExp)}</b></div></div>`;
  h += `<div class="card"><div class="card-t">📄 <span class="grow thick">${mLabel(ym)}結算報告</span></div>
    <div class="small muted" style="margin:-4px 2px 10px;line-height:1.5">一頁 A4：收支、預計 vs 實際、各分類、每日花費、花最多的 5 筆。可以存成 PDF、圖片，或匯出 Excel。</div>
    <button class="btn block" data-act="rpopen" data-ym="${ym}">📄 匯出 ${mLabel(ym)}結算</button></div>`;
  return h;
}

/* ---------------- 預計（原本的計畫） ---------------- */
function formulaHTML(st) {
  return `<div class="formula">
    <div class="fbox">💰 本月收入<b class="num">${money(st.income)}</b></div><span class="op">−</span>
    <div class="fbox">📌 固定支出<b class="num">${money(st.fixedExp)}</b></div><span class="op">−</span>
    <div class="fbox">🎯 各項預計<b class="num">${money(st.budgetTotal)}</b></div><span class="op">=</span>
    <div class="fbox res">✨ 預計結餘<b class="num">${money(st.plannedBal)}</b></div></div>
    <div class="small muted center" style="margin-top:8px">本月收入＝這個月實際記到的收入（${st.inc.length} 筆）</div>`;
}
/* 預計 vs 實際：即時比對 */
function pvPace(st) {
  // 只在進行中的這個月：照預計「到今天大約該花多少」、照目前速度「這個月會花多少」
  const ym = st.ym, N = pDays(ym), de = daysElapsed(ym), t = todayStr();
  const fixedDue = st.fxE.filter(f => dueDate(f, ym) <= t).reduce((a, f) => a + f.amount, 0);
  const expectNow = Math.round(fixedDue + st.budgetTotal * de / N);
  const unpaidFixed = st.fxE.filter(f => !['paid', 'skip'].includes(fixedStatus(f, ym).st)).reduce((a, f) => a + f.amount, 0);
  const proj = Math.round((st.expense - st.varExp) + unpaidFixed + (de ? st.varExp / de * N : 0));
  return { N, de, expectNow, proj };
}
// 預計支出是哪幾項加起來的：每月固定支出＋自己在各分類填的預計
function plannedPartsHTML(st) {
  const bud = Object.entries(st.budget).filter(([k, v]) => +v > 0 && S.cats.expense.some(c => c.id === k));
  const names = a => a.slice(0, 3).join('、') + (a.length > 3 ? ` 等 ${a.length} 項` : '');
  return `<div class="pv-parts">
    <button class="pv-part" data-act="pvjump" data-to="fx-card"><span>📌 每月固定支出${st.fxE.length ? `（${esc(names(st.fxE.map(f => `${f.name} ${money(f.amount)}`)))}）` : '（沒有）'}</span><b class="num">${money(st.fixedExp)}</b></button>
    <button class="pv-part" data-act="pvjump" data-to="bud-card"><span>🎯 你在分類填的預計${bud.length ? `（${esc(names(bud.map(([k, v]) => `${cat('expense', k).name} ${money(+v)}`)))}）` : '（還沒填）'}</span><b class="num">${money(st.budgetTotal)}</b></button>
    <div class="pv-note">預計支出＝這兩個加起來。點一下就跳到下面的明細，可以改金額或刪掉</div></div>`;
}
function pvSumHTML(st) {
  const ym = st.ym, isCur = ym === curYm();
  if (st.plannedExp <= 0) return `<div class="empty">${pig('hello', 64)}還沒有預計支出～<br>在下面填每個分類想花多少，<br>我會跟你的實際支出即時比對！</div>`;
  const p = st.expense / st.plannedExp, left = st.plannedExp - st.expense;
  let h = `<div class="pv-big"><div><span>實際支出</span><b class="num ${left < 0 ? 'neg' : ''}">${money(st.expense)}</b></div><div class="pv-vs">vs</div><div><span>預計支出</span><b class="num">${money(st.plannedExp)}</b></div></div>
    ${plannedPartsHTML(st)}
    <div class="prog ${progCls(p)}"><i style="width:${Math.min(100, p * 100).toFixed(1)}%"></i></div>
    <div class="pv-state ${left < 0 ? 'over' : p >= S.settings.alertPct / 100 ? 'warn' : ''}">${left >= 0 ? `已用 ${Math.round(p * 100)}%・還剩 <b class="num">${money(left)}</b>` : `🚨 已經超出預計 <b class="num">${money(-left)}</b>`}</div>`;
  if (isCur) {
    const k = pvPace(st), d = st.expense - k.expectNow;
    h += `<div class="tip ${d > 0 ? 'warn' : ''}">📍 第 ${k.de}／${k.N} 天：照預計到今天約花 ${money(k.expectNow)}，${d > 0 ? `你多花了 <b class="num">${money(d)}</b>` : `你少花了 <b class="num">${money(-d)}</b> 👍`}</div>`;
    if (k.de >= 3) { const dp = k.proj - st.plannedExp; h += `<div class="tip ${dp > 0 ? 'over' : ''}">🔮 照目前速度，這個月大約會花 ${money(k.proj)}，${dp > 0 ? `會超出預計 <b class="num">${money(dp)}</b>` : `還在預計內 ✨`}</div>`; }
  }
  const rows = S.cats.expense.map(c => ({ c, plan: catPlan(st, c.id), act: catActual(st, c.id) })).filter(x => x.plan > 0 || x.act > 0);
  const over = rows.filter(x => x.act > x.plan), warn = rows.filter(x => x.plan > 0 && x.act <= x.plan && x.act / x.plan >= S.settings.alertPct / 100);
  if (over.length || warn.length) h += `<div class="pv-flags">${over.map(x => `<span class="flag over">${x.c.emoji} ${esc(x.c.name)} ${x.plan ? `超出 ${money(x.act - x.plan)}` : `沒設預計，已花 ${money(x.act)}`}</span>`).join('')}${warn.map(x => `<span class="flag warn">${x.c.emoji} ${esc(x.c.name)} 用了 ${Math.round(x.act / x.plan * 100)}%</span>`).join('')}</div>`;
  return h;
}
function pvDynHTML(st, c) {
  const plan = catPlan(st, c.id), act = catActual(st, c.id), fx = plan - (+st.budget[c.id] || 0);
  if (!plan) return `<div class="pv-bot"><span>實際 ${money(act)}</span><span class="${act ? 'neg' : ''}">${act ? '還沒設預計' : '　'}</span></div>`;
  const p = act / plan, d = plan - act;
  return `<div class="prog thin ${progCls(p)}"><i style="width:${Math.min(100, p * 100).toFixed(1)}%"></i></div>
    <div class="pv-bot"><span>實際 <b class="num">${money(act)}</b>／預計 ${money(plan)}${fx ? `（含固定 ${money(fx)}）` : ''}</span><span class="${d < 0 ? 'neg' : p >= S.settings.alertPct / 100 ? 'warnc' : ''}">${d >= 0 ? `剩 ${money(d)}` : `超出 ${money(-d)}`}</span></div>`;
}
function pvRow(st, c) {
  const v = +st.budget[c.id] || 0;
  return `<div class="pv-row"><div class="pv-head">${ico(c)}<span class="nm">${esc(c.name)}</span><label class="pv-in"><span>預計</span><input type="text" inputmode="numeric" pattern="[0-9]*" placeholder="0" data-bud="${c.id}" value="${v || ''}" aria-label="${esc(c.name)}預計支出"></label></div><div id="pvd-${c.id}">${pvDynHTML(st, c)}</div></div>`;
}
function renderPlan() {
  const ym = ui.month, st = monthStats(ym), isCur = ym === curYm();
  let h = header('預計支出', bellGear()) + monthSw();

  h += `<div class="card"><div class="card-t">🎯 <span class="grow thick">預計 vs 實際</span>${isCur ? '<span class="live"><i></i>即時比對</span>' : ''}</div><div id="pv-sum">${pvSumHTML(st)}</div></div>`;

  const used = S.cats.expense.filter(c => catPlan(st, c.id) > 0 || catActual(st, c.id) > 0 || c.id === ui.planNew), rest = S.cats.expense.filter(c => !used.includes(c));
  h += `<div class="card" id="bud-card"><div class="card-t">📋 <span class="grow thick">各分類 預計 vs 實際</span></div>
    <div class="small muted" style="margin:-4px 2px 6px;line-height:1.5">在「預計」填這個月想花多少（固定支出會自動加進去）。每記一筆實際支出，這裡馬上更新；設一次之後每個月沿用。</div>`;
  h += used.map(c => pvRow(st, c)).join('');
  if (rest.length) h += `<details class="pv-more" ${used.length ? '' : 'open'}><summary>其他分類（還沒設預計、也還沒花）${rest.length} 個</summary>${rest.map(c => pvRow(st, c)).join('')}</details>`;
  h += `<button class="add-line" data-act="plancat">＋ 新增項目（貸款、房貸…）</button>
    <div class="center" style="margin-top:4px"><button class="del-link" style="color:var(--muted)" data-act="catmgr" data-type="expense">✏️ 改名字、排順序、刪除項目</button></div>`;
  h += `<div class="kv" style="margin-top:8px;font-size:15px"><span>預計花費合計（不含固定）</span><b class="num" id="bud-total">${money(st.budgetTotal)}</b></div></div>`;

  h += `<div class="card" id="fx-card"><div class="card-t">📌 <span class="grow thick">每月固定支出</span><span class="small muted">預計 ${money(st.fixedExp)}</span></div>`;
  h += st.fxE.length ? st.fxE.map(f => fixedRow(f, ym)).join('') : `<div class="small muted" style="padding:2px 4px">房租、電話費、保險、訂閱…每個月都要付的</div>`;
  h += `<button class="add-line" data-act="fxnew" data-type="expense">＋ 新增固定支出</button>`;
  if (st.fxE.length) h += `<button class="btn ghost block" data-act="cal-add" data-kind="bills" style="margin-top:8px">📅 把繳費日加到 iPhone 行事曆提醒</button>`;
  const inactive = S.fixed.filter(f => !f.active);
  if (inactive.length) h += `<div class="small muted" style="margin-top:10px">已停用：${inactive.map(f => `<a data-act="fxedit" data-id="${f.id}" style="color:var(--pri-deep);text-decoration:underline">${esc(f.name)}</a>`).join('、')}</div>`;
  h += `</div>`;

  h += `<div class="card"><div class="card-t">💰 <span class="grow thick">每月固定收入</span><span class="small muted">預計 ${money(st.fixedInc)}</span></div>`;
  h += st.fxI.length ? st.fxI.map(f => fixedRow(f, ym)).join('') : `<div class="small muted" style="padding:2px 4px">薪水、零用錢這類每個月固定進來的錢</div>`;
  h += `<button class="add-line" data-act="fxnew" data-type="income">＋ 新增固定收入</button></div>`;

  h += `<div class="card"><div class="card-t">✨ <span class="grow thick">${mLabel(ym)}預計結餘</span></div><div id="plan-formula">${formulaHTML(st)}</div></div>`;
  h += `<div class="card"><div class="sw-row" style="padding:2px 0"><div class="mid"><div class="nm">📆 每月區間</div><div class="sub">每月 ${MSD} 號算到隔月 ${MSD === 1 ? '月底' : (MSD - 1) + ' 號'}，不會重疊。<br>${mLabel(ym)}的帳＝${pRange(ym)}</div></div>${msdSelect('plan-msd')}</div></div>`;
  return h;
}

/* ---------------- 記一筆 ---------------- */
let E = null;
function openEntry(o = {}) {
  if (o.trId || o.type === 'transfer') {
    const t = o.trId ? S.transfers.find(x => x.id === o.trId) : null;
    if (o.trId && !t) { toast('找不到這筆匯款'); return; }
    E = t ? { id: t.id, type: 'transfer', expr: String(t.amount), from: t.from, date: t.date, note: t.note || '', fresh: true }
      : { type: 'transfer', expr: '', from: o.from || 'cash', date: o.date || todayStr(), note: '' };
    openSheet('entry', entryHTML, 'entry'); updateAmount(); return;
  }
  const r = o.id ? S.records.find(x => x.id === o.id) : null;
  if (o.id && !r) { toast('找不到這筆紀錄'); return; }
  const fx = o.fixedId ? S.fixed.find(x => x.id === o.fixedId) : null;
  const type = r ? r.type : fx ? fx.type : (o.type || 'expense');
  E = r ? { id: r.id, type: r.type, expr: String(r.amount), catId: r.catId, date: r.date, note: r.note || '', fixedId: r.fixedId, fresh: true }
    : fx ? { type, expr: String(fx.amount), catId: fx.catId, date: o.ym === curYm() ? todayStr() : dueDate(fx, o.ym), note: fx.name, fixedId: fx.id, fixYm: o.ym, fresh: true }
    : { type, expr: '', catId: S.meta.lastCat[type] || S.cats[type][0].id, date: o.date || todayStr(), note: '' };
  if (!S.cats[E.type].some(c => c.id === E.catId)) E.catId = S.cats[E.type][0].id;
  E.acct = r ? acctOf(r) : S.meta.lastAcct[E.type];
  openSheet('entry', entryHTML, 'entry');
  updateAmount();
}
function evalExpr(x) { const m = x.match(/[+-]?\d+/g); return m ? m.reduce((a, t) => a + Number(t), 0) : 0; }
function dateChip(d) {
  const t = todayStr(), p = periodOf(d);
  const base = d === t ? `今天 ${dayShort(d)}` : d === addDays(t, -1) ? `昨天 ${dayShort(d)}` : `${dayShort(d)}（${WD[parseD(d).getDay()]}）`;
  // 例如 11/9 → 算 10 月的帳，選日期時就看得到
  return p !== d.slice(0, 7) ? `${base}・${mLabel(p)}的帳` : base;
}
function noteChips() {
  if (E.type === 'transfer') return '';
  const recent = [...new Set(sortRecs(S.records.filter(r => r.type === E.type && r.catId === E.catId && r.note)).map(r => r.note))].slice(0, 6);
  const all = [...new Set([...recent, ...(NOTE_HINTS[E.catId] || [])])].slice(0, 9);
  return all.map(n => `<button data-act="enote" data-n="${esc(n)}">${esc(n)}</button>`).join('');
}
// 付款方式／存到哪裡／匯款方向：按鈕上直接看得到錢包剩多少、記這筆後剩多少
function payHTML(amt) {
  const isTr = E.type === 'transfer', inc = E.type === 'income';
  const box = (w, d, on, label) => {
    const bal = walletStats(w, E.id).bal, after = bal + d * amt;
    const txt = on && amt ? `${money(bal)} → <b class="num ${after < 0 ? 'neg' : ''}">${money(after)}</b>` : `剩 <b class="num">${money(bal)}</b>`;
    return `<button class="pay-b ${w} ${on ? 'on' : ''}" data-act="${isTr ? 'trswap' : 'epay'}" data-w="${w}" aria-pressed="${on}"><span>${label}${WALLETS[w].emoji} ${WALLETS[w].name}</span><small>${txt}</small></button>`;
  };
  const src = isTr ? E.from : E.acct, left = walletStats(src, E.id).bal - amt;
  const warn = !inc && amt && left < 0 ? `<div class="pay-warn">⚠️ ${WALLETS[src].name}不夠，還差 ${money(-left)}${src === 'line' ? '，要先匯錢進去喔' : '（收入可能還沒記）'}</div>` : '';
  if (isTr) return `<div class="pay">${box(E.from, -1, true, '從 ')}<button class="pay-swap" data-act="trswap" aria-label="對調方向"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15l-4-4M20 16H5l4 4"/></svg></button>${box(otherW(E.from), 1, true, '到 ')}</div>${warn}`;
  return `<div class="pay-l">${inc ? '💰 這筆錢存到哪裡' : '💳 付款方式'}</div><div class="pay">${['cash', 'line'].map(w => box(w, inc ? 1 : -1, E.acct === w, '')).join('')}</div>${warn}`;
}
function updatePay() { const p = $('#e-pay'); if (p) p.innerHTML = payHTML(Math.max(0, evalExpr(E.expr))); }
function entryHTML() {
  const isTr = E.type === 'transfer', c = isTr ? { emoji: '🔁', color: '#7FD3C4' } : cat(E.type, E.catId);
  const keys = ['1', '2', '3', '⌫', '4', '5', '6', '+', '7', '8', '9', '-', 'C', '0', '00'];
  return `<div class="sheet-h">${isTr && E.id ? `<h2 class="sticker">${wob('編輯匯款')}</h2>` : `<div class="seg inline" style="flex:1">
      <button class="${E.type === 'expense' ? 'on' : ''}" data-act="etype" data-type="expense">💸 支出</button>
      <button class="${E.type === 'income' ? 'on' : ''}" data-act="etype" data-type="income">💰 收入</button>
      ${E.id ? '' : `<button class="${isTr ? 'on' : ''}" data-act="etype" data-type="transfer">🔁 匯款</button>`}</div>`}
      <button class="x-btn" data-act="close" aria-label="關閉">✕</button></div>
    <div class="amount-box" id="e-amtbox"><span id="e-ico">${ico(c)}</span><div class="mid"><div class="expr" id="e-expr"></div><div class="amt num ${{ expense: 'exp', income: 'inc' }[E.type] || ''}" id="e-amt">$0</div></div></div>
    <div class="bud-hint" id="e-bud"></div>
    <div id="e-pay">${payHTML(0)}</div>
    ${isTr ? '' : `<div class="cat-grid" id="e-cats">${S.cats[E.type].map(x => `<button class="cat-b ${x.id === E.catId ? 'on' : ''}" data-act="ecat" data-id="${x.id}">${ico(x)}<span>${esc(x.name)}</span></button>`).join('')}
      <button class="cat-b" data-act="catmgr" data-type="${E.type}"><span class="cat-ico" style="background:var(--pri-softer)">⚙️</span><span>編輯分類</span></button></div>`}
    <div class="entry-row"><label class="date-chip">📅 <span id="e-date">${dateChip(E.date)}</span><input type="date" id="e-datein" value="${E.date}"></label>
      <input class="note-in" id="e-note" placeholder="📝 備註（可不填）" value="${esc(E.note)}" maxlength="40" enterkeyhint="done"></div>
    <div class="note-chips" id="e-chips">${noteChips()}</div>
    <div class="kp-dock"><div class="keypad">${keys.map(k => `<button class="${'+-⌫C'.includes(k) ? 'op' : ''}" data-act="key" data-k="${k}">${{ '-': '−', '+': '＋' }[k] || k}</button>`).join('')}<button class="ok" data-act="esave">${E.id ? '儲存' : '完成'} ✓</button></div>
    ${E.id ? `<button class="del-link" data-act="edel">🗑️ 刪除這筆${isTr ? '匯款' : '紀錄'}</button>` : ''}</div>`;
}
// 記帳時即時比對：這個分類預計多少、已經花多少、記這筆之後剩多少／會不會超過
function budHint(amt) {
  const el = $('#e-bud'); if (!el) return;
  if (E.type !== 'expense') { el.className = 'bud-hint'; el.innerHTML = ''; return; }
  const ym = periodOf(E.date), st = monthStats(ym), c = cat('expense', E.catId);
  const orig = E.id && S.records.find(r => r.id === E.id);
  const same = orig && orig.type === 'expense' && periodOf(orig.date) === ym;
  const plan = catPlan(st, c.id), act = catActual(st, c.id) - (same && orig.catId === c.id ? orig.amount : 0);
  const totAfter = st.expense - (same ? orig.amount : 0) + amt;
  const when = ym !== curYm() ? `（${mLabel(ym)}的帳）` : '';
  let cls = '', txt;
  if (!plan) { cls = 'none'; txt = `🎯 ${esc(c.name)}還沒設預計${when}，已花 ${money(act)}${amt ? `，記這筆後 ${money(act + amt)}` : ''}`; }
  else {
    const after = act + amt, left = plan - after;
    if (left < 0) { cls = 'over'; txt = `⚠️ ${esc(c.name)}預計 ${money(plan)}${when}，${act > plan ? `已經超出 ${money(act - plan)}，` : ''}記這筆會超出 ${money(-left)}`; }
    else { cls = after / plan >= S.settings.alertPct / 100 ? 'warn' : ''; txt = `🎯 ${esc(c.name)}預計 ${money(plan)}${when}・已花 ${money(act)}${amt ? ` → 記這筆後剩 ${money(left)}` : `・還剩 ${money(plan - act)}`}`; }
  }
  if (st.plannedExp > 0 && totAfter > st.plannedExp && amt) { cls = 'over'; txt += `<br>🚨 整個月會超出預計 ${money(totAfter - st.plannedExp)}`; }
  el.className = `bud-hint ${cls}`; el.innerHTML = txt;
}
function updateAmount() {
  const v = evalExpr(E.expr);
  const ex = $('#e-expr'), am = $('#e-amt'); if (!am) return;
  const fx = E.fixedId && S.fixed.find(f => f.id === E.fixedId);
  ex.textContent = /[+-]/.test(E.expr) ? E.expr.replace(/-/g, ' − ').replace(/\+/g, ' ＋ ')
    : fx ? `📌 ${fx.name}・預計 ${money(fx.amount)}，實際多少就打多少` : '';
  am.textContent = '$' + fmt(v);
  budHint(v); updatePay();
}
function keyPress(k) {
  // 帶入的金額（預計金額或修改舊紀錄）：第一個數字直接取代，不用先按 C
  if (E.fresh) { E.fresh = false; if (/^\d/.test(k)) { E.expr = ''; updateAmount(); } }
  let x = E.expr;
  if (k === 'C') x = '';
  else if (k === '⌫') x = x.slice(0, -1);
  else if (k === '+' || k === '-') { if (!x) return; x = /[+-]$/.test(x) ? x.slice(0, -1) + k : x + k; }
  else if (k === '00') { if (!x || /[+-]$/.test(x) || /(^|[+-])0$/.test(x)) return; x += '00'; }
  else { x = /(^|[+-])0$/.test(x) ? x.slice(0, -1) + k : x + k; }
  if (x.split(/[+-]/).some(p => p.length > 7)) { toast('金額太大了啦 😳'); return; }
  E.expr = x; updateAmount();
}
function saveEntry() {
  const amt = evalExpr(E.expr);
  const box = $('#e-amtbox');
  if (amt <= 0) { box.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 280 }); toast('先輸入金額喔 🐱'); return; }
  E.note = $('#e-note').value.trim();
  if (E.type === 'transfer') { saveTransfer(amt); return; }
  const ym = periodOf(E.date);
  const before = monthStats(ym);
  const c = cat(E.type, E.catId);
  if (E.id) {
    const r = S.records.find(x => x.id === E.id);
    Object.assign(r, { type: E.type, amount: amt, catId: E.catId, date: E.date, note: E.note, acct: E.acct });
  } else {
    const nr = addRecordRaw({ type: E.type, amount: amt, catId: E.catId, date: E.date, note: E.note, fixedId: E.fixedId, acct: E.acct });
    const fx = E.fixYm && S.fixed.find(f => f.id === E.fixedId);
    if (fx) (fx.paid = fx.paid || {})[E.fixYm] = nr.id;
  }
  S.meta.lastCat[E.type] = E.catId;
  if (!E.id) S.meta.lastAcct[E.type] = E.acct;
  save();
  const wasEdit = !!E.id, type = E.type;
  closeLayer(sheets.entry && sheets.entry.ov);
  burst();
  toast(`${c.emoji} ${wasEdit ? '修改好囉！' : (type === 'expense' ? '記好囉！' : '進帳囉～')} ${money(amt)}${ym !== curYm() ? `・算在${mLabel(ym)}的帳` : ''}<br>${WALLETS[E.acct].emoji} ${WALLETS[E.acct].name}剩 ${money(walletStats(E.acct).bal)}`, 2400);
  if (type === 'expense') budgetCheck(before, monthStats(ym), E.fixedId ? null : E.catId, ym);
  if (ui.tab === 'cal') ui.selDay = E.date;
  render();
}
function saveTransfer(amt) {
  const o = { amount: Math.round(amt), from: E.from, date: E.date, note: E.note }, edit = !!E.id;
  if (edit) Object.assign(S.transfers.find(x => x.id === E.id), o);
  else S.transfers.push({ id: uid(), type: 'transfer', ...o, createdAt: Date.now() });
  save();
  closeLayer(sheets.entry && sheets.entry.ov);
  burst();
  toast(`🔁 ${edit ? '修改好囉！' : '匯好囉！'} ${money(amt)}<br>💵 現金剩 ${money(walletStats('cash').bal)}<br>💚 LINE錢包剩 ${money(walletStats('line').bal)}`, 2800);
  if (ui.tab === 'cal') ui.selDay = E.date;
  render();
}
function deleteEntry() {
  const isTr = E.type === 'transfer';
  confirmBox(`刪除這筆${isTr ? '匯款' : '紀錄'}？`, '刪掉就找不回來囉', '刪除', () => {
    if (isTr) S.transfers = S.transfers.filter(t => t.id !== E.id); else
    S.records = S.records.filter(r => r.id !== E.id);
    save(); closeLayer(sheets.entry && sheets.entry.ov); toast('🗑️ 已刪除'); render();
  }, true);
}

/* ---------------- 固定收支 編輯 ---------------- */
let F = null;
function openFixedEdit(id, type = 'expense') {
  const f = id ? S.fixed.find(x => x.id === id) : null;
  F = f ? { ...f } : { type, name: '', amount: 0, catId: type === 'expense' ? 'home' : 'salary', day: 5, active: true };
  if (!S.cats[F.type].some(c => c.id === F.catId)) F.catId = S.cats[F.type][0].id;
  openSheet('fixed', fixedHTML);
}
function fixedHTML() {
  const isNew = !F.id, inc = F.type === 'income';
  const days = Array.from({ length: 28 }, (_, i) => i + 1);
  return `<div class="sheet-h"><h2 class="sticker">${wob((isNew ? '新增' : '編輯') + '固定' + (inc ? '收入' : '支出'))}</h2><button class="x-btn" data-act="close">✕</button></div>
    ${isNew ? `<div class="seg"><button class="${!inc ? 'on' : ''}" data-act="fetype" data-type="expense">固定支出</button><button class="${inc ? 'on' : ''}" data-act="fetype" data-type="income">固定收入</button></div>` : ''}
    <div class="field"><label>名稱</label><input id="fe-name" value="${esc(F.name)}" placeholder="${inc ? '例如：薪水' : '例如：房租、電話費、Netflix'}" maxlength="20"></div>
    <div class="field"><label>每月預計金額</label><input id="fe-amt" type="text" inputmode="numeric" pattern="[0-9]*" value="${F.amount || ''}" placeholder="0"><div class="small muted" style="margin-top:6px">只是預計，不會自動記帳。${inc ? '入帳' : '繳費'}時按「${inc ? '入帳' : '繳了'}」記下實際金額才算數。</div></div>
    <div class="field"><label>分類</label><div class="mini-cats">${S.cats[F.type].map(c => `<button class="${c.id === F.catId ? 'on' : ''}" data-act="fecat" data-id="${c.id}">${c.emoji} ${esc(c.name)}</button>`).join('')}</div></div>
    <div class="field"><label>每個月幾號${inc ? '入帳' : '要繳'}</label><div class="day-grid">${days.map(d => `<button class="${F.day === d ? 'on' : ''}" data-act="feday" data-d="${d}">${d}</button>`).join('')}<button class="wide ${F.day === -1 ? 'on' : ''}" data-act="feday" data-d="-1">月底</button></div></div>
    ${isNew ? '' : `<div class="card" style="padding:4px 14px"><div class="sw-row"><div class="mid"><div class="nm">啟用中</div><div class="sub">不用了（例如解約）就關掉，過去的紀錄會保留</div></div><button class="switch ${F.active ? 'on' : ''}" data-act="fesw" data-k="active" aria-label="啟用"></button></div></div>`}
    <button class="btn block" data-act="fesave">${isNew ? '新增' : '儲存'} ✓</button>
    ${!isNew && !inc ? `<button class="btn ghost block" data-act="cal-add" data-kind="bill" data-id="${F.id}" style="margin-top:8px">📅 加到 iPhone 行事曆提醒</button>` : ''}
    ${isNew ? '' : `<button class="del-link" data-act="fedel">🗑️ 刪除這個項目</button>`}`;
}
function keepFixedInputs() { const n = $('#fe-name'), a = $('#fe-amt'); if (n) F.name = n.value; if (a) F.amount = +a.value.replace(/\D/g, '') || 0; }
function saveFixed() {
  keepFixedInputs();
  F.name = F.name.trim();
  if (!F.name) { toast('幫它取個名字吧 ✏️'); return; }
  if (!(F.amount > 0)) { toast('金額要大於 0 喔'); return; }
  if (F.id) {
    const f = S.fixed.find(x => x.id === F.id);
    if (f.active && !F.active) F.endYm = curYm();
    if (!f.active && F.active) delete F.endYm;
    Object.assign(f, F);
  } else S.fixed.push({ ...F, id: uid(), created: todayStr(), paid: {} });
  const isNew = !F.id;
  save(); closeLayer(sheets.fixed && sheets.fixed.ov);
  toast(isNew ? '📌 新增好囉！' : '✏️ 修改好囉！');
  render();
}
function deleteFixed() {
  confirmBox('刪除這個固定項目？', '過去的紀錄會保留，但預計裡就不會再出現了。<br>只是暫時不用的話，可以關掉「啟用中」就好喔！', '刪除', () => {
    S.fixed = S.fixed.filter(f => f.id !== F.id); save(); closeLayer(sheets.fixed && sheets.fixed.ov); toast('🗑️ 已刪除'); render();
  }, true);
}

/* ---------------- 通知中心 ---------------- */
function noticeHTML() {
  const ago = t => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? '剛剛' : m < 60 ? `${m} 分鐘前` : m < 1440 ? `${Math.floor(m / 60)} 小時前` : `${Math.floor(m / 1440)} 天前`; };
  return `<div class="sheet-h"><h2 class="sticker">${wob('通知')}</h2><button class="x-btn" data-act="close">✕</button></div>
    <div class="card">${S.notices.length ? S.notices.map(n => `<div class="notice ${n.read ? '' : 'unread'}" data-act="ngo" data-go="${esc(n.go || '')}"><div class="ni">${n.icon}</div><div><div class="nt">${esc(n.title)}</div><div class="nb">${esc(n.body)}</div><div class="tm">${ago(n.time)}</div></div></div>`).join('')
      : `<div class="empty">${pig('happy', 70)}目前沒有通知～</div>`}</div>
    <button class="btn ghost block" data-act="settings">🔔 通知設定</button>`;
}
function openNotices() {
  openSheet('notices', noticeHTML);
  setTimeout(() => { S.notices.forEach(n => n.read = true); save(); if (ui.tab) render(); }, 400);
}

/* ---------------- 設定 ---------------- */
function swRow(k, name, sub, extra = '') {
  return `<div class="sw-row"><div class="mid"><div class="nm">${name}</div><div class="sub">${sub}</div></div>${extra}<button class="switch ${S.settings[k] ? 'on' : ''}" data-act="set" data-k="${k}" aria-label="${name}"></button></div>`;
}
function msdSelect(id) {
  return `<select id="${id}" aria-label="每月從幾號開始算">${Array.from({ length: 28 }, (_, i) => i + 1).map(d => `<option value="${d}" ${MSD === d ? 'selected' : ''}>${d === 1 ? '1 號（一般月份）' : `${d} 號開始`}</option>`).join('')}</select>`;
}
function settingsHTML() {
  const s = S.settings;
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  return `<div class="sheet-h"><h2 class="sticker">${wob('設定')}</h2><button class="x-btn" data-act="close">✕</button></div>
  <div class="sec-t">📆 每月區間</div>
  <div class="card" style="padding:4px 14px">
    <div class="sw-row"><div class="mid"><div class="nm">每月從幾號開始算</div><div class="sub">照發薪日算。現在這個月是 ${pRange(curYm())}</div></div>${msdSelect('set-msd')}</div>
  </div>
  <div class="sec-t">🔔 通知提醒</div>
  <div class="card" style="padding:4px 14px">
    <div class="sw-row"><div class="mid"><div class="nm">App 通知</div><div class="sub">${perm === 'granted' && s.sysNotify ? '已開啟 ✓' : perm === 'denied' ? '通知被封鎖了，請到 iPhone 設定 → 通知 → 欸！你很記帳ㄟ！ 打開' : perm === 'unsupported' ? 'iPhone 要先「加入主畫面」再從主畫面打開，才能開通知（iOS 16.4 以上）' : '打開 App 時跳出預算、繳費等通知'}</div></div><button class="switch ${s.sysNotify && perm === 'granted' ? 'on' : ''}" data-act="notifyperm" aria-label="App 通知"></button></div>
    ${swRow('dailyRemind', '每天提醒記帳', '時間到還沒記帳就提醒你', `<input type="time" id="set-time" value="${s.remindTime}">`)}
    ${s.dailyRemind ? `<button class="btn ghost block" data-act="cal-add" data-kind="daily" style="margin:0 0 12px">📅 加到 iPhone 行事曆（每天準時跳通知）</button>` : ''}
    ${swRow('billRemind', '固定支出繳費提醒', '繳費日前提醒你', `<select id="set-lead">${[0, 1, 2, 3, 5].map(d => `<option value="${d}" ${+s.leadDays === d ? 'selected' : ''}>${d ? `前${d}天` : '當天'}</option>`).join('')}</select>`)}
    ${s.billRemind ? `<button class="btn ghost block" data-act="cal-add" data-kind="bills" style="margin:0 0 12px">📅 把繳費日加到 iPhone 行事曆</button>` : ''}
    ${swRow('budgetRemind', '預算快超支提醒', '分類或整月花到這個比例就提醒', `<select id="set-pct">${[70, 80, 90].map(p => `<option value="${p}" ${+s.alertPct === p ? 'selected' : ''}>${p}%</option>`).join('')}</select>`)}
    ${swRow('monthReport', '每月結算報告', '每月最後一天提醒＋新的一個月第一次打開時送上成績單')}
    ${s.monthReport ? `<button class="btn ghost block" data-act="cal-add" data-kind="report" style="margin:0 0 12px">📅 把每月結算加到 iPhone 行事曆</button>` : ''}
  </div>
  <div class="small muted" style="margin:-4px 6px 4px;line-height:1.6">💡 網頁 App 關著的時候沒辦法自己跳通知，所以「準時提醒」是加到 iPhone 內建行事曆，時間到行事曆就會跳通知；打開 App 時的預算、繳費提醒則由 App 直接通知。</div>
  <button class="btn ghost block" data-act="testnotify" style="margin-top:8px">🔔 試發一則通知</button>

  <div class="sec-t">💃 小人物的舞步</div>
  <div class="card dance-card">
    <div class="dance-stage" data-act="dancepreview" role="button" aria-label="看小人物跳舞">${pig('happy', 80)}</div>
    <div class="small muted" style="margin:4px 0 10px;line-height:1.6">點首頁的小人物就會跳舞。選一支固定跳，或讓它輪流跳；點一下就先跳給你看。</div>
    <div class="dance-opts">${[{ id: 'mix', name: '輪流跳', icon: '🔀' }, ...DANCES].map(d => `<button class="dance-opt ${(s.dance || 'mix') === d.id ? 'on' : ''}" data-act="dancepick" data-id="${d.id}">${d.icon} ${d.name}</button>`).join('')}</div>
    <div class="small muted" style="margin-top:10px">✨ 有新的迷因舞，會跟著 App 自動更新加進來</div>
  </div>
  <div class="sec-t">🎨 字體</div>
  <div class="opt-grid">${FONTS.map(f => `<button class="opt ${s.font === f.id ? 'on' : ''}" data-act="font" data-id="${f.id}"><span class="fp" style="font-family:'${f.family}','Huninn'">你很記帳ㄟ $520</span><span class="fn">${f.name}・${f.desc}</span></button>`).join('')}</div>
  <div class="sec-t">🌈 主題色</div>
  <div class="card"><div class="swatches">${THEMES.map(t => `<button class="swatch ${s.theme === t.id ? 'on' : ''}" style="background:${t.color}" data-act="theme" data-id="${t.id}" aria-label="${t.name}"></button>`).join('')}</div></div>

  <div class="sec-t">🏷️ 分類</div>
  <button class="btn ghost block" data-act="catmgr" data-type="expense">編輯支出 / 收入分類</button>

  <div class="sec-t">💾 資料備份</div>
  <div class="card" style="padding:12px">
    <div class="small muted" style="margin-bottom:10px;line-height:1.6">資料只存在這支手機裡。換手機或清除 Safari 資料前，記得先匯出備份檔（可以傳到 LINE 記事本或存到「檔案」）。</div>
    <div class="btn-row" style="margin-bottom:8px"><button class="btn ghost" data-act="export">📤 匯出備份</button><button class="btn ghost" data-act="import">📥 匯入備份</button></div>
    <button class="btn ghost block" data-act="csv">📊 匯出 Excel（CSV）</button>
    <input type="file" id="import-file" accept=".json,application/json" hidden>
  </div>
  <div class="sec-t">📲 其他</div>
  <div class="btn-row" style="margin-bottom:8px"><button class="btn ghost" data-act="install">加到主畫面教學</button><button class="btn ghost" data-act="welcome">使用說明</button></div>
  <button class="btn danger block" data-act="wipe">清除全部資料</button>
  <div class="center small muted" style="margin:16px 0 4px">欸！你很記帳ㄟ！ v${VERSION}・用愛記帳 💗</div>`;
}
function openSettings() { FONTS.forEach(loadFont); openSheet('settings', settingsHTML); }
function applyLook() {
  const f = fontOf(S.settings.font); loadFont(f);
  document.body.style.setProperty('--font', `'${f.family}'`); document.body.style.setProperty('--thick', f.thick);
  document.body.dataset.font = f.id; document.body.dataset.theme = S.settings.theme; const m = $('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#FFF7FA'; }
async function toggleNotifyPerm() {
  if (S.settings.sysNotify && 'Notification' in window && Notification.permission === 'granted') { S.settings.sysNotify = false; save(); refreshSheet('settings'); return; }
  if (!('Notification' in window)) { openInstall(); toast('要先加到主畫面才能開通知喔'); return; }
  const p = await Notification.requestPermission();
  if (p === 'granted') { S.settings.sysNotify = true; save(); sysNotify('通知開啟成功 🎉', '我會在預算快超支、要繳費的時候提醒你～', 'hello'); toast('🔔 通知開好囉！'); }
  else toast('沒有開啟通知權限 🥺');
  refreshSheet('settings');
}
function testNotify() {
  const ok = S.settings.sysNotify && 'Notification' in window && Notification.permission === 'granted';
  pushNotice('🐱', '這是一則測試通知', '我正在幫你顧荷包喔～', true, '', '');
  toast(ok ? '🔔 已送出測試通知' : '🔔 已放進通知中心（App 通知還沒開）');
}

/* ---------------- 分類管理 ---------------- */
let CM = { type: 'expense' }, CE = null;
function catMgrHTML() {
  const list = S.cats[CM.type];
  return `<div class="sheet-h"><h2 class="sticker">${wob('分類管理')}</h2><button class="x-btn" data-act="close">✕</button></div>
    <div class="seg"><button class="${CM.type === 'expense' ? 'on' : ''}" data-act="cmtype" data-type="expense">支出分類</button><button class="${CM.type === 'income' ? 'on' : ''}" data-act="cmtype" data-type="income">收入分類</button></div>
    <div class="card">${list.map((c, i) => `<div class="bud">${ico(c)}<div class="mid"><div class="nm">${esc(c.name)}</div></div>
      <button class="icon-btn" style="width:34px;height:34px;font-size:13px;box-shadow:none;background:var(--pri-softer)" data-act="cmmove" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled style="opacity:.3"' : ''}>▲</button>
      <button class="icon-btn" style="width:34px;height:34px;font-size:13px;box-shadow:none;background:var(--pri-softer)" data-act="cmmove" data-i="${i}" data-d="1">▼</button>
      <button class="icon-btn" style="width:34px;height:34px;font-size:15px;box-shadow:none;background:var(--pri-softer)" data-act="cmedit" data-id="${c.id}">✏️</button></div>`).join('')}
      <button class="add-line" data-act="cmedit" data-id="">＋ 新增分類</button></div>`;
}
function openCatMgr(type) { CM.type = type || 'expense'; openSheet('catmgr', catMgrHTML); }
function openCatEdit(id) {
  const c = id ? S.cats[CM.type].find(x => x.id === id) : null;
  CE = c ? { ...c } : { id: '', name: '', emoji: '🌸', color: COLORS[S.cats[CM.type].length % COLORS.length] };
  openSheet('catedit', catEditHTML);
}
function catEditHTML() {
  const locked = CE.id === fallbackId(CM.type);
  return `<div class="sheet-h"><h2 class="sticker">${wob(CE.fromPlan ? '新增預計項目' : (CE.id ? '編輯' : '新增') + '分類')}</h2><button class="x-btn" data-act="close">✕</button></div>
    <div class="center" style="margin-bottom:12px"><span class="cat-ico" style="background:${CE.color}45;width:70px;height:70px;font-size:36px;border-radius:24px;margin:0 auto" id="ce-prev">${CE.emoji}</span></div>
    <div class="field"><label>名稱</label><input id="ce-name" value="${esc(CE.name)}" maxlength="6" placeholder="例如：貸款、房貸、學貸"></div>
    <div class="field"><label>圖示</label><div class="card" style="padding:8px"><div class="emoji-grid">${EMOJIS.map(e => `<button class="${CE.emoji === e ? 'on' : ''}" data-act="ceemoji" data-e="${e}">${e}</button>`).join('')}</div></div></div>
    <div class="field"><label>顏色</label><div class="swatches">${COLORS.map(c => `<button class="swatch ${CE.color === c ? 'on' : ''}" style="background:${c}" data-act="cecolor" data-c="${c}"></button>`).join('')}</div></div>
    <button class="btn block" data-act="cesave">儲存 ✓</button>
    ${CE.id && !locked ? `<button class="del-link" data-act="cedel">🗑️ 刪除這個分類</button>` : ''}`;
}
function saveCat() {
  const fromPlan = CE.fromPlan; delete CE.fromPlan;
  CE.name = ($('#ce-name').value || '').trim();
  if (!CE.name) { toast('幫分類取個名字吧'); return; }
  const list = S.cats[CM.type];
  if (CE.id) Object.assign(list.find(c => c.id === CE.id), CE);
  else { CE.id = 'c' + uid(); const oi = list.findIndex(c => c.id === fallbackId(CM.type)); oi >= 0 ? list.splice(oi, 0, CE) : list.push(CE); if (fromPlan) ui.planNew = CE.id; }
  save(); closeLayer(sheets.catedit && sheets.catedit.ov); refreshSheet('catmgr'); refreshEntryCats(); render();
  if (fromPlan && ui.planNew) {
    toast(`🎯 加好了！填一下「${CE.name}」每個月預計多少`);
    setTimeout(() => { const i = $(`[data-bud="${ui.planNew}"]`); if (i) { i.closest('.pv-row').classList.add('new'); i.scrollIntoView({ behavior: 'smooth', block: 'center' }); i.focus({ preventScroll: true }); } }, 250);
  } else toast('🏷️ 分類儲存好囉');
}
function deleteCat() {
  const n = S.records.filter(r => r.type === CM.type && r.catId === CE.id).length;
  confirmBox(`刪除「${CE.name}」？`, n ? `有 ${n} 筆紀錄用這個分類，刪除後會移到「其他」。` : '確定要刪除嗎？', '刪除', () => {
    const fb = fallbackId(CM.type);
    S.records.forEach(r => { if (r.type === CM.type && r.catId === CE.id) r.catId = fb; });
    S.fixed.forEach(f => { if (f.type === CM.type && f.catId === CE.id) f.catId = fb; });
    Object.values(S.budgets).forEach(b => delete b[CE.id]);
    S.cats[CM.type] = S.cats[CM.type].filter(c => c.id !== CE.id);
    if (S.meta.lastCat[CM.type] === CE.id) S.meta.lastCat[CM.type] = S.cats[CM.type][0].id;
    save(); closeLayer(sheets.catedit && sheets.catedit.ov); refreshSheet('catmgr'); refreshEntryCats(); render();
  }, true);
}
function refreshEntryCats() {
  if (!sheets.entry || !E) return;
  if (!S.cats[E.type].some(c => c.id === E.catId)) E.catId = S.cats[E.type][0].id;
  E.note = $('#e-note') ? $('#e-note').value : E.note;
  refreshSheet('entry'); updateAmount();
}

/* ---------------- 月報 ---------------- */
function showReport(ym) {
  const st = monthStats(ym), pv = monthStats(ymAdd(ym, -1));
  const top = byCat(st.exp, 'expense').slice(0, 3);
  const good = st.balance >= 0;
  let cmp = '';
  if (pv.expense > 0) { const d = (st.expense - pv.expense) / pv.expense * 100; cmp = `<div class="small" style="margin-bottom:12px">比上個月${d <= 0 ? '<b class="pos">少花了 ' + Math.abs(d).toFixed(0) + '%</b> 👏' : '<b class="neg">多花了 ' + d.toFixed(0) + '%</b>'}</div>`; }
  let plan = '';
  if (st.plannedExp > 0) { const d = st.plannedExp - st.expense; plan = `<div class="small" style="margin-bottom:6px">預計支出 ${money(st.plannedExp)}，實際花了 ${money(st.expense)}，${d >= 0 ? `<b class="pos">比預計少花 ${money(d)}</b>` : `<b class="neg">比預計多花 ${money(-d)}</b>`}</div>`; }
  openModal(`${pig(good ? 'wow' : 'cry', 104)}<h3 class="sticker">${wob(ymLabel(ym) + '成績單')}</h3>
    <div class="report-grid"><div>收入<b class="num pos">${money(st.income)}</b></div><div>支出<b class="num neg">${money(st.expense)}</b></div><div>結餘<b class="num">${money(st.balance)}</b></div></div>
    ${plan}${cmp}
    ${top.length ? `<div class="rank">${top.map((x, i) => `<div class="legend-row">${ico(x.c)}<div class="mid"><div class="top" style="margin:0"><span>${['🥇', '🥈', '🥉'][i]} ${esc(x.c.name)}</span><b class="num">${money(x.v)}</b></div></div></div>`).join('')}</div>` : ''}
    <p>${good ? `這個月存下 ${money(st.balance)}，你是存錢小天才 🎉` : `這個月透支了 ${money(-st.balance)}，下個月一起加油 💪`}</p>
    <button class="btn ghost block" data-act="rpopen" data-ym="${ym}" style="margin-bottom:10px">📄 匯出這份結算（PDF／圖片／Excel）</button>
    <div class="btn-row"><button class="btn ghost" data-act="close">關閉</button><button class="btn" data-act="seereport" data-ym="${ym}">看詳細統計</button></div>`);
}

/* ---------------- 每月結算報告：一頁 A4（PDF／圖片／Excel） ---------------- */
const RW = 1240, RH = 1754, RK = 1.4; // A4 直式，150dpi 的版面再放大 1.4 倍讓字更清楚
let RP = null, RPYM = null; // 目前做好的報告 { ym, pdf, png }、正在看的月份
function reportData(ym) {
  const st = monthStats(ym), pv = monthStats(ymAdd(ym, -1));
  const cats = S.cats.expense.map(c => ({ c, plan: catPlan(st, c.id), act: catActual(st, c.id) }))
    .filter(x => x.plan || x.act).sort((a, b) => b.act - a.act || b.plan - a.plan);
  const N = pDays(ym), p0 = pStart(ym), days = Array(N).fill(0);
  st.exp.filter(r => !r.fixedId).forEach(r => { const i = daysBetween(p0, r.date); if (i >= 0 && i < N) days[i] += r.amount; });
  const fx = st.fxE.map(f => { const s = fixedStatus(f, ym); return { f, paid: s.st === 'paid', rec: s.st === 'paid' ? S.records.find(r => r.id === s.rid) : null }; });
  const top = st.exp.slice().sort((a, b) => b.amount - a.amount).slice(0, 5);
  const de = daysElapsed(ym) || N;
  let mood = st.balance >= 0 ? 'happy' : 'worried';
  if (st.plannedExp > 0) { const p = st.expense / st.plannedExp; mood = p <= .85 ? (st.balance >= 0 ? 'wow' : 'happy') : p <= 1 ? 'ok' : 'cry'; }
  return { ym, st, pv, cats, days, p0, N, fx, top, de, mood };
}
function svgImage(svg) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => res(img); img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  });
}
function drawReport(ctx, d, pigImg, collect) {
  const fam = `"${fontOf(S.settings.font).family}", "Huninn", "PingFang TC", sans-serif`;
  const css = getComputedStyle(document.body);
  const PRI = css.getPropertyValue('--pri').trim() || '#FF8FB8', DEEP = css.getPropertyValue('--pri-deep').trim() || '#F0679A';
  const INK = '#5A3A48', MUTED = '#A88A98', GREEN = '#2FAE7C', RED = '#EE4F75', ORANGE = '#F29A3A', SOFT = '#FFF1F6', LINE = '#F6DCE6';
  const M = 70, IW = RW - M * 2, st = d.st;
  const T = (str, x, y, o = {}) => {
    str = String(str);
    if (collect) { collect.push(str); return 0; }
    ctx.font = `${o.w || 400} ${o.size || 28}px ${fam}`; ctx.fillStyle = o.color || INK; ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic';
    if (o.max) { while (str.length > 1 && ctx.measureText(str).width > o.max) str = str.slice(0, -2) + '…'; }
    ctx.fillText(str, x, y); return ctx.measureText(str).width;
  };
  const R = (x, y, w, h, r, fill, shadow) => {
    if (collect) return;
    ctx.save(); if (shadow) { ctx.shadowColor = 'rgba(160,60,100,.10)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6; }
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
  };
  const bar = (x, y, w, h, ratio, color) => { R(x, y, w, h, h / 2, SOFT); if (ratio > 0) R(x, y, Math.max(h, w * Math.min(1, ratio)), h, h / 2, color); };
  const ratioColor = p => p > 1 ? RED : p >= S.settings.alertPct / 100 ? ORANGE : GREEN;
  const signed = n => (n >= 0 ? '+' : '−') + money(Math.abs(n)).replace('-', '');

  if (!collect) { ctx.fillStyle = '#FFF7FA'; ctx.fillRect(0, 0, RW, RH); }
  // 頁首
  if (!collect) {
    const g = ctx.createLinearGradient(M, 0, M + IW, 300); g.addColorStop(0, PRI); g.addColorStop(1, DEEP);
    R(M, 50, IW, 290, 44, g, true);
    ctx.save(); ctx.globalAlpha = .13; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(M + IW - 120, 90, 160, 0, 7); ctx.fill(); ctx.restore();
    if (pigImg) { ctx.imageSmoothingEnabled = false; ctx.drawImage(pigImg, 925, 65, 45 * 7 / RK, 52 * 7 / RK); ctx.imageSmoothingEnabled = true; } // 像素小人物：每格剛好 7 個實際像素，印出來不糊
  }
  T('欸！你很記帳ㄟ！', M + 50, 122, { size: 34, color: '#fff', w: 700 });
  T(`${ymLabel(d.ym)}結算`, M + 50, 210, { size: 76, color: '#fff', w: 700 });
  T(`${pRange(d.ym)}・共 ${d.N} 天`, M + 50, 268, { size: 32, color: '#fff' });
  const now = new Date();
  T(`產生時間 ${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()} ${pad(now.getHours())}:${pad(now.getMinutes())}`, M + 50, 312, { size: 23, color: 'rgba(255,255,255,.85)' });

  // 三個大數字（實際）
  const bw = (IW - 48) / 3;
  [['實際收入', st.income, GREEN], ['實際支出', st.expense, RED], ['結餘', st.balance, st.balance >= 0 ? INK : RED]].forEach(([l, v, c], i) => {
    const x = M + i * (bw + 24); R(x, 372, bw, 170, 30, '#fff', true);
    T(l, x + bw / 2, 428, { size: 28, color: MUTED, align: 'center' });
    T(money(v), x + bw / 2, 505, { size: 54, color: c, w: 700, align: 'center', max: bw - 30 });
  });

  // 預計 vs 實際
  R(M, 570, IW, 220, 30, '#fff', true);
  if (st.plannedExp > 0) {
    const p = st.expense / st.plannedExp, diff = st.plannedExp - st.expense;
    T(`🎯 預計支出 ${money(st.plannedExp)}　實際支出 ${money(st.expense)}`, M + 40, 628, { size: 31, w: 700 });
    T(`用了 ${Math.round(p * 100)}%`, M + IW - 40, 628, { size: 28, color: ratioColor(p), align: 'right', w: 700 });
    bar(M + 40, 652, IW - 80, 26, p, ratioColor(p));
    T(diff >= 0 ? `比預計少花 ${money(diff)} 👍` : `比預計多花 ${money(-diff)}`, M + 40, 728, { size: 31, color: diff >= 0 ? GREEN : RED, w: 700 });
    T(`收入 ${money(st.income)} − 預計支出 = 預計結餘 ${money(st.plannedBal)}`, M + IW - 40, 728, { size: 26, color: MUTED, align: 'right' });
  } else {
    T('🎯 這個月沒有設定預計支出', M + 40, 640, { size: 31, w: 700 });
    T('到「🎯 預計」填每個分類想花多少，下個月的報告就會有預計 vs 實際比對', M + 40, 700, { size: 25, color: MUTED, max: IW - 80 });
  }
  const paidN = d.fx.filter(x => x.paid).length, fxAct = d.fx.reduce((a, x) => a + (x.rec ? x.rec.amount : 0), 0);
  T(d.fx.length ? `📌 固定支出 已繳 ${paidN}/${d.fx.length} 項・預計 ${money(st.fixedExp)}／實際 ${money(fxAct)}` : '📌 沒有固定支出', M + 40, 770, { size: 24, color: MUTED });
  if (d.pv.expense > 0) { const c = (st.expense - d.pv.expense) / d.pv.expense * 100; T(`比上個月${c <= 0 ? '少' : '多'}花 ${Math.abs(c).toFixed(0)}%`, M + IW - 40, 770, { size: 24, color: c <= 0 ? GREEN : RED, align: 'right' }); }

  // 各分類表格
  T('📋 各分類 預計 vs 實際', M + 6, 850, { size: 33, w: 700 });
  let rows = d.cats;
  if (rows.length > 8) { const rest = rows.slice(7); rows = rows.slice(0, 7).concat([{ c: { emoji: '🍀', name: `其他 ${rest.length} 類` }, plan: rest.reduce((a, x) => a + x.plan, 0), act: rest.reduce((a, x) => a + x.act, 0) }]); }
  const RH0 = 52, ty = 872, th = 62 + (rows.length + 1) * RH0 + 14;
  R(M, ty, IW, th, 30, '#fff', true);
  const cx = { name: M + 34, bar: M + 372, barW: 230, plan: M + 790, act: M + 930, diff: M + IW - 34 };
  [['分類', cx.name, 'left'], ['使用率', cx.bar, 'left'], ['預計', cx.plan, 'right'], ['實際', cx.act, 'right'], ['差額', cx.diff, 'right']].forEach(([l, x, a]) => T(l, x, ty + 46, { size: 24, color: MUTED, align: a }));
  const rowAt = (x, i, bold) => {
    const y = ty + 62 + i * RH0 + 36;
    if (!collect) { ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.setLineDash([7, 7]); ctx.beginPath(); ctx.moveTo(M + 28, y - 36); ctx.lineTo(M + IW - 28, y - 36); ctx.stroke(); ctx.setLineDash([]); }
    T(`${x.c.emoji} ${x.c.name}`, cx.name, y, { size: 27, w: bold ? 700 : 400, max: 320 });
    if (x.plan > 0) { const p = x.act / x.plan; bar(cx.bar, y - 20, cx.barW, 18, p, ratioColor(p)); T(`${Math.round(p * 100)}%`, cx.bar + cx.barW + 12, y - 4, { size: 21, color: ratioColor(p) }); }
    else T(x.act ? '沒設預計' : '', cx.bar, y - 4, { size: 22, color: MUTED });
    T(x.plan ? money(x.plan) : '—', cx.plan, y, { size: 26, color: x.plan ? INK : MUTED, align: 'right', w: bold ? 700 : 400 });
    T(money(x.act), cx.act, y, { size: 26, align: 'right', w: 700 });
    const df = x.plan - x.act;
    T(x.plan ? signed(df) : '—', cx.diff, y, { size: 26, color: !x.plan ? MUTED : df >= 0 ? GREEN : RED, align: 'right', w: 700 });
  };
  if (!rows.length) T('這個月還沒有支出紀錄', M + IW / 2, ty + 120, { size: 26, color: MUTED, align: 'center' });
  rows.forEach((x, i) => rowAt(x, i));
  if (rows.length) rowAt({ c: { emoji: '🧮', name: '合計' }, plan: st.plannedExp, act: st.expense }, rows.length, true);

  // 下方兩格：每日花費、花最多的 5 筆
  const by = ty + th + 34, bh = RH - 90 - by, hw = (IW - 24) / 2;
  R(M, by, hw, bh, 30, '#fff', true); R(M + hw + 24, by, hw, bh, 30, '#fff', true);
  T('📆 每日花費（不含固定）', M + 30, by + 52, { size: 27, w: 700 });
  const gx = M + 30, gw = hw - 60, gy = by + 76, gh = bh - 140, mx = Math.max(1, ...d.days), bw2 = gw / d.N;
  if (!collect) {
    d.days.forEach((v, i) => { const h = v ? Math.max(5, v / mx * gh) : 3; R(gx + i * bw2 + bw2 * .18, gy + gh - h, bw2 * .64, h, Math.min(6, bw2 * .3), v ? PRI : SOFT); });
    const avg = d.st.varExp / d.de;
    if (avg > 0) { const ly = gy + gh - Math.min(1, avg / mx) * gh; ctx.strokeStyle = ORANGE; ctx.lineWidth = 2.5; ctx.setLineDash([8, 7]); ctx.beginPath(); ctx.moveTo(gx, ly); ctx.lineTo(gx + gw, ly); ctx.stroke(); ctx.setLineDash([]); }
  }
  T(dayShort(d.p0), gx, gy + gh + 34, { size: 21, color: MUTED });
  T(dayShort(addDays(d.p0, d.N - 1)), gx + gw, gy + gh + 34, { size: 21, color: MUTED, align: 'right' });
  T(`日均 ${money(d.st.varExp / d.de)}`, gx + gw / 2, gy + gh + 34, { size: 22, color: ORANGE, align: 'center', w: 700 });
  const rx = M + hw + 24 + 30, rw = hw - 60;
  T('🏆 花最多的 5 筆', rx, by + 52, { size: 27, w: 700 });
  if (!d.top.length) T('還沒有支出', rx, by + 110, { size: 24, color: MUTED });
  d.top.forEach((r, i) => {
    const c = cat('expense', r.catId), y = by + 108 + i * Math.min(52, (bh - 130) / 5);
    T(`${dayShort(r.date)}`, rx, y, { size: 21, color: MUTED });
    T(`${c.emoji} ${r.note || c.name}`, rx + 74, y, { size: 25, max: rw - 74 - 150 });
    T(money(r.amount), rx + rw, y, { size: 25, align: 'right', w: 700, color: RED });
  });
  // 頁尾
  T('🐱 欸！你很記帳ㄟ！・結餘和花費都以實際記帳為準，預計只是計畫', RW / 2, RH - 42, { size: 22, color: MUTED, align: 'center' });
}
// 把 JPEG 包成一頁 A4 的 PDF（不用外掛，離線也能做）
function jpegToPDF(jpeg, w, h, title) {
  const PW = 595.28, PH = 841.89, enc = new TextEncoder(), parts = [], offs = [];
  let len = 0;
  const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const hex = str => { let o = 'FEFF'; for (let i = 0; i < str.length; i++) o += str.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase(); return `<${o}>`; };
  add('%PDF-1.4\n'); add(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
  offs[1] = len; add('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  offs[2] = len; add('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  offs[3] = len; add(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);
  offs[4] = len; add(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); add(jpeg); add('\nendstream\nendobj\n');
  const content = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
  offs[5] = len; add(`5 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);
  offs[6] = len; add(`6 0 obj\n<< /Title ${hex(title)} /Producer (Ni Hen Ji Zhang) >>\nendobj\n`);
  const xref = len;
  add(`xref\n0 7\n0000000000 65535 f \n${offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
async function buildReport(ym) {
  const d = reportData(ym);
  const texts = []; drawReport(null, d, null, texts);
  const fam = fontOf(S.settings.font).family, all = [...new Set(texts.join(''))].join('');
  try { await Promise.race([Promise.all([document.fonts.load(`400 28px "${fam}"`, all), document.fonts.load(`700 28px "${fam}"`, all)]), new Promise(r => setTimeout(r, 4000))]); } catch (e) { /* 字型沒載到就用系統字 */ }
  const pigImg = await svgImage(pig(d.mood, 45 * 7));
  const cv = document.createElement('canvas'); cv.width = Math.round(RW * RK); cv.height = Math.round(RH * RK);
  const ctx = cv.getContext('2d'); ctx.scale(RK, RK);
  drawReport(ctx, d, pigImg);
  const blob = (type, q) => new Promise(r => cv.toBlob(r, type, q));
  const [png, jpg] = await Promise.all([blob('image/png'), blob('image/jpeg', .9)]);
  const pdf = jpegToPDF(new Uint8Array(await jpg.arrayBuffer()), cv.width, cv.height, `欸！你很記帳ㄟ！ ${ymLabel(ym)}結算`);
  return { ym, png, pdf, preview: cv.toDataURL('image/jpeg', .72) };
}
async function openReportExport(ym) {
  RP = null; RPYM = ym;
  const ov = openModal(`<h3 class="sticker">${wob(mLabel(ym) + '結算報告')}</h3>
    <p style="margin-bottom:10px">${pRange(ym)}・一頁 A4</p>
    <div class="rp-prev" id="rp-prev"><div class="rp-wait">${pig('ok', 70)}正在畫報告…</div></div>
    <div class="rp-btns"><button class="btn block" data-act="rpexp" data-kind="pdf">📄 存成 PDF（一頁）</button>
    <button class="btn ghost block" data-act="rpexp" data-kind="png">🖼️ 存成圖片</button>
    <button class="btn ghost block" data-act="rpexp" data-kind="csv">📊 匯出 Excel（明細＋分類）</button>
    <button class="del-link" data-act="close" style="margin-top:4px">關閉</button></div>`);
  try {
    const r = await buildReport(ym);
    if (!ov.isConnected || RPYM !== ym) return;
    RP = r; $('#rp-prev', ov).innerHTML = `<img src="${r.preview}" alt="${mLabel(ym)}結算報告預覽">`;
  } catch (e) { console.warn(e); if (ov.isConnected) $('#rp-prev', ov).innerHTML = `<div class="rp-wait">😵 報告畫不出來，可以改用 Excel 匯出</div>`; }
}
const trRows = list => list.slice().sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, '匯款', '', t.amount, t.note, '', `${WALLETS[t.from].name} → ${WALLETS[otherW(t.from)].name}`]);
function exportMonthCSV(ym) {
  const st = monthStats(ym), q = v => `"${String(v).replace(/"/g, '""')}"`;
  const fxName = id => (S.fixed.find(f => f.id === id) || {}).name || '';
  const rows = [[`${ymLabel(ym)}結算（${pRange(ym)}）`], ['實際收入', st.income], ['實際支出', st.expense], ['結餘', st.balance], ['預計支出', st.plannedExp], ['預計結餘', st.plannedBal], [],
    ['分類', '預計', '實際', '差額（預計−實際）']].concat(
    S.cats.expense.map(c => ({ c, plan: catPlan(st, c.id), act: catActual(st, c.id) })).filter(x => x.plan || x.act).map(x => [x.c.name, x.plan, x.act, x.plan - x.act]),
    [['合計', st.plannedExp, st.expense, st.plannedExp - st.expense], [], ['日期', '類型', '分類', '金額', '備註', '固定項目', '付款方式']],
    st.recs.slice().sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt).map(r => [r.date, r.type === 'expense' ? '支出' : '收入', cat(r.type, r.catId).name, r.amount, r.note, r.fixedId ? fxName(r.fixedId) : '', WALLETS[acctOf(r)].name]), trRows(trsOf(ym)));
  shareOrDownload(`你很記帳ㄟ-${ymLabel(ym)}結算.csv`, '﻿' + rows.map(r => r.map(q).join(',')).join('\r\n'), 'text/csv');
}
function reportExport(kind) {
  const ym = RPYM || ui.month;
  if (kind === 'csv') { exportMonthCSV(ym); return; }
  if (!RP || RP.ym !== ym) { toast('🐱 報告還在畫，等一下下～'); return; }
  if (kind === 'pdf') shareOrDownload(`你很記帳ㄟ-${ymLabel(ym)}結算.pdf`, RP.pdf, 'application/pdf');
  else shareOrDownload(`你很記帳ㄟ-${ymLabel(ym)}結算.png`, RP.png, 'image/png');
}

/* ---------------- 說明 / 安裝 ---------------- */
function openWelcome() {
  openModal(`${pig('wow', 110)}<h3 class="sticker">${wob('歡迎來到欸！你很記帳ㄟ！')}</h3>
    <ul class="steps">
      <li><span class="n">1</span><span>按下方粉紅色 <b>＋</b>，選分類、輸入金額就記好一筆</span></li>
      <li><span class="n">2</span><span>到 <b>🎯 預計</b> 設定每個分類想花多少、固定收支，跟實際支出即時比對</span></li>
      <li><span class="n">3</span><span>按右上角 <b>⚙️</b> 打開通知、把提醒加到行事曆</span></li>
      <li><span class="n">4</span><span>用 Safari 把我 <b>加入主畫面</b>，就像真的 App 一樣 📲</span></li>
    </ul>
    <div class="btn-row"><button class="btn ghost" data-act="close">先逛逛</button><button class="btn" data-act="startplan">開始設定 ✨</button></div>`);
}
function openInstall() {
  openModal(`<div style="font-size:46px">📲</div><h3 class="sticker">${wob('加到主畫面')}</h3>
    <ul class="steps">
      <li><span class="n">1</span><span>用 <b>Safari</b> 打開「欸！你很記帳ㄟ！」的網址</span></li>
      <li><span class="n">2</span><span>點下方的 <b>分享按鈕</b>（方框加向上箭頭 ⬆️）</span></li>
      <li><span class="n">3</span><span>往下滑，點 <b>「加入主畫面」</b></span></li>
      <li><span class="n">4</span><span>之後從主畫面的圖示打開，就能全螢幕使用、開啟通知，資料也比較不會被清掉</span></li>
    </ul>
    <div class="btn-row"><button class="btn ghost" data-act="hideinstall">不要再提醒</button><button class="btn" data-act="close">好的</button></div>`);
}

/* ---------------- 備份 ---------------- */
async function shareOrDownload(name, text, mime) {
  const file = new File([text], name, { type: mime });
  if (isIOS() && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function exportJSON() { shareOrDownload(`你很記帳ㄟ備份-${todayStr().replace(/-/g, '')}.json`, JSON.stringify(S, null, 1), 'application/json'); }
function exportCSV() {
  const fxName = id => (S.fixed.find(f => f.id === id) || {}).name || '固定';
  const q = s => `"${String(s).replace(/"/g, '""')}"`;
  const rows = [['日期', '類型', '分類', '金額', '備註', '固定項目', '付款方式']].concat(
    S.records.slice().sort((a, b) => a.date.localeCompare(b.date)).map(r => [r.date, r.type === 'expense' ? '支出' : '收入', cat(r.type, r.catId).name, r.amount, r.note, r.fixedId ? fxName(r.fixedId) : '', WALLETS[acctOf(r)].name]), trRows(S.transfers));
  shareOrDownload(`你很記帳ㄟ-${todayStr().replace(/-/g, '')}.csv`, '\uFEFF' + rows.map(r => r.map(q).join(',')).join('\r\n'), 'text/csv');
}
function importJSON(file) {
  const rd = new FileReader();
  rd.onload = () => {
    let obj;
    try { obj = JSON.parse(rd.result); } catch (e) { toast('😵 這不是記帳的備份檔'); return; }
    if (!obj || !Array.isArray(obj.records) || !obj.cats) { toast('😵 這不是記帳的備份檔'); return; }
    confirmBox('匯入備份？', `備份裡有 ${obj.records.length} 筆紀錄。<br>匯入後會<b>取代</b>現在手機上的資料喔！`, '匯入', () => {
      S = migrate(obj); save(); applyLook(); closeLayer(sheets.settings && sheets.settings.ov); render(); toast('📥 匯入成功！');
    });
  };
  rd.readAsText(file);
}
function wipeAll() {
  confirmBox('清除全部資料？', '所有紀錄、固定收支、預算都會被刪掉，沒辦法復原喔！<br>建議先匯出備份。', '全部清除', () => {
    const keep = S.settings; S = defaultState(); S.settings = keep; S.meta.onboarded = true; save(); closeLayer(sheets.settings && sheets.settings.ov); render(); toast('已清除 🧹');
  }, true);
}

/* ---------------- 畫面 ---------------- */
function render(anim) {
  const v = $('#view');
  v.innerHTML = ({ home: renderHome, cal: renderCal, stats: renderStats, plan: renderPlan }[ui.tab])();
  $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === ui.tab));
  refreshSheet('wallet');
  if (anim) { v.style.animation = 'none'; void v.offsetWidth; v.style.animation = ''; }
}
function go(tab) { ui.tab = tab; window.scrollTo(0, 0); render(true); }
function setMonth(ym) { ui.month = ym; render(true); }

/* ---------------- 事件 ---------------- */
const A = {
  pigtap: el => pigTap(el),
  pvjump: el => { const c = document.getElementById(el.dataset.to); if (!c) return; window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY - 12); c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 1300); },
  dancepick: el => { S.settings.dance = el.dataset.id; save(); document.querySelectorAll('.dance-opt').forEach(b => b.classList.toggle('on', b === el)); playDance($('.dance-stage .mascot'), el.dataset.id === 'mix' ? DANCES[danceN++ % DANCES.length].id : el.dataset.id); },
  dancepreview: el => playDance($('.mascot', el), pickDance()),
  tab: el => { if (el.closest('#layer')) closeLayer(); go(el.dataset.tab); },
  add: el => openEntry({ date: el.dataset.date }),
  rec: el => openEntry({ id: el.dataset.id }),
  mprev: () => setMonth(ymAdd(ui.month, -1)),
  mnext: () => setMonth(ymAdd(ui.month, 1)),
  mnow: () => setMonth(curYm()),
  day: el => { ui.selDay = el.dataset.date; render(); },
  calmode: el => { ui.calMode = el.dataset.mode; render(); },
  stype: el => { ui.statsType = el.dataset.type; render(); },
  bell: openNotices,
  settings: () => { if (sheets.notices) closeLayer(sheets.notices.ov); openSettings(); },
  close: () => closeLayer(),
  // 記一筆
  etype: el => { if (E.type === el.dataset.type) return; E.note = $('#e-note').value; E.type = el.dataset.type; if (!E.id) { delete E.fixedId; delete E.fixYm; } if (E.type === 'transfer') { E.from = E.from || 'cash'; refreshSheet('entry'); updateAmount(); return; } E.acct = E.id ? E.acct : S.meta.lastAcct[E.type]; E.catId = S.meta.lastCat[E.type] || S.cats[E.type][0].id; if (!S.cats[E.type].some(c => c.id === E.catId)) E.catId = S.cats[E.type][0].id; refreshSheet('entry'); updateAmount(); },
  ecat: el => {
    E.catId = el.dataset.id;
    $$('#e-cats .cat-b').forEach(b => b.classList.toggle('on', b.dataset.id === E.catId));
    $('#e-ico').innerHTML = ico(cat(E.type, E.catId)); $('#e-chips').innerHTML = noteChips(); budHint(evalExpr(E.expr));
  },
  epay: el => { E.acct = el.dataset.w; updatePay(); },
  trswap: () => { E.from = otherW(E.from); updatePay(); },
  trnew: el => openEntry({ type: 'transfer', from: el.dataset.from }),
  tredit: el => openEntry({ trId: el.dataset.id }),
  wallet: el => { WV = el.dataset.w; openSheet('wallet', walletHTML); },
  key: el => keyPress(el.dataset.k),
  enote: el => { const n = $('#e-note'); n.value = el.dataset.n; },
  esave: saveEntry,
  edel: deleteEntry,
  catmgr: el => openCatMgr(el.dataset.type),
  // 固定
  fxpay: el => payFixed(el.dataset.id, el.dataset.ym),
  fxedit: el => openFixedEdit(el.dataset.id),
  fxnew: el => openFixedEdit(null, el.dataset.type),
  fetype: el => { keepFixedInputs(); F.type = el.dataset.type; F.catId = F.type === 'expense' ? 'home' : 'salary'; if (!S.cats[F.type].some(c => c.id === F.catId)) F.catId = S.cats[F.type][0].id; refreshSheet('fixed'); },
  fecat: el => { keepFixedInputs(); F.catId = el.dataset.id; refreshSheet('fixed'); },
  feday: el => { keepFixedInputs(); F.day = +el.dataset.d; refreshSheet('fixed'); },
  fesw: el => { keepFixedInputs(); F[el.dataset.k] = !F[el.dataset.k]; refreshSheet('fixed'); },
  fesave: saveFixed,
  fedel: deleteFixed,
  'cal-add': el => addToCalendar(el.dataset.kind, el.dataset.id),
  // 通知
  ngo: el => {
    const g = el.dataset.go; if (!g) return;
    closeLayer(sheets.notices && sheets.notices.ov);
    if (g.startsWith('report:')) showReport(g.slice(7));
    else if (g === 'add') openEntry();
    else { ui.month = curYm(); go(g); }
  },
  // 設定
  set: el => { const k = el.dataset.k; S.settings[k] = !S.settings[k]; save(); refreshSheet('settings'); },
  notifyperm: toggleNotifyPerm,
  testnotify: testNotify,
  font: el => { S.settings.font = el.dataset.id; save(); applyLook(); refreshSheet('settings'); },
  theme: el => { S.settings.theme = el.dataset.id; save(); applyLook(); refreshSheet('settings'); },
  export: exportJSON,
  csv: exportCSV,
  import: () => $('#import-file').click(),
  wipe: wipeAll,
  install: openInstall,
  hideinstall: () => { S.meta.hideInstall = true; save(); closeLayer(); render(); },
  welcome: openWelcome,
  startplan: () => { closeLayer(); while ($('#layer').children.length) $('#layer').lastElementChild.remove(); document.body.style.overflow = ''; go('plan'); },
  rpopen: el => { if (el.closest('#layer')) closeLayer(); openReportExport(el.dataset.ym || ui.month); },
  rpexp: el => reportExport(el.dataset.kind),
  seereport: el => { closeLayer(); ui.month = el.dataset.ym; ui.statsType = 'expense'; go('stats'); },
  // 分類
  cmtype: el => { CM.type = el.dataset.type; refreshSheet('catmgr'); },
  cmmove: el => { const i = +el.dataset.i, d = +el.dataset.d, l = S.cats[CM.type], j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; save(); refreshSheet('catmgr'); refreshEntryCats(); },
  cmedit: el => openCatEdit(el.dataset.id),
  plancat: () => { CM.type = 'expense'; openCatEdit(''); CE.fromPlan = true; },
  ceemoji: el => { CE.name = $('#ce-name').value; CE.emoji = el.dataset.e; refreshSheet('catedit'); },
  cecolor: el => { CE.name = $('#ce-name').value; CE.color = el.dataset.c; refreshSheet('catedit'); },
  cesave: saveCat,
  cedel: deleteCat,
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = A[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'e-datein' && t.value) { E.date = t.value; $('#e-date').textContent = dateChip(E.date); budHint(evalExpr(E.expr)); }
  else if (t.id === 'set-time') { S.settings.remindTime = t.value || '21:00'; save(); }
  else if (t.id === 'set-lead') { S.settings.leadDays = +t.value; save(); }
  else if (t.id === 'set-pct') { S.settings.alertPct = +t.value; save(); }
  else if (t.id === 'set-msd' || t.id === 'plan-msd') {
    S.settings.monthStart = MSD = +t.value; save();
    ui.month = curYm(); ui.selDay = todayStr();
    refreshSheet('settings'); render();
    toast(`📆 改好囉！這個月是 ${pRange(curYm())}`);
  }
  else if (t.id === 'import-file' && t.files[0]) { importJSON(t.files[0]); t.value = ''; }
});
let budTimer;
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.bud) {
    const v = +t.value.replace(/\D/g, '') || 0;
    if (String(v || '') !== t.value) t.value = v || '';
    setBudget(ui.month, t.dataset.bud, v);
    clearTimeout(budTimer); budTimer = setTimeout(save, 300);
    // 改預計金額時，比對結果馬上跟著變（不重畫整頁，才不會打斷輸入）
    const st = monthStats(ui.month);
    $('#bud-total').textContent = money(st.budgetTotal);
    $('#plan-formula').innerHTML = formulaHTML(st);
    const sum = $('#pv-sum'), dyn = $(`#pvd-${t.dataset.bud}`);
    if (sum) sum.innerHTML = pvSumHTML(st);
    if (dyn) dyn.innerHTML = pvDynHTML(st, cat('expense', t.dataset.bud));
  } else if (t.id === 'fe-amt') { t.value = t.value.replace(/\D/g, ''); }
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'e-note' && e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
  if (e.key === 'Escape') closeLayer();
});
// 自動更新：iPhone 從背景切回 App 時也去檢查新版本（最多 5 分鐘查一次）
let lastUpdCheck = 0;
function checkUpdate() {
  if (!('serviceWorker' in navigator) || Date.now() - lastUpdCheck < 5 * 60 * 1000) return;
  lastUpdCheck = Date.now();
  navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => { });
}
function applyUpdate() {
  // 正在記帳、有視窗打開、正在打字時不打擾，等關掉或下次切回來再重新整理
  const busy = ($('#layer') && $('#layer').children.length) || (document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName));
  if (!window.__swPending || window.__swReloaded || busy) return;
  window.__swReloaded = true; sessionStorage.setItem('justUpdated', '1'); location.reload();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  applyUpdate(); checkUpdate();
  if (S.meta.lastCheck !== todayStr()) { if (ui.month < curYm()) ui.month = curYm(); dailyCheck(); render(); }
  reminderTick();
});

/* ---------------- 啟動 ---------------- */
function init() {
  applyLook();
  dailyCheck();
  render();
  if (!S.meta.onboarded) { S.meta.onboarded = true; save(); setTimeout(openWelcome, 350); }
  setInterval(reminderTick, 30000);
  setTimeout(reminderTick, 1500);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    // 有新版本裝好時自動重新整理一次（正在記帳、有視窗打開時就不打擾，下次打開再更新）
    const hadCtl = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadCtl || window.__swReloaded) return;
      window.__swPending = true; applyUpdate();
    });
    navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e));
    if (sessionStorage.getItem('justUpdated')) { sessionStorage.removeItem('justUpdated'); setTimeout(() => toast(`✨ 已經自動更新到最新版 v${VERSION}`, 2600), 900); }
  }
}
init();
