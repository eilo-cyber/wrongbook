// 第四批 Playwright 自测：学习系统（概览 / 随机抽题 / 智能分析 / 复习日历 / 学习统计）
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Lenovo/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const shotDir = path.join(here, 'shots');
const BASE = 'http://127.0.0.1:8123/';
fs.mkdirSync(shotDir, { recursive: true });

function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
const todayKey = localDateKey();

let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) { passed += 1; console.log(`  ok  ${name}`); }
  else { failed += 1; console.log(`FAIL  ${name}`); }
}

const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN' });
const page = await context.newPage();

const consoleErrors = [];
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
page.on('pageerror', (err) => consoleErrors.push(String(err)));

// 1. 首页初始化
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('.home-content', { timeout: 15000 });

// 2. 写种子数据（meta 里先给一组学习统计：对 2 错 1，今天学过）
await page.evaluate(async (tk) => {
  const dbp = indexedDB.open('cuotiben-db', 1);
  const db = await new Promise((res, rej) => { dbp.onsuccess = () => res(dbp.result); dbp.onerror = () => rej(dbp.error); });
  const tx = db.transaction(['items', 'meta'], 'readwrite');
  const items = tx.objectStore('items');
  const meta = tx.objectStore('meta');
  const nowIso = new Date().toISOString();
  const mk = (rec) => ({
    subject: rec.subject, type: rec.type,
    createdAt: nowIso, updatedAt: nowIso,
    review: { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, dueAt: nowIso, lastReviewedAt: null },
    dueAt: nowIso,
    ...rec,
  });
  items.put(mk({ id: 'm1', subject: 'math', type: 'math_wrong', chapter: '极限', causes: ['概念不清'], question: '求极限 lim(x→0) sin(x)/x 的值', myAnswer: '0', rightAnswer: '1', images: [] }));
  items.put(mk({ id: 'm2', subject: 'math', type: 'math_wrong', chapter: '极限', causes: ['计算失误', '公式记错'], question: '求 f(x)=x² 的导数 f′(x)', myAnswer: 'x', rightAnswer: '2x', images: [] }));
  items.put(mk({ id: 'm3', subject: 'math', type: 'math_wrong', chapter: '积分', causes: ['概念不清'], question: '计算不定积分 ∫ x dx', myAnswer: '', rightAnswer: 'x²/2 + C', images: [] }));
  items.put(mk({ id: 'e1', subject: 'english', type: 'english_word', word: 'integral', meaning: '积分；整体的', example: 'The integral of x² is x³/3.', images: [] }));
  meta.put({ key: 'learning', value: { good: 2, again: 1, studyDates: [tk] } });
  await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
}, todayKey);

await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('.home-content', { timeout: 15000 });

// 3. 首页双横幅
const reviewBannerText = await page.$eval('.review-banner-copy strong', (el) => el.textContent.trim());
check('首页复习横幅显示「今日待复习 4 条」', reviewBannerText === '今日待复习 4 条');
const quizBannerText = await page.$eval('.quiz-banner .review-banner-copy strong', (el) => el.textContent.trim());
check('首页抽题横幅显示「随机抽题 · 4 道」', quizBannerText === '随机抽题 · 4 道');
await page.screenshot({ path: path.join(shotDir, 'batch4-home.png') });

// 4. 统计页概览 + 智能分析 + 复习日历
await page.goto(BASE + '#/stats', { waitUntil: 'networkidle' });
await page.waitForSelector('.stats-body', { timeout: 10000 });
await page.waitForTimeout(600);
const statNums = await page.$$eval('.stat-card .stat-num', (els) => els.map((e) => e.textContent.trim()));
check('概览 累计错题=3', statNums[0] === '3');
check('概览 今日待复习=4', statNums[1] === '4');
check('概览 正确率=67%', statNums[2] === '67%');
check('概览 连续学习=1天', statNums[3] === '1天');
const statUnit = await page.$eval('.stat-unit', (el) => el.textContent.trim());
check('连续学习带「天」单位', statUnit === '天');

const insightText = await page.$eval('.insight-text', (el) => el.textContent.trim());
check('智能分析给出建议文案', insightText.length > 6);
check('智能分析提到最薄弱章节「极限」', insightText.includes('极限'));
check('智能分析提到最常犯错因「概念不清」', insightText.includes('概念不清'));

const recCount = await page.$$eval('.rec-item', (els) => els.length);
check('同类题推荐 2 条（极限章节）', recCount === 2);

const calToday = await page.$('.cal-today');
check('复习日历存在「今天」高亮', !!calToday);
const todayCount = await page.$eval('.cal-today .cal-count', (el) => el.textContent.trim()).catch(() => null);
check('今天日历格显示 4 条待复习', todayCount === '4');

await page.screenshot({ path: path.join(shotDir, 'batch4-stats.png'), fullPage: true });

// 5. 同类题推荐点击进入详情
await page.locator('.rec-item').first().click();
await page.waitForTimeout(400);
check('点击同类题进入详情页', page.url().includes('#/item/'));

// 6. 随机抽题流程
await page.goto(BASE + '#/home', { waitUntil: 'networkidle' });
await page.waitForSelector('[data-action="quiz"]', { timeout: 10000 });
await page.locator('[data-action="quiz"]').click();
await page.waitForSelector('.quiz-card', { timeout: 8000 });
check('进入随机抽题页', page.url().includes('#/quiz'));

// 第五批起抽题默认含全部类型；这里切到「高数」仍只抽 3 道高数错题，保持本批断言不变。
await page.locator('[data-quiz-subject="math"]').click();
await page.waitForTimeout(400);

const promptText = await page.$eval('.quiz-prompt', (el) => el.textContent.trim());
check('显示题目（正面）', promptText.length > 0);
const answerHidden = await page.$eval('[data-answer]', (el) => el.classList.contains('hidden'));
check('答案区默认隐藏', answerHidden === true);

// 第 1 题：作答 → 显示答案 → 答对了
await page.locator('#quiz-answer').fill('我算出来是 1');
await page.locator('[data-reveal]').click();
await page.waitForTimeout(150);
const userAnswer = await page.$eval('[data-user-answer]', (el) => el.textContent.trim());
check('显示答案后回填「你的作答」', userAnswer === '我算出来是 1');
const answerShown = await page.$eval('[data-answer]', (el) => !el.classList.contains('hidden'));
check('显示答案后答案区可见', answerShown === true);
const correctText = await page.$eval('.quiz-correct', (el) => el.textContent.trim());
check('显示正确答案内容', correctText.length > 0);
await page.locator('[data-judge="good"]').click();
await page.waitForTimeout(300);

// 第 2 题：答对了
await page.waitForSelector('.quiz-card', { timeout: 5000 });
await page.locator('#quiz-answer').fill('算了半天');
await page.locator('[data-reveal]').click();
await page.waitForTimeout(150);
await page.locator('[data-judge="good"]').click();
await page.waitForTimeout(300);

// 第 3 题：答错了
await page.waitForSelector('.quiz-card', { timeout: 5000 });
await page.locator('#quiz-answer').fill('不会');
await page.locator('[data-reveal]').click();
await page.waitForTimeout(150);
await page.locator('[data-judge="again"]').click();
await page.waitForSelector('.review-done', { timeout: 5000 });
const doneTally = await page.$eval('.review-done-tally', (el) => el.textContent.trim());
check('完成页统计 答对2·答错1·正确率67%', doneTally === '答对 2 · 答错 1 · 正确率 67%');
await page.screenshot({ path: path.join(shotDir, 'batch4-quiz-done.png') });

// 7. 学习统计已持久化（meta[learning] good=4 again=2）
const learning = await page.evaluate(async () => {
  const dbp = indexedDB.open('cuotiben-db', 1);
  const db = await new Promise((res, rej) => { dbp.onsuccess = () => res(dbp.result); dbp.onerror = () => rej(dbp.error); });
  return new Promise((res, rej) => {
    const r = db.transaction('meta', 'readonly').objectStore('meta').get('learning');
    r.onsuccess = () => res(r.result ? r.result.value : null); r.onerror = () => rej(r.error);
  });
});
check('随机抽题后 good 从 2 增到 4', learning && learning.good === 4);
check('随机抽题后 again 从 1 增到 2', learning && learning.again === 2);
check('学习日期含今天', learning && Array.isArray(learning.studyDates) && learning.studyDates.includes(todayKey));

// 8. 回到主页 → 复习页 rate 也计入学习统计
await page.goto(BASE + '#/home', { waitUntil: 'networkidle' });
await page.waitForSelector('.home-content', { timeout: 10000 });
const afterQuizReview = await page.$eval('.review-banner-copy strong', (el) => el.textContent.trim());
check('抽题后今日待复习只剩英语 1 条', afterQuizReview === '今日待复习 1 条');
await page.goto(BASE + '#/review', { waitUntil: 'networkidle' });
await page.waitForSelector('.flashcard', { timeout: 8000 });
await page.locator('[data-rate="good"]').click();
await page.waitForTimeout(400);
const learning2 = await page.evaluate(async () => {
  const dbp = indexedDB.open('cuotiben-db', 1);
  const db = await new Promise((res, rej) => { dbp.onsuccess = () => res(dbp.result); dbp.onerror = () => rej(dbp.error); });
  return new Promise((res, rej) => {
    const r = db.transaction('meta', 'readonly').objectStore('meta').get('learning');
    r.onsuccess = () => res(r.result ? r.result.value : null); r.onerror = () => rej(r.error);
  });
});
check('复习「会了」后 good 增到 5', learning2 && learning2.good === 5);

// 9. 360 宽无横向溢出（统计页 + 首页）
await page.goto(BASE + '#/stats', { waitUntil: 'networkidle' });
await page.waitForSelector('.stats-body', { timeout: 10000 });
await page.setViewportSize({ width: 360, height: 800 });
await page.waitForTimeout(400);
const overflow360 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360 宽统计页无横向溢出', overflow360 <= 0);
await page.goto(BASE + '#/home', { waitUntil: 'networkidle' });
await page.waitForSelector('.home-content', { timeout: 10000 });
const overflowHome = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360 宽首页无横向溢出', overflowHome <= 0);
await page.screenshot({ path: path.join(shotDir, 'batch4-360.png') });

// 10. 控制台错误（排除 favicon 404）
const realErrors = consoleErrors.filter((e) => !e.includes('favicon') && !e.includes('404'));
check('无 JS 控制台/页面错误', realErrors.length === 0);
if (realErrors.length) console.log('  console errors:', realErrors.slice(0, 8));

console.log(`\n第四批自测：${passed} 通过 / ${failed} 失败`);
await browser.close();
process.exit(failed ? 1 : 0);