const DAY_MS = 24 * 60 * 60 * 1000;

export const RATING = {
  AGAIN: 'again', // 没会
  GOOD: 'good',   // 会了
};

export function normalizeReview(review) {
  if (review && typeof review === 'object') {
    return {
      ease: Number.isFinite(review.ease) ? review.ease : 2.5,
      interval: Number.isFinite(review.interval) ? review.interval : 0,
      repetitions: Number.isFinite(review.repetitions) ? review.repetitions : 0,
      lapses: Number.isFinite(review.lapses) ? review.lapses : 0,
      dueAt: review.dueAt || null,
      lastReviewedAt: review.lastReviewedAt || null,
    };
  }
  return { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, dueAt: null, lastReviewedAt: null };
}

/**
 * 简化版 SM-2：只有“会了 / 没会”两种反馈。
 * - 会了：repetitions 增加，间隔按 1 天 -> 6 天 -> 上次间隔×难度因子 递进。
 * - 没会：重置 repetitions，间隔回到 1 天，标记遗忘，难度因子略微下降。
 * 返回新的 item（不修改 review 之外的内容，也不改动 updatedAt，避免打乱首页排序）。
 */
export function scheduleReview(item, rating, now = new Date()) {
  const review = normalizeReview(item.review);

  if (rating === RATING.AGAIN) {
    review.repetitions = 0;
    review.lapses += 1;
    review.interval = 1;
    review.ease = Math.max(1.3, review.ease - 0.2);
  } else {
    review.repetitions += 1;
    if (review.repetitions === 1) {
      review.interval = 1;
    } else if (review.repetitions === 2) {
      review.interval = 6;
    } else {
      review.interval = Math.max(3, Math.round(review.interval * review.ease));
    }
    review.ease = Math.min(2.8, review.ease + 0.1);
  }

  const dueAt = new Date(now.getTime() + review.interval * DAY_MS).toISOString();
  review.dueAt = dueAt;
  review.lastReviewedAt = now.toISOString();

  return {
    ...item,
    review,
    dueAt,
  };
}

export function intervalLabel(review) {
  const r = normalizeReview(review);
  if (!r.interval) return '待复习';
  if (r.interval === 1) return '明天再复习';
  return `${r.interval} 天后复习`;
}

/**
 * 今日待复习队列：dueAt 不晚于今天结束（含已逾期的），按最久远优先排序。
 */
export function dueQueue(items, now = new Date()) {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const endTime = end.getTime();

  return items
    .filter((item) => {
      if (!item.dueAt) return false;
      const time = new Date(item.dueAt).getTime();
      return Number.isFinite(time) && time <= endTime;
    })
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
}