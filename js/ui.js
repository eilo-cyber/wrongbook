import { icon } from './icons.js';
import { escapeHtml, focusWithoutScroll } from './utils.js';

let bodyLocks = 0;
const overlayClosers = new Set();

function lockBody() {
  bodyLocks += 1;
  document.body.classList.add('sheet-open');
}

function unlockBody() {
  bodyLocks = Math.max(0, bodyLocks - 1);
  if (bodyLocks === 0) document.body.classList.remove('sheet-open');
}

function rememberFocus() {
  return document.activeElement instanceof HTMLElement ? document.activeElement : null;
}

function restoreFocus(element) {
  if (element && element.isConnected) focusWithoutScroll(element);
}

export function closeAllOverlays() {
  [...overlayClosers].forEach((close) => close(true));
}

export function showToast(message, { type = 'info', duration = 2400 } = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return;

  while (root.children.length >= 3) root.firstElementChild?.remove();

  const toast = document.createElement('div');
  toast.className = `toast${type === 'error' ? ' error' : ''}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.innerHTML = `${icon(type === 'error' ? 'alert' : 'check')}<span>${escapeHtml(message)}</span>`;
  root.append(toast);
  requestAnimationFrame(() => toast.classList.add('visible'));

  window.setTimeout(() => {
    toast.classList.remove('visible');
    window.setTimeout(() => toast.remove(), 220);
  }, Math.max(1000, duration));
}

export function openSheet({
  title = '',
  subtitle = '',
  body = '',
  footer = null,
  showClose = true,
  onClose = null,
  onMount = null,
} = {}) {
  const previousFocus = rememberFocus();
  const titleId = `sheet-title-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');

  const panel = document.createElement('section');
  panel.className = 'sheet-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', titleId);
  panel.innerHTML = `
    <div class="sheet-handle" aria-hidden="true"></div>
    <header class="sheet-head">
      <div class="sheet-heading">
        <h2 id="${titleId}">${escapeHtml(title)}</h2>
        ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
      </div>
      ${showClose ? `<button type="button" class="icon-btn sheet-close" aria-label="关闭">${icon('x')}</button>` : ''}
    </header>
    <div class="sheet-body"></div>
    ${footer ? '<div class="sheet-footer"></div>' : ''}
  `;

  const bodyEl = panel.querySelector('.sheet-body');
  if (body instanceof Node) bodyEl.append(body);
  else bodyEl.innerHTML = body || '';

  if (footer) {
    const footerEl = panel.querySelector('.sheet-footer');
    if (footer instanceof Node) footerEl.append(footer);
    else footerEl.innerHTML = footer;
  }

  document.body.append(backdrop, panel);
  lockBody();
  requestAnimationFrame(() => {
    backdrop.classList.add('visible');
    panel.classList.add('visible');
  });

  const close = (immediate = false) => {
    if (!panel.isConnected) return;
    document.removeEventListener('keydown', onKeyDown);
    backdrop.removeEventListener('click', onBackdrop);
    overlayClosers.delete(close);

    const cleanup = () => {
      backdrop.remove();
      panel.remove();
      unlockBody();
      if (typeof onClose === 'function') onClose();
      restoreFocus(previousFocus);
    };

    if (immediate) {
      cleanup();
      return;
    }

    backdrop.classList.remove('visible');
    panel.classList.remove('visible');
    window.setTimeout(cleanup, 240);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };

  const onBackdrop = () => close();

  backdrop.addEventListener('click', onBackdrop);
  document.addEventListener('keydown', onKeyDown);
  panel.querySelector('.sheet-close')?.addEventListener('click', () => close());
  overlayClosers.add(close);

  const closeButton = panel.querySelector('.sheet-close');
  requestAnimationFrame(() => {
    if (closeButton) focusWithoutScroll(closeButton);
    if (typeof onMount === 'function') onMount({ close, panel, body: bodyEl });
  });

  return { close, panel, body: bodyEl };
}

export function confirmDialog({
  title,
  message = '',
  confirmText = '确定',
  cancelText = '取消',
  danger = true,
} = {}) {
  const previousFocus = rememberFocus();
  const overlay = document.createElement('div');
  overlay.className = 'modal-backdrop';
  overlay.innerHTML = `
    <section class="modal-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message">
      <div class="modal-icon">${icon('alert')}</div>
      <h2 id="confirm-title">${escapeHtml(title || '请确认')}</h2>
      ${message ? `<p id="confirm-message">${escapeHtml(message)}</p>` : ''}
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" data-confirm-cancel>${escapeHtml(cancelText)}</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm-ok>${escapeHtml(confirmText)}</button>
      </div>
    </section>
  `;

  document.body.append(overlay);
  lockBody();
  requestAnimationFrame(() => overlay.classList.add('visible'));

  const cancelButton = overlay.querySelector('[data-confirm-cancel]');
  const okButton = overlay.querySelector('[data-confirm-ok]');

  return new Promise((resolve) => {
    let settled = false;

    const finish = (result, immediate = false) => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKeyDown);
      overlay.removeEventListener('click', onBackdrop);

      const cleanup = () => {
        overlay.remove();
        unlockBody();
        restoreFocus(previousFocus);
        resolve(result);
      };

      if (immediate) {
        cleanup();
        return;
      }
      overlay.classList.remove('visible');
      window.setTimeout(cleanup, 180);
    };

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish(false);
      }
    };

    const onBackdrop = (event) => {
      if (event.target === overlay) finish(false);
    };

    cancelButton.addEventListener('click', () => finish(false));
    okButton.addEventListener('click', () => finish(true));
    overlay.addEventListener('click', onBackdrop);
    document.addEventListener('keydown', onKeyDown);

    overlayClosers.add((immediate) => finish(false, immediate));
    requestAnimationFrame(() => focusWithoutScroll(cancelButton));
  });
}

export function openActionMenu({ title = '更多操作', actions = [] } = {}) {
  const body = document.createElement('div');
  body.className = 'action-menu';

  const sheet = openSheet({
    title,
    body,
    showClose: true,
    onMount: ({ close }) => {
      actions.forEach((action) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `action-menu-item${action.danger ? ' danger' : ''}`;
        button.innerHTML = `${icon(action.icon || 'edit')}<span>${escapeHtml(action.label)}</span>`;
        button.addEventListener('click', () => {
          close();
          window.setTimeout(() => action.onClick?.(), 40);
        });
        body.append(button);
      });
    },
  });

  return sheet;
}

export function openLightbox(urls = [], startIndex = 0) {
  if (!urls.length) return null;
  const previousFocus = rememberFocus();
  let index = Math.max(0, Math.min(startIndex, urls.length - 1));

  const overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '查看图片');
  overlay.innerHTML = `
    <button type="button" class="lightbox-close" aria-label="关闭">${icon('x')}</button>
    <button type="button" class="icon-btn lightbox-prev" aria-label="上一张" style="position:absolute;left:10px;top:50%;transform:translateY(-50%);color:#fff;background:rgba(255,255,255,.12)">${icon('chevron-left')}</button>
    <img alt="">
    <button type="button" class="icon-btn lightbox-next" aria-label="下一张" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);color:#fff;background:rgba(255,255,255,.12)">${icon('chevron-right')}</button>
    <div class="lightbox-counter"></div>
  `;
  const image = overlay.querySelector('img');
  const counter = overlay.querySelector('.lightbox-counter');
  const prev = overlay.querySelector('.lightbox-prev');
  const next = overlay.querySelector('.lightbox-next');

  const render = () => {
    image.src = urls[index];
    image.alt = `图片 ${index + 1}`;
    counter.textContent = urls.length > 1 ? `${index + 1} / ${urls.length}` : '';
    prev.classList.toggle('hidden', urls.length < 2);
    next.classList.toggle('hidden', urls.length < 2);
  };

  render();
  document.body.append(overlay);
  lockBody();
  requestAnimationFrame(() => overlay.classList.add('visible'));

  const close = (immediate = false) => {
    if (!overlay.isConnected) return;
    document.removeEventListener('keydown', onKeyDown);
    overlay.removeEventListener('click', onBackdrop);
    overlayClosers.delete(close);
    const cleanup = () => {
      overlay.remove();
      unlockBody();
      restoreFocus(previousFocus);
    };
    if (immediate) {
      cleanup();
      return;
    }
    overlay.classList.remove('visible');
    window.setTimeout(cleanup, 180);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') close();
    if (event.key === 'ArrowLeft' && urls.length > 1) {
      index = (index - 1 + urls.length) % urls.length;
      render();
    }
    if (event.key === 'ArrowRight' && urls.length > 1) {
      index = (index + 1) % urls.length;
      render();
    }
  };

  const onBackdrop = (event) => {
    if (event.target === overlay) close();
  };

  overlay.querySelector('.lightbox-close').addEventListener('click', () => close());
  prev.addEventListener('click', () => {
    index = (index - 1 + urls.length) % urls.length;
    render();
  });
  next.addEventListener('click', () => {
    index = (index + 1) % urls.length;
    render();
  });
  overlay.addEventListener('click', onBackdrop);
  document.addEventListener('keydown', onKeyDown);
  overlayClosers.add(close);
  requestAnimationFrame(() => focusWithoutScroll(overlay.querySelector('.lightbox-close')));

  return { close };
}

export function renderBottomNav(active = 'home') {
  const items = [
    { key: 'home', href: '#/home', label: '错题', icon: 'book' },
    { key: 'notes', href: '#/notes', label: '笔记', icon: 'note' },
    { key: 'review', href: '#/review', label: '复习', icon: 'refresh' },
    { key: 'stats', href: '#/stats', label: '统计', icon: 'chart' },
  ];

  return `
    <nav class="bottom-nav" aria-label="主要导航">
      <div class="nav-inner">
        ${items.map((item) => `
          <a class="nav-item${active === item.key ? ' active' : ''}" href="${item.href}"${active === item.key ? ' aria-current="page"' : ''}>
            <span class="nav-icon-wrap">${icon(item.icon)}</span>
            <span class="nav-label">${item.label}</span>
          </a>
        `).join('')}
      </div>
    </nav>
  `;
}

export function setPageTitle(title) {
  document.title = title ? `${title} · 错题笔记本` : '错题笔记本';
}