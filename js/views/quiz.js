import { getImages } from '../db.js';
import { applyReview, loadItems } from '../store.js';
import { SUBJECT_LIST, getReviewLayout, getType } from '../templates.js';
import { RATING } from '../srs.js';
import { icon } from '../icons.js';
import { renderMath } from '../markdown.js';
import { openLightbox, renderBottomNav, setPageTitle } from '../ui.js';
import { escapeHtml } from '../utils.js';

const BATCH_SIZE = 20;
// 抽题时把「正确答案」那一块高亮出来（不同模板的答案字段不同）。
const ANSWER_KEYS = new Set(['rightAnswer', 'meaning', 'translation']);

function shuffle(array) {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function repetitionsOf(item) {
  const value = Number(item?.review?.repetitions);
  return Number.isFinite(value) ? value : 0;
}

export async function renderQuiz() {
  setPageTitle('随机抽题');
  const items = await loadItems();

  let subject = 'all';
  let pool = [];
  let index = 0;
  let revealed = false;
  let currentAnswer = '';
  let tally = { good: 0, again: 0 };
  let createdUrls = [];
  let currentImageUrls = [];

  /**
   * 抽题池：先打乱，再按「复习次数少 → 多」稳定排序（同熟度内保持随机），
   * 这样不熟的题会优先被抽到，一次最多 20 道。
   */
  function buildPool() {
    const filtered = items.filter((item) => subject === 'all' || item.subject === subject);
    const shuffled = shuffle(filtered);
    shuffled.sort((a, b) => repetitionsOf(a) - repetitionsOf(b));
    return shuffled.slice(0, BATCH_SIZE);
  }

  const el = document.createElement('div');
  el.className = 'screen review-screen quiz-screen';
  el.innerHTML = `
    <header class="subpage-header">
      <button type="button" class="icon-btn" data-back aria-label="返回">${icon('arrow-left')}</button>
      <div class="subpage-title">
        <p class="brand-kicker">遮住答案再来一遍</p>
        <h1>随机抽题</h1>
      </div>
      <span class="header-spacer"></span>
    </header>
    <div class="quiz-filter-bar">
      <div class="segmented" role="tablist" aria-label="选择抽题科目">
        ${SUBJECT_LIST.map((item) => `
          <button type="button" class="seg-btn${subject === item.id ? ' active' : ''}" data-quiz-subject="${item.id}" role="tab" aria-selected="${subject === item.id}">${item.label}</button>
        `).join('')}
      </div>
      <p class="quiz-hint" data-quiz-hint>${subjectHint()}</p>
    </div>
    <main class="review-body" data-stage>
      <div class="review-loading">正在抽题…</div>
    </main>
    ${renderBottomNav('home')}
  `;

  const stage = el.querySelector('[data-stage]');

  el.querySelector('[data-back]')?.addEventListener('click', () => {
    window.location.hash = '#/home';
  });

  function revokeCardUrls() {
    createdUrls.forEach((url) => URL.revokeObjectURL(url));
    createdUrls = [];
    currentImageUrls = [];
  }

  function fieldLabel(type, key) {
    const field = type.fields.find((f) => f.key === key);
    return field?.label || key;
  }

  function subjectHint() {
    if (subject === 'english') return '先回忆中文意思或整句，再写下来对答案';
    if (subject === 'math') return '遮住答案，把这道题重新做一遍';
    return '遮住答案，自己回忆或重做一遍';
  }

  async function buildCard(item) {
    const type = getType(item.type) || {};
    const layout = getReviewLayout(item.type);
    const useMath = item.subject === 'math';
    const prompt = (layout.front || [])
      .map((k) => String(item[k] ?? '').trim())
      .filter(Boolean)
      .join('\n') || '（暂无内容）';

    const answers = (layout.back || []).map((key) => {
      const value = item[key];
      if (!value || (Array.isArray(value) && !value.length) || (typeof value === 'string' && !value.trim())) return '';
      const label = fieldLabel(type, key);
      const isCorrect = ANSWER_KEYS.has(key);
      return `
        <div class="answer-block${isCorrect ? ' quiz-correct' : ''}">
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
          ${urls.map((url, i) => `<img class="flash-image" src="${url}" alt="题目照片 ${i + 1}" data-quiz-image="${i}">`).join('')}
        </div>
      `;
    }

    const typeLabel = type.shortLabel || type.label || '题目';
    const pillClass = item.subject === 'math' ? 'pill-math' : 'pill-english';
    const answerLabel = item.subject === 'math' ? '重新写一遍你的答案' : '先回忆，再把答案写下来';
    const answerPlaceholder = item.subject === 'math'
      ? '在草稿纸上算一算，把关键步骤或结果写在这里…'
      : '先自己想，再写下来，检查时对一对答案…';

    return `
      <div class="review-progress">
        <span>第 <strong>${index + 1}</strong> / ${pool.length} 题</span>
        <div class="review-progress-bar"><div class="review-progress-fill" style="width:${Math.round((index / pool.length) * 100)}%"></div></div>
      </div>

      <div class="quiz-card">
        <div class="quiz-prompt-wrap">
          <span class="pill ${pillClass}">${escapeHtml(typeLabel)}</span>
          <div class="quiz-prompt"${useMath ? ' data-math' : ''}>${escapeHtml(prompt)}</div>
          ${imageHTML}
        </div>

        <label class="quiz-answer-label" for="quiz-answer">${answerLabel}</label>
        <textarea id="quiz-answer" class="quiz-answer-input" rows="4" placeholder="${answerPlaceholder}"></textarea>

        <div class="quiz-user-answer${revealed ? '' : ' hidden'}" data-user-answer-wrap>
          <h3>你的作答</h3>
          <p class="pre-wrap quiz-user-answer-text" data-user-answer></p>
        </div>

        <div class="quiz-reveal${revealed ? '' : ' hidden'}" data-answer>
          ${answers || '<p class="answer-empty">这道题没有填写答案。</p>'}
        </div>

        <div class="quiz-actions">
          <div class="quiz-action-row${revealed ? ' hidden' : ''}" data-reveal-row>
            <button type="button" class="btn btn-primary quiz-reveal-btn" data-reveal>${icon('eye')}显示答案</button>
          </div>
          <div class="quiz-action-row quiz-judge-row${revealed ? '' : ' hidden'}" data-judge-row>
            <button type="button" class="rate-btn again" data-judge="again">${icon('x')}答错了</button>
            <button type="button" class="rate-btn good" data-judge="good">${icon('check')}答对了</button>
          </div>
        </div>
      </div>
    `;
  }

  async function renderStage() {
    revokeCardUrls();

    if (!pool.length) {
      const text = subject === 'english'
        ? '先在「错题」里记几个英语单词或长难句，就能随机抽出来自测。'
        : subject === 'math'
          ? '先在「错题」里记几道高数错题，就能随机抽出来重新做一遍。'
          : '先在「错题」里记几道高数错题或英语单词，就能随机抽出来自测。';
      stage.innerHTML = `
        <div class="empty-state review-empty">
          <div class="empty-art" aria-hidden="true">${icon('dice')}</div>
          <h2>还没有可抽的${subject === 'english' ? '英语' : subject === 'math' ? '高数' : ''}题目</h2>
          <p>${text}</p>
          <button type="button" class="btn btn-primary" data-go-record>${icon('plus')}去记错题</button>
        </div>
      `;
      stage.querySelector('[data-go-record]')?.addEventListener('click', () => {
        window.location.hash = '#/home';
      });
      return;
    }

    if (index >= pool.length) {
      const total = tally.good + tally.again;
      const rate = total ? Math.round((tally.good / total) * 100) : 0;
      stage.innerHTML = `
        <div class="review-done">
          <div class="review-done-icon" aria-hidden="true">${icon('dice')}</div>
          <h2>本轮抽题完成</h2>
          <p class="review-done-tally">答对 ${tally.good} · 答错 ${tally.again}${total ? ` · 正确率 ${rate}%` : ''}</p>
          <p class="review-done-sub">答错的题会按记忆曲线安排得离今天更近，下次更快被复习到。</p>
          <button type="button" class="btn btn-primary" data-go-again>${icon('refresh')}再抽一轮</button>
          <button type="button" class="btn btn-secondary" data-go-home>回到主页</button>
        </div>
      `;
      stage.querySelector('[data-go-again]')?.addEventListener('click', () => {
        window.location.hash = `#/quiz?run=${Date.now()}`;
      });
      stage.querySelector('[data-go-home]')?.addEventListener('click', () => {
        window.location.hash = '#/home';
      });
      return;
    }

    const item = pool[index];
    stage.innerHTML = await buildCard(item);
    attachCard(stage, item);
    stage.querySelectorAll('[data-math]').forEach((node) => renderMath(node));
  }

  async function judge(item, rating) {
    await applyReview(item, rating);
    if (rating === RATING.GOOD) tally.good += 1;
    else tally.again += 1;
    index += 1;
    revealed = false;
    currentAnswer = '';
    await renderStage();
  }

  function attachCard(container, item) {
    const textarea = container.querySelector('#quiz-answer');
    const revealButton = container.querySelector('[data-reveal]');
    const answerWrap = container.querySelector('[data-answer]');
    const userAnswerWrap = container.querySelector('[data-user-answer-wrap]');
    const userAnswerText = container.querySelector('[data-user-answer]');
    const revealRow = container.querySelector('[data-reveal-row]');
    const judgeRow = container.querySelector('[data-judge-row]');

    textarea?.addEventListener('input', () => {
      currentAnswer = textarea.value;
    });

    const showAnswer = () => {
      revealed = true;
      userAnswerText.textContent = currentAnswer.trim() || '（这道题你还没写答案）';
      if (userAnswerWrap) userAnswerWrap.classList.remove('hidden');
      if (answerWrap) answerWrap.classList.remove('hidden');
      if (revealRow) revealRow.classList.add('hidden');
      if (judgeRow) judgeRow.classList.remove('hidden');
    };

    revealButton?.addEventListener('click', showAnswer);

    // Ctrl / Cmd + Enter 直接看答案
    textarea?.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (!revealed) showAnswer();
      }
    });

    container.querySelector('[data-judge="again"]')?.addEventListener('click', () => judge(item, RATING.AGAIN));
    container.querySelector('[data-judge="good"]')?.addEventListener('click', () => judge(item, RATING.GOOD));

    container.querySelectorAll('[data-quiz-image]').forEach((img) => {
      img.addEventListener('click', () => {
        openLightbox(currentImageUrls, Number(img.dataset.quizImage) || 0);
      });
    });
  }

  function syncSubjectButtons() {
    el.querySelectorAll('[data-quiz-subject]').forEach((button) => {
      const active = button.dataset.quizSubject === subject;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
      button.setAttribute('aria-label', `${button.textContent.trim()}抽题`);
    });
    const hint = el.querySelector('[data-quiz-hint]');
    if (hint) hint.textContent = subjectHint();
  }

  el.addEventListener('click', (event) => {
    const subjectButton = event.target.closest('[data-quiz-subject]');
    if (!subjectButton) return;
    const next = subjectButton.dataset.quizSubject;
    if (!next || next === subject) return;
    subject = next;
    pool = buildPool();
    index = 0;
    revealed = false;
    currentAnswer = '';
    tally = { good: 0, again: 0 };
    syncSubjectButtons();
    void renderStage();
  });

  pool = buildPool();
  stage.innerHTML = '';
  await renderStage();
  syncSubjectButtons();

  return {
    el,
    title: '随机抽题',
    destroy() {
      revokeCardUrls();
    },
  };
}