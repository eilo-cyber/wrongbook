import { icon } from '../icons.js';
import { renderBottomNav, setPageTitle } from '../ui.js';
import { escapeHtml } from '../utils.js';

const CONFIG = {
  notes: {
    title: '笔记',
    kicker: '把思路串起来',
    icon: 'note',
    badge: '第二批开放',
    heading: 'Markdown 笔记正在路上',
    description: '下一批会支持 Markdown、KaTeX 公式，还可以把笔记关联到具体错题。',
    roadmap: [
      'Markdown 编辑与预览',
      'KaTeX 公式渲染，如 $\\int_0^1 x^2dx$',
      '笔记关联错题，回顾时能一起看',
    ],
  },
  review: {
    title: '复习',
    kicker: '今天该复习了',
    icon: 'refresh',
    badge: '第二批开放',
    heading: '滑动复习正在路上',
    description: '下一批会加入右滑“会了”、左滑“没会”，并用简化版 SM-2 安排下次复习。',
    roadmap: [
      '今日待复习队列',
      '左右滑动判断掌握程度',
      '按间隔重复自动排期',
    ],
  },
  stats: {
    title: '统计',
    kicker: '看清薄弱点',
    icon: 'chart',
    badge: '第三批开放',
    heading: '学习统计正在路上',
    description: '第三批会用图表展示各科数量、错因分布和最需要补的章节。',
    roadmap: [
      '各科错题数量',
      '错因分布图',
      '薄弱章节排行',
    ],
  },
};

export function renderPlaceholder(kind) {
  const config = CONFIG[kind] || CONFIG.notes;
  setPageTitle(config.title);

  const el = document.createElement('div');
  el.className = 'screen placeholder-screen';
  el.innerHTML = `
    <header class="placeholder-header">
      <p class="brand-kicker">${escapeHtml(config.kicker)}</p>
      <h1>${escapeHtml(config.title)}</h1>
    </header>

    <main class="placeholder-content">
      <div class="placeholder-icon" aria-hidden="true">${icon(config.icon)}</div>
      <span class="placeholder-badge">${escapeHtml(config.badge)}</span>
      <h2>${escapeHtml(config.heading)}</h2>
      <p>${escapeHtml(config.description)}</p>
      <div class="roadmap">
        ${config.roadmap.map((item, index) => `
          <div class="roadmap-item">
            <span class="roadmap-num">${index + 1}</span>
            <span>${escapeHtml(item)}</span>
          </div>
        `).join('')}
      </div>
    </main>

    ${renderBottomNav(kind)}
  `;

  return { el, title: config.title };
}