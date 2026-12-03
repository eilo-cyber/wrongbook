import { icon } from './icons.js';
import { closeAllOverlays, setPageTitle } from './ui.js';
import { escapeHtml } from './utils.js';
import { renderDetail } from './views/detail.js';
import { renderEditor } from './views/editor.js';
import { renderHome } from './views/home.js';
import { renderNote } from './views/noteEdit.js';
import { renderNotes } from './views/notes.js';
import { renderQuiz } from './views/quiz.js';
import { renderReview } from './views/review.js';
import { renderSpell } from './views/spell.js';
import { renderStats } from './views/stats.js';

let root = null;
let currentView = null;
let renderedHash = null;
let handling = false;
let queued = false;

function normalizeHash(hash) {
  if (!hash || hash === '#' || hash === '#/') return '#/home';
  return hash;
}

function decodeSegment(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function createErrorView(error) {
  console.error(error);
  const el = document.createElement('div');
  el.className = 'screen error-screen';
  el.innerHTML = `
    <div class="error-card">
      <div class="error-icon" aria-hidden="true">${icon('alert')}</div>
      <h1>页面打不开</h1>
      <p>${escapeHtml(error?.message || '发生了意外错误，请回首页再试。')}</p>
      <button type="button" class="btn btn-primary" data-action="home">回到首页</button>
    </div>
  `;
  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="home"]')) window.location.hash = '#/home';
  });
  return { el, title: '页面打不开' };
}

async function buildView(hash) {
  const path = hash.replace(/^#/, '').split('?')[0];
  const segments = path.split('/').filter(Boolean);

  if (!segments.length || segments[0] === 'home') return renderHome();
  if (segments[0] === 'new') {
    if (!segments[1]) throw new Error('没有指定要新建的记录类型。');
    return renderEditor({ typeId: decodeSegment(segments[1]) });
  }
  if (segments[0] === 'edit') {
    if (!segments[1]) throw new Error('没有指定要编辑的记录。');
    return renderEditor({ itemId: decodeSegment(segments[1]) });
  }
  if (segments[0] === 'item') {
    if (!segments[1]) throw new Error('没有指定要查看的记录。');
    return renderDetail({ itemId: decodeSegment(segments[1]) });
  }
  if (segments[0] === 'notes') return renderNotes();
  if (segments[0] === 'note') {
    if (segments[1] === 'new') return renderNote({ startMode: 'edit' });
    if (!segments[1]) return renderNotes();
    const noteId = decodeSegment(segments[1]);
    const startMode = segments[2] === 'edit' ? 'edit' : 'preview';
    return renderNote({ noteId, startMode });
  }
  if (segments[0] === 'review') return renderReview();
  if (segments[0] === 'quiz') return renderQuiz();
  if (segments[0] === 'spell') return renderSpell();
  if (segments[0] === 'stats') return renderStats();

  throw new Error('这个页面不存在，可能是链接写错了。');
}

async function handleOnce() {
  const target = normalizeHash(window.location.hash);

  if (target === renderedHash && currentView) return;

  if (currentView?.canLeave) {
    const allowed = await currentView.canLeave();
    if (!allowed) {
      history.replaceState(null, '', renderedHash || '#/home');
      return;
    }
  }

  if (normalizeHash(window.location.hash) !== target) return;

  closeAllOverlays();
  let view;
  try {
    view = await buildView(target);
  } catch (error) {
    view = createErrorView(error);
  }

  if (normalizeHash(window.location.hash) !== target) {
    view.destroy?.();
    return;
  }

  const previous = currentView;
  currentView = view;
  root.replaceChildren(view.el);
  renderedHash = target;
  previous?.destroy?.();
  setPageTitle(view.title || '错题笔记本');
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  view.afterMount?.();
}

async function onRouteChange() {
  if (handling) {
    queued = true;
    return;
  }
  handling = true;
  try {
    do {
      queued = false;
      await handleOnce();
    } while (queued || normalizeHash(window.location.hash) !== renderedHash);
  } finally {
    handling = false;
  }
}

export function startRouter(rootElement) {
  root = rootElement;
  if (!window.location.hash) history.replaceState(null, '', '#/home');
  window.addEventListener('hashchange', onRouteChange);
  void onRouteChange();
}