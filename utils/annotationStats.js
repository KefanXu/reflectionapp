import { getDescriptionText, getTags, getMediaLinks, hasAnnotationContent } from '../components/JournalScoreCard';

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

/**
 * Compute annotation usage stats for a single user's journals.
 * Returns null if there are no journal records at all.
 */
export const computeAnnotationStats = (journals) => {
  if (!Array.isArray(journals) || journals.length === 0) {
    return null;
  }

  const totalJournals = journals.length;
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

  for (const record of journals) {
    if (hasAnnotationContent(record)) {
      journalsWithAnyAnnotation += 1;
    }

    const flags = getJournalAnnotationFlags(record);
    const typeCount = Object.values(flags).filter(Boolean).length;

    if (typeCount >= 2) {
      journalsWithMultipleAnnotations += 1;
    }

    if (flags.description) counts.description += 1;
    if (flags.tags) counts.tags += 1;
    if (flags.image) counts.image += 1;
    if (flags.video) counts.video += 1;
    if (flags.audio) counts.audio += 1;
    if (flags.drawing) counts.drawing += 1;
  }

  return {
    totalJournals,
    journalsWithAnyAnnotation,
    journalsWithMultipleAnnotations,
    counts,
  };
};

/**
 * Merge a list of per-user annotation stats into cohort totals.
 */
export const mergeAnnotationStats = (statsList) => {
  const validStats = statsList.filter(Boolean);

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

  for (const stats of validStats) {
    totalJournals += stats.totalJournals;
    journalsWithAnyAnnotation += stats.journalsWithAnyAnnotation;
    journalsWithMultipleAnnotations += stats.journalsWithMultipleAnnotations || 0;

    counts.description += stats.counts.description;
    counts.tags += stats.counts.tags;
    counts.image += stats.counts.image;
    counts.video += stats.counts.video;
    counts.audio += stats.counts.audio;
    counts.drawing += stats.counts.drawing;
  }

  return {
    totalJournals,
    journalsWithAnyAnnotation,
    journalsWithMultipleAnnotations,
    counts,
  };
};
