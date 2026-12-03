import { loadNotes, noteExcerpt } from '../store.js';
import { getSubjectLabel } from '../templates.js';
import { icon } from '../icons.js';
import { renderBottomNav, setPageTitle } from '../ui.js';
import { escapeHtml, formatRelativeTime } from '../utils.js';

function noteCard(note) {
  const excerpt = escapeHtml(noteExcerpt(note));
  const linked = Array.isArray(note.linkedItemIds) ? note.linkedItemIds.length : 0;
  const subject = note.subject && note.subject !== 'all' ? getSubjectLabel(note.subject) : '';

  return `
    <article class="note-card" data-note-id="${escapeHtml(note.id)}" role="button" tabindex="0" aria-label="打开笔记：${escapeHtml(note.title)}">
      <div class="note-card-row">
        <h2 class="note-card-title">${escapeHtml(note.title)}</h2>
        <time class="card-time" datetime="${escapeHtml(note.updatedAt || note.createdAt)}">${escapeHtml(formatRelativeTime(note.updatedAt || note.createdAt))}</time>
      </div>
      <p class="note-card-excerpt${excerpt ? '' : ' muted'}">${excerpt || '还没有内容'}</p>
      <div class="note-card-foot">
        ${subject ? `<span class="pill ${note.subject === 'math' ? 'pill-math' : 'pill-english'}">${escapeHtml(subject)}</span>` : ''}
        ${linked ? `<span class="linked-badge">${icon('link')}关联 ${linked}</span>` : ''}
      </div>
    </article>
  `;
}

export async function renderNotes() {
  setPageTitle('笔记');
  const notes = await loadNotes();

  const el = document.createElement('div');
  el.className = 'screen notes-screen';
  el.innerHTML = `
    <header class="subpage-header">
      <div class="subpage-title">
        <p class="brand-kicker">把思路串起来</p>
        <h1>笔记</h1>
      </div>
      <button type="button" class="btn btn-primary subpage-action" data-action="new">${icon('plus')}新建</button>
    </header>

    <main class="subpage-content">
      ${notes.length
        ? `<section class="note-list" aria-label="笔记列表">${notes.map(noteCard).join('')}</section>`
        : `
          <div class="empty-state">
            <div class="empty-art" aria-hidden="true">${icon('note')}</div>
            <h2>还没有笔记</h2>
            <p>用 Markdown 记重点，还能写 KaTeX 公式：<code>$\\int_0^1 x^2dx$</code></p>
            <button type="button" class="btn btn-primary" data-action="new">${icon('plus')}写第一篇笔记</button>
          </div>
        `}
    </main>

    ${renderBottomNav('notes')}
  `;

  el.addEventListener('click', (event) => {
    const noteCardEl = event.target.closest('[data-note-id]');
    if (noteCardEl) {
      window.location.hash = `#/note/${encodeURIComponent(noteCardEl.dataset.noteId)}`;
      return;
    }
    if (event.target.closest('[data-action="new"]')) {
      window.location.hash = '#/note/new';
    }
  });

  el.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const noteCardEl = event.target.closest('[data-note-id]');
    if (!noteCardEl) return;
    event.preventDefault();
    window.location.hash = `#/note/${encodeURIComponent(noteCardEl.dataset.noteId)}`;
  });

  return { el, title: '笔记' };
}