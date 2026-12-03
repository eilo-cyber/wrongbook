import { openDB } from './db.js';
import { icon } from './icons.js';
import { startRouter } from './router.js';
import { initTheme } from './theme.js';
import { escapeHtml } from './utils.js';

function renderFatal(error) {
  console.error(error);
  const app = document.getElementById('app');
  if (!app) return;
  app.innerHTML = `
    <div class="fatal-screen">
      <div class="fatal-card">
        <div class="fatal-icon" aria-hidden="true">${icon('alert')}</div>
        <h1>应用没有启动成功</h1>
        <p>${escapeHtml(error?.message || '浏览器本地存储打开失败。')}</p>
        <p class="fatal-hint">可以尝试刷新页面；如果仍然不行，请换用最新版 Chrome、Edge 或 Safari。</p>
        <button type="button" class="btn btn-primary" id="fatal-reload">重新加载</button>
      </div>
    </div>
  `;
  app.querySelector('#fatal-reload')?.addEventListener('click', () => window.location.reload());
}

async function main() {
  initTheme();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('Service Worker 注册失败', error);
    });
  }

  window.addEventListener('unhandledrejection', (event) => {
    console.error('未处理的异步错误', event.reason);
  });

  try {
    await openDB();
    startRouter(document.getElementById('app'));
  } catch (error) {
    renderFatal(error);
  }
}

void main();