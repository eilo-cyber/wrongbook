// 第三批 Playwright 自测：统计图表 + 导出导入 + PWA（manifest/SW/离线）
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

const PNG_1x1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) { passed += 1; console.log(`  ok  ${name}`); }
  else { failed += 1; console.log(`FAIL  ${name}`); }
}

const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN', acceptDownloads: true });
const page = await context.newPage();

const consoleErrors = [];
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
page.on('pageerror', (err) => consoleErrors.push(String(err)));

// 1. 首页 + 底部导航四 Tab
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForSelector('.home-content', { timeout: 15000 });
const navTexts = await page.$$eval('.bottom-nav .nav-item', (els) => els.map((e) => e.textContent.trim()));
check('底部导航含 错题/笔记/复习/统计', ['错题', '笔记', '复习', '统计'].every((t) => navTexts.includes(t)));

// manifest + SW 注册
const manifestHref = await page.getAttribute('link[rel="manifest"]', 'href');
check('存在 manifest 链接', !!manifestHref && manifestHref.includes('manifest.webmanifest'));
const swSupported = await page.evaluate(() => 'serviceWorker' in navigator);
check('浏览器支持 Service Worker', swSupported === true);

// 2. 写入统计种子数据（含一张图片）
await page.evaluate(async (pngB64) => {
  const dbp = indexedDB.open('cuotiben-db', 1);
  const db = await new Promise((res, rej) => { dbp.onsuccess = () => res(dbp.result); dbp.onerror = () => rej(dbp.error); });
  const tx = db.transaction(['items', 'images'], 'readwrite');
  const items = tx.objectStore('items');
  const images = tx.objectStore('images');
  const mk = (rec) => {
    const base = {
      subject: rec.subject, type: rec.type, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      review: { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, dueAt: null, lastReviewedAt: null }, dueAt: null,
    };
    return { ...base, ...rec };
  };
  items.put(mk({ id: 'm1', subject: 'math', type: 'math_wrong', chapter: '第一章 极限', causes: ['计算失误'], question: '求极限 lim(x→0) sin(x)/x', myAnswer: '0', rightAnswer: '1', images: ['img1'] }));
  items.put(mk({ id: 'm2', subject: 'math', type: 'math_wrong', chapter: '第二章 导数', causes: ['公式记错', '概念不清'], question: '求 f(x)=x² 的导数', myAnswer: 'x', rightAnswer: '2x', images: [] }));
  items.put(mk({ id: 'e1', subject: 'english', type: 'english_word', word: 'integral', meaning: '积分；整体的', example: 'The integral of x² is x³/3.', images: [] }));
  const bytes = Uint8Array.from(atob(pngB64), (c) => c.charCodeAt(0));
  images.put({ id: 'img1', itemId: 'm1', blob: new Blob([bytes], { type: 'image/png' }), mime: 'image/png', width: 1, height: 1, createdAt: new Date().toISOString() });
  await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
}, PNG_1x1);

// 3. 统计页：概览数字 + 三张图表
await page.goto(BASE + '#/stats', { waitUntil: 'networkidle' });
await page.waitForSelector('.stats-body', { timeout: 10000 });
await page.waitForTimeout(600);
const statNums = await page.$$eval('.stat-card .stat-num', (els) => els.map((e) => e.textContent.trim()));
check('概览卡 累计错题=2', statNums[0] === '2');
check('概览卡 今日待复习=0', statNums[1] === '0');
check('概览卡 正确率=—（无复习记录）', statNums[2] === '—');
check('概览卡 连续学习=0天', statNums[3] === '0天');

const chartCanvasCount = await page.$$eval('.chart-box canvas', (els) => els.length);
check('存在三张图表画布(各科/错因/薄弱章节)', chartCanvasCount === 3);
const chartLoaded = await page.evaluate(() => typeof window.Chart === 'function');
check('Chart.js 已加载', chartLoaded === true);
const byTypeSize = await page.evaluate(() => {
  const c = document.querySelector('[data-chart="byType"]');
  return { w: c.clientWidth, h: c.clientHeight };
});
check('图表画布有实际尺寸', byTypeSize.w > 100 && byTypeSize.h > 100);

// 4. 导出：下载 JSON 且含图片
await page.locator('[data-action="export"]').click();
const download = await page.waitForEvent('download', { timeout: 10000 });
const exportedName = download.suggestedFilename();
check('导出文件名为 错题本备份-*.json', /^错题本备份-\d{8}-\d{4}\.json$/.test(exportedName));
const exportPath = await download.path();
const exported = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
check('导出含 3 条 items', exported.items.length === 3);
check('导出含 1 张图片且为 dataUrl', exported.images.img1 && exported.images.img1.dataUrl.startsWith('data:image/png'));

// 5. 导入：修改 id 后导入，不覆盖已有
const modified = JSON.parse(JSON.stringify(exported));
const origM1 = exported.items.find((i) => i.id === 'm1');
modified.items = modified.items.map((i) => (i.id === 'm1' ? { ...i, id: 'm1-imported', images: ['img1-imported'] } : i));
modified.images['img1-imported'] = { ...modified.images.img1, id: 'img1-imported' };
delete modified.images.img1;
const importPath = path.join(shotDir, 'import.json');
fs.writeFileSync(importPath, JSON.stringify(modified));
await page.locator('#backup-file').setInputFiles(importPath);
const confirmBtn = page.locator('[data-confirm-ok]');
await confirmBtn.waitFor({ timeout: 5000 });
await confirmBtn.click();
await page.waitForTimeout(800);
const newTotal = await page.$$eval('.stat-card .stat-num', (els) => els[0].textContent.trim());
check('导入后 累计错题=3（新增1条，不覆盖）', newTotal === '3');

// 6. 图片随导入恢复（新增记录的图在 IndexedDB）
const importedImg = await page.evaluate(async () => {
  const dbp = indexedDB.open('cuotiben-db', 1);
  const db = await new Promise((res, rej) => { dbp.onsuccess = () => res(dbp.result); dbp.onerror = () => rej(dbp.error); });
  const tx = db.transaction('images', 'readonly');
  const req = tx.objectStore('images').get('img1-imported');
  return new Promise((res, rej) => { req.onsuccess = () => res(!!req.result); req.onerror = () => rej(req.error); });
});
check('导入的图片已写回 IndexedDB', importedImg === true);

// 7. 深色模式切换后图表仍在
await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
await page.waitForTimeout(400);
const darkChartCanvas = await page.$$eval('.chart-box canvas', (els) => els.length);
check('深色模式下图表画布仍在', darkChartCanvas === 3);

// 8. 360 宽无横向溢出
await page.setViewportSize({ width: 360, height: 800 });
await page.waitForTimeout(300);
const overflow360 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360 宽无横向溢出', overflow360 <= 0);

await page.screenshot({ path: path.join(shotDir, 'stats-360.png') });

// 9. 离线（Service Worker 回调后 server 断开仍能服务？这里仅验证 SW 已接管）
await page.goto(BASE, { waitUntil: 'networkidle' });
const swInfo = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return { supported: false };
  try {
    await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, rej) => setTimeout(() => rej(new Error('ready timeout')), 8000)),
    ]);
  } catch (e) {
    return { supported: true, readyError: String(e) };
  }
  const reg = await navigator.serviceWorker.getRegistration();
  return {
    supported: true,
    controller: !!navigator.serviceWorker.controller,
    active: !!(reg && reg.active),
    scope: reg ? reg.scope : null,
  };
});
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(400);
const swControlled = await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller));
console.log('  SW 状态:', JSON.stringify(swInfo));
check('页面已由 Service Worker 接管', swControlled === true);

// 控制台错误（排除 favicon 404 与已知无害警告）
const realErrors = consoleErrors.filter((e) => !e.includes('favicon') && !e.includes('404'));
check('无 JS 控制台/页面错误', realErrors.length === 0);
if (realErrors.length) console.log('  console errors:', realErrors.slice(0, 5));

console.log(`\n第三批自测：${passed} 通过 / ${failed} 失败`);
await browser.close();
process.exit(failed ? 1 : 0);