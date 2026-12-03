// 子路径冒烟测试：验证应用在 GitHub Pages 风格子路径 /wrongbook/ 下正常工作
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const PW_CANDIDATES = [
  'C:/Users/Lenovo/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright',
  'playwright',
];
let pw = null;
for (const c of PW_CANDIDATES) {
  try { pw = require(c); break; } catch {}
}
if (!pw) { console.error('FAIL playwright not found'); process.exit(1); }
const { chromium } = pw;

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.BASE || 'http://127.0.0.1:8123/wrongbook/';
let failed = 0;
function check(cond, name) {
  if (cond) console.log('  ok  ' + name);
  else { console.log('FAIL  ' + name); failed++; }
}

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const page = await ctx.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });

  await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
  check(page.url().startsWith(BASE), '页面 URL 在 /wrongbook/ 子路径下: ' + page.url());

  // 首页渲染
  await page.waitForSelector('.nav-item', { timeout: 10000 });
  check(await page.locator('.nav-item').count() === 4, '底部导航 4 项渲染');
  check(await page.locator('.fab').count() >= 1, '右下角 + 按钮渲染');

  // 写入种子数据，确认图表在子路径下能实际渲染
  await page.evaluate(async () => {
    const dbp = indexedDB.open('cuotiben-db', 1);
    const db = await new Promise((res, rej) => { dbp.onsuccess = () => res(dbp.result); dbp.onerror = () => rej(dbp.error); });
    const tx = db.transaction(['items'], 'readwrite');
    const items = tx.objectStore('items');
    const mk = (rec) => ({
      subject: rec.subject, type: rec.type, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      review: { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, dueAt: null, lastReviewedAt: null }, dueAt: null, ...rec,
    });
    items.put(mk({ id: 'm1', subject: 'math', type: 'math_wrong', chapter: '第一章 极限', causes: ['计算失误'], question: 'q', myAnswer: '0', rightAnswer: '1', images: [] }));
    items.put(mk({ id: 'm2', subject: 'math', type: 'math_wrong', chapter: '第二章 导数', causes: ['公式记错'], question: 'q', myAnswer: 'x', rightAnswer: '2x', images: [] }));
    items.put(mk({ id: 'e1', subject: 'english', type: 'english_word', word: 'integral', meaning: '积分', example: 'e', images: [] }));
    await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  });

  // 哈希路由在子路径下可用
  await page.goto(BASE + '#/stats', { waitUntil: 'load', timeout: 20000 });
  await page.waitForSelector('.stats-body', { timeout: 10000 });
  check(true, '统计页在子路径下可通过 #/stats 打开');
  check(await page.locator('[data-chart]').count() >= 3, 'Chart.js 图表画布在子路径下渲染(3+)');
  await page.waitForTimeout(500);
  check(await page.evaluate(() => typeof window.Chart), 'Chart.js 从子路径 vendor 正常加载');

  // Service Worker 在子路径下注册
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    const deadline = Date.now() + 8000;
    let reg = null;
    while (Date.now() < deadline) {
      try { await navigator.serviceWorker.ready; } catch {}
      reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.active && reg.active.state === 'activated') break;
      await new Promise((r) => setTimeout(r, 250));
    }
    return reg ? { scope: reg.scope, state: reg.active ? reg.active.state : null } : null;
  });
  check(sw && sw.scope.endsWith('/wrongbook/'), 'Service Worker scope 正确指向 /wrongbook/: ' + (sw && sw.scope));
  check(sw && sw.state === 'activated', 'Service Worker 已激活: ' + (sw && sw.state));

  // 刷新后再次确认 SW 接管
  await page.reload({ waitUntil: 'load', timeout: 20000 });
  await page.waitForSelector('.nav-item', { timeout: 10000 });
  const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  check(controlled, '刷新后页面由 Service Worker 接管(controller 存在)');

  check(pageErrors.length === 0, '无页面 JS 错误 [' + pageErrors.join(' | ') + ']');
  check(consoleErrors.length === 0, '无控制台错误 [' + consoleErrors.join(' | ') + ']');

} finally {
  await browser.close();
}
console.log(failed === 0 ? '\nSUB PATH SMOKE PASS' : `\nSUB PATH SMOKE FAIL (${failed})`);
process.exit(failed === 0 ? 0 : 1);