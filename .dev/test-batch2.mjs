import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Lenovo/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'http://127.0.0.1:8123/';
const SHOTS = path.resolve('.dev/shots');

const errors = [];
const consoleErrors = [];

function check(condition, message) {
  if (!condition) throw new Error(`CHECK FAILED: ${message}`);
  console.log(`  ok - ${message}`);
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: false });
}

async function waitHome(page) {
  await page.waitForSelector('.home-screen', { timeout: 8000 });
}

const NOTE_CONTENT = String.raw`高数公式整理

##### 常用积分

$$
\int_0^1 x^2\,dx = \frac{1}{3}
$$

行内公式 $e^{i\pi}+1=0$，以及导数 $\lim_{h\to0}\frac{f(x+h)-f(x)}{h}$。`;

async function seed(page, noteContent) {
  await page.evaluate(async ({ noteContent }) => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('cuotiben-db');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const clearStore = (name) => new Promise((resolve, reject) => {
      const tx = db.transaction(name, 'readwrite');
      tx.objectStore(name).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    await clearStore('items');
    await clearStore('images');
    await clearStore('notes');
    await clearStore('meta');

    const put = (store, value) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    const now = new Date();
    const nowIso = now.toISOString();
    const earlierIso = new Date(now.getTime() - 2000).toISOString();
    const reviewM = { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, dueAt: earlierIso, lastReviewedAt: null };
    const reviewE = { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, dueAt: nowIso, lastReviewedAt: null };

    await put('items', {
      id: 'm1', subject: 'math', type: 'math_wrong',
      chapter: '第一章 函数与极限', causes: ['概念不清', '计算失误'],
      question: '求极限 lim(x→0) sin(x)/x',
      myAnswer: '等于 0', rightAnswer: '等于 1',
      images: [], createdAt: nowIso, updatedAt: nowIso,
      review: reviewM, dueAt: earlierIso,
    });
    await put('items', {
      id: 'e1', subject: 'english', type: 'english_word',
      word: 'integral', meaning: 'n. 积分；整体的', example: 'The integral of x dx is x²/2.',
      images: [], createdAt: nowIso, updatedAt: nowIso,
      review: reviewE, dueAt: nowIso,
    });
    await put('notes', {
      id: 'n1', subject: 'all', type: 'note', title: '高数公式',
      content: noteContent, linkedItemIds: [], createdAt: nowIso, updatedAt: nowIso,
    });
  }, { noteContent });
}

async function run() {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    colorScheme: 'light',
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await waitHome(page);
  await seed(page, NOTE_CONTENT);
  await page.reload({ waitUntil: 'networkidle' });
  await waitHome(page);

  // ---- 首页：今日待复习横幅 ----
  check((await page.locator('.review-banner').count()) === 1, '首页显示复习横幅');
  check((await page.locator('.review-banner').innerText()).includes('今日待复习 2 条'), '横幅显示今日待复习 2 条');
  check((await page.locator('.q-card').count()) === 2, '首页有 2 张卡片');
  await shot(page, 'b2-01-home-banner');

  // ---- 复习：滑动 + 按钮 ----
  await page.locator('.review-banner').click();
  await page.waitForSelector('.review-screen');
  await page.waitForSelector('.flashcard');
  check((await page.locator('.review-progress').innerText()).includes('第 1 / 2'), '复习进度显示第 1 / 2 张');
  check((await page.locator('.flashcard-answer.hidden').count()) === 1, '答案默认隐藏');
  check((await page.locator('.flashcard-prompt').innerText()).includes('sin(x)/x'), '卡片正面显示题目');
  await shot(page, 'b2-02-review-card1');

  // 右滑「会了」
  const card1 = await page.locator('[data-card]').boundingBox();
  await page.mouse.move(card1.x + card1.width / 2, card1.y + card1.height / 2);
  await page.mouse.down();
  await page.mouse.move(card1.x + card1.width / 2 + 120, card1.y + card1.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('.review-progress')?.innerText.includes('第 2 / 2'), null, { timeout: 6000 });
  check(true, '右滑后进入第 2 张');

  // 第 2 张：显示答案 + 没会
  check((await page.locator('.flashcard-prompt').innerText()).includes('integral'), '第 2 张是单词');
  await page.locator('[data-reveal]').click();
  check((await page.locator('.flashcard-answer.hidden').count()) === 0, '点击后答案展开');
  check((await page.locator('.flashcard-answer').innerText()).includes('n. 积分'), '答案显示词义');
  await shot(page, 'b2-03-review-card2-reveal');
  await page.locator('[data-rate="again"]').click();
  await page.waitForSelector('.review-done');
  check((await page.locator('.review-done-tally').innerText()).includes('会了 1 · 没会 1'), '完成页统计会了 1 没会 1');
  await shot(page, 'b2-04-review-done');

  await page.locator('.review-done [data-go-home]').click();
  await waitHome(page);
  check((await page.locator('.review-banner').innerText()).includes('今天都复习完了'), '复习完成后横幅变为今天都复习完了');
  await shot(page, 'b2-05-home-after-review');

  // ---- 笔记：列表 -> 阅读（KaTeX 渲染）----
  await page.locator('.nav-item').filter({ hasText: '笔记' }).click();
  await page.waitForSelector('.notes-screen');
  check((await page.locator('.note-card').count()) === 1, '笔记列表有 1 篇');
  check((await page.locator('.note-card-title').innerText()) === '高数公式', '笔记卡片显示标题');
  await page.locator('.note-card').click();
  await page.waitForSelector('.note-read-screen');
  check((await page.locator('.note-read-title').innerText()) === '高数公式', '阅读页显示标题');
  check((await page.locator('.note-read-content .katex').count()) >= 3, `KaTeX 公式已渲染 (${await page.locator('.note-read-content .katex').count()} 个)`);
  await shot(page, 'b2-06-note-read');

  // ---- 笔记：编辑 -> 关联错题 ----
  await page.locator('[data-edit]').click();
  await page.waitForSelector('.note-edit-screen');
  check((await page.locator('#note-title').inputValue()) === '高数公式', '编辑页回填标题');
  await page.locator('[data-open-link]').click();
  await page.waitForSelector('.picker-row');
  check((await page.locator('.picker-row').count()) === 2, '关联选择器列出 2 条记录');
  await page.locator('.picker-row').filter({ hasText: 'sin(x)/x' }).click();
  check(await page.locator('.picker-row.selected').count() === 1, '选择器可勾选记录');
  await shot(page, 'b2-07-link-picker');
  await page.locator('[data-picker-apply]').click();
  await page.waitForTimeout(300);
  check((await page.locator('[data-link-count]').innerText()).includes('已关联 1'), '关联后显示已关联 1 条');
  await page.locator('[data-save]').click();
  await page.waitForSelector('.note-read-screen');
  check((await page.locator('.linked-item').count()) === 1, '阅读页显示关联的错题');
  check((await page.locator('.linked-item-title').innerText()).includes('sin(x)/x'), '关联错题标题正确');
  await shot(page, 'b2-08-note-linked');

  // ---- 笔记：新建 + 预览 + 未保存保护 ----
  await page.locator('.note-read-screen [data-back]').click();
  await page.waitForSelector('.notes-screen');
  await page.locator('.subpage-action').click();
  await page.waitForSelector('.note-edit-screen');
  await page.fill('#note-title', '临时笔记');
  await page.fill('#note-content', '试试公式 $x^2+y^2=r^2$');
  await page.locator('[data-toggle-mode="preview"]').click();
  await page.waitForTimeout(400);
  check((await page.locator('[data-content-area].markdown-body .katex').count()) >= 1, '编辑页预览渲染 KaTeX');
  // 未保存离开保护
  await page.locator('[data-back]').click();
  await page.waitForSelector('[data-confirm-ok]');
  check((await page.locator('.modal-card').innerText()).includes('放弃'), '未保存笔记返回时弹确认');
  await page.locator('[data-confirm-ok]').click();
  await page.waitForSelector('.notes-screen');
  check((await page.locator('.note-card').count()) === 1, '放弃后没有新增笔记');

  // ---- 360 宽度布局 ----
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`${BASE}#/review`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.review-screen');
  const layout360 = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  check(layout360.scrollWidth <= layout360.innerWidth + 1, `360 宽复习页无横向溢出 (${layout360.scrollWidth}/${layout360.innerWidth})`);
  await shot(page, 'b2-09-review-360');

  console.log('\nPAGE ERRORS:', errors.length ? errors : 'none');
  console.log('CONSOLE ERRORS:', consoleErrors.length ? consoleErrors : 'none');
  check(errors.length === 0, '无页面脚本错误');
  check(consoleErrors.filter((text) => !text.includes('favicon')).length === 0, '无控制台错误');

  await browser.close();
}

run().catch(async (error) => {
  console.error('\nTEST FAILED:', error);
  process.exitCode = 1;
});