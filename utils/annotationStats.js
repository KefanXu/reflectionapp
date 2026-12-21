import { getDescriptionText, getTags, getMediaLinks, hasAnnotationContent } from '../components/JournalScoreCard';
import { formatScaleConfigLabel } from './scaleStats';

export const ANNOTATION_TYPES = ['description', 'tags', 'image', 'video', 'audio', 'drawing'];

const emptyTypeRaw = () => ({
  reportCount: 0,
  totalItems: 0,
  soloCount: 0,
  combinedCount: 0,
  totalChars: 0,
  scoreRawSum: 0,
  scoreRawCount: 0,
  scoreNormalizedSum: 0,
  scoreNormalizedCount: 0,
  rawMin: null,
  rawMax: null,
  scaleBuckets: new Map(),
});

const getScaleFromScaleList = (scaleId, scaleList) => {
  if (!scaleId || !Array.isArray(scaleList)) return null;
  return scaleList.find((scale) => String(scale?._id) === String(scaleId)) || null;
};

const resolveScaleFromRecord = (record, scaleList) => {
  if (!record) return null;
  const scaleIdField = record.reportingScaleId;
  if (typeof scaleIdField === 'object' && scaleIdField !== null) return scaleIdField;
  if (typeof scaleIdField === 'string') return getScaleFromScaleList(scaleIdField, scaleList);
  return null;
};

const getScaleMax = (scale) => (scale?.max != null ? Number(scale.max) : null);

const normalizeScore = (reportedValue, scaleMax) => {
  if (scaleMax == null || scaleMax === 0) return null;
  return reportedValue / scaleMax;
};

const getConfigKey = (scaleLike) => {
  const max = scaleLike?.max ?? '?';
  const interval = scaleLike?.interval ?? '?';
  return `${max}:${interval}`;
};

const roundStat = (value) => {
  if (value == null) return null;
  return Math.round(value * 100) / 100;
};

const createScaleScoreBucket = ({ key, label, max, interval }) => ({
  key,
  label,
  max,
  interval,
  reportCount: 0,
  rawSum: 0,
  normalizedSum: 0,
  normalizedCount: 0,
  rawMin: null,
  rawMax: null,
});

const addScoreToScaleBucket = (bucket, reportedValue, normalized) => {
  bucket.reportCount += 1;
  bucket.rawSum += reportedValue;
  if (bucket.rawMin === null || reportedValue < bucket.rawMin) bucket.rawMin = reportedValue;
  if (bucket.rawMax === null || reportedValue > bucket.rawMax) bucket.rawMax = reportedValue;
  if (normalized != null) {
    bucket.normalizedSum += normalized;
    bucket.normalizedCount += 1;
  }
};

const finalizeScaleScoreBucket = (bucket) => ({
  key: bucket.key,
  label: bucket.label,
  max: bucket.max,
  interval: bucket.interval,
  reportCount: bucket.reportCount,
  avgRaw: bucket.reportCount > 0 ? roundStat(bucket.rawSum / bucket.reportCount) : null,
  avgNormalized: bucket.normalizedCount > 0
    ? roundStat(bucket.normalizedSum / bucket.normalizedCount)
    : null,
  rawMin: bucket.rawMin,
  rawMax: bucket.rawMax,
  rawSum: bucket.rawSum,
  normalizedSum: bucket.normalizedSum,
  normalizedCount: bucket.normalizedCount,
});

const mergeScaleScoreBucket = (target, source) => {
  const reportCount = source.reportCount || 0;
  if (reportCount <= 0) return;

  target.reportCount += reportCount;

  if (source.rawSum != null) {
    target.rawSum += source.rawSum;
  } else if (source.avgRaw != null) {
    target.rawSum += source.avgRaw * reportCount;
  }

  if (source.normalizedSum != null && source.normalizedCount != null) {
    target.normalizedSum += source.normalizedSum;
    target.normalizedCount += source.normalizedCount;
  } else if (source.avgNormalized != null) {
    target.normalizedSum += source.avgNormalized * reportCount;
    target.normalizedCount += reportCount;
  }

  if (source.rawMin != null && (target.rawMin === null || source.rawMin < target.rawMin)) {
    target.rawMin = source.rawMin;
  }
  if (source.rawMax != null && (target.rawMax === null || source.rawMax > target.rawMax)) {
    target.rawMax = source.rawMax;
  }
};

/**
 * Returns booleans for each annotation modality on a single journal entry.
 */
export const getJournalAnnotationFlags = (record) => {
  const mediaLinks = getMediaLinks(record);

  return {
    description: !!getDescriptionText(record),
    tags: getTags(record).length > 0,
    image: mediaLinks.some((media) => media.mediaType === 'IMAGE'),
    video: mediaLinks.some((media) => media.mediaType === 'VIDEO'),
    audio: mediaLinks.some((media) => media.mediaType === 'AUDIO'),
    drawing: mediaLinks.some((media) => media.mediaType === 'DRAWING'),
  };
};

const getMediaItemCount = (record, type) => {
  const mediaType = type.toUpperCase();
  return getMediaLinks(record).filter((media) => media.mediaType === mediaType).length;
};

const buildTopTags = (tagFrequency, limit = 5) => (
  Object.entries(tagFrequency || {})
    .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
    .slice(0, limit)
    .map(([tag, count]) => ({ tag, count }))
);

const finalizeScoreBlock = (raw) => {
  const scorableCount = raw.scoreNormalizedCount || 0;
  const rawCount = raw.scoreRawCount || 0;

  return {
    scorableCount,
    avgNormalized: scorableCount > 0
      ? roundStat(raw.scoreNormalizedSum / scorableCount)
      : null,
    avgRaw: rawCount > 0
      ? roundStat(raw.scoreRawSum / rawCount)
      : null,
    rawMin: raw.rawMin,
    rawMax: raw.rawMax,
    rawSum: raw.scoreRawSum || 0,
    normalizedSum: raw.scoreNormalizedSum || 0,
    normalizedCount: scorableCount,
    rawCount,
  };
};

const finalizeTypeStats = (raw, totalJournals, journalsWithAnyAnnotation, extras = {}) => {
  const reportCount = raw.reportCount || 0;
  const scaleBuckets = raw.scaleBuckets instanceof Map
    ? [...raw.scaleBuckets.values()]
    : [];

  const scales = scaleBuckets
    .map(finalizeScaleScoreBucket)
    .sort((a, b) => (b.reportCount || 0) - (a.reportCount || 0));

  return {
    reportCount,
    percentOfAll: totalJournals > 0
      ? Math.round((reportCount / totalJournals) * 100)
      : 0,
    percentOfAnnotated: journalsWithAnyAnnotation > 0
      ? Math.round((reportCount / journalsWithAnyAnnotation) * 100)
      : 0,
    soloCount: raw.soloCount || 0,
    combinedCount: raw.combinedCount || 0,
    avgItems: reportCount > 0 && raw.totalItems > 0
      ? Math.round((raw.totalItems / reportCount) * 10) / 10
      : null,
    avgChars: reportCount > 0 && raw.totalChars > 0
      ? Math.round(raw.totalChars / reportCount)
      : null,
    totalItems: raw.totalItems || 0,
    totalChars: raw.totalChars || 0,
    score: finalizeScoreBlock(raw),
    scales,
    ...extras,
  };
};

const addScoreToTypeRaw = (raw, reportedValue, normalized, scale) => {
  if (reportedValue == null || !Number.isFinite(reportedValue)) return;

  raw.scoreRawSum += reportedValue;
  raw.scoreRawCount += 1;
  if (raw.rawMin === null || reportedValue < raw.rawMin) raw.rawMin = reportedValue;
  if (raw.rawMax === null || reportedValue > raw.rawMax) raw.rawMax = reportedValue;

  if (normalized != null) {
    raw.scoreNormalizedSum += normalized;
    raw.scoreNormalizedCount += 1;
  }

  const configKey = getConfigKey(scale || {});
  if (!raw.scaleBuckets.has(configKey)) {
    raw.scaleBuckets.set(configKey, createScaleScoreBucket({
      key: configKey,
      label: scale ? formatScaleConfigLabel(scale) : 'Unknown scale',
      max: scale?.max,
      interval: scale?.interval,
    }));
  }
  addScoreToScaleBucket(raw.scaleBuckets.get(configKey), reportedValue, normalized);
};

/**
 * Compute annotation usage stats for a single user's journals.
 * Optional scales list enables score + scale breakdowns per annotation type.
 */
export const computeAnnotationStats = (journals, scales = []) => {
  if (!Array.isArray(journals) || journals.length === 0) {
    return null;
  }

  const scaleList = Array.isArray(scales) ? scales : [];
  const totalJournals = journals.length;
  let journalsWithAnyAnnotation = 0;
  let journalsWithMultipleAnnotations = 0;

  const typeRaw = {
    description: emptyTypeRaw(),
    tags: emptyTypeRaw(),
    image: emptyTypeRaw(),
    video: emptyTypeRaw(),
    audio: emptyTypeRaw(),
    drawing: emptyTypeRaw(),
  };

  const counts = {
    description: 0,
    tags: 0,
    image: 0,
    video: 0,
    audio: 0,
    drawing: 0,
  };

  const tagFrequency = {};

  for (const record of journals) {
    if (hasAnnotationContent(record)) {
      journalsWithAnyAnnotation += 1;
    }

    const flags = getJournalAnnotationFlags(record);
    const activeTypes = ANNOTATION_TYPES.filter((type) => flags[type]);
    const typeCount = activeTypes.length;

    if (typeCount >= 2) {
      journalsWithMultipleAnnotations += 1;
    }

    const reportedValue = record?.reportedValue != null ? Number(record.reportedValue) : null;
    const scale = resolveScaleFromRecord(record, scaleList);
    const normalized = reportedValue != null
      ? normalizeScore(reportedValue, getScaleMax(scale))
      : null;

    activeTypes.forEach((type) => {
      const raw = typeRaw[type];
      raw.reportCount += 1;
      counts[type] += 1;

      if (typeCount === 1) {
        raw.soloCount += 1;
      } else {
        raw.combinedCount += 1;
      }

      if (type === 'description') {
        const text = getDescriptionText(record);
        raw.totalChars += text.length;
        raw.totalItems += 1;
      } else if (type === 'tags') {
        const tags = getTags(record);
        raw.totalItems += tags.length;
        tags.forEach((tag) => {
          const key = tag.trim();
          if (!key) return;
          tagFrequency[key] = (tagFrequency[key] || 0) + 1;
        });
      } else {
        raw.totalItems += getMediaItemCount(record, type);
      }

      addScoreToTypeRaw(raw, reportedValue, normalized, scale);
    });
  }

  const byType = {};
  ANNOTATION_TYPES.forEach((type) => {
    const extras = type === 'tags'
      ? {
        uniqueTagCount: Object.keys(tagFrequency).length,
        topTags: buildTopTags(tagFrequency),
        totalTagUses: typeRaw.tags.totalItems,
      }
      : {};
    byType[type] = finalizeTypeStats(
      typeRaw[type],
      totalJournals,
      journalsWithAnyAnnotation,
      extras
    );
  });

  const avgAnnotationTypesPerAnnotated = journalsWithAnyAnnotation > 0
    ? Math.round(
      (ANNOTATION_TYPES.reduce((sum, type) => sum + counts[type], 0) / journalsWithAnyAnnotation) * 10
    ) / 10
    : null;

  return {
    totalJournals,
    journalsWithAnyAnnotation,
    journalsWithMultipleAnnotations,
    avgAnnotationTypesPerAnnotated,
    counts,
    byType,
    tagFrequency,
  };
};

/**
 * Merge a list of per-user annotation stats into cohort totals.
 */
export const mergeAnnotationStats = (statsList) => {
  const validStats = (statsList || []).filter(Boolean);

  if (validStats.length === 0) {
    return null;
  }

  let totalJournals = 0;
  let journalsWithAnyAnnotation = 0;
  let journalsWithMultipleAnnotations = 0;

  const counts = {
    description: 0,
    tags: 0,
    image: 0,
    video: 0,
    audio: 0,
    drawing: 0,
  };

  const typeRaw = {
    description: emptyTypeRaw(),
    tags: emptyTypeRaw(),
    image: emptyTypeRaw(),
    video: emptyTypeRaw(),
    audio: emptyTypeRaw(),
    drawing: emptyTypeRaw(),
  };

  const tagFrequency = {};

  for (const stats of validStats) {
    totalJournals += stats.totalJournals || 0;
    journalsWithAnyAnnotation += stats.journalsWithAnyAnnotation || 0;
    journalsWithMultipleAnnotations += stats.journalsWithMultipleAnnotations || 0;

    ANNOTATION_TYPES.forEach((type) => {
      counts[type] += stats.counts?.[type] || 0;

      const source = stats.byType?.[type];
      if (!source) {
        typeRaw[type].reportCount += stats.counts?.[type] || 0;
        return;
      }

      const raw = typeRaw[type];
      raw.reportCount += source.reportCount || 0;
      raw.soloCount += source.soloCount || 0;
      raw.combinedCount += source.combinedCount || 0;
      raw.totalItems += source.totalItems || 0;
      raw.totalChars += source.totalChars || 0;

      const score = source.score || {};
      raw.scoreRawSum += score.rawSum ?? (
        score.avgRaw != null && score.rawCount
          ? score.avgRaw * score.rawCount
          : 0
      );
      raw.scoreRawCount += score.rawCount || score.scorableCount || 0;
      raw.scoreNormalizedSum += score.normalizedSum ?? (
        score.avgNormalized != null && score.scorableCount
          ? score.avgNormalized * score.scorableCount
          : 0
      );
      raw.scoreNormalizedCount += score.normalizedCount || score.scorableCount || 0;

      if (score.rawMin != null && (raw.rawMin === null || score.rawMin < raw.rawMin)) {
        raw.rawMin = score.rawMin;
      }
      if (score.rawMax != null && (raw.rawMax === null || score.rawMax > raw.rawMax)) {
        raw.rawMax = score.rawMax;
      }

      (source.scales || []).forEach((scaleSource) => {
        const key = scaleSource.key || getConfigKey(scaleSource);
        if (!raw.scaleBuckets.has(key)) {
          raw.scaleBuckets.set(key, createScaleScoreBucket({
            key,
            label: scaleSource.label || formatScaleConfigLabel(scaleSource),
            max: scaleSource.max,
            interval: scaleSource.interval,
          }));
        }
        mergeScaleScoreBucket(raw.scaleBuckets.get(key), scaleSource);
      });
    });

    Object.entries(stats.tagFrequency || {}).forEach(([tag, count]) => {
      tagFrequency[tag] = (tagFrequency[tag] || 0) + count;
    });
  }

  const byType = {};
  ANNOTATION_TYPES.forEach((type) => {
    const extras = type === 'tags'
      ? {
        uniqueTagCount: Object.keys(tagFrequency).length,
        topTags: buildTopTags(tagFrequency),
        totalTagUses: typeRaw.tags.totalItems,
      }
      : {};
    byType[type] = finalizeTypeStats(
      typeRaw[type],
      totalJournals,
      journalsWithAnyAnnotation,
      extras
    );
  });

  const avgAnnotationTypesPerAnnotated = journalsWithAnyAnnotation > 0
    ? Math.round(
      (ANNOTATION_TYPES.reduce((sum, type) => sum + counts[type], 0) / journalsWithAnyAnnotation) * 10
    ) / 10
    : null;

  return {
    totalJournals,
    journalsWithAnyAnnotation,
    journalsWithMultipleAnnotations,
    avgAnnotationTypesPerAnnotated,
    counts,
    byType,
    tagFrequency,
  };
};
