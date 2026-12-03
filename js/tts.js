/**
 * 英文发音（TTS）。用浏览器自带的 SpeechSynthesis，不联网、不引入第三方库。
 * 不支持时安静地返回 false，由调用方决定要不要提示。
 */

export function speechSupported() {
  return typeof window !== 'undefined'
    && 'speechSynthesis' in window
    && typeof window.SpeechSynthesisUtterance === 'function';
}

/**
 * 朗读一段英文。
 * @param {string} text 要读的文本
 * @param {{lang?: string, rate?: number, onEnd?: Function, onError?: Function}} options
 * @returns {boolean} 是否成功发起朗读
 */
export function speak(text, { lang = 'en-US', rate = 0.92, onEnd, onError } = {}) {
  const value = String(text ?? '').trim();
  if (!value || !speechSupported()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(value);
    utterance.lang = lang;
    utterance.rate = rate;
    if (typeof onEnd === 'function') utterance.onend = onEnd;
    if (typeof onError === 'function') utterance.onerror = onError;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch (error) {
    console.warn('发音失败', error);
    return false;
  }
}

/** 停止正在朗读的内容。 */
export function stopSpeaking() {
  if (!speechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* 忽略 */
  }
}

/**
 * 从「单词」字段里取出适合朗读的英文词：
 * 单词字段可能写成 `derive /dɪˈraɪv/ v.`，这里只读第一个空格分隔的词。
 */
export function firstWord(text) {
  const value = String(text ?? '').trim();
  if (!value) return '';
  const head = value.split(/\s+/)[0];
  return head.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '') || head;
}

/** 英语单词优先朗读英文词，长难句朗读整句。 */
export function speakItem(item) {
  if (!item) return false;
  if (item.type === 'english_word') return speak(firstWord(item.word));
  if (item.type === 'english_sentence') return speak(item.sentence);
  return false;
}