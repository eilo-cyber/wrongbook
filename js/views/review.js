import { getImages } from '../db.js';
import { applyReview, loadItems } from '../store.js';
import { getItemTitle, getReviewLayout, getType } from '../templates.js';
import { RATING, RATING_LIST, RATING_META, dueQueue, isCorrectRating } from '../srs.js';
import { icon } from '../icons.js';
import { renderMath } from '../markdown.js';
import { openLightbox, renderBottomNav, setPageTitle } from '../ui.js';
import { escapeHtml } from '../utils.js';

// 一次最多连续复习 20 张，到点给个休息页，避免一口气压几十张。
const BATCH_SIZE = 20;

export async function renderReview() {
  setPageTitle('复习');
  const items = await loadItems();
  const queue = dueQueue(items);

  let index = 0;
  let revealed = false;
  let tally = { good: 0, again: 0 };
  let createdUrls = [];
  let currentImageUrls = [];
  // 已经展示过休息页的那一批，避免「继续」后又弹回休息页。
  let restedAt = -1;

  const el = document.createElement('div');
  el.className = 'screen review-screen';
  el.innerHTML = `
    <header class="subpage-header">
      <div class="subpage-title">
        <p class="brand-kicker">今天该复习了</p>
        <h1>复习</h1>
      </div>
    </header>
    <main class="review-body" data-stage>
      <div class="review-loading">正在准备复习卡片…</div>
    </main>
    ${renderBottomNav('review')}
  `;

  const stage = el.querySelector('[data-stage]');

  function revokeCardUrls() {
    createdUrls.forEach((url) => URL.revokeObjectURL(url));
    createdUrls = [];
    currentImageUrls = [];
  }

  function fieldLabel(type, key) {
    const field = type.fields.find((f) => f.key === key);
    return field?.label || key;
  }

  function tagsHTML(item, type, layout) {
    const pills = [];
    (layout.tags || []).forEach((key) => {
      const value = item[key];
      if (Array.isArray(value)) {
        value.forEach((v) => pills.push(`<span class="meta-chip cause">${escapeHtml(v)}</span>`));
      } else if (typeof value === 'string' && value.trim()) {
        pills.push(`<span class="meta-chip">${escapeHtml(value)}</span>`);
      }
    });
    return pills.length ? `<div class="flashcard-tags">${pills.join('')}</div>` : '';
  }

  async function buildCard(item) {
    const type = getType(item.type);
    const layout = getReviewLayout(item.type);
    const useMath = item.subject === 'math';
    const prompt = (layout.front || []).map((k) => String(item[k] ?? '').trim()).filter(Boolean).join('\n') || '（暂无内容）';

    const answers = (layout.back || []).map((key) => {
      const value = item[key];
      if (!value || (Array.isArray(value) && !value.length) || (typeof value === 'string' && !value.trim())) return '';
      const label = fieldLabel(type, key);
      return `
        <div class="answer-block">
          <h3>${escapeHtml(label)}</h3>
          <p class="pre-wrap"${useMath ? ' data-math' : ''}>${escapeHtml(Array.isArray(value) ? value.join('、') : value)}</p>
        </div>
      `;
    }).join('');

    let imageHTML = '';
    const imageIds = Array.isArray(item.images) ? item.images : [];
    if (imageIds.length) {
      const records = await getImages(imageIds);
      const urls = records.map((record) => {
        const url = URL.createObjectURL(record.blob);
        createdUrls.push(url);
        return url;
      });
      currentImageUrls = urls;
      imageHTML = `
        <div class="flashcard-images">
          ${urls.map((url, i) => `<img class="flash-image" src="${url}" alt="题目照片 ${i + 1}" data-flash-image="${i}">`).join('')}
        </div>
      `;
    }

    const typeLabel = type?.shortLabel || type?.label || '';
    const pillClass = item.subject === 'math' ? 'pill-math' : 'pill-english';

    return `
      <div class="review-progress">
        <span>第 <strong>${index + 1}</strong> / ${queue.length} 张</span>
        <div class="review-progress-bar"><div class="review-progress-fill" style="width:${Math.round((index / queue.length) * 100)}%"></div></div>
      </div>

      <div class="flashcard-stack">
        <div class="flashcard" data-card role="button" tabindex="0" aria-label="复习卡片">
          <div class="flashcard-top">
            <span class="pill ${pillClass}">${escapeHtml(typeLabel)}</span>
            <span class="flashcard-sr">${getItemTitle(item) ? '' : ''}</span>
          </div>
          ${tagsHTML(item, type, layout)}
          <div class="flashcard-prompt"${useMath ? ' data-math' : ''}>${escapeHtml(prompt)}</div>
          ${imageHTML}
          <div class="flashcard-answer${revealed ? '' : ' hidden'}" data-answer>
            ${answers || '<p class="answer-empty">这道题还没有填写答案。</p>'}
          </div>
        </div>

        <div class="swipe-indicator swipe-again" aria-hidden="true"><span>${RATING_META.again.label}</span></div>
        <div class="swipe-indicator swipe-good" aria-hidden="true"><span>${RATING_META.good.label}</span></div>

        <p class="swipe-hint">右滑「会了」 · 左滑「忘了」，也可以点下面的四档按钮</p>

        <div class="flashcard-actions">
          <button type="button" class="rate-btn reveal" data-reveal>${revealed ? '收起答案' : '显示答案'}</button>
          <div class="rate-row">
            ${RATING_LIST.map((rating) => {
              const meta = RATING_META[rating];
              return `<button type="button" class="rate-btn ${meta.tone}" data-rate="${rating}">${icon(meta.icon)}${meta.label}</button>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  async function renderStage() {
    revokeCardUrls();

    if (!queue.length) {
      stage.innerHTML = `
        <div class="empty-state review-empty">
          <div class="empty-art" aria-hidden="true">${icon('spark')}</div>
          <h2>今天没有要复习的</h2>
          <p>新记的错题、单词会自动进入复习队列，按记忆曲线安排时间。</p>
          <button type="button" class="btn btn-primary" data-go-home>${icon('book')}去记录</button>
        </div>
      `;
      stage.querySelector('[data-go-home]')?.addEventListener('click', () => {
        window.location.hash = '#/home';
      });
      return;
    }

    // 每日分批：每完成 20 张先休息一下。
    if (index > 0 && index % BATCH_SIZE === 0 && index < queue.length && restedAt !== index) {
      restedAt = index;
      const remain = queue.length - index;
      stage.innerHTML = `
        <div class="batch-rest">
          <div class="review-done-icon" aria-hidden="true">${icon('clock')}</div>
          <h2>本组已复习 ${BATCH_SIZE} 张</h2>
          <p class="batch-rest-sub">今天还剩 <strong>${remain}</strong> 张。要不要先喝口水，再继续？</p>
          <button type="button" class="btn btn-primary" data-resume>${icon('refresh')}继续复习这 ${remain} 张</button>
          <button type="button" class="btn btn-secondary" data-go-home>今天先到这里</button>
        </div>
      `;
      stage.querySelector('[data-resume]')?.addEventListener('click', () => {
        void renderStage();
      });
      stage.querySelector('[data-go-home]')?.addEventListener('click', () => {
        window.location.hash = '#/home';
      });
      return;
    }

    if (index >= queue.length) {
      stage.innerHTML = `
        <div class="review-done">
          <div class="review-done-icon" aria-hidden="true">${icon('check')}</div>
          <h2>本轮复习完成</h2>
          <p class="review-done-tally">会了 ${tally.good} · 没会 ${tally.again}</p>
          <p class="review-done-sub">下一次复习时间已经按记忆曲线排好，到点再来就好。</p>
          <button type="button" class="btn btn-primary" data-go-home>回到主页</button>
        </div>
      `;
      stage.querySelector('[data-go-home]')?.addEventListener('click', () => {
        window.location.hash = '#/home';
      });
      return;
    }

    const item = queue[index];
    stage.innerHTML = await buildCard(item);
    attachCard(stage, item);
  }

  async function rate(item, rating) {
    await applyReview(item, rating);
    if (isCorrectRating(rating)) tally.good += 1;
    else tally.again += 1;
    index += 1;
    revealed = false;
    await renderStage();
  }

  function attachCard(container, item) {
    const card = container.querySelector('[data-card]');
    const revealButton = container.querySelector('[data-reveal]');

    // 高数题目的 $...$ 公式交给 KaTeX 渲染（已经 escapeHtml，XSS 防护不受影响）。
    container.querySelectorAll('[data-math]').forEach((node) => renderMath(node));

    const toggleReveal = () => {
      revealed = !revealed;
      const answer = container.querySelector('[data-answer]');
      const button = container.querySelector('[data-reveal]');
      if (answer) answer.classList.toggle('hidden', !revealed);
      if (button) button.textContent = revealed ? '收起答案' : '显示答案';
    };

    revealButton?.addEventListener('click', toggleReveal);
    card?.addEventListener('click', (e) => {
      if (e.target.closest('[data-flash-image]')) return;
      if (e.target.closest('[data-answer]')) return;
      if (e.target.closest('.flashcard-actions')) return;
      if (!revealed) toggleReveal();
    });
    card?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!revealed) toggleReveal();
      }
    });

    container.querySelectorAll('[data-flash-image]').forEach((img) => {
      img.addEventListener('click', () => {
        openLightbox(currentImageUrls, Number(img.dataset.flashImage) || 0);
      });
    });

    RATING_LIST.forEach((rating) => {
      container.querySelector(`[data-rate="${rating}"]`)?.addEventListener('click', () => rate(item, rating));
    });

    attachSwipe(card, item);
  }

  function attachSwipe(card, item) {
    if (!card) return;
    let drag = null;

    const goodIndicator = () => card.closest('.flashcard-stack')?.querySelector('.swipe-good');
    const againIndicator = () => card.closest('.flashcard-stack')?.querySelector('.swipe-again');

    const onDown = (e) => {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, mode: null };
      card.setPointerCapture?.(e.pointerId);
    };

    const onMove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.dx = dx;
      drag.dy = dy;

      if (!drag.mode) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          drag.mode = 'vertical';
          return;
        }
        drag.mode = 'horizontal';
        card.classList.add('dragging');
      }
      if (drag.mode === 'vertical') return;
      if (drag.mode !== 'horizontal') return;

      card.style.transform = `translateX(${dx}px) rotate(${dx * 0.04}deg)`;
      const ratio = Math.min(Math.abs(dx) / 110, 1);
      if (dx < 0) {
        againIndicator()?.style.setProperty('--op', ratio);
        goodIndicator()?.style.setProperty('--op', 0);
      } else {
        goodIndicator()?.style.setProperty('--op', ratio);
        againIndicator()?.style.setProperty('--op', 0);
      }
    };

    const settle = () => {
      card.classList.remove('dragging');
      card.style.transform = '';
      goodIndicator()?.style.setProperty('--op', 0);
      againIndicator()?.style.setProperty('--op', 0);
    };

    const onUp = () => {
      if (!drag) return;
      const dx = drag.dx;
      const mode = drag.mode;
      drag = null;
      if (mode !== 'horizontal') return;
      if (dx <= -80) {
        settle();
        rate(item, RATING.AGAIN);
      } else if (dx >= 80) {
        settle();
        rate(item, RATING.GOOD);
      } else {
        settle();
      }
    };

    card.addEventListener('pointerdown', onDown);
    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerup', onUp);
    card.addEventListener('pointercancel', onUp);
  }

  stage.innerHTML = '';
  await renderStage();

  return {
    el,
    title: '复习',
    destroy() {
      revokeCardUrls();
    },
  };
}