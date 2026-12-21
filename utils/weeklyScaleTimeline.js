import { hasAnnotationContent } from '../components/JournalScoreCard';
import {
  addCalendarDays,
  compareCalendarDates,
  getCalendarDateKey,
  getDaysBetweenCalendarDates,
} from './dateUtils';
import { formatScaleConfigLabel, SCALE_REVIEW_QUESTION_META } from './scaleStats';

const WEEK_COUNT = 6;
const WEEK_LENGTH_DAYS = 7;

const roundStat = (value) => {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.round(value * 100) / 100;
};

const roundAverage = (sum, count) => (
  count > 0 ? Math.round((sum / count) * 10) / 10 : null
);

const getScaleCreatedAt = (scale) => (
  scale?.created || scale?.createdAt || scale?.time || null
);

const getScaleId = (scaleOrId) => {
  if (!scaleOrId) return null;
  if (typeof scaleOrId === 'object') return scaleOrId._id || null;
  return scaleOrId;
};

const formatDisplayDate = (dateValue) => {
  const key = getCalendarDateKey(dateValue);
  if (!key) return null;
  const date = addCalendarDays(key, 0);
  if (!date) return null;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const resolveRecordScale = (record, scaleById) => {
  const field = record?.reportingScaleId;
  if (typeof field === 'object' && field !== null) {
    return field;
  }
  if (typeof field === 'string' && scaleById?.has(field)) {
    return scaleById.get(field);
  }
  return null;
};

const recordMatchesScale = (record, scaleId) => {
  if (!scaleId) return false;
  const recordScaleId = getScaleId(record?.reportingScaleId);
  return recordScaleId != null && String(recordScaleId) === String(scaleId);
};

const summarizeJournalSet = (journals) => {
  let reportCount = 0;
  let annotatedCount = 0;
  let rawSum = 0;
  let rawMin = null;
  let rawMax = null;
  const scaleCounts = new Map();

  for (const record of journals) {
    const reportedValue = Number(record.reportedValue);
    if (!Number.isFinite(reportedValue)) continue;

    reportCount += 1;
    rawSum += reportedValue;

    if (rawMin === null || reportedValue < rawMin) rawMin = reportedValue;
    if (rawMax === null || reportedValue > rawMax) rawMax = reportedValue;

    if (hasAnnotationContent(record)) {
      annotatedCount += 1;
    }

    const scaleId = getScaleId(record?.reportingScaleId);
    if (scaleId) {
      const key = String(scaleId);
      scaleCounts.set(key, (scaleCounts.get(key) || 0) + 1);
    }
  }

  let dominantScaleId = null;
  let dominantCount = 0;
  scaleCounts.forEach((count, scaleId) => {
    if (count > dominantCount) {
      dominantCount = count;
      dominantScaleId = scaleId;
    }
  });

  return {
    reportCount,
    annotatedCount,
    avgRaw: reportCount > 0 ? roundStat(rawSum / reportCount) : null,
    rawMin,
    rawMax,
    dominantScaleId,
  };
};

/**
 * Report stats for one week.
 *
 * Primary: journals in the date window on the week's tenure scale.
 * Fallback: if none match (common when journals reference a disabled /
 * superseded scale id), use all journals in the date window so weeks are
 * not empty, and prefer the dominant journal scale for display/avg fit.
 */
const summarizePeriodReports = (
  journals,
  preferredScaleId,
  startKey,
  endInclusiveKey,
  scaleById,
) => {
  const inRange = [];

  for (const record of journals) {
    if (record?.reportedValue == null) continue;

    const dateKey = getCalendarDateKey(record?.journalDate || record?.created);
    if (!dateKey || !startKey) continue;
    if (compareCalendarDates(dateKey, startKey) < 0) continue;
    if (endInclusiveKey && compareCalendarDates(dateKey, endInclusiveKey) > 0) continue;

    const reportedValue = Number(record.reportedValue);
    if (!Number.isFinite(reportedValue)) continue;

    inRange.push(record);
  }

  if (inRange.length === 0) {
    return {
      reportCount: 0,
      annotatedCount: 0,
      avgRaw: null,
      rawMin: null,
      rawMax: null,
      resolvedScaleId: preferredScaleId ? String(preferredScaleId) : null,
      usedFallback: false,
    };
  }

  const preferredMatches = preferredScaleId
    ? inRange.filter((record) => recordMatchesScale(record, preferredScaleId))
    : [];

  if (preferredMatches.length > 0) {
    return {
      ...summarizeJournalSet(preferredMatches),
      resolvedScaleId: String(preferredScaleId),
      usedFallback: false,
    };
  }

  // No journals on the tenure scale id — still count in-range reports.
  // Prefer the dominant journal scale so avg aligns with the scale shown.
  const allStats = summarizeJournalSet(inRange);
  let resolvedScaleId = allStats.dominantScaleId || (preferredScaleId ? String(preferredScaleId) : null);

  if (allStats.dominantScaleId) {
    const dominantOnly = inRange.filter((record) => (
      recordMatchesScale(record, allStats.dominantScaleId)
    ));
    if (dominantOnly.length > 0) {
      return {
        ...summarizeJournalSet(dominantOnly),
        resolvedScaleId: allStats.dominantScaleId,
        usedFallback: true,
      };
    }
  }

  return {
    ...allStats,
    resolvedScaleId,
    usedFallback: true,
  };
};

const summarizeScaleReviews = (reviewsForScale) => {
  const list = Array.isArray(reviewsForScale) ? reviewsForScale : [];
  if (list.length === 0) return null;

  const questionSums = SCALE_REVIEW_QUESTION_META.map(() => ({ sum: 0, count: 0 }));
  let overallSum = 0;
  let overallCount = 0;
  let latestReviewAt = null;

  list.forEach((review) => {
    const reviewTime = review?.time || review?.created || review?.createdAt || null;
    if (reviewTime) {
      if (!latestReviewAt || new Date(reviewTime) > new Date(latestReviewAt)) {
        latestReviewAt = reviewTime;
      }
    }

    const questions = Array.isArray(review?.questions) ? review.questions : [];
    questions.forEach((item, index) => {
      if (index > 3) return;
      const value = parseInt(item?.response, 10);
      if (!Number.isFinite(value) || value < 1 || value > 5) return;

      questionSums[index].sum += value;
      questionSums[index].count += 1;
      overallSum += value;
      overallCount += 1;
    });
  });

  const questionAverages = questionSums.map((entry, index) => ({
    shortLabel: SCALE_REVIEW_QUESTION_META[index].shortLabel,
    fullLabel: SCALE_REVIEW_QUESTION_META[index].fullLabel,
    average: roundAverage(entry.sum, entry.count),
  }));

  return {
    reviewCount: list.length,
    overallAverage: roundAverage(overallSum, overallCount),
    questionAverages,
    latestReviewAt,
    latestReviewDateLabel: formatDisplayDate(latestReviewAt),
  };
};

/**
 * Scale tenures within the coverage window.
 * Each tenure runs from that scale's creation day until the next scale change
 * (or until coverage ends). Same-day superseded scales are skipped — only the
 * last scale created that day starts a tenure (avoids empty week-1 shells).
 */
const buildScaleTenures = (scalesSorted, coverageEndKey) => {
  const tenures = [];

  scalesSorted.forEach((item, index) => {
    const startKey = item.createdKey;
    if (!startKey || compareCalendarDates(startKey, coverageEndKey) > 0) {
      return;
    }

    const next = scalesSorted[index + 1] || null;
    const nextStartKey = next?.createdKey || null;

    // Same-day handoff: earlier scale was replaced before a real week began.
    if (nextStartKey && compareCalendarDates(nextStartKey, startKey) === 0) {
      return;
    }

    const endsAtScaleChange = Boolean(
      nextStartKey && compareCalendarDates(nextStartKey, coverageEndKey) <= 0,
    );

    let endInclusiveKey;
    if (
      nextStartKey
      && compareCalendarDates(nextStartKey, startKey) > 0
      && compareCalendarDates(nextStartKey, coverageEndKey) <= 0
    ) {
      const dayBeforeNext = addCalendarDays(nextStartKey, -1);
      endInclusiveKey = getCalendarDateKey(dayBeforeNext);
    } else {
      endInclusiveKey = coverageEndKey;
    }

    if (!endInclusiveKey || compareCalendarDates(endInclusiveKey, startKey) < 0) {
      endInclusiveKey = startKey;
    }
    if (compareCalendarDates(endInclusiveKey, coverageEndKey) > 0) {
      endInclusiveKey = coverageEndKey;
    }

    tenures.push({
      scale: item.scale,
      startKey,
      endInclusiveKey,
      endsAtScaleChange,
    });
  });

  return tenures;
};

/**
 * Split a tenure into weekly chunks:
 * - Full 7-day weeks while the scale is unchanged
 * - A shorter final chunk when the scale changes before 7 days
 * - At coverage end (no scale change), fold a short remainder into the
 *   previous week so we don't create an extra week for a few leftover days
 *   (that last week may be slightly over 7 days)
 */
const splitTenureIntoWeeks = (tenure) => {
  const chunks = [];
  let cursor = tenure.startKey;

  while (compareCalendarDates(cursor, tenure.endInclusiveKey) <= 0) {
    const daysLeft = (getDaysBetweenCalendarDates(cursor, tenure.endInclusiveKey) ?? 0) + 1;
    if (daysLeft <= 0) break;

    const daySpan = Math.min(WEEK_LENGTH_DAYS, daysLeft);
    const endInclusiveKey = getCalendarDateKey(addCalendarDays(cursor, daySpan - 1));

    chunks.push({
      startKey: cursor,
      endInclusiveKey,
      daySpan,
      scale: tenure.scale,
    });

    const nextCursor = getCalendarDateKey(addCalendarDays(endInclusiveKey, 1));
    if (!nextCursor || compareCalendarDates(nextCursor, cursor) <= 0) break;
    cursor = nextCursor;
  }

  // Coverage-end leftovers: merge a short final chunk into the previous week
  // unless this tenure ended because the scale changed.
  if (
    !tenure.endsAtScaleChange
    && chunks.length >= 2
    && chunks[chunks.length - 1].daySpan < WEEK_LENGTH_DAYS
  ) {
    const last = chunks.pop();
    const prev = chunks[chunks.length - 1];
    prev.endInclusiveKey = last.endInclusiveKey;
    prev.daySpan = (getDaysBetweenCalendarDates(prev.startKey, prev.endInclusiveKey) ?? 0) + 1;
  }

  return chunks;
};

const formatScaleForWeek = (scale) => {
  if (!scale) return null;
  return {
    _id: scale._id,
    min: scale.min ?? 1,
    max: scale.max,
    interval: scale.interval,
    label: formatScaleConfigLabel(scale),
    createdAt: getScaleCreatedAt(scale),
    createdDateLabel: formatDisplayDate(getScaleCreatedAt(scale)),
    status: scale.status || null,
  };
};

/**
 * Build a weekly scale timeline for one participant.
 *
 * - Anchored at first scale creation; covers ~6 weeks (42 days).
 * - Default week length is 7 days while the same scale continues.
 * - If the scale changes after e.g. 5 days, that week is shorter and the
 *   next week starts on the change day with the new scale.
 * - If a scale is used longer than 7 days, it is split into 7-day weeks.
 * - Leftover days at the end of the coverage window (no scale change) are
 *   folded into the last week — that week may be slightly over 7 days —
 *   instead of creating an extra short week.
 * - Report stats use the week's tenure scale when possible; if journals in
 *   that date range used a different/disabled scale id, they still count.
 */
export const computeWeeklyScaleTimeline = (scales, journals, reviews = [], options = {}) => {
  const scaleList = Array.isArray(scales) ? scales : [];
  const journalList = Array.isArray(journals) ? journals : [];
  const reviewList = Array.isArray(reviews) ? reviews : [];
  const weekCount = options.weekCount || WEEK_COUNT;

  if (scaleList.length === 0) {
    return null;
  }

  const scalesSorted = [...scaleList]
    .map((scale) => ({
      scale,
      createdAt: getScaleCreatedAt(scale),
      createdKey: getCalendarDateKey(getScaleCreatedAt(scale)),
      createdMs: (() => {
        const raw = getScaleCreatedAt(scale);
        const ms = raw ? new Date(raw).getTime() : NaN;
        return Number.isFinite(ms) ? ms : 0;
      })(),
    }))
    .filter((item) => item.createdKey)
    .sort((a, b) => a.createdMs - b.createdMs
      || compareCalendarDates(a.createdKey, b.createdKey)
      || String(a.scale._id).localeCompare(String(b.scale._id)));

  if (scalesSorted.length === 0) {
    return null;
  }

  const firstScale = scalesSorted[0].scale;
  const firstScaleDateKey = scalesSorted[0].createdKey;
  const firstScaleDate = addCalendarDays(firstScaleDateKey, 0);
  const coverageEndKey = getCalendarDateKey(
    addCalendarDays(firstScaleDateKey, weekCount * WEEK_LENGTH_DAYS - 1),
  );

  const scaleById = new Map();
  scaleList.forEach((scale) => {
    if (scale?._id) scaleById.set(String(scale._id), scale);
  });
  // Also index scales embedded on journals (disabled scales often missing
  // from the researcher scale list but still populated on journal records).
  journalList.forEach((record) => {
    const embedded = resolveRecordScale(record, scaleById);
    const id = getScaleId(embedded);
    if (id && !scaleById.has(String(id))) {
      scaleById.set(String(id), embedded);
    }
  });

  const reviewsByScaleId = new Map();
  reviewList.forEach((review) => {
    const scaleId = getScaleId(review?.reportingScaleId);
    if (!scaleId) return;
    const key = String(scaleId);
    if (!reviewsByScaleId.has(key)) {
      reviewsByScaleId.set(key, []);
    }
    reviewsByScaleId.get(key).push(review);
  });

  const tenures = buildScaleTenures(scalesSorted, coverageEndKey);
  const weeks = [];
  let previousScaleId = null;

  tenures.forEach((tenure) => {
    const chunks = splitTenureIntoWeeks(tenure);

    chunks.forEach((chunk) => {
      const tenureScale = chunk.scale;
      const tenureScaleId = getScaleId(tenureScale);

      const reportStats = summarizePeriodReports(
        journalList,
        tenureScaleId,
        chunk.startKey,
        chunk.endInclusiveKey,
        scaleById,
      );

      const resolvedScale = reportStats.resolvedScaleId
        ? (scaleById.get(String(reportStats.resolvedScaleId)) || tenureScale)
        : tenureScale;
      const scaleId = getScaleId(resolvedScale) || tenureScaleId;

      const scaleChanged = previousScaleId == null
        || String(scaleId) !== String(previousScaleId);
      previousScaleId = scaleId;

      const scaleReviews = scaleId ? (reviewsByScaleId.get(String(scaleId)) || []) : [];
      const reviewStats = summarizeScaleReviews(scaleReviews);

      const weekNumber = weeks.length + 1;

      weeks.push({
        weekNumber,
        periodNumber: weekNumber,
        startDate: chunk.startKey,
        endDate: chunk.endInclusiveKey,
        startDateLabel: formatDisplayDate(chunk.startKey),
        endDateLabel: formatDisplayDate(chunk.endInclusiveKey),
        daySpan: chunk.daySpan,
        isShortWeek: chunk.daySpan < WEEK_LENGTH_DAYS,
        isLongWeek: chunk.daySpan > WEEK_LENGTH_DAYS,
        isFullWeek: chunk.daySpan === WEEK_LENGTH_DAYS,
        scaleChanged,
        isFirstScale: weekNumber === 1,
        scale: formatScaleForWeek(resolvedScale),
        reports: {
          reportCount: reportStats.reportCount,
          annotatedCount: reportStats.annotatedCount,
          avgRaw: reportStats.avgRaw,
          rawMin: reportStats.rawMin,
          rawMax: reportStats.rawMax,
        },
        review: reviewStats,
      });
    });
  });

  if (weeks.length === 0) {
    return null;
  }

  const lastWeekEnd = weeks[weeks.length - 1]?.endDate;
  const daysSinceStart = lastWeekEnd
    ? getDaysBetweenCalendarDates(firstScaleDateKey, lastWeekEnd)
    : null;

  return {
    weekCount: weeks.length,
    periodCount: weeks.length,
    targetWeekCount: weekCount,
    weekLengthDays: WEEK_LENGTH_DAYS,
    firstScaleDate: firstScaleDateKey,
    firstScaleDateLabel: formatDisplayDate(firstScaleDateKey),
    firstScale: {
      _id: firstScale._id,
      label: formatScaleConfigLabel(firstScale),
      min: firstScale.min ?? 1,
      max: firstScale.max,
      interval: firstScale.interval,
      createdAt: getScaleCreatedAt(firstScale),
    },
    totalScales: scaleList.length,
    weeks,
    periods: weeks,
    coverageEndDate: lastWeekEnd,
    coverageDaySpan: daysSinceStart != null ? daysSinceStart + 1 : null,
    anchorDate: firstScaleDate,
  };
};

export const WEEKLY_SCALE_TIMELINE_WEEKS = WEEK_COUNT;
