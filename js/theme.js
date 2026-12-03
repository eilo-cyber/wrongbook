import { icon } from './icons.js';
import { safeStorageGet, safeStorageSet } from './utils.js';

const KEY = 'wb-theme';
const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export function getPreference() {
  const saved = safeStorageGet(KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'auto';
}

export function getResolved() {
  const current = document.documentElement.getAttribute('data-theme');
  if (current === 'dark' || current === 'light') return current;
  return media && media.matches ? 'dark' : 'light';
}

function updateMetaColor() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (bg) meta.setAttribute('content', bg);
}

export function themeIcon() {
  return icon(getResolved() === 'dark' ? 'sun' : 'moon');
}

export function updateThemeButtons() {
  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    button.innerHTML = themeIcon();
    button.setAttribute('aria-label', getResolved() === 'dark' ? '切换到浅色模式' : '切换到深色模式');
    button.setAttribute('title', getResolved() === 'dark' ? '切换到浅色模式' : '切换到深色模式');
  });
}

export function applyTheme(preference = 'auto', { persist = false } = {}) {
  const resolved = preference === 'auto' ? (media && media.matches ? 'dark' : 'light') : preference;
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.setAttribute('data-theme-pref', preference);
  if (persist) safeStorageSet(KEY, preference);
  updateMetaColor();
  updateThemeButtons();
  document.dispatchEvent(new CustomEvent('themechange', { detail: { resolved, preference } }));
}

export function initTheme() {
  applyTheme(getPreference());
  if (media && media.addEventListener) {
    media.addEventListener('change', () => {
      if (getPreference() === 'auto') applyTheme('auto');
    });
  }
}

export function toggleTheme() {
  const next = getResolved() === 'dark' ? 'light' : 'dark';
  applyTheme(next, { persist: true });
  return next;
}