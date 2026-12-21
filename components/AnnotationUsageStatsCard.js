import React, { useState } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../constants/colors';
import { exportAnnotationByTypeToJsonFile } from '../utils/annotationExport';
import PinnableCardTitle from './PinnableCardTitle';

const ANNOTATION_LABELS = [
  { key: 'description', label: 'Description', icon: 'document-text-outline' },
  { key: 'tags', label: 'Tags', icon: 'pricetags-outline' },
  { key: 'image', label: 'Image', icon: 'image-outline' },
  { key: 'video', label: 'Video', icon: 'videocam-outline' },
  { key: 'audio', label: 'Audio', icon: 'mic-outline' },
  { key: 'drawing', label: 'Drawing', icon: 'brush-outline' },
];

const formatPercent = (count, total) => {
  if (!total || total === 0) return '0%';
  return `${Math.round((count / total) * 100)}%`;
};

const formatAvgScore = (avgNormalized) => {
  if (avgNormalized === null || avgNormalized === undefined) return '—';
  return `${Math.round(avgNormalized * 100)}%`;
};

const getDepthLabel = (key, typeStats) => {
  if (!typeStats || typeStats.reportCount <= 0) return null;

  if (key === 'description' && typeStats.avgChars != null) {
    return `Avg ${typeStats.avgChars} characters`;
  }

  if (key === 'tags') {
    const parts = [];
    if (typeStats.avgItems != null) {
      parts.push(`Avg ${typeStats.avgItems} tags/report`);
    }
    if (typeStats.uniqueTagCount != null) {
      parts.push(`${typeStats.uniqueTagCount} unique`);
    }
    return parts.length > 0 ? parts.join(' · ') : null;
  }

  if (typeStats.avgItems != null) {
    return `Avg ${typeStats.avgItems} per report · ${typeStats.totalItems} total`;
  }

  return null;
};

function TypeDetailRow({ typeKey, label, icon, typeStats, annotatedTotal, allTotal }) {
  const reportCount = typeStats?.reportCount ?? 0;
  const depthLabel = getDepthLabel(typeKey, typeStats);
  const soloCount = typeStats?.soloCount || 0;
  const combinedCount = typeStats?.combinedCount || 0;
  const percentOfAll = typeStats?.percentOfAll
    ?? (allTotal > 0 ? Math.round((reportCount / allTotal) * 100) : 0);
  const percentOfAnnotated = typeStats?.percentOfAnnotated
    ?? (annotatedTotal > 0 ? Math.round((reportCount / annotatedTotal) * 100) : 0);
  const score = typeStats?.score;
  const scales = Array.isArray(typeStats?.scales) ? typeStats.scales : [];

  return (
    <View style={styles.typeCard}>
      <View style={styles.typeHeader}>
        <View style={styles.typeTitleRow}>
          <Ionicons name={icon} size={18} color={colors.textSecondary} />
          <Text style={styles.typeLabel}>{label}</Text>
        </View>
        <Text style={styles.typeCount}>{reportCount}</Text>
      </View>

      <Text style={styles.typeMeta}>
        {percentOfAll}% of all reports · {percentOfAnnotated}% of annotated
      </Text>

      {depthLabel ? (
        <Text style={styles.typeDepth}>{depthLabel}</Text>
      ) : null}

      {reportCount > 0 ? (
        <Text style={styles.typeUsage}>
          Used alone in {soloCount} · with other types in {combinedCount}
        </Text>
      ) : (
        <Text style={styles.typeUsage}>Not used yet</Text>
      )}

      {score && score.rawCount > 0 ? (
        <View style={styles.scoreBox}>
          <Text style={styles.scoreBoxTitle}>Scores when used</Text>
          <View style={styles.scoreRow}>
            <View style={styles.scoreItem}>
              <Text style={styles.scoreLabel}>Avg</Text>
              <Text style={styles.scoreValue}>{formatAvgScore(score.avgNormalized)}</Text>
            </View>
            <View style={styles.scoreItem}>
              <Text style={styles.scoreLabel}>Raw avg</Text>
              <Text style={styles.scoreValue}>
                {score.avgRaw != null ? Number(score.avgRaw).toFixed(1) : '—'}
              </Text>
            </View>
            <View style={styles.scoreItem}>
              <Text style={styles.scoreLabel}>Min</Text>
              <Text style={styles.scoreValue}>
                {score.rawMin != null ? score.rawMin : '—'}
              </Text>
            </View>
            <View style={styles.scoreItem}>
              <Text style={styles.scoreLabel}>Max</Text>
              <Text style={styles.scoreValue}>
                {score.rawMax != null ? score.rawMax : '—'}
              </Text>
            </View>
          </View>
        </View>
      ) : null}

      {scales.length > 0 ? (
        <View style={styles.scalesWrap}>
          <Text style={styles.scalesTitle}>Scales used with this annotation</Text>
          {scales.map((scale) => (
            <View key={scale.key} style={styles.scaleRow}>
              <View style={styles.scaleMain}>
                <Text style={styles.scaleLabel}>{scale.label}</Text>
                <Text style={styles.scaleMeta}>
                  {scale.reportCount} report{scale.reportCount === 1 ? '' : 's'}
                  {scale.rawMin != null && scale.rawMax != null
                    ? ` · min ${scale.rawMin} · max ${scale.rawMax}`
                    : ''}
                </Text>
              </View>
              <View style={styles.scaleScoreBlock}>
                <Text style={styles.scaleScore}>{formatAvgScore(scale.avgNormalized)}</Text>
                <Text style={styles.scaleScoreCaption}>
                  {scale.avgRaw != null ? `raw ${Number(scale.avgRaw).toFixed(1)}` : 'avg'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {typeKey === 'tags' && Array.isArray(typeStats?.topTags) && typeStats.topTags.length > 0 ? (
        <View style={styles.topTagsWrap}>
          <Text style={styles.topTagsTitle}>Top tags</Text>
          <View style={styles.topTagsRow}>
            {typeStats.topTags.map(({ tag, count }) => (
              <View key={tag} style={styles.tagChip}>
                <Text style={styles.tagChipText}>{tag}</Text>
                <Text style={styles.tagChipCount}>{count}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

export default function AnnotationUsageStatsCard({
  title,
  stats,
  isLoading,
  exportScope = 'overview',
  isPinned = false,
  onTogglePin,
}) {
  const [isExporting, setIsExporting] = useState(false);

  const handleExportJson = async () => {
    if (!stats || isExporting) return;

    try {
      setIsExporting(true);
      const result = await exportAnnotationByTypeToJsonFile(stats, {
        title,
        scope: exportScope,
      });
      if (result?.fileName) {
        Alert.alert(
          'JSON exported',
          `Saved ${result.fileName} with the By annotation type data.`
        );
      }
    } catch (error) {
      console.error('[AnnotationUsageStatsCard] Export failed:', error);
      Alert.alert('Export failed', error?.message || 'Could not export annotation JSON.');
    } finally {
      setIsExporting(false);
    }
  };

  const exportButton = stats ? (
    <TouchableOpacity
      style={[styles.exportButton, isExporting && styles.exportButtonDisabled]}
      onPress={handleExportJson}
      disabled={isExporting}
    >
      {isExporting ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <>
          <Ionicons name="download-outline" size={16} color={colors.primary} />
          <Text style={styles.exportButtonText}>Export JSON</Text>
        </>
      )}
    </TouchableOpacity>
  ) : null;

  if (isLoading) {
    return (
      <View style={styles.card}>
        <PinnableCardTitle
          title={title}
          isPinned={isPinned}
          onTogglePin={onTogglePin}
          titleStyle={styles.title}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Loading annotation stats...</Text>
        </View>
      </View>
    );
  }

  if (!stats) {
    return (
      <View style={styles.card}>
        <PinnableCardTitle
          title={title}
          isPinned={isPinned}
          onTogglePin={onTogglePin}
          titleStyle={styles.title}
        />
        <View style={styles.emptyContainer}>
          <Ionicons name="document-text-outline" size={36} color={colors.textTertiary} />
          <Text style={styles.emptyText}>No journal entries yet</Text>
        </View>
      </View>
    );
  }

  const annotatedTotal = stats.journalsWithAnyAnnotation || 0;
  const allTotal = stats.totalJournals || 0;

  return (
    <View style={styles.card}>
      <PinnableCardTitle
        title={title}
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        titleStyle={styles.title}
        rightAccessory={exportButton}
      />

      <View style={styles.summaryRow}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{stats.totalJournals}</Text>
          <Text style={styles.summaryLabel}>Total Journals</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{stats.journalsWithAnyAnnotation}</Text>
          <Text style={styles.summaryLabel}>With Annotations</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{stats.journalsWithMultipleAnnotations || 0}</Text>
          <Text style={styles.summaryLabel}>Multiple Types</Text>
        </View>
      </View>

      {annotatedTotal > 0 ? (
        <Text style={styles.multiHint}>
          {stats.journalsWithMultipleAnnotations || 0} of {annotatedTotal} annotated
          {' '}({formatPercent(stats.journalsWithMultipleAnnotations || 0, annotatedTotal)})
          {' '}used 2+ annotation types
          {stats.avgAnnotationTypesPerAnnotated != null
            ? ` · avg ${stats.avgAnnotationTypesPerAnnotated} types when annotating`
            : ''}
        </Text>
      ) : null}

      <View style={styles.detailSection}>
        <Text style={styles.sectionHeading}>By annotation type</Text>
        <Text style={styles.sectionHint}>
          Depth, scores, and which scales were used with each annotation type.
        </Text>

        {ANNOTATION_LABELS.map(({ key, label, icon }) => (
          <TypeDetailRow
            key={key}
            typeKey={key}
            label={label}
            icon={icon}
            typeStats={stats.byType?.[key] || { reportCount: stats.counts?.[key] || 0 }}
            annotatedTotal={annotatedTotal}
            allTotal={allTotal}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.backgroundCard,
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  titleFlex: {
    flex: 1,
    marginBottom: 0,
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  exportButtonDisabled: {
    opacity: 0.6,
  },
  exportButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: 16,
  },
  summaryItem: {
    alignItems: 'center',
    flex: 1,
  },
  summaryValue: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.primary,
  },
  summaryLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 40,
    backgroundColor: colors.border,
  },
  multiHint: {
    fontSize: 12,
    color: colors.textTertiary,
    marginBottom: 12,
    lineHeight: 16,
  },
  detailSection: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingTop: 12,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionHint: {
    fontSize: 12,
    color: colors.textTertiary,
    marginBottom: 10,
    lineHeight: 16,
  },
  typeCard: {
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    backgroundColor: colors.gray50,
  },
  typeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  typeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  typeLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  typeCount: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primary,
  },
  typeMeta: {
    fontSize: 12,
    color: colors.textTertiary,
    marginBottom: 2,
  },
  typeDepth: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
    marginBottom: 2,
  },
  typeUsage: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  scoreBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  scoreBoxTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 8,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  scoreItem: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  scoreLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textTertiary,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  scoreValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scalesWrap: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  scalesTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 8,
  },
  scaleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 6,
  },
  scaleMain: {
    flex: 1,
    paddingRight: 8,
  },
  scaleLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  scaleMeta: {
    fontSize: 11,
    color: colors.textTertiary,
    marginTop: 2,
  },
  scaleScoreBlock: {
    alignItems: 'flex-end',
  },
  scaleScore: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  scaleScoreCaption: {
    fontSize: 10,
    color: colors.textTertiary,
    marginTop: 1,
  },
  topTagsWrap: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  topTagsTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 8,
  },
  topTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  tagChipCount: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textTertiary,
    marginTop: 8,
  },
});
