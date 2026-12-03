import { renderMarkdownWithMath } from '../markdown.js';
import {
  findNote,
  loadItems,
  makeNote,
  removeNote,
  saveNote,
  updateNote,
} from '../store.js';
import { getItemTitle, getSearchText, getType, getSubjectLabel } from '../templates.js';
import { icon } from '../icons.js';
import {
  confirmDialog,
  openActionMenu,
  openSheet,
  setPageTitle,
  showToast,
} from '../ui.js';
import { debounce, escapeHtml, formatFullDate } from '../utils.js';

const NOTE_SUBJECTS = [
  { id: 'all', label: '通用', className: '' },
  { id: 'math', label: '高数', className: 'pill-math' },
  { id: 'english', label: '英语', className: 'pill-english' },
];

function markedInnerHTML(text) {
  return renderMarkdownWithMath(text || '').innerHTML;
}

export async function renderNote({ noteId, startMode = 'preview' }) {
  const existing = noteId ? await findNote(noteId) : null;
  if (noteId && !existing) throw new Error('这条笔记不存在，可能已被删除。');

  const isNew = !existing;
  let editing = isNew || startMode === 'edit';
  let previewing = false;
  let dirty = false;

  const draft = existing
    ? {
        title: existing.title,
        content: existing.content,
        subject: existing.subject || 'all',
        linkedItemIds: [...(existing.linkedItemIds || [])],
      }
    : { title: '', content: '', subject: 'all', linkedItemIds: [] };

  let readItems = existing?.linkedItemIds?.length ? await loadItems() : [];

  setPageTitle(isNew ? '新建笔记' : existing.title);

  const el = document.createElement('div');

  function build() {
    const screen = document.createElement('div');

    if (editing) {
      screen.className = 'screen note-edit-screen';
      screen.innerHTML = `
        <header class="page-toolbar">
          <button type="button" class="icon-btn" data-back aria-label="返回">${icon('arrow-left')}</button>
          <h1>${isNew ? '新建笔记' : '编辑笔记'}</h1>
          <button type="button" class="btn btn-primary btn-sm" data-save>保存</button>
        </header>

        <main class="note-edit-body">
          <input id="note-title" class="note-title-input" type="text" placeholder="笔记标题" value="${escapeHtml(draft.title)}" data-title autocomplete="off">
          <div class="subject-pills" data-subjects>
            ${NOTE_SUBJECTS.map((s) => `
              <button type="button" class="subject-pill ${s.className}${draft.subject === s.id ? ' active' : ''}" data-subject="${s.id}">${s.label}</button>
            `).join('')}
          </div>
          <button type="button" class="link-row" data-open-link>
            <span class="link-row-icon">${icon('link')}</span>
            <span class="link-row-label">关联错题</span>
            <span class="link-count" data-link-count>${draft.linkedItemIds.length ? `已关联 ${draft.linkedItemIds.length} 条` : '未关联'}</span>
            ${icon('chevron-right')}
          </button>
          <div class="note-toggle segmented" data-toggle>
            <button type="button" class="seg-btn${previewing ? '' : ' active'}" data-toggle-mode="edit">编辑</button>
            <button type="button" class="seg-btn${previewing ? ' active' : ''}" data-toggle-mode="preview">预览</button>
          </div>
          <div class="note-content-area${previewing ? ' markdown-body' : ' editing'}" data-content-area>
            ${previewing
              ? markedInnerHTML(draft.content)
              : `<textarea id="note-content" class="note-textarea" placeholder="写 Markdown 笔记…&#10;&#10;公式用 $公式$ 或 $$公式$$，例如 $\\int_0^1 x^2\\,dx$" data-content>${escapeHtml(draft.content)}</textarea>`}
          </div>
          ${previewing && !draft.content.trim() ? '<p class="note-preview-empty">预览为空，先写点内容。</p>' : ''}
        </main>
      `;
      return screen;
    }

    const linkedItems = (existing.linkedItemIds || [])
      .map((id) => readItems.find((item) => item.id === id))
      .filter(Boolean);

    screen.className = 'screen note-read-screen';
    screen.innerHTML = `
      <header class="page-toolbar">
        <button type="button" class="icon-btn" data-back aria-label="返回">${icon('arrow-left')}</button>
        <h1>笔记</h1>
        <span class="toolbar-spacer"></span>
        <button type="button" class="icon-btn" data-edit aria-label="编辑">${icon('edit')}</button>
        <button type="button" class="icon-btn" data-more aria-label="更多操作">${icon('more')}</button>
      </header>

      <main class="note-read-body">
        <h1 class="note-read-title">${escapeHtml(existing.title)}</h1>
        <div class="note-read-meta">
          ${existing.subject && existing.subject !== 'all'
            ? `<span class="pill ${existing.subject === 'math' ? 'pill-math' : 'pill-english'}">${escapeHtml(getSubjectLabel(existing.subject))}</span>`
            : ''}
          <time>${escapeHtml(formatFullDate(existing.updatedAt || existing.createdAt))}</time>
          ${existing.linkedItemIds?.length ? `<span class="linked-badge">${icon('link')}关联 ${existing.linkedItemIds.length}</span>` : ''}
        </div>

        <div class="note-read-content markdown-body" data-read-content>
          ${existing.content ? markedInnerHTML(existing.content) : '<p class="note-read-empty">这篇笔记还没有内容。</p>'}
        </div>

        ${linkedItems.length ? `
          <section class="note-linked">
            <h2>关联错题 <span>${linkedItems.length}</span></h2>
            ${linkedItems.map((item) => {
              const type = getType(item.type);
              return `
                <button type="button" class="linked-item" data-open-item="${escapeHtml(item.id)}">
                  <span class="pill ${item.subject === 'math' ? 'pill-math' : 'pill-english'}">${escapeHtml(type?.shortLabel || '')}</span>
                  <span class="linked-item-title">${escapeHtml(getItemTitle(item))}</span>
                  ${icon('chevron-right')}
                </button>
              `;
            }).join('')}
          </section>
        ` : ''}
      </main>
    `;
    return screen;
  }

  function rerender() {
    const screen = build();
    el.replaceChildren(screen);
    bind(screen);
  }

  async function onSave() {
    if (!draft.title.trim() && !draft.content.trim()) {
      showToast('笔记是空的，先写点内容吧', { type: 'error' });
      return;
    }
    const saved = isNew ? makeNote(draft) : updateNote(existing, draft);
    await saveNote(saved);
    dirty = false;
    showToast('已保存', { duration: 1200 });
    if (isNew) {
      window.location.hash = `#/note/${encodeURIComponent(saved.id)}`;
      return;
    }
    Object.assign(existing, saved);
    if (existing.linkedItemIds?.length) readItems = await loadItems();
    editing = false;
    previewing = false;
    rerender();
  }

  async function onDelete() {
    const ok = await confirmDialog({
      title: '删除这条笔记？',
      message: '删除后无法恢复。',
      confirmText: '删除',
      cancelText: '取消',
      danger: true,
    });
    if (!ok) return;
    await removeNote(existing.id);
    showToast('笔记已删除', { duration: 1200 });
    window.location.hash = '#/notes';
  }

  async function openLinkPicker(screen) {
    const items = await loadItems();
    const selected = new Set(draft.linkedItemIds);

    const body = document.createElement('div');
    body.className = 'link-picker';
    body.innerHTML = `
      <label class="search-box link-search">
        ${icon('search')}
        <input class="search-input" type="search" placeholder="搜索要关联的题目、单词…" autocomplete="off">
      </label>
      <div class="link-picker-list" data-picker-list></div>
      <div class="filter-empty hidden" data-picker-empty>没有找到匹配的记录。</div>
    `;

    const footer = document.createElement('div');
    footer.style.display = 'contents';
    footer.innerHTML = `
      <button type="button" class="btn btn-secondary" data-picker-clear>清除</button>
      <button type="button" class="btn btn-primary" data-picker-apply>确定</button>
    `;
    const clearButton = footer.querySelector('[data-picker-clear]');
    const applyButton = footer.querySelector('[data-picker-apply]');
    const list = body.querySelector('[data-picker-list]');
    const emptyEl = body.querySelector('[data-picker-empty]');
    const searchInput = body.querySelector('input');

    const renderList = () => {
      const query = searchInput.value.trim().toLowerCase();
      const filtered = items.filter((item) => !query || getSearchText(item).includes(query));
      list.innerHTML = filtered.map((item) => {
        const type = getType(item.type);
        const checked = selected.has(item.id);
        return `
          <button type="button" class="picker-row${checked ? ' selected' : ''}" data-pick="${escapeHtml(item.id)}" aria-pressed="${checked}">
            <span class="picker-check">${icon('check')}</span>
            <span class="pill ${item.subject === 'math' ? 'pill-math' : 'pill-english'}">${escapeHtml(type?.shortLabel || '')}</span>
            <span class="picker-title">${escapeHtml(getItemTitle(item))}</span>
          </button>
        `;
      }).join('');
      emptyEl.classList.toggle('hidden', filtered.length > 0);
      applyButton.textContent = selected.size ? `确定(${selected.size})` : '确定';
      applyButton.disabled = !selected.size;
    };

    body.addEventListener('click', (e) => {
      const row = e.target.closest('[data-pick]');
      if (!row) return;
      const id = row.dataset.pick;
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      renderList();
    });

    clearButton.addEventListener('click', () => {
      selected.clear();
      renderList();
    });

    searchInput.addEventListener('input', debounce(renderList, 100));

    let sheet = null;
    applyButton.addEventListener('click', () => {
      draft.linkedItemIds = [...selected];
      dirty = true;
      sheet?.close();
      const countEl = screen.querySelector('[data-link-count]');
      if (countEl) {
        countEl.textContent = draft.linkedItemIds.length ? `已关联 ${draft.linkedItemIds.length} 条` : '未关联';
      }
    });

    renderList();
    sheet = openSheet({
      title: '关联错题',
      subtitle: '可以一次关联多条，复习时能一起看',
      body,
      footer,
    });
  }

  function bind(screen) {
    if (editing) {
      const titleInput = screen.querySelector('[data-title]');
      const contentInput = screen.querySelector('[data-content]');

      titleInput?.addEventListener('input', (e) => {
        draft.title = e.target.value;
        dirty = true;
      });
      contentInput?.addEventListener('input', (e) => {
        draft.content = e.target.value;
        dirty = true;
      });

      screen.querySelector('[data-subjects]')?.addEventListener('click', (e) => {
        const pill = e.target.closest('[data-subject]');
        if (!pill) return;
        draft.subject = pill.dataset.subject;
        dirty = true;
        screen.querySelectorAll('[data-subject]').forEach((button) => {
          button.classList.toggle('active', button.dataset.subject === draft.subject);
        });
      });

      screen.querySelector('[data-open-link]')?.addEventListener('click', () => openLinkPicker(screen));

      screen.querySelector('[data-toggle]')?.addEventListener('click', (e) => {
        const button = e.target.closest('[data-toggle-mode]');
        if (!button) return;
        previewing = button.dataset.toggleMode === 'preview';
        rerender();
      });

      screen.querySelector('[data-save]')?.addEventListener('click', onSave);
      screen.querySelector('[data-back]')?.addEventListener('click', async () => {
        if (isNew) {
          window.location.hash = '#/notes';
          return;
        }
        if (dirty) {
          const ok = await confirmDialog({
            title: '放弃未保存的改动？',
            message: '这条笔记还没有保存，返回后会丢失刚才的修改。',
            confirmText: '放弃',
            cancelText: '继续编辑',
            danger: true,
          });
          if (!ok) return;
          dirty = false;
        }
        editing = false;
        previewing = false;
        rerender();
      });
    } else {
      screen.querySelector('[data-back]')?.addEventListener('click', () => {
        window.location.hash = '#/notes';
      });
      screen.querySelector('[data-edit]')?.addEventListener('click', () => {
        editing = true;
        previewing = false;
        dirty = false;
        rerender();
      });
      screen.querySelector('[data-more]')?.addEventListener('click', () => {
        openActionMenu({
          title: existing.title,
          actions: [
            { label: '编辑', icon: 'edit', onClick: () => { editing = true; previewing = false; dirty = false; rerender(); } },
            { label: '删除', icon: 'trash', danger: true, onClick: onDelete },
          ],
        });
      });
      screen.querySelectorAll('[data-open-item]').forEach((button) => {
        button.addEventListener('click', () => {
          window.location.hash = `#/item/${encodeURIComponent(button.dataset.openItem)}`;
        });
      });
    }
  }

  const startScreen = build();
  el.replaceChildren(startScreen);
  bind(startScreen);

  return {
    el,
    title: isNew ? '新建笔记' : existing.title,
    async canLeave() {
      if (!editing || !dirty) return true;
      const ok = await confirmDialog({
        title: '放弃未保存的改动？',
        message: '这条笔记还没有保存，返回后会丢失刚才的修改。',
        confirmText: '放弃',
        cancelText: '继续编辑',
        danger: true,
      });
      return ok;
    },
  };
}