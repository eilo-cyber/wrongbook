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

async function createMath(page) {
  await page.locator('.fab').click();
  await page.waitForSelector('.type-option');
  await shot(page, '01-type-picker');
  await page.locator('.type-option').filter({ hasText: '高数错题' }).click();
  await page.waitForSelector('.editor-screen');

  await page.fill('textarea[name="question"]', '用中值定理证明：当 x→2 时，x² 的极限为 4。');
  await page.fill('input[name="chapter"]', '第三章 中值定理');
  await page.locator('.chip-toggle').filter({ hasText: '计算失误' }).click();
  await page.locator('.chip-toggle').filter({ hasText: '没想到思路' }).click();
  await page.fill('textarea[name="myAnswer"]', '直接把 x=2 代入了，但过程写得不完整。');
  await page.fill('textarea[name="rightAnswer"]', '对任意 ε>0，取 δ=min(1, ε/5)，当 0<|x-2|<δ 时，|x²-4|=|x-2||x+2|<5δ≤ε。');

  await page.setInputFiles('input[data-file-input="album"]', path.resolve('.dev/question.png'));
  await page.waitForSelector('.image-tile img', { timeout: 8000 });
  await page.waitForFunction(() => !document.querySelector('.image-tile.processing'), null, { timeout: 8000 });
  await shot(page, '02-editor-filled');

  const imageInfo = await page.locator('.image-tile img').evaluate((img) => ({
    naturalWidth: img.naturalWidth,
    naturalHeight: img.naturalHeight,
    src: img.src.slice(0, 24),
  }));
  check(imageInfo.naturalWidth > 0 && imageInfo.naturalWidth <= 1600, `图片已压缩并显示 (${imageInfo.naturalWidth}x${imageInfo.naturalHeight})`);

  await page.locator('.page-header [data-action="save"]').click();
  await page.waitForSelector('.detail-screen', { timeout: 8000 });
  check((await page.locator('.detail-title').innerText()).includes('中值定理'), '详情页显示题目');
  check(await page.locator('.detail-chip.cause').count() === 2, '详情页显示两个错因标签');
  check(await page.locator('.detail-image').count() === 1, '详情页显示题目照片');
  await shot(page, '03-detail-math');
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
  check(await page.locator('.nav-item').count() === 4, '底部导航有 4 项');
  check(await page.locator('.empty-state').count() === 1, '首次打开显示空状态');
  await shot(page, '00-home-empty');

  await createMath(page);

  await page.locator('.detail-header [data-action="back"]').click();
  await waitHome(page);
  check(await page.locator('.q-card').count() === 1, '首页出现 1 张错题卡片');
  await shot(page, '04-home-card');

  await page.fill('#home-search', '中值定理');
  await page.waitForTimeout(350);
  check(await page.locator('.q-card').count() === 1, '关键词搜索命中');
  await page.locator('[data-action="clear-search"]').click();

  await page.locator('.seg-btn').filter({ hasText: '英语' }).click();
  await page.waitForTimeout(200);
  check(await page.locator('.q-card').count() === 0, '切到英语后列表为空');
  check(await page.locator('.filter-btn.hidden').count() === 1, '英语科目隐藏错因筛选按钮');
  await shot(page, '05-home-english-filterless');

  await page.locator('.seg-btn').filter({ hasText: '高数' }).click();
  await page.waitForTimeout(200);
  await page.locator('.filter-btn').click();
  await page.waitForSelector('.sheet-panel');
  await page.locator('[data-filter-group="chapter"]').filter({ hasText: '第三章 中值定理' }).click();
  await shot(page, '06-filter-sheet');
  await page.locator('.sheet-footer .btn-primary').click();
  await page.waitForTimeout(300);
  check(await page.locator('.q-card').count() === 1, '章节筛选命中');

  await page.locator('.active-filter-chip, [data-remove-chapter]').first().click();
  await page.waitForTimeout(250);

  await page.locator('.q-card').click();
  await page.waitForSelector('.detail-screen');
  await page.locator('.detail-bottom [data-action="edit"]').click();
  await page.waitForSelector('.editor-screen');
  await page.fill('textarea[name="rightAnswer"]', '修正后的答案：使用 ε-δ 定义，注意先限制 δ≤1。');
  await page.locator('[data-save-main]').click();
  await page.waitForSelector('.detail-screen');
  check((await page.locator('.detail-body').innerText()).includes('修正后的答案'), '编辑后详情显示新答案');

  await page.locator('.detail-header [data-action="back"]').click();
  await waitHome(page);
  await page.locator('[data-theme-toggle]').click();
  await page.waitForTimeout(250);
  check(await page.locator('html').getAttribute('data-theme') === 'dark', '深色模式切换生效');
  await shot(page, '07-home-dark');

  await page.reload({ waitUntil: 'networkidle' });
  await waitHome(page);
  check(await page.locator('.q-card').count() === 1, '刷新后数据仍在');
  check(await page.locator('html').getAttribute('data-theme') === 'dark', '刷新后深色模式保持');

  await page.locator('[data-theme-toggle]').click();
  await page.waitForTimeout(200);

  // 英语单词
  await page.locator('.fab').click();
  await page.locator('.type-option').filter({ hasText: '英语单词' }).click();
  await page.waitForSelector('.editor-screen');
  await page.fill('input[name="word"]', 'derive');
  await page.fill('textarea[name="meaning"]', 'v. 获得；推导；起源于');
  await page.fill('textarea[name="example"]', 'We can derive the formula from the definition.');
  await shot(page, '08-editor-word');
  await page.locator('[data-save-main]').click();
  await page.waitForSelector('.detail-screen');
  check(await page.locator('.detail-title').innerText() === 'derive', '单词详情显示单词');
  await shot(page, '09-detail-word');

  // 英语长难句
  await page.locator('.detail-header [data-action="back"]').click();
  await waitHome(page);
  await page.locator('.seg-btn').filter({ hasText: '英语' }).click();
  await page.waitForTimeout(200);
  await page.locator('.fab').click();
  await page.locator('.type-option').filter({ hasText: '英语长难句' }).click();
  await page.waitForSelector('.editor-screen');
  await page.fill('textarea[name="sentence"]', 'What matters is not how much you know but how well you can use what you know.');
  await page.fill('textarea[name="structure"]', 'What matters 是主语从句；is not ... but ... 是表语结构。');
  await page.fill('textarea[name="translation"]', '重要的不是你知道多少，而是你能多好地运用你所知道的东西。');
  await page.locator('[data-save-main]').click();
  await page.waitForSelector('.detail-screen');
  await shot(page, '10-detail-sentence');

  await page.locator('.detail-header [data-action="back"]').click();
  await waitHome(page);
  check(await page.locator('.q-card').count() === 2, '英语列表有单词和长难句两张卡片');
  await shot(page, '11-home-english');

  // 删除单词
  await page.locator('.q-card').filter({ hasText: 'derive' }).click();
  await page.waitForSelector('.detail-screen');
  await page.locator('.detail-header [data-action="more"]').click();
  await page.waitForSelector('.action-menu-item');
  await page.locator('.action-menu-item').filter({ hasText: '删除这条记录' }).click();
  await page.waitForSelector('[data-confirm-ok]');
  await shot(page, '12-delete-confirm');
  await page.locator('[data-confirm-ok]').click();
  await waitHome(page);
  check(await page.locator('.q-card').count() === 1, '删除后英语列表只剩长难句');

  // 未保存离开保护
  await page.locator('.fab').click();
  await page.locator('.type-option').filter({ hasText: '英语单词' }).click();
  await page.fill('input[name="word"]', 'temporary');
  await page.locator('.page-header [data-action="back"]').click();
  await page.waitForSelector('[data-confirm-ok]');
  check((await page.locator('.modal-card').innerText()).includes('放弃'), '未保存返回时弹出确认');
  await page.locator('[data-confirm-cancel]').click();
  check(await page.locator('.editor-screen').count() === 1, '取消后留在编辑页');
  await page.locator('.page-header [data-action="back"]').click();
  await page.locator('[data-confirm-ok]').click();
  await waitHome(page);
  check(await page.locator('.q-card').count() === 1, '放弃后没有新增记录');

  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    navHeight: document.querySelector('.bottom-nav')?.getBoundingClientRect().height,
  }));
  check(layout.scrollWidth <= layout.innerWidth + 1, `首页无横向溢出 (${layout.scrollWidth}/${layout.innerWidth})`);
  check(layout.navHeight >= 56, `底部导航高度 ${Math.round(layout.navHeight)}px`);

  // 360 宽度布局检查
  await page.setViewportSize({ width: 360, height: 800 });
  await page.reload({ waitUntil: 'networkidle' });
  await waitHome(page);
  await page.locator('.q-card').filter({ hasText: '中值定理' }).first().click();
  await page.waitForSelector('.detail-screen');
  await shot(page, '13-detail-360');
  const layout360 = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    titleSize: getComputedStyle(document.querySelector('.detail-title')).fontSize,
  }));
  check(layout360.scrollWidth <= layout360.innerWidth + 1, `360 宽详情无横向溢出 (${layout360.scrollWidth}/${layout360.innerWidth})`);

  // 图片灯箱
  await page.locator('.detail-image').first().click();
  await page.waitForSelector('.lightbox');
  await shot(page, '14-lightbox');
  await page.keyboard.press('Escape');

  // 错误路由
  await page.goto(`${BASE}#/item/not-a-real-id`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.error-screen');
  check((await page.locator('.error-card').innerText()).includes('不存在'), '不存在的记录显示错误页');

  const finalState = await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('cuotiben-db');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const count = await new Promise((resolve, reject) => {
      const tx = db.transaction('items', 'readonly');
      const request = tx.objectStore('items').count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const images = await new Promise((resolve, reject) => {
      const tx = db.transaction('images', 'readonly');
      const request = tx.objectStore('images').count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return { count, images };
  });
  check(finalState.count === 2 && finalState.images === 1, `IndexedDB 最终有 2 条记录、1 张图片 (${JSON.stringify(finalState)})`);

  console.log('\nPAGE ERRORS:', errors.length ? errors : 'none');
  console.log('CONSOLE ERRORS:', consoleErrors.length ? consoleErrors : 'none');
  check(errors.length === 0, '无页面脚本错误');
  check(consoleErrors.filter((text) => (
    !text.includes('favicon')
    && !text.includes('这条记录不存在') // 由错误路由测试有意触发
  )).length === 0, '无控制台错误');

  await browser.close();
}

run().catch(async (error) => {
  console.error('\nTEST FAILED:', error);
  process.exitCode = 1;
});