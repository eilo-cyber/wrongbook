import { loadItems, getCounts, dueToday } from '../store.js';
import { causeCounts, chapterOptions } from '../templates.js';
import { icon } from '../icons.js';
import { confirmDialog, renderBottomNav, setPageTitle, showToast } from '../ui.js';
import { makeBar, makeDoughnut, destroyCharts, palette } from '../charts.js';
import { exportBackup, importBackup } from '../backup.js';
import { nextPaint } from '../utils.js';

export async function renderStats() {
  setPageTitle('统计');
  const items = await loadItems();
  const counts = getCounts(items);
  const dueCount = dueToday(items).length;
  const causes = causeCounts(items).filter((c) => c.count > 0);
  const chapters = chapterOptions(items)
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);

  const el = document.createElement('div');
  let destroyed = false;

  function build() {
    const hasAny = counts.total > 0;
    const chapterBoxHeight = Math.max(180, Math.min(400, 46 + chapters.length * 36));

    el.innerHTML = `
      <div class="screen stats-screen">
        <div class="page-header">
          <span class="header-spacer"></span>
          <div class="page-heading">
            <span class="page-kicker">${hasAny ? '薄弱点一目了然' : '开始记录吧'}</span>
            <h1>统计</h1>
          </div>
          <span class="header-spacer"></span>
        </div>

        <main class="stats-body">
          <div class="stat-grid">
            <div class="stat-card">
              <span class="stat-num">${counts.total}</span>
              <span class="stat-label">全部记录</span>
            </div>
            <div class="stat-card">
              <span class="stat-num">${counts.bySubject.math}</span>
              <span class="stat-label">高数</span>
            </div>
            <div class="stat-card">
              <span class="stat-num">${counts.bySubject.english}</span>
              <span class="stat-label">英语</span>
            </div>
            <div class="stat-card stat-card-accent">
              <span class="stat-num">${dueCount}</span>
              <span class="stat-label">今日待复习</span>
            </div>
          </div>

          ${!hasAny ? `
            <div class="empty-note">
              <span class="empty-emoji">📊</span>
              <p>还没有数据，先去录几道题吧。</p>
            </div>` : ''}

          <div class="chart-card${hasAny ? '' : ' hidden'}">
            <h2 class="chart-title">各科分布</h2>
            <div class="chart-box chart-box-sm"><canvas data-chart="byType"></canvas></div>
          </div>

          ${counts.byType.math_wrong > 0 ? `
            <div class="chart-card">
              <h2 class="chart-title">错因分布</h2>
              <p class="chart-sub">高数错题的出错原因</p>
              <div class="chart-box"><canvas data-chart="causes"></canvas></div>
            </div>` : ''}

          ${chapters.length ? `
            <div class="chart-card">
              <h2 class="chart-title">薄弱章节</h2>
              <p class="chart-sub">按高数错题数量排序（最多显示 10 个）</p>
              <div class="chart-box" style="height:${chapterBoxHeight}px"><canvas data-chart="chapters"></canvas></div>
            </div>` : ''}

          <div class="chart-card">
            <h2 class="chart-title">数据备份</h2>
            <p class="chart-sub">数据只存在本机浏览器，建议定期导出；换手机时导入即可（不覆盖已有记录）。</p>
            <div class="backup-actions">
              <button type="button" class="btn btn-secondary backup-btn" data-action="export">${icon('download')}<span>导出全部</span></button>
              <button type="button" class="btn btn-secondary backup-btn" data-action="import">${icon('upload')}<span>导入 JSON</span></button>
            </div>
            <input type="file" id="backup-file" accept=".json,application/json" hidden>
          </div>
        </main>

        ${renderBottomNav('stats')}
      </div>
    `;
    bind();
  }

  function drawCharts() {
    destroyCharts();
    const pal = palette();

    const typeSegments = [
      { label: '高数错题', value: counts.byType.math_wrong, color: pal.math },
      { label: '英语单词', value: counts.byType.english_word, color: pal.english },
      { label: '英语长难句', value: counts.byType.english_sentence, color: pal.success },
    ].filter((s) => s.value > 0);

    const byType = el.querySelector('[data-chart="byType"]');
    if (byType && typeSegments.length) {
      makeDoughnut(byType, {
        labels: typeSegments.map((s) => s.label),
        data: typeSegments.map((s) => s.value),
        colors: typeSegments.map((s) => s.color),
      });
    }

    const causesCanvas = el.querySelector('[data-chart="causes"]');
    if (causesCanvas && causes.length) {
      makeBar(causesCanvas, {
        labels: causes.map((c) => c.value),
        data: causes.map((c) => c.count),
        color: pal.math,
      });
    }

    const chaptersCanvas = el.querySelector('[data-chart="chapters"]');
    if (chaptersCanvas && chapters.length) {
      makeBar(chaptersCanvas, {
        labels: chapters.slice(0, 10).map((c) => c.value),
        data: chapters.slice(0, 10).map((c) => c.count),
        color: pal.math,
        horizontal: true,
      });
    }
  }

  function bind() {
    el.querySelector('[data-action="export"]')?.addEventListener('click', () => onExport());
    el.querySelector('[data-action="import"]')?.addEventListener('click', () => {
      el.querySelector('#backup-file')?.click();
    });
    el.querySelector('#backup-file')?.addEventListener('change', (event) => onImport(event));
  }

  async function onExport() {
    try {
      const filename = await exportBackup();
      showToast(`已导出：${filename}`, { duration: 2400 });
    } catch (error) {
      showToast(error?.message || '导出失败', { type: 'error' });
    }
  }

  async function onImport(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const ok = await confirmDialog({
      title: '导入备份？',
      message: '会新增备份里的记录和图片，已存在的记录不会被覆盖。',
      confirmText: '开始导入',
      cancelText: '取消',
    });
    if (!ok) return;
    try {
      const result = await importBackup(file);
      const parts = [];
      if (result.addedItems) parts.push(`新增错题/单词 ${result.addedItems} 条`);
      if (result.addedNotes) parts.push(`新增笔记 ${result.addedNotes} 条`);
      if (result.skippedItems || result.skippedNotes) parts.push(`跳过已存在 ${result.skippedItems + result.skippedNotes} 条`);
      showToast(parts.length ? parts.join('，') : '没有可导入的新数据', { duration: 2800 });
      window.location.hash = `#/stats?refresh=${Date.now()}`;
    } catch (error) {
      showToast(error?.message || '导入失败', { type: 'error' });
    }
  }

  const onThemeChange = () => { if (!destroyed) drawCharts(); };

  build();
  window.addEventListener('themechange', onThemeChange);

  return {
    el,
    title: '统计',
    afterMount() {
      nextPaint().then(() => {
        if (destroyed) return;
        drawCharts();
      });
    },
    destroy() {
      destroyed = true;
      window.removeEventListener('themechange', onThemeChange);
      destroyCharts();
    },
  };
}