import { applyReview, loadItems } from '../store.js';
import { RATING } from '../srs.js';
import { icon } from '../icons.js';
import { firstWord, speak, speechSupported } from '../tts.js';
import { renderBottomNav, setPageTitle, showToast } from '../ui.js';
import { escapeHtml } from '../utils.js';

const BATCH_SIZE = 20;

function shuffle(array) {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 判对：忽略大小写、空格和标点，只比较英文字母。
function normalizeSpelling(text) {
  return String(text ?? '').toLowerCase().replace(/[^a-z]/g, '');
}

export function isSpellingCorrect(input, answer) {
  const typed = normalizeSpelling(input);
  if (!typed) return false;
  if (typed === normalizeSpelling(answer)) return true;
  const head = normalizeSpelling(firstWord(answer));
  return Boolean(head) && typed === head;
}

export async function renderSpell() {
  setPageTitle('拼写练习');
  const items = await loadItems();
  const words = items.filter((item) => item.type === 'english_word');
  let queue = shuffle(words).slice(0, BATCH_SIZE);

  let index = 0;
  let tally = { good: 0, again: 0 };
  let answered = false;

  const el = document.createElement('div');
  el.className = 'screen spell-screen';
  el.innerHTML = `
    <header class="subpage-header">
      <button type="button" class="icon-btn" data-back aria-label="返回">${icon('arrow-left')}</button>
      <div class="subpage-title">
        <p class="brand-kicker">听音拼写 · 记牢单词</p>
        <h1>拼写练习</h1>
      </div>
      <span class="header-spacer"></span>
    </header>
    <main class="spell-body" data-stage>
      <div class="review-loading">正在准备单词…</div>
    </main>
    ${renderBottomNav('home')}
  `;

  const stage = el.querySelector('[data-stage]');

  el.querySelector('[data-back]')?.addEventListener('click', () => {
    window.location.hash = '#/home';
  });

  function speakWord(word) {
    const ok = speak(firstWord(word));
    if (!ok) showToast('这台设备暂不支持发音，可以先看正确答案', { duration: 2200 });
    return ok;
  }

  function progressHTML() {
    return `
      <div class="review-progress">
        <span>第 <strong>${index + 1}</strong> / ${queue.length} 个单词</span>
        <div class="review-progress-bar"><div class="review-progress-fill" style="width:${Math.round((index / queue.length) * 100)}%"></div></div>
      </div>
    `;
  }

  function renderStage() {
    if (!queue.length) {
      stage.innerHTML = `
        <div class="empty-state review-empty">
          <div class="empty-art" aria-hidden="true">${icon('spell')}</div>
          <h2>还没有单词可以拼写</h2>
          <p>先在「英语单词」里记几个单词，就能听发音、练拼写了。</p>
          <button type="button" class="btn btn-primary" data-go-record>${icon('plus')}去记单词</button>
        </div>
      `;
      stage.querySelector('[data-go-record]')?.addEventListener('click', () => {
        window.location.hash = '#/home';
      });
      return;
    }

    if (index >= queue.length) {
      const total = tally.good + tally.again;
      const rate = total ? Math.round((tally.good / total) * 100) : 0;
      stage.innerHTML = `
        <div class="review-done">
          <div class="review-done-icon" aria-hidden="true">${icon('spell')}</div>
          <h2>本轮拼写完成</h2>
          <p class="review-done-tally">拼对 ${tally.good} · 拼错 ${tally.again}${total ? ` · 正确率 ${rate}%` : ''}</p>
          <p class="review-done-sub">拼错的单词会按记忆曲线安排得更近，下次更快再练到。</p>
          <button type="button" class="btn btn-primary" data-go-again>${icon('refresh')}再练一轮</button>
          <button type="button" class="btn btn-secondary" data-go-home>回到主页</button>
        </div>
      `;
      stage.querySelector('[data-go-again]')?.addEventListener('click', () => {
        queue = shuffle(words).slice(0, BATCH_SIZE);
        index = 0;
        tally = { good: 0, again: 0 };
        answered = false;
        renderStage();
      });
      stage.querySelector('[data-go-home]')?.addEventListener('click', () => {
        window.location.hash = '#/home';
      });
      return;
    }

    const item = queue[index];
    const word = String(item.word ?? '').trim();
    const meaning = String(item.meaning ?? '').trim() || '（还没有写释义）';
    const example = String(item.example ?? '').trim();
    const type = item.type === 'english_word' ? '单词' : '';

    stage.innerHTML = `
      ${progressHTML()}
      <div class="spell-card">
        <div class="spell-head">
          <span class="pill pill-english">${escapeHtml(type)}</span>
          <button type="button" class="icon-btn spell-speak" data-speak aria-label="播放发音">${icon('volume')}</button>
        </div>
        <p class="spell-meaning">${escapeHtml(meaning)}</p>
        <p class="spell-hint">听发音 / 看中文，把英文单词拼出来${speechSupported() ? '' : '（本机不支持发音，可看释义回忆）'}</p>
        <input id="spell-input" class="spell-input" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="在这里拼写英文单词…" aria-label="拼写输入框">
        <p class="spell-feedback hidden" data-feedback></p>
        ${example ? `<p class="spell-example${answered ? '' : ' hidden'}" data-example>例句：${escapeHtml(example)}</p>` : ''}
        <div class="spell-actions">
          <button type="button" class="btn btn-primary" data-check>检查拼写</button>
          <button type="button" class="btn btn-secondary hidden" data-next>下一个</button>
        </div>
      </div>
    `;

    const input = stage.querySelector('#spell-input');
    const feedback = stage.querySelector('[data-feedback]');
    const checkButton = stage.querySelector('[data-check]');
    const nextButton = stage.querySelector('[data-next]');
    const exampleEl = stage.querySelector('[data-example]');
    const speakButton = stage.querySelector('[data-speak]');

    const submit = () => {
      if (answered) return;
      const value = input.value;
      if (!value.trim()) {
        showToast('先拼写一下再看答案吧', { duration: 1600 });
        input.focus();
        return;
      }
      answered = true;
      const correct = isSpellingCorrect(value, word);
      if (correct) tally.good += 1;
      else tally.again += 1;
      // 记忆曲线异步写入，不阻塞界面；万一写库失败也不影响本轮练习。
      applyReview(item, correct ? RATING.GOOD : RATING.AGAIN).catch((error) => {
        console.warn('拼写练习写入复习记录失败', error);
      });

      input.disabled = true;
      checkButton.classList.add('hidden');
      nextButton.classList.remove('hidden');
      if (exampleEl) exampleEl.classList.remove('hidden');
      feedback.classList.remove('hidden');
      feedback.className = `spell-feedback ${correct ? 'is-correct' : 'is-wrong'}`;
      feedback.innerHTML = correct
        ? `${icon('check')}<span>拼对了！</span>`
        : `${icon('x')}<span>再记一下：<strong>${escapeHtml(firstWord(word))}</strong></span>`;
      if (!correct && word) feedback.innerHTML += `<span class="spell-answer">完整写法：${escapeHtml(word)}</span>`;
      speakWord(word);
      nextButton.focus({ preventScroll: true });
    };

    const next = () => {
      if (!answered) return;
      index += 1;
      answered = false;
      renderStage();
    };

    checkButton.addEventListener('click', submit);
    nextButton.addEventListener('click', next);
    speakButton?.addEventListener('click', () => speakWord(word));
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (answered) next();
      else submit();
    });
    stage.querySelector('.spell-card')?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && answered) {
        event.preventDefault();
        next();
      }
    });
    input.focus({ preventScroll: true });
  }

  stage.innerHTML = '';
  renderStage();

  return {
    el,
    title: '拼写练习',
    destroy() {
      /* 没有需要释放的图片对象 URL */
    },
  };
}