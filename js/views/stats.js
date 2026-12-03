import { loadItems, getCounts, dueToday } from '../store.js';
import { causeCounts, chapterOptions, getItemTitle } from '../templates.js';
import { icon } from '../icons.js';
import {
  confirmDialog,
  renderBottomNav,
  setPageTitle,
  showToast,
} from '../ui.js';
import { makeBar, makeDoughnut, destroyCharts, palette } from '../charts.js';
import { exportBackup, importBackup } from '../backup.js';
import { nextPaint, escapeHtml } from '../utils.js';
import {
  accuracy,
  currentStreak,
  dayCount,
  loadLearningStats,
  localDateKey,
} from '../learning.js';

export async function renderStats() {
  setPageTitle('统计');
  const items = await loadItems();
  const counts = getCounts(items);
  const dueCount = dueToday(items).length;
  const causes = causeCounts(items).filter((c) => c.count > 0);
  const chapters = chapterOptions(items)
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);

  const learning = await loadLearningStats();
  const rate = accuracy(learning);
  const streak = currentStreak(learning);
  const totalWrong = counts.byType.math_wrong;

  const topCauses = causes.slice().sort((a, b) => b.count - a.count);
  const topChapters = chapters.slice().sort((a, b) => b.count - a.count);
  const topCause = topCauses[0];
  const topChapter = topChapters[0];

  let recItems = [];
  if (topChapter) {
    recItems = items.filter(
      (item) => item.type === 'math_wrong' && String(item.chapter ?? '').trim() === topChapter.value,
    );
  }
  if (recItems.length < 3 && topCause) {
    recItems = items.filter(
      (item) => item.type === 'math_wrong' && Array.isArray(item.causes) && item.causes.includes(topCause.value),
    );
  }
  recItems = recItems.slice(0, 5);

  const el = document.createElement('div');
  let destroyed = false;

  function build() {
    const hasAny = counts.total > 0;
    const chapterBoxHeight = Math.max(180, Math.min(400, 46 + chapters.length * 36));

    let insightHtml = '';
    if (totalWrong > 0) {
      if (topCause || topChapter) {
        const bits = [];
        if (topChapter) bits.push(`最薄弱的章节是「${escapeHtml(topChapter.value)}」（${topChapter.count} 道错题）`);
        if (topCause) bits.push(`最常犯的错因是「${escapeHtml(topCause.value)}」（${topCause.count} 次）`);
        insightHtml = `<p class="insight-text">${bits.join('，')}。建议集中重做这个章节的同类题，并在订正时标注清楚错因。</p>`;
      } else {
        insightHtml = '<p class="insight-text">错题还不多。多标注错因（概念不清 / 计算失误等），这里会给出更有针对性的建议。</p>';
      }
    }

    const recHtml = recItems.length
      ? `
        <div class="rec-section">
          <h3 class="insight-sub">${icon('target')}同类题推荐</h3>
          <p class="insight-note">先从现有的错题里挑几道同章节 / 同错因的题再练一遍。</p>
          <div class="rec-list">
            ${recItems.map((item) => `
              <button type="button" class="rec-item" data-rec-id="${escapeHtml(item.id)}">
                <span class="rec-title">${escapeHtml(getItemTitle(item))}</span>
                <span class="rec-meta">${escapeHtml(item.chapter || '')}${Array.isArray(item.causes) && item.causes.length ? ` · ${escapeHtml(item.causes.join('、'))}` : ''}</span>
              </button>
            `).join('')}
          </div>
        </div>
      ` : '';

    el.innerHTML = `
      <div class="screen stats-screen">
        <div class="page-header">
          <span class="header-spacer"></span>
          <div class="page-heading">
            <span class="page-kicker">${hasAny ? '学习成果一目了然' : '开始记录吧'}</span>
            <h1>统计</h1>
          </div>
          <span class="header-spacer"></span>
        </div>

        <main class="stats-body">
          <div class="stat-grid">
            <div class="stat-card">
              <span class="stat-num">${totalWrong}</span>
              <span class="stat-label">累计错题</span>
            </div>
            <div class="stat-card stat-card-accent">
              <span class="stat-num">${dueCount}</span>
              <span class="stat-label">今日待复习</span>
            </div>
            <div class="stat-card">
              <span class="stat-num">${rate == null ? '—' : `${rate}%`}</span>
              <span class="stat-label">正确率</span>
            </div>
            <div class="stat-card">
              <span class="stat-num">${streak}<span class="stat-unit">天</span></span>
              <span class="stat-label">连续学习</span>
            </div>
          </div>

          ${totalWrong > 0 ? `
            <div class="chart-card insight-card">
              <h2 class="chart-title">${icon('flame')}本机智能分析</h2>
              <p class="chart-sub">基于你的错题和复习记录，自动找出薄弱点（数据不出手机）。</p>
              ${insightHtml}
              ${recHtml}
            </div>` : ''}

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

          ${hasAny ? `
            <div class="chart-card">
              <h2 class="chart-title">${icon('calendar')}复习日历</h2>
              <p class="chart-sub">数字是当天到期复习的条数，到点记得来复习。</p>
              ${buildCalendar(items)}
            </div>` : ''}

          ${hasAny ? `
            <div class="chart-card">
              <h2 class="chart-title">${icon('flame')}打卡热力图</h2>
              <p class="chart-sub">最近 15 周每天的学习次数，颜色越深说明那天练得越多。</p>
              ${buildHeatmap(learning)}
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

  function buildCalendar(sourceItems) {
    const now = new Date();
    const todayKey = localDateKey(now);
    const year = now.getFullYear();
    const month = now.getMonth();

    const dueMap = new Map();
    sourceItems.forEach((item) => {
      if (!item.dueAt) return;
      const dueKey = localDateKey(new Date(item.dueAt));
      const key = dueKey < todayKey ? todayKey : dueKey; // 已逾期的都归到“今天”
      dueMap.set(key, (dueMap.get(key) || 0) + 1);
    });

    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // 周一 = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push('<div class="cal-cell cal-blank"></div>');
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = localDateKey(new Date(year, month, d));
      const count = dueMap.get(key) || 0;
      const isToday = key === todayKey;
      cells.push(`
        <div class="cal-cell${isToday ? ' cal-today' : ''}${count ? ' cal-has' : ''}">
          <span class="cal-day">${d}</span>
          ${count ? `<span class="cal-count">${count}</span>` : ''}
        </div>
      `);
    }

    return `
      <div class="cal-head">
        <strong>${year} 年 ${month + 1} 月</strong>
        <span>${dueMap.size ? `本月共 ${[...dueMap.values()].reduce((a, b) => a + b, 0)} 条待复习` : '本月暂无复习安排'}</span>
      </div>
      <div class="cal-weekdays">${['一', '二', '三', '四', '五', '六', '日'].map((w) => `<span>${w}</span>`).join('')}</div>
      <div class="cal-grid">${cells.join('')}</div>
    `;
  }

  // 学习打卡热力图：以本周周一为最后一列，往前推 15 周，7 行（周一~周日）。
  function buildHeatmap(learningStats) {
    const weeks = 15;
    const now = new Date();
    const todayKey = localDateKey(now);
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekday = (todayMidnight.getDay() + 6) % 7; // 周一 = 0
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - weekday - (weeks - 1) * 7);

    const levelOf = (count) => {
      if (count <= 0) return 0;
      if (count === 1) return 1;
      if (count <= 3) return 2;
      if (count <= 5) return 3;
      return 4;
    };

    const cells = [];
    let activeDays = 0;
    let totalTimes = 0;
    for (let col = 0; col < weeks; col += 1) {
      for (let row = 0; row < 7; row += 1) {
        const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + col * 7 + row);
        const key = localDateKey(day);
        if (key > todayKey) {
          cells.push('<span class="hm-cell hm-future" aria-hidden="true"></span>');
          continue;
        }
        const count = dayCount(learningStats, key);
        if (count > 0) {
          activeDays += 1;
          totalTimes += count;
        }
        cells.push(`<span class="hm-cell hm-l${levelOf(count)}" title="${escapeHtml(key)} 学习 ${count} 次" aria-hidden="true"></span>`);
      }
    }

    return `
      <div class="heatmap" role="img" aria-label="近 15 周学习打卡热力图，共 ${activeDays} 天有学习记录">
        ${cells.join('')}
      </div>
      <div class="hm-foot">
        <span>共 ${activeDays} 天有学习记录 · ${totalTimes} 次</span>
        <span class="hm-legend">少
          <span class="hm-cell hm-l0"></span><span class="hm-cell hm-l1"></span><span class="hm-cell hm-l2"></span><span class="hm-cell hm-l3"></span><span class="hm-cell hm-l4"></span>
        多</span>
      </div>
    `;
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
    el.querySelectorAll('[data-rec-id]').forEach((button) => {
      button.addEventListener('click', () => {
        window.location.hash = `#/item/${encodeURIComponent(button.dataset.recId)}`;
      });
    });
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