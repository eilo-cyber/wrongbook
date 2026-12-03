import {
  deleteItemCascade,
  deleteNote,
  getAllItems,
  getAllNotes,
  getNote,
  putItem,
  putNote,
  saveItemWithImages,
} from './db.js';
import {
  getSearchText,
  getType,
  normalizeValues,
  SUBJECTS,
} from './templates.js';
import { normalizeText, uid } from './utils.js';
import { recordReview } from './learning.js';
import { scheduleReview } from './srs.js';

export async function loadItems() {
  const items = await getAllItems();
  return items.sort(sortByUpdated);
}

export function sortByUpdated(a, b) {
  return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
}

function initialReview(now) {
  return {
    ease: 2.5,
    interval: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: now,
    lastReviewedAt: null,
  };
}

export function makeItem(typeId, values) {
  const type = getType(typeId);
  if (!type) throw new Error('未知的记录类型');
  const normalized = normalizeValues(typeId, values);
  const now = new Date().toISOString();
  return {
    id: uid(),
    subject: type.subject,
    type: typeId,
    createdAt: now,
    updatedAt: now,
    ...normalized,
    review: initialReview(now),
    dueAt: now,
  };
}

export function updateItem(existing, values) {
  if (!existing) throw new Error('记录不存在');
  const normalized = normalizeValues(existing.type, values);
  const now = new Date().toISOString();
  const review = existing.review && typeof existing.review === 'object'
    ? existing.review
    : initialReview(now);
  return {
    ...existing,
    ...normalized,
    updatedAt: now,
    review,
    dueAt: review.dueAt || existing.dueAt || now,
  };
}

export async function saveItemFromForm({
  typeId,
  existing = null,
  values,
  imageEntries = [],
  removedImageIds = [],
}) {
  const item = existing ? updateItem(existing, values) : makeItem(typeId, values);
  item.images = imageEntries.map((entry) => entry.id).filter(Boolean);
  item.updatedAt = new Date().toISOString();

  const newImages = imageEntries
    .filter((entry) => entry.isNew && entry.blob)
    .map((entry) => ({
      id: entry.id,
      itemId: item.id,
      blob: entry.blob,
      mime: entry.mime || 'image/jpeg',
      width: entry.width || 0,
      height: entry.height || 0,
      createdAt: new Date().toISOString(),
    }));

  await saveItemWithImages(item, newImages, removedImageIds);
  return item;
}

export async function removeItem(id) {
  await deleteItemCascade(id);
}

export function filterItems(items, { subject = 'all', query = '', chapters = new Set(), causes = new Set() } = {}) {
  const normalizedQuery = normalizeText(query);
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const chapterSet = chapters instanceof Set ? chapters : new Set(chapters);
  const causeSet = causes instanceof Set ? causes : new Set(causes);

  return items
    .filter((item) => subject === 'all' || item.subject === subject)
    .filter((item) => {
      if (!chapterSet.size) return true;
      return chapterSet.has(String(item.chapter ?? '').trim());
    })
    .filter((item) => {
      if (!causeSet.size) return true;
      if (!Array.isArray(item.causes)) return false;
      return item.causes.some((cause) => causeSet.has(cause));
    })
    .filter((item) => {
      if (!tokens.length) return true;
      const text = getSearchText(item);
      return tokens.every((token) => text.includes(token));
    })
    .sort(sortByUpdated);
}

export function getCounts(items) {
  const bySubject = { math: 0, english: 0 };
  const byType = { math_wrong: 0, english_word: 0, english_sentence: 0 };
  items.forEach((item) => {
    if (bySubject[item.subject] != null) bySubject[item.subject] += 1;
    if (byType[item.type] != null) byType[item.type] += 1;
  });
  return { total: items.length, bySubject, byType };
}

export function subjectLabelFor(id) {
  return SUBJECTS[id]?.label || '';
}

export function dueToday(items, now = new Date()) {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const endTime = end.getTime();
  return items.filter((item) => {
    if (!item.dueAt) return false;
    const time = new Date(item.dueAt).getTime();
    return Number.isFinite(time) && time <= endTime;
  });
}

export function activeFilterCount(chapters, causes) {
  return (chapters?.size || 0) + (causes?.size || 0);
}

export async function persistReview(item) {
  await putItem(item);
  return item;
}

// 复习/自测的统一入口：按记忆曲线更新下次复习时间，并累计正确率与学习日期。
export async function applyReview(item, rating, now = new Date()) {
  const next = scheduleReview(item, rating, now);
  await persistReview(next);
  await recordReview(rating, now);
  return next;
}

/* ---------- 笔记 ---------- */

export function makeNote({ subject = 'all', title = '', content = '', linkedItemIds = [] } = {}) {
  const now = new Date().toISOString();
  return {
    id: uid(),
    type: 'note',
    subject,
    title: String(title ?? '').trim() || '未命名笔记',
    content: String(content ?? ''),
    linkedItemIds: [...new Set((linkedItemIds || []).filter(Boolean))],
    createdAt: now,
    updatedAt: now,
  };
}

export function updateNote(existing, patch = {}) {
  if (!existing) throw new Error('笔记不存在');
  const now = new Date().toISOString();
  return {
    ...existing,
    ...patch,
    title: String(patch.title ?? existing.title ?? '').trim() || '未命名笔记',
    content: String(patch.content ?? existing.content ?? ''),
    linkedItemIds: [...new Set((patch.linkedItemIds ?? existing.linkedItemIds ?? []).filter(Boolean))],
    updatedAt: now,
  };
}

export async function loadNotes() {
  const notes = await getAllNotes();
  return notes.sort(sortByUpdated);
}

export async function saveNote(note) {
  await putNote(note);
  return note;
}

export async function removeNote(id) {
  await deleteNote(id);
}

export async function findNote(id) {
  return getNote(id);
}

export function noteExcerpt(note) {
  return String(note?.content ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`\-|$\\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}