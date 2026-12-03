import { normalizeText } from './utils.js';

export const SUBJECTS = {
  all: { id: 'all', label: '全部', short: '全部' },
  math: { id: 'math', label: '高数', short: '高数' },
  english: { id: 'english', label: '英语', short: '英语' },
};

export const SUBJECT_LIST = [SUBJECTS.all, SUBJECTS.math, SUBJECTS.english];

export const CAUSES = ['概念不清', '公式记错', '计算失误', '没想到思路', '漏了条件'];

/**
 * 模板配置是录入表单、详情页和卡片的唯一数据源。
 * 以后新增类型，只需要在 TYPES 里加一份配置。
 */
export const TYPES = {
  math_wrong: {
    id: 'math_wrong',
    subject: 'math',
    label: '高数错题',
    shortLabel: '高数错题',
    description: '题干、错因、答案和照片',
    symbol: '∫',
    accent: 'math',
    titleKey: 'question',
    subtitleKey: 'chapter',
    review: { front: ['question'], back: ['rightAnswer', 'myAnswer'], tags: ['chapter', 'causes'] },
    fields: [
      {
        key: 'question',
        label: '题目',
        type: 'textarea',
        rows: 4,
        required: true,
        placeholder: '把题目完整记下来，包括已知条件和要求…',
      },
      {
        key: 'chapter',
        label: '章节',
        type: 'text',
        required: true,
        placeholder: '如：第三章 中值定理',
        datalist: 'chapters',
        hint: '写一个你熟悉的章节名，之后可以按它筛选。',
      },
      {
        key: 'causes',
        label: '错因标签',
        type: 'chips',
        options: CAUSES,
        hint: '可多选。',
      },
      {
        key: 'myAnswer',
        label: '我的答案',
        type: 'textarea',
        rows: 3,
        placeholder: '当时是怎么想的、怎么算的…',
      },
      {
        key: 'rightAnswer',
        label: '正确答案',
        type: 'textarea',
        rows: 3,
        placeholder: '正确解法、关键步骤或最终答案…',
      },
      {
        key: 'images',
        label: '题目照片',
        type: 'images',
        max: 6,
        hint: '最多 6 张，保存时自动压缩，原图不会上传。',
      },
    ],
  },

  english_word: {
    id: 'english_word',
    subject: 'english',
    label: '英语单词',
    shortLabel: '单词',
    description: '单词、释义和例句',
    symbol: 'A',
    accent: 'english',
    titleKey: 'word',
    subtitleKey: 'meaning',
    review: { front: ['word'], back: ['meaning', 'example'], tags: [] },
    fields: [
      {
        key: 'word',
        label: '单词',
        type: 'text',
        required: true,
        placeholder: '如：derive',
        autocomplete: 'off',
        autocapitalize: 'none',
        spellcheck: false,
        hint: '可以连同词性一起写，如 derive /dɪˈraɪv/ v.',
      },
      {
        key: 'meaning',
        label: '释义',
        type: 'textarea',
        rows: 3,
        required: true,
        placeholder: '中文意思、常见搭配…',
      },
      {
        key: 'example',
        label: '例句',
        type: 'textarea',
        rows: 3,
        placeholder: '写一个能帮助记忆的例句…',
      },
    ],
  },

  english_sentence: {
    id: 'english_sentence',
    subject: 'english',
    label: '英语长难句',
    shortLabel: '长难句',
    description: '句子、主干和翻译',
    symbol: '¶',
    accent: 'english',
    titleKey: 'sentence',
    subtitleKey: 'translation',
    review: { front: ['sentence'], back: ['structure', 'translation'], tags: [] },
    fields: [
      {
        key: 'sentence',
        label: '原句',
        type: 'textarea',
        rows: 4,
        required: true,
        placeholder: '粘贴或手写一句长难句…',
        spellcheck: false,
      },
      {
        key: 'structure',
        label: '主干',
        type: 'textarea',
        rows: 3,
        placeholder: '主语 + 谓语 + 宾语，以及从句关系…',
      },
      {
        key: 'translation',
        label: '翻译',
        type: 'textarea',
        rows: 3,
        required: true,
        placeholder: '写出通顺的中文翻译…',
      },
    ],
  },
};

export const TYPE_LIST = Object.values(TYPES);

export function getType(typeId) {
  return TYPES[typeId] || null;
}

export function getSubject(subjectId) {
  return SUBJECTS[subjectId] || SUBJECTS.all;
}

export function getSubjectLabel(subjectId) {
  return getSubject(subjectId).label;
}

export function getFormTitle(typeId, isEdit = false) {
  const type = getType(typeId);
  if (!type) return isEdit ? '编辑' : '新建';
  return isEdit ? `编辑${type.label}` : type.label;
}

export function getReviewLayout(typeId) {
  const type = getType(typeId);
  if (!type) return { front: [], back: [], tags: [] };
  if (type.review) return type.review;
  const back = type.fields
    .filter((field) => field.type !== 'images' && field.key !== type.titleKey)
    .map((field) => field.key);
  return { front: [type.titleKey], back, tags: [] };
}

export function createEmptyValues(typeId) {
  const type = getType(typeId);
  const values = {};
  if (!type) return values;
  type.fields.forEach((field) => {
    if (field.type === 'chips' || field.type === 'images') values[field.key] = [];
    else values[field.key] = '';
  });
  return values;
}

export function normalizeValues(typeId, rawValues = {}) {
  const type = getType(typeId);
  const result = {};
  if (!type) return result;

  type.fields.forEach((field) => {
    const raw = rawValues[field.key];
    if (field.type === 'chips') {
      const allowed = new Set(field.options || []);
      result[field.key] = Array.isArray(raw) ? [...new Set(raw.filter((item) => allowed.has(item)))] : [];
    } else if (field.type === 'images') {
      result[field.key] = Array.isArray(raw) ? raw.filter(Boolean) : [];
    } else {
      result[field.key] = String(raw ?? '').trim();
    }
  });

  return result;
}

export function isFilled(value) {
  if (Array.isArray(value)) return value.length > 0;
  return String(value ?? '').trim().length > 0;
}

export function getItemTitle(item) {
  const type = getType(item?.type);
  if (!type) return '未命名记录';
  const value = String(item[type.titleKey] ?? '').trim();
  return value || '未填写内容';
}

export function getItemSubtitle(item) {
  const type = getType(item?.type);
  if (!type) return '';
  return String(item[type.subtitleKey] ?? '').trim();
}

export function getSearchText(item) {
  const type = getType(item?.type);
  if (!type) return '';
  const pieces = [getSubjectLabel(item.subject), type.label, type.shortLabel];
  type.fields.forEach((field) => {
    if (field.type === 'images') return;
    const value = item[field.key];
    if (Array.isArray(value)) pieces.push(value.join(' '));
    else pieces.push(value ?? '');
  });
  return normalizeText(pieces.join(' '));
}

export function chapterOptions(items, subject = 'all') {
  const counts = new Map();
  items.forEach((item) => {
    if (item.subject !== 'math') return;
    if (subject !== 'all' && item.subject !== subject) return;
    const chapter = String(item.chapter ?? '').trim();
    if (!chapter) return;
    counts.set(chapter, (counts.get(chapter) || 0) + 1);
  });
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => a.value.localeCompare(b.value, 'zh-CN', { numeric: true }));
}

export function causeCounts(items, subject = 'all') {
  const counts = new Map(CAUSES.map((cause) => [cause, 0]));
  items.forEach((item) => {
    if (item.subject !== 'math') return;
    if (subject !== 'all' && item.subject !== subject) return;
    if (!Array.isArray(item.causes)) return;
    item.causes.forEach((cause) => {
      if (counts.has(cause)) counts.set(cause, counts.get(cause) + 1);
    });
  });
  return CAUSES.map((value) => ({ value, count: counts.get(value) || 0 }));
}

export function allChapterNames(items) {
  return chapterOptions(items, 'all').map((option) => option.value);
}

export function typeSupportsFilter(typeId) {
  const type = getType(typeId);
  return Boolean(type && type.subject === 'math');
}