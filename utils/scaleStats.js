const QUESTION_META = [
  {
    index: 0,
    shortLabel: 'Range',
    fullLabel: 'To what extent does the current scale reflect the full range of how you express yourself?',
  },
  {
    index: 1,
    shortLabel: 'Speed',
    fullLabel: 'How quick was this scale for you to use?',
  },
  {
    index: 2,
    shortLabel: 'Clarity',
    fullLabel: 'Is it easy for you to tell the difference between two nearby ratings?',
  },
  {
    index: 3,
    shortLabel: 'Design',
    fullLabel: 'How satisfied are you with the overall scale design?',
  },
];

const emptyDistribution = () => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });

const createEmptyQuestionStats = () => (
  QUESTION_META.map((meta) => ({
    index: meta.index,
    shortLabel: meta.shortLabel,
    fullLabel: meta.fullLabel,
    responseCount: 0,
    sum: 0,
    average: null,
    positiveCount: 0,
    distribution: emptyDistribution(),
  }))
);

const finalizeQuestionStats = (questionStats) => (
  questionStats.map((question) => ({
    index: question.index,
    shortLabel: question.shortLabel,
    fullLabel: question.fullLabel,
    responseCount: question.responseCount,
    average: question.responseCount > 0
      ? Math.round((question.sum / question.responseCount) * 10) / 10
      : null,
    positiveCount: question.positiveCount,
    distribution: { ...question.distribution },
  }))
);

const roundAverage = (sum, count) => (
  count > 0 ? Math.round((sum / count) * 10) / 10 : null
);

const getScaleId = (scaleOrId) => {
  if (!scaleOrId) return null;
  if (typeof scaleOrId === 'object') return scaleOrId._id || null;
  return scaleOrId;
};

const isActiveScale = (scale) => !!(scale?.isActive || scale?.status === 'ACTIVE');

const getConfigKey = (scaleLike) => {
  const max = scaleLike?.max ?? '?';
  const interval = scaleLike?.interval ?? '?';
  return `${max}:${interval}`;
};

export const formatScaleConfigLabel = (scaleLike) => {
  const max = scaleLike?.max ?? '?';
  const interval = scaleLike?.interval ?? '?';
  return `Max ${max} · step ${interval}`;
};

const createComparisonBucket = ({ key, label, max, interval, isActive = false, scaleCount = 0, createdAt = null }) => ({
  key,
  label,
  max,
  interval,
  isActive,
  scaleCount,
  createdAt,
  reviewCount: 0,
  participantsById: new Map(),
  questionStats: createEmptyQuestionStats(),
});

const addParticipantToBucket = (bucket, participant) => {
  if (!participant?.id) return;
  bucket.participantsById.set(String(participant.id), {
    id: String(participant.id),
    name: participant.name || `User ${participant.id}`,
  });
};

const finalizeParticipants = (participantsById) => (
  [...(participantsById?.values?.() || [])].sort((a, b) =>
    String(a.name).localeCompare(String(b.name))
  )
);

const addReviewToBucket = (bucket, review) => {
  bucket.reviewCount += 1;

  const questions = Array.isArray(review?.questions) ? review.questions : [];
  questions.forEach((item, index) => {
    if (index > 3) return;

    const value = parseInt(item?.response, 10);
    if (!Number.isFinite(value) || value < 1 || value > 5) return;

    const target = bucket.questionStats[index];
    target.responseCount += 1;
    target.sum += value;
    target.distribution[value] += 1;
    if (value >= 4) {
      target.positiveCount += 1;
    }
  });
};

const mergeQuestionStatsInto = (targetQuestions, sourceQuestions) => {
  (sourceQuestions || []).forEach((question, index) => {
    if (index > 3) return;
    const target = targetQuestions[index];

    [1, 2, 3, 4, 5].forEach((value) => {
      const count = question.distribution?.[value] || 0;
      target.distribution[value] += count;
      target.responseCount += count;
      target.sum += value * count;
      if (value >= 4) {
        target.positiveCount += count;
      }
    });
  });
};

const getBucketResponseTotals = (questionStats) => {
  let responseSum = 0;
  let responseCount = 0;

  questionStats.forEach((question) => {
    [1, 2, 3, 4, 5].forEach((value) => {
      const count = question.distribution[value] || 0;
      responseCount += count;
      responseSum += value * count;
    });
  });

  return { responseSum, responseCount };
};

const finalizeComparison = (bucket) => {
  const questionStats = finalizeQuestionStats(bucket.questionStats);
  const { responseSum, responseCount } = getBucketResponseTotals(bucket.questionStats);
  const participants = finalizeParticipants(bucket.participantsById);

  return {
    key: bucket.key,
    label: bucket.label,
    max: bucket.max,
    interval: bucket.interval,
    isActive: !!bucket.isActive,
    scaleCount: bucket.scaleCount || 0,
    createdAt: bucket.createdAt || null,
    reviewCount: bucket.reviewCount,
    overallAverage: roundAverage(responseSum, responseCount),
    questionAverages: questionStats.map((question) => question.average),
    questionStats,
    participants,
    participantCount: participants.length,
  };
};

const sortComparisons = (comparisons) => (
  [...comparisons].sort((a, b) => {
    const aHasReviews = a.reviewCount > 0;
    const bHasReviews = b.reviewCount > 0;
    if (aHasReviews !== bHasReviews) return aHasReviews ? -1 : 1;

    const avgDiff = (b.overallAverage ?? -1) - (a.overallAverage ?? -1);
    if (avgDiff !== 0) return avgDiff;

    if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
    return String(a.label).localeCompare(String(b.label));
  })
);

/**
 * Compute scale usage and rating stats for one participant.
 * Comparisons are per individual scale so researchers can compare that user's scales.
 */
export const computeScaleStats = (scales, reviews) => {
  const scaleList = Array.isArray(scales) ? scales : [];
  const reviewList = Array.isArray(reviews) ? reviews : [];

  if (scaleList.length === 0 && reviewList.length === 0) {
    return null;
  }

  const scaleById = new Map();
  const comparisonsByKey = new Map();

  for (const scale of scaleList) {
    if (!scale?._id) continue;
    scaleById.set(scale._id, scale);

    comparisonsByKey.set(scale._id, createComparisonBucket({
      key: scale._id,
      label: formatScaleConfigLabel(scale),
      max: scale.max,
      interval: scale.interval,
      isActive: isActiveScale(scale),
      scaleCount: 1,
      createdAt: scale.created || scale.createdAt || scale.time || null,
    }));
  }

  for (const review of reviewList) {
    const scaleId = getScaleId(review?.reportingScaleId);
    const populatedScale = typeof review?.reportingScaleId === 'object'
      ? review.reportingScaleId
      : null;
    const knownScale = scaleId ? scaleById.get(scaleId) : null;
    const scaleLike = knownScale || populatedScale || {};

    const key = scaleId || `unknown:${getConfigKey(scaleLike)}`;
    if (!comparisonsByKey.has(key)) {
      comparisonsByKey.set(key, createComparisonBucket({
        key,
        label: formatScaleConfigLabel(scaleLike),
        max: scaleLike.max,
        interval: scaleLike.interval,
        isActive: false,
        scaleCount: 0,
      }));
    }

    addReviewToBucket(comparisonsByKey.get(key), review);
  }

  const scaleComparisons = sortComparisons(
    [...comparisonsByKey.values()].map(finalizeComparison)
  );
  const reviewedComparisons = scaleComparisons.filter((item) => item.reviewCount > 0);

  return {
    totalScales: scaleList.length,
    totalReviews: reviewList.length,
    activeScales: scaleList.filter(isActiveScale).length,
    scalesWithReviews: reviewedComparisons.length,
    comparisonMode: 'scale',
    scaleComparisons,
    bestScale: reviewedComparisons[0] || null,
    worstScale: reviewedComparisons.length > 1
      ? reviewedComparisons[reviewedComparisons.length - 1]
      : null,
  };
};

/**
 * Merge per-user scale stats into cohort totals.
 * Comparisons are grouped by scale configuration so researchers can compare configs.
 * When each stats item includes `participant: { id, name }`, unique participants who
 * used each config (owned a matching scale) are collected — scoped to whatever
 * statsList is passed in (e.g. currently visible / non-excluded participants).
 */
export const mergeScaleStats = (statsList) => {
  const validStats = (statsList || []).filter(Boolean);

  if (validStats.length === 0) {
    return null;
  }

  let totalScales = 0;
  let totalReviews = 0;
  let activeScales = 0;
  const comparisonsByConfig = new Map();

  for (const stats of validStats) {
    totalScales += stats.totalScales || 0;
    totalReviews += stats.totalReviews || 0;
    activeScales += stats.activeScales || 0;

    (stats.scaleComparisons || []).forEach((comparison) => {
      const configKey = getConfigKey(comparison);
      if (!comparisonsByConfig.has(configKey)) {
        comparisonsByConfig.set(configKey, createComparisonBucket({
          key: configKey,
          label: formatScaleConfigLabel(comparison),
          max: comparison.max,
          interval: comparison.interval,
          isActive: false,
          scaleCount: 0,
        }));
      }

      const bucket = comparisonsByConfig.get(configKey);
      bucket.scaleCount += comparison.scaleCount || 0;
      bucket.reviewCount += comparison.reviewCount || 0;
      if (comparison.createdAt) {
        if (!bucket.createdAt || new Date(comparison.createdAt) < new Date(bucket.createdAt)) {
          bucket.createdAt = comparison.createdAt;
        }
      }
      mergeQuestionStatsInto(bucket.questionStats, comparison.questionStats);

      // Count this participant if they own at least one scale with this config
      if ((comparison.scaleCount || 0) > 0 && stats.participant) {
        addParticipantToBucket(bucket, stats.participant);
      }
    });
  }

  const scaleComparisons = sortComparisons(
    [...comparisonsByConfig.values()].map(finalizeComparison)
  );
  const reviewedComparisons = scaleComparisons.filter((item) => item.reviewCount > 0);

  return {
    totalScales,
    totalReviews,
    activeScales,
    scalesWithReviews: reviewedComparisons.length,
    comparisonMode: 'config',
    scaleComparisons,
    bestScale: reviewedComparisons[0] || null,
    worstScale: reviewedComparisons.length > 1
      ? reviewedComparisons[reviewedComparisons.length - 1]
      : null,
  };
};

export const SCALE_REVIEW_QUESTION_META = QUESTION_META;
