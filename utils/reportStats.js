import { hasAnnotationContent } from '../components/JournalScoreCard';
import { getCalendarDateKey, getDaysBetweenCalendarDates } from './dateUtils';
import { formatScaleConfigLabel } from './scaleStats';

const getScaleFromScaleList = (scaleId, scaleList) => {
  if (!scaleId || !Array.isArray(scaleList)) return null;
  return scaleList.find((scale) => String(scale?._id) === String(scaleId)) || null;
};

const resolveScaleFromRecord = (record, scaleList) => {
  if (!record) return null;

  const scaleIdField = record.reportingScaleId;
  if (typeof scaleIdField === 'object' && scaleIdField !== null) {
    return scaleIdField;
  }

  if (typeof scaleIdField === 'string') {
    return getScaleFromScaleList(scaleIdField, scaleList);
  }

  return null;
};

const getScaleMax = (scale) => {
  if (scale?.max != null) return Number(scale.max);
  return null;
};

const normalizeScore = (reportedValue, scaleMax) => {
  if (scaleMax == null || scaleMax === 0) return null;
  return reportedValue / scaleMax;
};

const isActiveScale = (scale) => !!(scale?.isActive || scale?.status === 'ACTIVE');

const getConfigKey = (scaleLike) => {
  const max = scaleLike?.max ?? '?';
  const interval = scaleLike?.interval ?? '?';
  return `${max}:${interval}`;
};

const roundStat = (value) => {
  if (value == null) return null;
  return Math.round(value * 100) / 100;
};

const sortDateStrings = (a, b) => {
  if (!a) return 1;
  if (!b) return -1;
  return a.localeCompare(b);
};

const createScaleBucket = ({ key, label, max, interval, isActive }) => ({
  key,
  label,
  max,
  interval,
  isActive: !!isActive,
  reportCount: 0,
  rawSum: 0,
  normalizedSum: 0,
  normalizedCount: 0,
  rawMin: null,
  rawMax: null,
});

const finalizeScaleBucket = (bucket) => ({
  key: bucket.key,
  label: bucket.label,
  max: bucket.max,
  interval: bucket.interval,
  isActive: bucket.isActive,
  reportCount: bucket.reportCount,
  avgRaw: bucket.reportCount > 0 ? roundStat(bucket.rawSum / bucket.reportCount) : null,
  avgNormalized: bucket.normalizedCount > 0
    ? roundStat(bucket.normalizedSum / bucket.normalizedCount)
    : null,
  rawMin: bucket.rawMin,
  rawMax: bucket.rawMax,
});

const addReportToBucket = (bucket, reportedValue, scaleMax) => {
  bucket.reportCount += 1;
  bucket.rawSum += reportedValue;

  if (bucket.rawMin === null || reportedValue < bucket.rawMin) {
    bucket.rawMin = reportedValue;
  }
  if (bucket.rawMax === null || reportedValue > bucket.rawMax) {
    bucket.rawMax = reportedValue;
  }

  const normalized = normalizeScore(reportedValue, scaleMax);
  if (normalized !== null) {
    bucket.normalizedSum += normalized;
    bucket.normalizedCount += 1;
  }

  return normalized;
};

const mergeScaleBuckets = (target, source) => {
  target.reportCount += source.reportCount || 0;
  target.rawSum += source.rawSum || 0;
  target.normalizedSum += source.normalizedSum || 0;
  target.normalizedCount += source.normalizedCount || 0;

  if (source.rawMin !== null && (target.rawMin === null || source.rawMin < target.rawMin)) {
    target.rawMin = source.rawMin;
  }
  if (source.rawMax !== null && (target.rawMax === null || source.rawMax > target.rawMax)) {
    target.rawMax = source.rawMax;
  }
};

const sortScaleBuckets = (buckets) => (
  [...buckets].sort((a, b) => {
    if (b.reportCount !== a.reportCount) return b.reportCount - a.reportCount;
    const bAvg = b.avgNormalized ?? -1;
    const aAvg = a.avgNormalized ?? -1;
    return bAvg - aAvg;
  })
);

const computeRecentTrend = (scorableReports) => {
  const sorted = [...scorableReports].sort(
    (a, b) => sortDateStrings(b.dateString, a.dateString)
  );

  if (sorted.length < 2) return null;

  const splitIdx = Math.min(7, Math.floor(sorted.length / 2));
  const recent = sorted.slice(0, splitIdx);
  const prior = sorted.slice(splitIdx, splitIdx + splitIdx);

  if (prior.length === 0) return null;

  const recentAvg = recent.reduce((sum, item) => sum + item.normalized, 0) / recent.length;
  const priorAvg = prior.reduce((sum, item) => sum + item.normalized, 0) / prior.length;

  return {
    recentCount: recent.length,
    priorCount: prior.length,
    recentAvg: roundStat(recentAvg),
    priorAvg: roundStat(priorAvg),
    delta: roundStat(recentAvg - priorAvg),
  };
};

/**
 * Compute report stats for one participant from journals and scales.
 * Returns null when there are no journal records.
 */
export const computeReportStats = (journals, scales) => {
  const journalList = Array.isArray(journals) ? journals : [];
  const scaleList = Array.isArray(scales) ? scales : [];

  if (journalList.length === 0) {
    return null;
  }

  const dateKeys = new Set();
  let totalReports = 0;
  let scorableCount = 0;
  let scorableNormalizedSum = 0;
  const scorableReports = [];
  const scaleBucketsByKey = new Map();
  const allDates = [];

  let withAnnotationCount = 0;
  let withoutAnnotationCount = 0;
  let withAnnotationNormalizedSum = 0;
  let withoutAnnotationNormalizedSum = 0;

  for (const record of journalList) {
    if (record?.reportedValue == null) continue;

    totalReports += 1;
    const reportedValue = Number(record.reportedValue);

    const dateKey = getCalendarDateKey(record?.journalDate);
    if (dateKey) {
      dateKeys.add(dateKey);
      allDates.push(dateKey);
    }

    const scale = resolveScaleFromRecord(record, scaleList);
    const scaleMax = getScaleMax(scale);
    const configKey = scale?._id || `unknown:${getConfigKey(scale || {})}`;

    if (!scaleBucketsByKey.has(configKey)) {
      scaleBucketsByKey.set(configKey, createScaleBucket({
        key: configKey,
        label: scale ? formatScaleConfigLabel(scale) : 'Unknown scale',
        max: scale?.max,
        interval: scale?.interval,
        isActive: scale ? isActiveScale(scale) : false,
      }));
    }

    const normalized = addReportToBucket(
      scaleBucketsByKey.get(configKey),
      reportedValue,
      scaleMax
    );

    if (normalized !== null) {
      scorableCount += 1;
      scorableNormalizedSum += normalized;

      if (dateKey) {
        scorableReports.push({ dateString: dateKey, normalized });
      }
    }

    const hasAnnotations = hasAnnotationContent(record);
    if (normalized !== null) {
      if (hasAnnotations) {
        withAnnotationCount += 1;
        withAnnotationNormalizedSum += normalized;
      } else {
        withoutAnnotationCount += 1;
        withoutAnnotationNormalizedSum += normalized;
      }
    }
  }

  const sortedDates = [...allDates].sort(sortDateStrings);
  const firstDate = sortedDates[0] || null;
  const lastDate = sortedDates[sortedDates.length - 1] || null;
  const spanDays = firstDate && lastDate
    ? getDaysBetweenCalendarDates(firstDate, lastDate)
    : null;

  const scaleComparisons = sortScaleBuckets(
    [...scaleBucketsByKey.values()].map(finalizeScaleBucket)
  );

  return {
    totalReports,
    uniqueReportingDays: dateKeys.size,
    avgNormalized: scorableCount > 0
      ? roundStat(scorableNormalizedSum / scorableCount)
      : null,
    spanDays: spanDays !== null ? spanDays + 1 : null,
    scaleComparisons,
    recentTrend: computeRecentTrend(scorableReports),
    scoreByAnnotation: {
      withAnnotation: withAnnotationCount > 0 ? {
        count: withAnnotationCount,
        avgNormalized: roundStat(withAnnotationNormalizedSum / withAnnotationCount),
      } : null,
      withoutAnnotation: withoutAnnotationCount > 0 ? {
        count: withoutAnnotationCount,
        avgNormalized: roundStat(withoutAnnotationNormalizedSum / withoutAnnotationCount),
      } : null,
    },
    comparisonMode: 'scale',
  };
};

/**
 * Merge per-user report stats into cohort totals.
 * Scale comparisons are grouped by configuration (max:interval).
 */
export const mergeReportStats = (statsList) => {
  const validStats = (statsList || []).filter(Boolean);

  if (validStats.length === 0) {
    return null;
  }

  let totalReports = 0;
  let participantsWithReports = 0;
  let scorableNormalizedSum = 0;
  let scorableCount = 0;
  const scaleBucketsByConfig = new Map();
  let withAnnotationCount = 0;
  let withAnnotationNormalizedSum = 0;
  let withoutAnnotationCount = 0;
  let withoutAnnotationNormalizedSum = 0;

  for (const stats of validStats) {
    totalReports += stats.totalReports || 0;
    if ((stats.totalReports || 0) > 0) {
      participantsWithReports += 1;
    }

    if (stats.avgNormalized !== null && stats.totalReports > 0) {
      const localScorable = Math.max(0, (stats.avgNormalized || 0) > 0 ? stats.totalReports : 0);
      // Use the per-user avg * unique days as a proxy for scorable count
      const estimatedScorable = stats.uniqueReportingDays || 0;
      if (stats.avgNormalized != null && estimatedScorable > 0) {
        scorableNormalizedSum += stats.avgNormalized * estimatedScorable;
        scorableCount += estimatedScorable;
      }
    }

    // Merge annotation-by-score
    if (stats.scoreByAnnotation?.withAnnotation) {
      const wa = stats.scoreByAnnotation.withAnnotation;
      withAnnotationCount += wa.count;
      withAnnotationNormalizedSum += wa.avgNormalized * wa.count;
    }
    if (stats.scoreByAnnotation?.withoutAnnotation) {
      const wo = stats.scoreByAnnotation.withoutAnnotation;
      withoutAnnotationCount += wo.count;
      withoutAnnotationNormalizedSum += wo.avgNormalized * wo.count;
    }

    // Merge scale comparisons by config
    (stats.scaleComparisons || []).forEach((comparison) => {
      const configKey = getConfigKey(comparison);

      if (!scaleBucketsByConfig.has(configKey)) {
        scaleBucketsByConfig.set(configKey, createScaleBucket({
          key: configKey,
          label: formatScaleConfigLabel(comparison),
          max: comparison.max,
          interval: comparison.interval,
          isActive: comparison.isActive,
        }));
      }

      mergeScaleBuckets(scaleBucketsByConfig.get(configKey), comparison);
    });
  }

  const scaleComparisons = sortScaleBuckets(
    [...scaleBucketsByConfig.values()].map(finalizeScaleBucket)
  );

  return {
    totalReports,
    participantsWithReports,
    avgNormalized: scorableCount > 0
      ? roundStat(scorableNormalizedSum / scorableCount)
      : null,
    avgReportsPerParticipant: participantsWithReports > 0
      ? roundStat(totalReports / participantsWithReports)
      : null,
    scaleComparisons,
    scoreByAnnotation: {
      withAnnotation: withAnnotationCount > 0 ? {
        count: withAnnotationCount,
        avgNormalized: roundStat(withAnnotationNormalizedSum / withAnnotationCount),
      } : null,
      withoutAnnotation: withoutAnnotationCount > 0 ? {
        count: withoutAnnotationCount,
        avgNormalized: roundStat(withoutAnnotationNormalizedSum / withoutAnnotationCount),
      } : null,
    },
    comparisonMode: 'config',
  };
};
