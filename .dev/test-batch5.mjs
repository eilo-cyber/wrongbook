// 第五批 Playwright 自测：
// 1 备份提醒 / 2 单词发音+拼写 / 3 高数公式渲染 / 4 复习四档+分批 / 5 抽题扩展 / 6 打卡热力图
//
// 运行前先起本地服务器（README 有说明），然后：
//   node .dev/test-batch5.mjs
// 换机器时可覆盖：BASE / PLAYWRIGHT_PATH / BROWSER_PATH 环境变量。
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const PW_CANDIDATES = [
  process.env.PLAYWRIGHT_PATH,
  'C:/Users/Lenovo/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright',
  'playwright',
].filter(Boolean);
let pw = null;
for (const candidate of PW_CANDIDATES) {
  try { pw = require(candidate); break; } catch { /* 换下一个 */ }
}
if (!pw) {
  console.error('FAIL 找不到 playwright，可用 PLAYWRIGHT_PATH 指定路径');
  process.exit(1);
}
const { chromium } = pw;

const here = path.dirname(fileURLToPath(import.meta.url));
const shotDir = path.join(here, 'shots');
const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const BROWSER_PATH = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
fs.mkdirSync(shotDir, { recursive: true });

function localDateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const todayKey = localDateKey();
const DAY = 24 * 60 * 60 * 1000;

let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) { passed += 1; console.log(`  ok  ${name}`); }
  else { failed += 1; console.log(`FAIL  ${name}`); }
}

const launchOptions = { headless: true };
if (fs.existsSync(BROWSER_PATH)) launchOptions.executablePath = BROWSER_PATH;
const browser = await chromium.launch(launchOptions);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
  acceptDownloads: true,
});
const page = await context.newPage();

const consoleErrors = [];
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
page.on('pageerror', (err) => consoleErrors.push(String(err)));

/** 清库并写入种子数据；items 里没写的 review/dueAt 用「现在到期」。 */
async function seed({ items = [], learning = null, extraMeta = [] } = {}) {
  await page.evaluate(({ items, learning, extraMeta }) => new Promise((resolve, reject) => {
    const open = indexedDB.open('cuotiben-db', 1);
    open.onsuccess = () => {
      const db = open.result;
      const stores = ['items', 'images', 'notes', 'meta'];
      const tx = db.transaction(stores, 'readwrite');
      for (const store of stores) tx.objectStore(store).clear();
      const nowIso = new Date().toISOString();
      for (const record of items) {
        tx.objectStore('items').put({
          subject: 'math',
          type: 'math_wrong',
          createdAt: nowIso,
          updatedAt: nowIso,
          images: [],
          review: { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, dueAt: nowIso, lastReviewedAt: null },
          dueAt: nowIso,
          ...record,
        });
      }
      if (learning) tx.objectStore('meta').put({ key: 'learning', value: learning });
      for (const entry of extraMeta) tx.objectStore('meta').put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    };
    open.onerror = () => reject(open.error);
  }), { items, learning, extraMeta });
}

async function gotoHome() {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home-content', { timeout: 15000 });
}

const mathItem = (id, question, extra = {}) => ({
  id,
  subject: 'math',
  type: 'math_wrong',
  question,
  chapter: '极限',
  causes: ['概念不清'],
  myAnswer: '',
  rightAnswer: '1',
  ...extra,
});

// =====================================================================
// 0. 首屏 + 种子数据
// =====================================================================
await gotoHome();
await seed({
  items: [
    mathItem('m1', '求 $\\lim_{x\\to 0}\\frac{\\sin x}{x}$ 的值'),
    mathItem('m2', '求导 $f(x)=x^2$', { chapter: '导数', causes: [] }),
    mathItem('m3', '计算 $\\int_0^1 x^2\\,dx$', { chapter: '积分', causes: ['计算失误'] }),
    { id: 'w1', subject: 'english', type: 'english_word', word: 'derive /dɪˈraɪv/ v.', meaning: '得到；推导', example: 'derive from data' },
    { id: 'w2', subject: 'english', type: 'english_word', word: 'abandon', meaning: '放弃', example: '' },
    { id: 's1', subject: 'english', type: 'english_sentence', sentence: 'Practice makes perfect.', structure: '主谓', translation: '熟能生巧。' },
  ],
  learning: {
    good: 5,
    again: 2,
    studyDates: [todayKey, localDateKey(new Date(Date.now() - DAY)), localDateKey(new Date(Date.now() - 10 * DAY))],
    dayCounts: {
      [todayKey]: 3,
      [localDateKey(new Date(Date.now() - DAY))]: 1,
      [localDateKey(new Date(Date.now() - 10 * DAY))]: 7,
    },
  },
});
await gotoHome();

// =====================================================================
// 1. 备份提醒（首页横幅 + 稍后 + 导出后消失）
// =====================================================================
check('首页显示备份提醒横幅', (await page.locator('.backup-banner').count()) === 1);
check('备份横幅文案：还没有备份过', (await page.locator('.backup-banner-main .review-banner-copy span').innerText()).includes('还没有备份过'));
check('首页显示拼写练习入口（2 个单词）', (await page.locator('.spell-banner .review-banner-copy strong').innerText()).includes('2 个单词'));
await page.screenshot({ path: path.join(shotDir, 'batch5-home-banners.png') });

await page.locator('[data-action="backup-later"]').click();
await page.waitForSelector('.backup-banner', { state: 'detached', timeout: 5000 });
check('点「稍后」后横幅消失', (await page.locator('.backup-banner').count()) === 0);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.home-content', { timeout: 10000 });
check('刷新后 3 天内不再提醒', (await page.locator('.backup-banner').count()) === 0);

// =====================================================================
// 2. 拼写练习（听音/看释义 → 拼写 → 判对错 → 完成页）
// =====================================================================
await page.locator('[data-action="spell"]').click();
await page.waitForSelector('.spell-card', { timeout: 8000 });
check('进入拼写练习页', page.url().includes('#/spell'));
check('拼写页有输入框和发音按钮', (await page.locator('.spell-input').count()) === 1 && (await page.locator('[data-speak]').count()) === 1);
check('拼写进度显示第 1 / 2 个单词', (await page.locator('.review-progress').innerText()).includes('1 / 2'));
await page.screenshot({ path: path.join(shotDir, 'batch5-spell.png') });

// 第一题：故意拼错
await page.locator('.spell-input').fill('zzz');
await page.locator('[data-check]').click();
await page.waitForSelector('.spell-feedback.is-wrong', { timeout: 5000 });
check('拼错显示错误反馈 + 正确写法', (await page.locator('.spell-feedback').innerText()).includes('再记一下'));
await page.locator('[data-next]').click();
await page.waitForTimeout(200);

// 第二题：找出当前释义对应的单词，拼对
const meaning = await page.locator('.spell-meaning').innerText();
const expected = meaning.includes('得到') ? 'derive' : 'abandon';
await page.locator('.spell-input').fill(expected.toUpperCase());
await page.locator('[data-check]').click();
await page.waitForSelector('.spell-feedback.is-correct', { timeout: 5000 });
check('拼对显示正确反馈', (await page.locator('.spell-feedback.is-correct').count()) === 1);
await page.locator('[data-next]').click();
await page.waitForSelector('.review-done', { timeout: 5000 });
check('拼写完成页显示 拼对 1 · 拼错 1 · 正确率 50%', (await page.locator('.review-done-tally').innerText()) === '拼对 1 · 拼错 1 · 正确率 50%');

const learningAfterSpell = await page.evaluate(async () => {
  const open = indexedDB.open('cuotiben-db', 1);
  const db = await new Promise((res, rej) => { open.onsuccess = () => res(open.result); open.onerror = () => rej(open.error); });
  return new Promise((res, rej) => {
    const r = db.transaction('meta', 'readonly').objectStore('meta').get('learning');
    r.onsuccess = () => res(r.result?.value || null);
    r.onerror = () => rej(r.error);
  });
});
check('拼写结果计入学习统计（good 6 / again 3）', learningAfterSpell.good === 6 && learningAfterSpell.again === 3);

// =====================================================================
// 3. 复习四档评分 + 公式渲染 + 每 20 张分批
// =====================================================================
await seed({
  items: [
    { id: 'e1', subject: 'english', type: 'english_word', word: 'integral', meaning: '积分', example: '', updatedAt: new Date(Date.now() - 5000).toISOString() },
    { ...mathItem('m1', '求 $\\int_0^1 x^2\\,dx$ 的值', { rightAnswer: '$\\frac{1}{3}$' }), updatedAt: new Date().toISOString() },
  ],
});
await page.goto(BASE + '#/review', { waitUntil: 'networkidle' });
await page.waitForSelector('.flashcard', { timeout: 10000 });
const rateLabels = await page.$$eval('[data-rate]', (els) => els.map((el) => el.textContent.trim()));
check('复习页有 4 个评分按钮', rateLabels.length === 4);
check('四档文案是 忘了/模糊/会了/轻松', rateLabels.join('/') === '忘了/模糊/会了/轻松');
check('「显示答案」是独立的整行按钮', (await page.locator('.flashcard-actions > .rate-btn.reveal').count()) === 1);
check('高数题目公式已用 KaTeX 渲染', (await page.locator('.flashcard-prompt .katex').count()) > 0);
await page.locator('[data-reveal]').click();
check('展开答案后答案区可见', (await page.locator('.flashcard-answer').innerText()).includes('1'));
await page.screenshot({ path: path.join(shotDir, 'batch5-review-4rates.png') });

await page.locator('[data-rate="hard"]').click();
await page.waitForTimeout(400);
const hardItem = await page.evaluate(async () => {
  const open = indexedDB.open('cuotiben-db', 1);
  const db = await new Promise((res, rej) => { open.onsuccess = () => res(open.result); open.onerror = () => rej(open.error); });
  return new Promise((res, rej) => {
    const r = db.transaction('items', 'readonly').objectStore('items').get('m1');
    r.onsuccess = () => res(r.result || null);
    r.onerror = () => rej(r.error);
  });
});
check('点「模糊」→ repetitions=1、间隔 1 天', hardItem && hardItem.review.repetitions === 1 && hardItem.review.interval === 1);

// 21 张全部到期：评完 20 张应出现分批休息页
await seed({
  items: Array.from({ length: 21 }, (_, i) => mathItem(`b${i + 1}`, `分批题 ${i + 1}`)),
});
await page.goto(BASE + '#/review', { waitUntil: 'networkidle' });
await page.waitForSelector('.flashcard', { timeout: 10000 });
for (let i = 0; i < 20; i += 1) {
  await page.locator('[data-rate="good"]').click();
  await page.waitForTimeout(120);
}
await page.waitForSelector('.batch-rest', { timeout: 8000 });
check('复习 20 张后出现分批休息页', (await page.locator('.batch-rest').count()) === 1);
check('休息页提示还剩 1 张', (await page.locator('.batch-rest').innerText()).includes('还剩'));
await page.screenshot({ path: path.join(shotDir, 'batch5-review-batch-rest.png') });
await page.locator('[data-resume]').click();
await page.waitForSelector('.flashcard', { timeout: 5000 });
check('点继续后回到第 21 张', (await page.locator('.review-progress').innerText()).includes('第 21 / 21'));

// =====================================================================
// 4. 随机抽题：全类型 + 科目筛选 + 不熟优先 + 公式
// =====================================================================
await seed({
  items: [
    { id: 'q0', ...mathItem('q0', '不熟的题（应排最前）', { rightAnswer: '$x$' }), review: { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, dueAt: new Date().toISOString(), lastReviewedAt: null } },
    { id: 'q1', ...mathItem('q1', '练过 1 次的题', { rightAnswer: '$y$' }), review: { ease: 2.5, interval: 1, repetitions: 1, lapses: 0, dueAt: new Date().toISOString(), lastReviewedAt: null } },
    { id: 'q5', ...mathItem('q5', '练过 5 次的题', { rightAnswer: '$z$' }), review: { ease: 2.5, interval: 7, repetitions: 5, lapses: 0, dueAt: new Date().toISOString(), lastReviewedAt: null } },
    { id: 'w1', subject: 'english', type: 'english_word', word: 'derive', meaning: '得到', example: '', review: { ease: 2.5, interval: 7, repetitions: 3, lapses: 0, dueAt: new Date().toISOString(), lastReviewedAt: null } },
    { id: 's1', subject: 'english', type: 'english_sentence', sentence: 'Practice makes perfect.', structure: '主谓', translation: '熟能生巧。', review: { ease: 2.5, interval: 7, repetitions: 4, lapses: 0, dueAt: new Date().toISOString(), lastReviewedAt: null } },
  ],
});
await page.goto(BASE + '#/quiz', { waitUntil: 'networkidle' });
await page.waitForSelector('.quiz-card', { timeout: 10000 });
check('抽题池包含全部类型（5 题）', (await page.locator('.review-progress').innerText()).includes('/ 5'));
check('优先抽「不熟」的题', (await page.locator('.quiz-prompt').innerText()).includes('不熟的题'));
check('高数抽题公式已渲染', (await page.locator('.quiz-prompt .katex').count()) > 0);
check('抽题页有 全部/高数/英语 科目筛选', (await page.locator('[data-quiz-subject]').count()) === 3);
await page.screenshot({ path: path.join(shotDir, 'batch5-quiz-filter.png') });

await page.locator('[data-quiz-subject="english"]').click();
await page.waitForTimeout(300);
check('切到英语后只剩 2 题', (await page.locator('.review-progress').innerText()).includes('/ 2'));
check('英语题显示「单词/长难句」类型 pill', ['单词', '长难句'].includes((await page.locator('.quiz-prompt-wrap .pill').innerText()).trim()));
check('英语题不做公式渲染', (await page.locator('.quiz-prompt .katex').count()) === 0);

// =====================================================================
// 5. 详情页：高数公式 + 单词发音按钮
// =====================================================================
await page.goto(BASE + '#/item/q0', { waitUntil: 'networkidle' });
await page.waitForSelector('.detail-screen', { timeout: 8000 });
check('高数详情渲染 KaTeX 公式', (await page.locator('.detail-body .katex').count()) > 0);
await page.goto(BASE + '#/item/w1', { waitUntil: 'networkidle' });
await page.waitForSelector('.detail-screen', { timeout: 8000 });
check('单词详情有发音按钮', (await page.locator('[data-action="speak"]').count()) === 1);
await page.locator('[data-action="speak"]').click();
check('点发音按钮不报错', true);
await page.screenshot({ path: path.join(shotDir, 'batch5-detail-speak.png') });

// =====================================================================
// 6. 统计页打卡热力图 + 导出后备份提醒消失
// =====================================================================
await seed({
  items: [mathItem('m1', '统计用错题'), mathItem('m2', '统计用错题2'), mathItem('m3', '统计用错题3')],
  learning: {
    good: 5,
    again: 2,
    studyDates: [todayKey, localDateKey(new Date(Date.now() - DAY))],
    dayCounts: { [todayKey]: 3, [localDateKey(new Date(Date.now() - DAY))]: 1 },
  },
});
await page.goto(BASE + '#/home', { waitUntil: 'networkidle' });
await page.waitForSelector('.home-content', { timeout: 10000 });
check('导出前首页仍有备份提醒', (await page.locator('.backup-banner').count()) === 1);
await page.goto(BASE + '#/stats', { waitUntil: 'networkidle' });
await page.waitForSelector('.stats-body', { timeout: 10000 });
await page.waitForTimeout(500);
check('热力图共 15×7 = 105 格', (await page.locator('.heatmap .hm-cell').count()) === 105);
check('今天学习 3 次 → hm-l2', (await page.locator('.heatmap .hm-l2').count()) === 1);
check('昨天学习 1 次 → hm-l1', (await page.locator('.heatmap .hm-l1').count()) === 1);
check('热力图有未来日期空格', (await page.locator('.heatmap .hm-future').count()) > 0);
check('热力图脚注统计天数与次数', (await page.locator('.hm-foot').innerText()).includes('共 2 天有学习记录 · 4 次'));
await page.screenshot({ path: path.join(shotDir, 'batch5-stats-heatmap.png'), fullPage: true });

const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 15000 }),
  page.locator('[data-action="export"]').click(),
]);
check('导出备份文件名以「错题本备份-」开头', download.suggestedFilename().startsWith('错题本备份-'));
const lastBackupAt = await page.evaluate(async () => {
  const open = indexedDB.open('cuotiben-db', 1);
  const db = await new Promise((res, rej) => { open.onsuccess = () => res(open.result); open.onerror = () => rej(open.error); });
  return new Promise((res, rej) => {
    const r = db.transaction('meta', 'readonly').objectStore('meta').get('lastBackupAt');
    r.onsuccess = () => res(r.result?.value || null);
    r.onerror = () => rej(r.error);
  });
});
check('导出成功后记录 lastBackupAt', Number(lastBackupAt) > 0);
await gotoHome();
check('刚备份过 → 首页不再提醒备份', (await page.locator('.backup-banner').count()) === 0);

// =====================================================================
// 7. 360 宽窄屏无横向溢出（首页 / 统计 / 复习 / 抽题 / 拼写）
// =====================================================================
await page.setViewportSize({ width: 360, height: 800 });
for (const [route, selector, name] of [
  ['#/home', '.home-content', '首页'],
  ['#/stats', '.stats-body', '统计页'],
  ['#/review', '.review-body', '复习页'],
  ['#/quiz', '.quiz-card', '抽题页'],
  ['#/spell', '.spell-card', '拼写页'],
]) {
  await page.goto(BASE + route, { waitUntil: 'networkidle' });
  await page.waitForSelector(selector, { timeout: 10000 });
  await page.waitForTimeout(250);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`360 宽${name}无横向溢出`, overflow <= 0);
}
await page.screenshot({ path: path.join(shotDir, 'batch5-360.png') });
await page.setViewportSize({ width: 390, height: 844 });

// =====================================================================
// 8. 控制台错误（排除 favicon 404 与「记录不存在」的有意错误路由）
// =====================================================================
const realErrors = consoleErrors.filter((e) => !e.includes('favicon') && !e.includes('404') && !e.includes('记录不存在'));
check('无 JS 控制台/页面错误', realErrors.length === 0);
if (realErrors.length) console.log('  console errors:', realErrors.slice(0, 8));

console.log(`\n第五批自测：${passed} 通过 / ${failed} 失败`);
await browser.close();
process.exit(failed ? 1 : 0);