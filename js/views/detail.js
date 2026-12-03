import { getImages, getItem } from '../db.js';
import { icon } from '../icons.js';
import { renderMath } from '../markdown.js';
import { removeItem } from '../store.js';
import { firstWord, speak } from '../tts.js';
import {
  getSubjectLabel,
  getType,
  isFilled,
} from '../templates.js';
import { escapeHtml, formatFullDate } from '../utils.js';
import {
  confirmDialog,
  openActionMenu,
  openLightbox,
  setPageTitle,
  showToast,
} from '../ui.js';

function fieldSectionHTML(field, item, useMath = false) {
  const value = item[field.key];

  if (field.type === 'images') return '';

  if (field.type === 'chips') {
    const chips = Array.isArray(value) ? value : [];
    return `
      <section class="detail-section">
        <h2>${escapeHtml(field.label)}</h2>
        ${chips.length
          ? `<div class="detail-chips">${chips.map((chip) => `<span class="detail-chip cause">${escapeHtml(chip)}</span>`).join('')}</div>`
          : '<div class="detail-card empty-value">未选择</div>'}
      </section>
    `;
  }

  const text = String(value ?? '').trim();
  // 高数文本字段允许 $...$ 公式：先转义 HTML，再交给 KaTeX auto-render 处理公式。
  return `
    <section class="detail-section">
      <h2>${escapeHtml(field.label)}</h2>
      <div class="detail-card${text ? '' : ' empty-value'}${useMath ? ' pre-wrap' : ''}"${useMath ? ' data-math' : ''}>${text ? escapeHtml(text) : '未填写'}</div>
    </section>
  `;
}

export async function renderDetail({ itemId } = {}) {
  const [item, imageRecords] = await Promise.all([
    getItem(itemId),
    getItem(itemId).then((record) => (record ? getImages(record.images || []) : [])),
  ]);

  if (!item) throw new Error('这条记录不存在，可能已经被删除。');
  const type = getType(item.type);
  if (!type) throw new Error('这条记录的类型无法识别。');

  setPageTitle(type.label);

  const imageUrls = imageRecords.map((record) => URL.createObjectURL(record.blob));
  const imageIds = imageRecords.map((record) => record.id);
  const title = String(item[type.titleKey] ?? '').trim() || '未填写内容';
  const useMath = item.subject === 'math';
  const speakText = item.type === 'english_word'
    ? firstWord(item.word)
    : item.type === 'english_sentence'
      ? String(item.sentence ?? '').trim()
      : '';
  const canSpeak = Boolean(speakText);
  const titleClass = item.type === 'english_word'
    ? ' is-word'
    : item.type === 'english_sentence'
      ? ' is-sentence'
      : '';

  const el = document.createElement('div');
  el.className = 'screen detail-screen';
  el.innerHTML = `
    <header class="detail-header">
      <button type="button" class="icon-btn" data-action="back" aria-label="返回">${icon('arrow-left')}</button>
      <div class="detail-header-center">
        <span class="pill ${item.subject === 'math' ? 'pill-math' : 'pill-english'}">${escapeHtml(type.shortLabel)}</span>
      </div>
      <button type="button" class="icon-btn" data-action="more" aria-label="更多操作">${icon('more')}</button>
    </header>

    <main class="detail-body">
      <div class="detail-topline">
        <span class="pill pill-neutral">${escapeHtml(getSubjectLabel(item.subject))}</span>
        <span class="detail-date">更新于 ${escapeHtml(formatFullDate(item.updatedAt || item.createdAt))}</span>
      </div>

      <div class="detail-title-row">
        <h1 class="detail-title${titleClass}"${useMath ? ' data-math' : ''}>${escapeHtml(title)}</h1>
        ${canSpeak ? `<button type="button" class="icon-btn detail-speak" data-action="speak" aria-label="朗读">${icon('volume')}</button>` : ''}
      </div>

      ${type.fields
        .filter((field) => field.key !== type.titleKey && field.type !== 'images')
        .map((field) => fieldSectionHTML(field, item, useMath))
        .join('')}

      ${imageUrls.length ? `
        <section class="detail-section">
          <h2>题目照片 <span style="color:var(--muted);font-weight:500;letter-spacing:0">${imageUrls.length} 张</span></h2>
          <div class="detail-images">
            ${imageUrls.map((url, index) => `
              <button type="button" class="detail-image" data-image-index="${index}" aria-label="查看第 ${index + 1} 张图片">
                <img src="${url}" alt="题目照片 ${index + 1}" loading="lazy">
              </button>
            `).join('')}
          </div>
        </section>
      ` : ''}
    </main>

    <div class="detail-bottom">
      <button type="button" class="btn btn-primary" data-action="edit">${icon('edit')}编辑这条记录</button>
    </div>
  `;

  el.querySelectorAll('[data-math]').forEach((node) => renderMath(node));

  const openMoreMenu = () => {
    openActionMenu({
      title: type.label,
      actions: [
        {
          label: '编辑',
          icon: 'edit',
          onClick: () => {
            window.location.hash = `#/edit/${encodeURIComponent(item.id)}`;
          },
        },
        {
          label: '删除这条记录',
          icon: 'trash',
          danger: true,
          onClick: async () => {
            const confirmed = await confirmDialog({
              title: '删除这条记录？',
              message: '删除后无法恢复，记录里的照片也会一起删除。',
              confirmText: '删除',
              cancelText: '取消',
            });
            if (!confirmed) return;
            try {
              await removeItem(item.id);
              showToast('记录已删除');
              window.location.hash = '#/home';
            } catch (error) {
              console.error(error);
              showToast('删除失败，请稍后再试', { type: 'error' });
            }
          },
        },
      ],
    });
  };

  const onScroll = () => {
    el.querySelector('.detail-header')?.classList.toggle('scrolled', window.scrollY > 6);
  };

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="back"]')) {
      window.location.hash = '#/home';
      return;
    }
    if (event.target.closest('[data-action="more"]')) {
      openMoreMenu();
      return;
    }
    if (event.target.closest('[data-action="speak"]')) {
      if (!speak(speakText)) showToast('这台设备暂不支持发音');
      return;
    }
    if (event.target.closest('[data-action="edit"]')) {
      window.location.hash = `#/edit/${encodeURIComponent(item.id)}`;
      return;
    }
    const image = event.target.closest('[data-image-index]');
    if (image) {
      const index = Number(image.dataset.imageIndex) || 0;
      openLightbox(imageUrls, index);
    }
  });

  window.addEventListener('scroll', onScroll, { passive: true });

  return {
    el,
    title: type.label,
    afterMount: () => {
      onScroll();
    },
    destroy: () => {
      window.removeEventListener('scroll', onScroll);
      imageUrls.forEach((url) => URL.revokeObjectURL(url));
      imageIds.length = 0;
    },
  };
}