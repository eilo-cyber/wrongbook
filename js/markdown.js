/**
 * Markdown + KaTeX 渲染。依赖 index.html 里 defer 加载的全局 marked / katex /
 * renderMathInElement（KaTeX auto-render）。渲染只针对当前用户的本地笔记，
 * 不注入外部内容，因此不做 XSS 消毒（保持零额外依赖）。
 */

export function renderMarkdown(text = '') {
  const container = document.createElement('div');
  container.className = 'markdown-body';

  if (typeof window.marked?.parse === 'function') {
    try {
      container.innerHTML = window.marked.parse(String(text));
    } catch (error) {
      console.error('Markdown 解析失败', error);
      container.textContent = String(text);
    }
  } else {
    container.textContent = String(text);
  }

  return container;
}

export function renderMath(container) {
  if (typeof window.renderMathInElement === 'function' && typeof window.katex !== 'undefined') {
    try {
      window.renderMathInElement(container, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
        ],
        throwOnError: false,
      });
    } catch (error) {
      console.error('KaTeX 渲染失败', error);
    }
  }
  return container;
}

export function renderMarkdownWithMath(text = '') {
  const container = renderMarkdown(text);
  renderMath(container);
  return container;
}