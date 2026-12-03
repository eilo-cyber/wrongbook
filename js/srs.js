const DAY_MS = 24 * 60 * 60 * 1000;

/** 复习反馈四档：忘了 / 模糊 / 会了 / 轻松。 */
export const RATING = {
  AGAIN: 'again', // 忘了：完全不会，重新学
  HARD: 'hard',   // 模糊：想起来一点，但不熟练
  GOOD: 'good',   // 会了：正常掌握
  EASY: 'easy',   // 轻松：非常熟，可以拉长间隔
};

/** 四档按钮的展示文案（复习页、测试脚本共用）。 */
export const RATING_META = {
  again: { label: '忘了', icon: 'x', tone: 'again' },
  hard: { label: '模糊', icon: 'alert', tone: 'hard' },
  good: { label: '会了', icon: 'check', tone: 'good' },
  easy: { label: '轻松', icon: 'spark', tone: 'easy' },
};

export const RATING_LIST = [RATING.AGAIN, RATING.HARD, RATING.GOOD, RATING.EASY];

/** 判断某个评分在统计上算不算「对」。 */
export function isCorrectRating(rating) {
  return rating === RATING.GOOD || rating === RATING.EASY;
}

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
 * 简化版 SM-2，四档反馈：
 * - 忘了(again)：repetitions 重置、间隔回到 1 天、难度因子下降，标记遗忘。
 * - 模糊(hard)：间隔缓慢增长（×1.2），难度因子略降。
 * - 会了(good)：间隔按 1 天 → 6 天 → 上次间隔×难度因子 递进，难度因子略升。
 * - 轻松(easy)：间隔增长更快（×难度因子×1.3），难度因子升得更多。
 * 返回新的 item（不修改 review 之外的内容，也不改动 updatedAt，避免打乱首页排序）。
 */
export function scheduleReview(item, rating, now = new Date()) {
  const review = normalizeReview(item.review);

  if (rating === RATING.AGAIN) {
    review.repetitions = 0;
    review.lapses += 1;
    review.interval = 1;
    review.ease = Math.max(1.3, review.ease - 0.2);
  } else if (rating === RATING.HARD) {
    review.repetitions += 1;
    review.interval = review.repetitions === 1
      ? 1
      : Math.max(1, Math.round((review.interval || 1) * 1.2));
    review.ease = Math.max(1.3, review.ease - 0.05);
  } else if (rating === RATING.EASY) {
    review.repetitions += 1;
    if (review.repetitions === 1) {
      review.interval = 2;
    } else if (review.repetitions === 2) {
      review.interval = 7;
    } else {
      review.interval = Math.max(4, Math.round((review.interval || 1) * review.ease * 1.3));
    }
    review.ease = Math.min(3.0, review.ease + 0.15);
  } else {
    review.repetitions += 1;
    if (review.repetitions === 1) {
      review.interval = 1;
    } else if (review.repetitions === 2) {
      review.interval = 6;
    } else {
      review.interval = Math.max(3, Math.round((review.interval || 1) * review.ease));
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