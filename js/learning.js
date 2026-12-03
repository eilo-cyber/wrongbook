import { getMeta, setMeta } from './db.js';

const KEY = 'learning';

function pad(number) {
  return String(number).padStart(2, '0');
}

// 本地日期键，如 2026-12-04，用于“连续学习天数”和复习日历。
export function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDaysKey(key, days) {
  const [year, month, day] = key.split('-').map(Number);
  return localDateKey(new Date(year, month - 1, day + days));
}

export async function loadLearningStats() {
  const value = await getMeta(KEY);
  if (value && typeof value === 'object') {
    const dayCounts = value.dayCounts && typeof value.dayCounts === 'object' && !Array.isArray(value.dayCounts)
      ? { ...value.dayCounts }
      : {};
    // 兼容早期数据：只有 studyDates（那天学过）而没有 dayCounts（那天学了几次）。
    const studyDates = Array.isArray(value.studyDates) ? [...new Set(value.studyDates)] : [];
    studyDates.forEach((key) => {
      if (!Number.isFinite(Number(dayCounts[key])) || Number(dayCounts[key]) <= 0) dayCounts[key] = 1;
    });
    return {
      good: Number.isFinite(value.good) ? value.good : 0,
      again: Number.isFinite(value.again) ? value.again : 0,
      studyDates,
      dayCounts,
    };
  }
  return { good: 0, again: 0, studyDates: [], dayCounts: {} };
}

/**
 * 每次复习/自测评分都记一笔：
 * - 「会了 / 轻松」算答对，「忘了 / 模糊」算没对，用于正确率；
 * - 记录学习日期（连续天数）；
 * - dayCounts 累计当天学习次数（打卡热力图）。
 */
export async function recordReview(rating, now = new Date()) {
  const stats = await loadLearningStats();
  if (rating === 'good' || rating === 'easy') stats.good += 1;
  else stats.again += 1;
  const key = localDateKey(now);
  const dates = new Set(stats.studyDates);
  dates.add(key);
  stats.studyDates = [...dates].sort();
  stats.dayCounts[key] = (Number(stats.dayCounts[key]) || 0) + 1;
  await setMeta(KEY, stats);
  return stats;
}

// 正确率：答对 / (答对 + 没对)，0-100；还没有任何复习记录时返回 null。
export function accuracy(stats) {
  const good = stats?.good || 0;
  const total = good + (stats?.again || 0);
  if (!total) return null;
  return Math.round((good / total) * 100);
}

// 连续学习天数：今天学过从今天起算；今天还没学但昨天学过，从昨天起算；否则为 0。
export function currentStreak(stats, now = new Date()) {
  const dates = new Set(stats?.studyDates || []);
  if (!dates.size) return 0;
  const today = localDateKey(now);
  let cursor = dates.has(today) ? today : addDaysKey(today, -1);
  if (!dates.has(cursor)) return 0;
  let streak = 0;
  while (dates.has(cursor)) {
    streak += 1;
    cursor = addDaysKey(cursor, -1);
  }
  return streak;
}

// 打卡热力图的数据整理：某天学了几次（没有 dayCounts 时回退 studyDates 记 1 次）。
export function dayCount(learning, key) {
  const value = Number(learning?.dayCounts?.[key]);
  if (Number.isFinite(value) && value > 0) return value;
  return Array.isArray(learning?.studyDates) && learning.studyDates.includes(key) ? 1 : 0;
}