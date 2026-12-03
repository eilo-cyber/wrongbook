import { getImages } from '../db.js';
import { compressImage, imageErrorMessage } from '../image.js';
import { icon } from '../icons.js';
import { loadItems, saveItemFromForm } from '../store.js';
import {
  allChapterNames,
  createEmptyValues,
  getFormTitle,
  getType,
  isFilled,
  normalizeValues,
} from '../templates.js';
import { escapeHtml, uid } from '../utils.js';
import {
  confirmDialog,
  openLightbox,
  setPageTitle,
  showToast,
} from '../ui.js';

function fieldHTML(field, values, chapterNames) {
  const value = values[field.key];
  const requiredMark = field.required ? '<em>*</em>' : '';
  const requiredAttr = field.required ? ' required' : '';
  const fieldId = `field-${field.key}`;

  if (field.type === 'text' || field.type === 'textarea') {
    const common = [
      `id="${fieldId}"`,
      `name="${field.key}"`,
      `class="${field.type === 'textarea' ? 'textarea' : 'input'}"`,
      `placeholder="${escapeHtml(field.placeholder || '')}"`,
      requiredAttr,
      field.autocomplete ? `autocomplete="${escapeHtml(field.autocomplete)}"` : '',
      field.autocapitalize ? `autocapitalize="${escapeHtml(field.autocapitalize)}"` : '',
      field.spellcheck === false ? 'spellcheck="false"' : '',
      field.datalist ? `list="chapter-list"` : '',
    ].filter(Boolean).join(' ');

    const control = field.type === 'textarea'
      ? `<textarea ${common} rows="${field.rows || 3}" data-autogrow>${escapeHtml(value)}</textarea>`
      : `<input ${common} type="text" value="${escapeHtml(value)}">`;

    const datalist = field.datalist
      ? `<datalist id="chapter-list">${chapterNames.map((name) => `<option value="${escapeHtml(name)}"></option>`).join('')}</datalist>`
      : '';

    return `
      <div class="field" data-field-key="${field.key}">
        <div class="field-head">
          <label class="field-label" for="${fieldId}">${escapeHtml(field.label)}${requiredMark}</label>
          ${field.maxlength ? `<span class="field-note">${String(value).length} / ${field.maxlength}</span>` : ''}
        </div>
        ${control}
        ${datalist}
        ${field.hint ? `<p class="field-hint">${escapeHtml(field.hint)}</p>` : ''}
        <p class="field-error">请填写${escapeHtml(field.label)}</p>
      </div>
    `;
  }

  if (field.type === 'chips') {
    const selected = new Set(Array.isArray(value) ? value : []);
    return `
      <div class="field" data-field-key="${field.key}">
        <div class="field-head">
          <span class="field-label">${escapeHtml(field.label)}${requiredMark}</span>
        </div>
        <div class="chip-group" role="group" aria-label="${escapeHtml(field.label)}">
          ${(field.options || []).map((option) => `
            <button type="button" class="chip-toggle" data-chip-value="${escapeHtml(option)}" aria-pressed="${selected.has(option)}">${escapeHtml(option)}</button>
          `).join('')}
        </div>
        ${field.hint ? `<p class="field-hint">${escapeHtml(field.hint)}</p>` : ''}
      </div>
    `;
  }

  if (field.type === 'images') {
    return `
      <div class="field" data-field-key="${field.key}">
        <div class="field-head">
          <span class="field-label">${escapeHtml(field.label)}${requiredMark}</span>
          <span class="field-note" data-image-count>0 / ${field.max || 6}</span>
        </div>
        <div class="image-actions">
          <button type="button" class="image-pick" data-trigger="camera">${icon('camera')}拍照</button>
          <button type="button" class="image-pick" data-trigger="album">${icon('image')}从相册选择</button>
        </div>
        <input type="file" accept="image/*" capture="environment" multiple hidden data-file-input="camera">
        <input type="file" accept="image/*" multiple hidden data-file-input="album">
        <div class="image-grid" data-image-grid></div>
        ${field.hint ? `<p class="field-hint">${escapeHtml(field.hint)}</p>` : ''}
      </div>
    `;
  }

  return '';
}

function autoGrow(textarea) {
  textarea.style.height = 'auto';
  textarea.style.height = `${Math.min(textarea.scrollHeight + 2, 440)}px`;
}

export async function renderEditor({ typeId: requestedTypeId = null, itemId = null } = {}) {
  const [existingItem, allItems] = await Promise.all([
    itemId ? loadItems().then((items) => items.find((item) => item.id === itemId) || null) : Promise.resolve(null),
    loadItems(),
  ]);

  if (itemId && !existingItem) {
    throw new Error('这条记录不存在，可能已经被删除。');
  }

  const typeId = existingItem?.type || requestedTypeId;
  const type = getType(typeId);
  if (!type) throw new Error('未知的记录类型。');

  setPageTitle(getFormTitle(typeId, Boolean(existingItem)));

  const imageRecords = existingItem ? await getImages(existingItem.images || []) : [];
  const values = {
    ...createEmptyValues(typeId),
    ...normalizeValues(typeId, existingItem || {}),
  };

  const imageEntries = imageRecords.map((record) => ({
    id: record.id,
    blob: record.blob,
    url: URL.createObjectURL(record.blob),
    isNew: false,
    width: record.width || 0,
    height: record.height || 0,
    mime: record.mime || 'image/jpeg',
    processing: false,
  }));

  const state = {
    typeId,
    images: imageEntries,
    removedImageIds: new Set(),
    processing: 0,
    dirty: false,
    saving: false,
    destroyed: false,
  };

  const chapterNames = allChapterNames(allItems);
  const el = document.createElement('div');
  el.className = 'screen editor-screen';
  el.innerHTML = `
    <header class="page-header">
      <button type="button" class="icon-btn" data-action="back" aria-label="返回">${icon('arrow-left')}</button>
      <div class="page-heading">
        <span class="page-kicker">${existingItem ? '编辑记录' : '新建记录'}</span>
        <h1>${escapeHtml(type.label)}</h1>
      </div>
      <button type="button" class="text-btn" data-action="save">保存</button>
    </header>

    <form id="item-form" class="form-body" novalidate autocomplete="off">
      ${type.fields.map((field) => fieldHTML(field, values, chapterNames)).join('')}
    </form>

    <div class="editor-actions">
      <button type="button" class="btn btn-primary" data-action="save" data-save-main>保存记录</button>
    </div>
  `;

  const form = el.querySelector('#item-form');
  const headerSave = el.querySelector('.page-header [data-action="save"]');
  const mainSave = el.querySelector('[data-save-main]');
  const imageGrid = el.querySelector('[data-image-grid]');
  const imageCount = el.querySelector('[data-image-count]');
  const cameraInput = el.querySelector('[data-file-input="camera"]');
  const albumInput = el.querySelector('[data-file-input="album"]');
  const pickButtons = [...el.querySelectorAll('[data-trigger]')];

  const markDirty = () => {
    state.dirty = true;
  };

  const updateImageUI = () => {
    const max = type.fields.find((field) => field.key === 'images')?.max || 6;
    if (imageCount) imageCount.textContent = `${state.images.length} / ${max}`;
    if (imageGrid) {
      imageGrid.innerHTML = state.images.map((entry, index) => `
        <div class="image-tile${entry.processing ? ' processing' : ''}" data-image-id="${escapeHtml(entry.id)}">
          ${entry.url ? `<img src="${entry.url}" alt="已选图片 ${index + 1}" data-preview-image="${escapeHtml(entry.id)}" loading="lazy">` : ''}
          <button type="button" class="image-remove" data-remove-image="${escapeHtml(entry.id)}" aria-label="删除这张图片">${icon('x')}</button>
        </div>
      `).join('');
    }
    pickButtons.forEach((button) => {
      button.disabled = state.images.length >= max || state.processing > 0;
    });
  };

  const refreshSaveButtons = () => {
    const disabled = state.saving || state.processing > 0;
    headerSave.disabled = disabled;
    mainSave.disabled = disabled;
    headerSave.textContent = state.saving ? '保存中' : '保存';
    mainSave.textContent = state.saving
      ? '正在保存…'
      : state.processing > 0
        ? '正在处理图片…'
        : '保存记录';
  };

  const clearErrors = () => {
    el.querySelectorAll('.field.has-error').forEach((field) => field.classList.remove('has-error'));
  };

  const collectValues = () => {
    type.fields.forEach((field) => {
      if (field.type === 'text' || field.type === 'textarea') {
        const input = form.elements.namedItem(field.key);
        if (input) values[field.key] = input.value;
      }
    });
    values.images = state.images.map((entry) => entry.id);
  };

  const validate = () => {
    clearErrors();
    let firstInvalid = null;
    type.fields.forEach((field) => {
      if (!field.required) return;
      const value = field.type === 'images'
        ? state.images
        : field.type === 'chips'
          ? values[field.key]
          : form.elements.namedItem(field.key)?.value;
      if (isFilled(value)) return;
      const fieldEl = el.querySelector(`[data-field-key="${field.key}"]`);
      if (fieldEl) {
        fieldEl.classList.add('has-error');
        if (!firstInvalid) firstInvalid = fieldEl;
      }
    });
    if (firstInvalid) {
      firstInvalid.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const input = firstInvalid.querySelector('input, textarea, button');
      input?.focus({ preventScroll: true });
      return false;
    }
    return true;
  };

  const addFiles = async (fileList) => {
    const max = type.fields.find((field) => field.key === 'images')?.max || 6;
    const files = Array.from(fileList || []).filter((file) => file && file.size > 0);
    if (!files.length) return;
    const room = max - state.images.length;
    if (room <= 0) {
      showToast(`最多添加 ${max} 张图片`, { type: 'error' });
      return;
    }
    if (files.length > room) showToast(`最多 ${max} 张，已保留前 ${room} 张`);

    for (const file of files.slice(0, room)) {
      state.processing += 1;
      const entry = {
        id: uid(),
        blob: null,
        url: '',
        isNew: true,
        processing: true,
      };
      state.images.push(entry);
      updateImageUI();
      refreshSaveButtons();

      try {
        const compressed = await compressImage(file);
        if (state.destroyed) return;
        if (!state.images.includes(entry)) continue;
        entry.blob = compressed.blob;
        entry.url = URL.createObjectURL(compressed.blob);
        entry.width = compressed.width;
        entry.height = compressed.height;
        entry.mime = compressed.mime;
        entry.processing = false;
        markDirty();
      } catch (error) {
        state.images = state.images.filter((item) => item !== entry);
        showToast(imageErrorMessage(error), { type: 'error', duration: 3200 });
      } finally {
        state.processing = Math.max(0, state.processing - 1);
        updateImageUI();
        refreshSaveButtons();
      }
    }
  };

  const goBack = async () => {
    if (state.saving) return;
    if (state.dirty) {
      const discard = await confirmDialog({
        title: '放弃这次修改？',
        message: '还没有保存的内容会丢失。',
        confirmText: '放弃修改',
        cancelText: '继续编辑',
      });
      if (!discard) return;
      state.dirty = false;
    }
    window.location.hash = existingItem ? `#/item/${encodeURIComponent(existingItem.id)}` : '#/home';
  };

  const save = async () => {
    if (state.saving || state.processing > 0) return;
    collectValues();
    if (!validate()) return;

    state.saving = true;
    refreshSaveButtons();
    try {
      const item = await saveItemFromForm({
        typeId,
        existing: existingItem,
        values,
        imageEntries: state.images,
        removedImageIds: [...state.removedImageIds],
      });
      state.dirty = false;
      showToast(existingItem ? '修改已保存' : '记录已添加');
      window.location.hash = `#/item/${encodeURIComponent(item.id)}`;
    } catch (error) {
      console.error(error);
      showToast('保存失败，请检查手机存储空间后重试', { type: 'error', duration: 3200 });
      state.saving = false;
      refreshSaveButtons();
    }
  };

  form.addEventListener('input', (event) => {
    const input = event.target.closest('input, textarea');
    if (!input || input.type === 'file') return;
    markDirty();
    input.closest('.field')?.classList.remove('has-error');
    if (input.tagName === 'TEXTAREA') autoGrow(input);
  });

  form.addEventListener('change', (event) => {
    const input = event.target.closest('input[type="file"]');
    if (!input) return;
    addFiles(input.files);
    input.value = '';
  });

  form.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-chip-value]');
    if (chip) {
      const key = chip.closest('[data-field-key]')?.dataset.fieldKey;
      if (!key) return;
      const current = new Set(Array.isArray(values[key]) ? values[key] : []);
      const chipValue = chip.dataset.chipValue;
      if (current.has(chipValue)) current.delete(chipValue);
      else current.add(chipValue);
      values[key] = [...current];
      chip.setAttribute('aria-pressed', String(current.has(chipValue)));
      markDirty();
      return;
    }

    const removeImageButton = event.target.closest('[data-remove-image]');
    if (removeImageButton) {
      const id = removeImageButton.dataset.removeImage;
      const entry = state.images.find((item) => item.id === id);
      if (!entry) return;
      if (!entry.isNew) state.removedImageIds.add(id);
      URL.revokeObjectURL(entry.url);
      state.images = state.images.filter((item) => item !== entry);
      markDirty();
      updateImageUI();
      return;
    }

    const preview = event.target.closest('[data-preview-image]');
    if (preview) {
      const id = preview.dataset.previewImage;
      const urls = state.images.filter((entry) => entry.url).map((entry) => entry.url);
      const index = state.images.filter((entry) => entry.url).findIndex((entry) => entry.id === id);
      openLightbox(urls, Math.max(0, index));
      return;
    }

    const trigger = event.target.closest('[data-trigger]');
    if (trigger) {
      if (trigger.dataset.trigger === 'camera') cameraInput.click();
      else albumInput.click();
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    save();
  });

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="back"]')) {
      goBack();
      return;
    }
    if (event.target.closest('[data-action="save"]')) {
      event.preventDefault();
      save();
    }
  });

  const onBeforeUnload = (event) => {
    if (!state.dirty || state.saving) return;
    event.preventDefault();
    event.returnValue = '';
  };

  const onScroll = () => {
    el.querySelector('.page-header')?.classList.toggle('scrolled', window.scrollY > 6);
  };

  window.addEventListener('beforeunload', onBeforeUnload);
  window.addEventListener('scroll', onScroll, { passive: true });
  updateImageUI();
  refreshSaveButtons();

  return {
    el,
    title: getFormTitle(typeId, Boolean(existingItem)),
    canLeave: async () => {
      if (!state.dirty || state.saving) return true;
      return confirmDialog({
        title: '放弃这次修改？',
        message: '还没有保存的内容会丢失。',
        confirmText: '放弃修改',
        cancelText: '继续编辑',
      });
    },
    afterMount: () => {
      el.querySelectorAll('textarea[data-autogrow]').forEach((textarea) => autoGrow(textarea));
      onScroll();
    },
    destroy: () => {
      state.destroyed = true;
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('scroll', onScroll);
      state.images.forEach((entry) => {
        if (entry.url) URL.revokeObjectURL(entry.url);
      });
    },
  };
}