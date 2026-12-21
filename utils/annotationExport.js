import { Alert, Platform, Share } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { ANNOTATION_TYPES } from './annotationStats';

const TYPE_LABELS = {
  description: 'Description',
  tags: 'Tags',
  image: 'Image',
  video: 'Video',
  audio: 'Audio',
  drawing: 'Drawing',
};

const cleanScaleEntry = (scale) => ({
  key: scale.key,
  label: scale.label,
  max: scale.max ?? null,
  interval: scale.interval ?? null,
  reportCount: scale.reportCount || 0,
  avgNormalized: scale.avgNormalized ?? null,
  avgRaw: scale.avgRaw ?? null,
  rawMin: scale.rawMin ?? null,
  rawMax: scale.rawMax ?? null,
});

const cleanTypeEntry = (typeKey, typeStats = {}) => ({
  type: typeKey,
  label: TYPE_LABELS[typeKey] || typeKey,
  reportCount: typeStats.reportCount || 0,
  percentOfAll: typeStats.percentOfAll ?? 0,
  percentOfAnnotated: typeStats.percentOfAnnotated ?? 0,
  soloCount: typeStats.soloCount || 0,
  combinedCount: typeStats.combinedCount || 0,
  avgItems: typeStats.avgItems ?? null,
  avgChars: typeStats.avgChars ?? null,
  totalItems: typeStats.totalItems || 0,
  totalChars: typeStats.totalChars || 0,
  uniqueTagCount: typeStats.uniqueTagCount ?? null,
  totalTagUses: typeStats.totalTagUses ?? null,
  topTags: Array.isArray(typeStats.topTags) ? typeStats.topTags : [],
  score: typeStats.score
    ? {
      scorableCount: typeStats.score.scorableCount || 0,
      avgNormalized: typeStats.score.avgNormalized ?? null,
      avgRaw: typeStats.score.avgRaw ?? null,
      rawMin: typeStats.score.rawMin ?? null,
      rawMax: typeStats.score.rawMax ?? null,
    }
    : null,
  scales: Array.isArray(typeStats.scales)
    ? typeStats.scales.map(cleanScaleEntry)
    : [],
});

/**
 * Build a JSON-serializable export of the "By annotation type" section.
 */
export const buildAnnotationByTypeExport = (stats, options = {}) => {
  if (!stats) return null;

  const byAnnotationType = ANNOTATION_TYPES.map((typeKey) =>
    cleanTypeEntry(typeKey, stats.byType?.[typeKey] || {
      reportCount: stats.counts?.[typeKey] || 0,
    })
  );

  return {
    exportedAt: new Date().toISOString(),
    title: options.title || 'Annotation usage',
    scope: options.scope || 'overview',
    summary: {
      totalJournals: stats.totalJournals || 0,
      journalsWithAnyAnnotation: stats.journalsWithAnyAnnotation || 0,
      journalsWithMultipleAnnotations: stats.journalsWithMultipleAnnotations || 0,
      avgAnnotationTypesPerAnnotated: stats.avgAnnotationTypesPerAnnotated ?? null,
    },
    byAnnotationType,
    tagFrequency: stats.tagFrequency || {},
  };
};

/**
 * Write the by-annotation-type stats to a JSON file and open the native share sheet.
 */
export const exportAnnotationByTypeToJsonFile = async (stats, options = {}) => {
  const payload = buildAnnotationByTypeExport(stats, options);
  if (!payload) {
    Alert.alert('Export failed', 'No annotation stats available to export.');
    return null;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = options.fileName || `annotation-by-type-${stamp}.json`;
  const fileUri = `${FileSystem.documentDirectory}${fileName}`;
  const jsonText = JSON.stringify(payload, null, 2);

  await FileSystem.writeAsStringAsync(fileUri, jsonText, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  try {
    if (Platform.OS === 'ios') {
      await Share.share({
        url: fileUri,
        title: fileName,
      });
    } else {
      await Share.share({
        message: jsonText,
        title: fileName,
      });
    }
  } catch (error) {
    // User may dismiss the share sheet; file is still saved.
    console.log('[annotationExport] Share dismissed or failed:', error?.message || error);
  }

  return {
    fileName,
    fileUri,
    payload,
  };
};
