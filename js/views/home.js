import {
  activeFilterCount,
  dueToday,
  filterItems,
  getCounts,
  loadItems,
} from '../store.js';
import {
  SUBJECT_LIST,
  TYPES,
  TYPE_LIST,
  causeCounts,
  chapterOptions,
  getItemSubtitle,
  getItemTitle,
} from '../templates.js';
import {
  dismissBackupReminder,
  getBackupStatus,
  shouldRemindBackup,
} from '../backup.js';
import { icon } from '../icons.js';
import { themeIcon, toggleTheme } from '../theme.js';
import { debounce, escapeHtml, formatRelativeTime } from '../utils.js';
import {
  openSheet,
  renderBottomNav,
  setPageTitle,
  showToast,
} from '../ui.js';

const state = {
  subject: 'all',
  query: '',
  chapters: new Set(),
  causes: new Set(),
  items: [],
};

function hasActiveFilters() {
  return activeFilterCount(state.chapters, state.causes) > 0;
}

function subjectCountLabel(counts, subject) {
  if (subject === 'math') return `高数错题 ${counts.byType.math_wrong}`;
  if (subject === 'english') {
    return `单词 ${counts.byType.english_word} · 长难句 ${counts.byType.english_sentence}`;
  }
  return `高数 ${counts.bySubject.math} · 英语 ${counts.bySubject.english}`;
}

function cardHTML(item) {
  const type = TYPES[item.type];
  if (!type) return '';
  const title = escapeHtml(getItemTitle(item));
  const subtitle = escapeHtml(getItemSubtitle(item));
  const imageCount = Array.isArray(item.images) ? item.images.length : 0;
  const titleClass = item.type === 'english_word'
    ? ' is-word'
    : item.type === 'english_sentence'
      ? ' is-sentence'
      : '';

  const chips = [];
  if (item.subject === 'math') {
    if (item.chapter) chips.push(`<span class="meta-chip">${escapeHtml(item.chapter)}</span>`);
    (Array.isArray(item.causes) ? item.causes : []).slice(0, 2).forEach((cause) => {
      chips.push(`<span class="meta-chip cause">${escapeHtml(cause)}</span>`);
    });
  }

  return `
    <article class="q-card ${type.accent} ${item.type}" data-item-id="${escapeHtml(item.id)}" role="button" tabindex="0" aria-label="打开：${title}">
      <div class="card-head">
        <div class="card-head-left">
          <span class="pill ${item.subject === 'math' ? 'pill-math' : 'pill-english'}">${escapeHtml(type.shortLabel)}</span>
        </div>
        <time class="card-time" datetime="${escapeHtml(item.updatedAt || item.createdAt)}">${escapeHtml(formatRelativeTime(item.updatedAt || item.createdAt))}</time>
      </div>
      <h2 class="card-title${titleClass}">${title}</h2>
      ${item.type !== 'math_wrong' && subtitle ? `<p class="card-sub">${subtitle}</p>` : ''}
      ${(chips.length || imageCount) ? `
        <div class="card-foot">
          ${chips.join('')}
          ${imageCount ? `<span class="image-count">${icon('image')}${imageCount} 张</span>` : ''}
        </div>
      ` : ''}
    </article>
  `;
}

function emptyHTML() {
  const hasAnyItems = state.items.length > 0;
  if (!hasAnyItems) {
    const subjectText = state.subject === 'english' ? '英语' : state.subject === 'math' ? '高数' : '';
    return `
      <div class="empty-state">
        <div class="empty-art" aria-hidden="true">${icon('book')}</div>
        <h2>还没有${subjectText ? escapeHtml(subjectText) : ''}记录</h2>
        <p>把第一道错题、第一个单词或第一句长难句记下来。数据只保存在这台手机上。</p>
        <button type="button" class="btn btn-primary" data-action="new">${icon('plus')}开始记录</button>
      </div>
    `;
  }
  return `
    <div class="result-empty">
      <div class="empty-mini" aria-hidden="true">${icon('search')}</div>
      <h2>没有找到符合条件的记录</h2>
      <p>换一个关键词，或者清除筛选条件再试试。</p>
      <button type="button" class="btn btn-secondary" data-action="clear-all">清除搜索和筛选</button>
    </div>
  `;
}

function renderActiveFilters(container) {
  if (!container) return;
  const items = [];
  state.chapters.forEach((chapter) => {
    items.push(`
      <button type="button" class="af-chip" data-remove-chapter="${escapeHtml(chapter)}">
        ${escapeHtml(chapter)}${icon('x')}
      </button>
    `);
  });
  state.causes.forEach((cause) => {
    items.push(`
      <button type="button" class="af-chip" data-remove-cause="${escapeHtml(cause)}">
        ${escapeHtml(cause)}${icon('x')}
      </button>
    `);
  });

  if (!items.length) {
    container.innerHTML = '';
    container.classList.add('hidden');
    return;
  }

  container.classList.remove('hidden');
  container.innerHTML = `${items.join('')}<button type="button" class="clear-filters" data-action="clear-filters">全部清除</button>`;
}

function openTypePicker() {
  const body = document.createElement('div');
  body.className = 'type-list';

  TYPE_LIST.forEach((type) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'type-option';
    button.innerHTML = `
      <span class="type-symbol ${type.accent}">${escapeHtml(type.symbol)}</span>
      <span class="type-copy">
        <strong>${escapeHtml(type.label)}</strong>
        <span>${escapeHtml(type.description)}</span>
      </span>
      <span class="type-arrow">${icon('chevron-right')}</span>
    `;
    button.addEventListener('click', () => {
      window.location.hash = `#/new/${type.id}`;
    });
    body.append(button);
  });

  openSheet({
    title: '记什么？',
    subtitle: '先选类型，再按模板填写',
    body,
    showClose: true,
    onMount: ({ panel }) => {
      panel.querySelector('.type-option')?.focus({ preventScroll: true });
    },
  });
}

function openFilterSheet(onApply) {
  const draftChapters = new Set(state.chapters);
  const draftCauses = new Set(state.causes);

  const chapterList = chapterOptions(state.items, state.subject);
  const causeList = causeCounts(state.items, state.subject);

  const body = document.createElement('div');
  body.innerHTML = `
    ${chapterList.length ? `
      <section class="filter-group">
        <h3>章节 <span>可多选</span></h3>
        <div class="filter-options" data-group="chapter">
          ${chapterList.map((option) => `
            <button type="button" class="filter-option" data-filter-group="chapter" data-filter-value="${escapeHtml(option.value)}" aria-pressed="${draftChapters.has(option.value)}">
              ${escapeHtml(option.value)} <em>${option.count}</em>
            </button>
          `).join('')}
        </div>
      </section>
    ` : ''}
    ${causeList.some((option) => option.count > 0) ? `
      <section class="filter-group">
        <h3>错因 <span>可多选</span></h3>
        <div class="filter-options" data-group="cause">
          ${causeList.map((option) => `
            <button type="button" class="filter-option" data-filter-group="cause" data-filter-value="${escapeHtml(option.value)}" aria-pressed="${draftCauses.has(option.value)}"${option.count === 0 ? ' disabled' : ''}>
              ${escapeHtml(option.value)} <em>${option.count}</em>
            </button>
          `).join('')}
        </div>
      </section>
    ` : ''}
    ${(!chapterList.length && !causeList.some((option) => option.count > 0)) ? '<div class="filter-empty">当前科目还没有可筛选的章节或错因。</div>' : ''}
  `;

  const footer = document.createElement('div');
  footer.style.display = 'contents';
  footer.innerHTML = `
    <button type="button" class="btn btn-secondary" data-filter-reset>清除</button>
    <button type="button" class="btn btn-primary" data-filter-apply>查看结果</button>
  `;
  const resetButton = footer.querySelector('[data-filter-reset]');
  const applyButton = footer.querySelector('[data-filter-apply]');

  const countResults = () => filterItems(state.items, {
    subject: state.subject,
    query: state.query,
    chapters: draftChapters,
    causes: draftCauses,
  }).length;

  const updateApply = () => {
    applyButton.textContent = `查看 ${countResults()} 条`;
  };

  const updateOptionStates = () => {
    body.querySelectorAll('[data-filter-group="chapter"]').forEach((button) => {
      button.setAttribute('aria-pressed', String(draftChapters.has(button.dataset.filterValue)));
    });
    body.querySelectorAll('[data-filter-group="cause"]').forEach((button) => {
      button.setAttribute('aria-pressed', String(draftCauses.has(button.dataset.filterValue)));
    });
  };

  body.addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter-value]');
    if (!button || button.disabled) return;
    const value = button.dataset.filterValue;
    if (button.dataset.filterGroup === 'chapter') {
      if (draftChapters.has(value)) draftChapters.delete(value);
      else draftChapters.add(value);
    } else if (draftCauses.has(value)) {
      draftCauses.delete(value);
    } else {
      draftCauses.add(value);
    }
    button.setAttribute('aria-pressed', String(
      button.dataset.filterGroup === 'chapter' ? draftChapters.has(value) : draftCauses.has(value),
    ));
    updateApply();
  });

  resetButton.addEventListener('click', () => {
    draftChapters.clear();
    draftCauses.clear();
    updateOptionStates();
    updateApply();
  });

  let sheet = null;
  applyButton.addEventListener('click', () => {
    state.chapters = new Set(draftChapters);
    state.causes = new Set(draftCauses);
    sheet?.close();
    onApply?.();
  });

  updateApply();
  sheet = openSheet({
    title: '筛选',
    subtitle: '按章节或错因缩小范围',
    body,
    footer,
  });
}

function openCard(id) {
  if (!id) return;
  window.location.hash = `#/item/${encodeURIComponent(id)}`;
}

export async function renderHome() {
  setPageTitle('错题笔记本');
  const items = await loadItems();
  state.items = items;
  const dueCount = dueToday(items).length;
  const quizCount = items.filter((item) => item.type === 'math_wrong').length;
  const spellCount = items.filter((item) => item.type === 'english_word').length;
  const backupStatus = await getBackupStatus();
  const showBackupReminder = shouldRemindBackup({ itemCount: items.length, ...backupStatus });

  const el = document.createElement('div');
  el.className = 'screen home-screen';
  el.innerHTML = `
    <header class="home-header">
      <div class="brand-row">
        <div>
          <p class="brand-kicker">每天进步一点点</p>
          <h1 class="brand-title">错题笔记本<span class="brand-dot">.</span></h1>
        </div>
        <button type="button" class="icon-btn theme-btn" data-theme-toggle aria-label="切换深色模式">${themeIcon()}</button>
      </div>

      <div class="segmented" role="tablist" aria-label="选择科目">
        ${SUBJECT_LIST.map((subject) => `
          <button type="button" class="seg-btn${state.subject === subject.id ? ' active' : ''}" data-subject="${subject.id}" role="tab" aria-selected="${state.subject === subject.id}">${subject.label}</button>
        `).join('')}
      </div>

      <div class="search-row${state.subject === 'english' ? ' no-filter' : ''}">
        <label class="search-box">
          ${icon('search')}
          <input id="home-search" class="search-input" type="search" placeholder="搜索题目、单词、章节…" autocomplete="off" enterkeyhint="search" value="${escapeHtml(state.query)}" aria-label="搜索记录">
          <button type="button" class="clear-search hidden" data-action="clear-search" aria-label="清除搜索">${icon('x')}</button>
        </label>
        <button type="button" class="filter-btn${hasActiveFilters() ? ' active' : ''}${state.subject === 'english' ? ' hidden' : ''}" data-action="filter" aria-label="筛选">
          ${icon('filter')}
          ${hasActiveFilters() ? `<span class="filter-count">${activeFilterCount(state.chapters, state.causes)}</span>` : ''}
        </button>
      </div>

      <div id="active-filters" class="active-filters${hasActiveFilters() ? '' : ' hidden'}"></div>
    </header>

    <main class="home-content">
      ${items.length ? `
        <button type="button" class="review-banner" data-action="review">
          <span class="review-banner-icon" aria-hidden="true">${icon('refresh')}</span>
          <span class="review-banner-copy">
            <strong>${dueCount ? `今日待复习 ${dueCount} 条` : '今天都复习完了'}</strong>
            <span>${dueCount ? '点击开始滑动复习' : '到点再来，或者先去记录'}</span>
          </span>
          ${icon('chevron-right')}
        </button>
      ` : ''}
      ${quizCount ? `
        <button type="button" class="quiz-banner" data-action="quiz">
          <span class="review-banner-icon" aria-hidden="true">${icon('dice')}</span>
          <span class="review-banner-copy">
            <strong>随机抽题 · ${quizCount} 道</strong>
            <span>遮住答案，把做错的题重新做一遍</span>
          </span>
          ${icon('chevron-right')}
        </button>
      ` : ''}
      ${spellCount ? `
        <button type="button" class="quiz-banner spell-banner" data-action="spell">
          <span class="review-banner-icon" aria-hidden="true">${icon('spell')}</span>
          <span class="review-banner-copy">
            <strong>拼写练习 · ${spellCount} 个单词</strong>
            <span>听发音、看中文，把英文单词拼出来</span>
          </span>
          ${icon('chevron-right')}
        </button>
      ` : ''}
      ${showBackupReminder ? `
        <div class="backup-banner">
          <button type="button" class="backup-banner-main" data-action="backup">
            <span class="review-banner-icon" aria-hidden="true">${icon('download')}</span>
            <span class="review-banner-copy">
              <strong>该备份一下了</strong>
              <span>${backupStatus.lastBackupAt ? `上一次备份是 ${backupStatus.daysSinceBackup} 天前` : '还没有备份过，换手机或清缓存会丢数据'}</span>
            </span>
            ${icon('chevron-right')}
          </button>
          <button type="button" class="backup-banner-later" data-action="backup-later">稍后</button>
        </div>
      ` : ''}
      <div class="list-meta">
        <span id="list-count"></span>
        <span id="list-breakdown"></span>
      </div>
      <section id="card-list" class="card-list" aria-label="记录列表"></section>
    </main>

    <button type="button" class="fab" data-action="new" aria-label="新建记录">${icon('plus')}</button>
    ${renderBottomNav('home')}
  `;

  const searchInput = el.querySelector('#home-search');
  const clearSearchButton = el.querySelector('[data-action="clear-search"]');
  const activeFilterContainer = el.querySelector('#active-filters');
  const list = el.querySelector('#card-list');
  const listCount = el.querySelector('#list-count');
  const listBreakdown = el.querySelector('#list-breakdown');
  const filterButton = el.querySelector('[data-action="filter"]');
  const searchRow = el.querySelector('.search-row');

  const updateList = () => {
    const filtered = filterItems(state.items, {
      subject: state.subject,
      query: state.query,
      chapters: state.chapters,
      causes: state.causes,
    });
    const subjectItems = state.items.filter((item) => state.subject === 'all' || item.subject === state.subject);
    const counts = getCounts(state.items);
    const filtering = state.query.trim() || hasActiveFilters();

    listCount.innerHTML = filtering
      ? `筛出 <strong>${filtered.length}</strong> / ${subjectItems.length} 条`
      : `<strong>${filtered.length}</strong> 条记录`;
    listBreakdown.textContent = subjectCountLabel(counts, state.subject);

    if (!filtered.length) {
      list.innerHTML = emptyHTML();
    } else {
      list.innerHTML = filtered.map(cardHTML).join('');
    }
  };

  const updateFilterButton = () => {
    const count = activeFilterCount(state.chapters, state.causes);
    filterButton.classList.toggle('active', count > 0);
    filterButton.innerHTML = `${icon('filter')}${count ? `<span class="filter-count">${count}</span>` : ''}`;
    filterButton.setAttribute('aria-label', count ? `筛选，已选 ${count} 项` : '筛选');
    filterButton.classList.toggle('hidden', state.subject === 'english');
    searchRow.classList.toggle('no-filter', state.subject === 'english');
    renderActiveFilters(activeFilterContainer);
  };

  const updateSearchClear = () => {
    clearSearchButton.classList.toggle('hidden', !searchInput.value);
  };

  const updateSubjectButtons = () => {
    el.querySelectorAll('[data-subject]').forEach((button) => {
      const isActive = button.dataset.subject === state.subject;
      button.classList.toggle('active', isActive);
      button.setAttribute('aria-selected', String(isActive));
    });
  };

  const applyFilterAndScroll = () => {
    updateFilterButton();
    updateList();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onSearch = debounce(() => {
    state.query = searchInput.value;
    updateSearchClear();
    updateList();
  }, 120);

  searchInput.addEventListener('input', onSearch);
  searchInput.addEventListener('search', () => {
    state.query = searchInput.value;
    updateSearchClear();
    updateList();
  });

  clearSearchButton.addEventListener('click', () => {
    searchInput.value = '';
    state.query = '';
    updateSearchClear();
    updateList();
    searchInput.focus();
  });

  el.addEventListener('click', (event) => {
    const subjectButton = event.target.closest('[data-subject]');
    if (subjectButton) {
      const nextSubject = subjectButton.dataset.subject;
      if (!nextSubject || nextSubject === state.subject) return;
      state.subject = nextSubject;
      state.chapters.clear();
      state.causes.clear();
      updateSubjectButtons();
      updateFilterButton();
      updateList();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const themeButton = event.target.closest('[data-theme-toggle]');
    if (themeButton) {
      const next = toggleTheme();
      showToast(next === 'dark' ? '已切换为深色模式' : '已切换为浅色模式', { duration: 1500 });
      return;
    }

    const filter = event.target.closest('[data-action="filter"]');
    if (filter) {
      openFilterSheet(applyFilterAndScroll);
      return;
    }

    const newButton = event.target.closest('[data-action="new"]');
    if (newButton) {
      openTypePicker();
      return;
    }

    const reviewButton = event.target.closest('[data-action="review"]');
    if (reviewButton) {
      window.location.hash = '#/review';
      return;
    }

    const quizButton = event.target.closest('[data-action="quiz"]');
    if (quizButton) {
      window.location.hash = '#/quiz';
      return;
    }

    const spellButton = event.target.closest('[data-action="spell"]');
    if (spellButton) {
      window.location.hash = '#/spell';
      return;
    }

    const backupButton = event.target.closest('[data-action="backup"]');
    if (backupButton) {
      window.location.hash = '#/stats';
      return;
    }

    const backupLater = event.target.closest('[data-action="backup-later"]');
    if (backupLater) {
      backupLater.closest('.backup-banner')?.remove();
      dismissBackupReminder()
        .then(() => showToast('好，3 天后再提醒你', { duration: 1800 }))
        .catch(() => {});
      return;
    }

    const clearAllButton = event.target.closest('[data-action="clear-all"]');
    if (clearAllButton) {
      state.query = '';
      searchInput.value = '';
      state.chapters.clear();
      state.causes.clear();
      updateSearchClear();
      updateFilterButton();
      updateList();
      return;
    }

    const clearFilterButton = event.target.closest('[data-action="clear-filters"]');
    if (clearFilterButton) {
      state.chapters.clear();
      state.causes.clear();
      updateFilterButton();
      updateList();
      return;
    }

    const removeChapter = event.target.closest('[data-remove-chapter]');
    if (removeChapter) {
      state.chapters.delete(removeChapter.dataset.removeChapter);
      updateFilterButton();
      updateList();
      return;
    }

    const removeCause = event.target.closest('[data-remove-cause]');
    if (removeCause) {
      state.causes.delete(removeCause.dataset.removeCause);
      updateFilterButton();
      updateList();
      return;
    }

    const card = event.target.closest('[data-item-id]');
    if (card) openCard(card.dataset.itemId);
  });

  el.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const card = event.target.closest('[data-item-id]');
    if (!card) return;
    event.preventDefault();
    openCard(card.dataset.itemId);
  });

  renderActiveFilters(activeFilterContainer);
  updateSearchClear();
  updateList();

  return { el, title: '错题笔记本' };
}