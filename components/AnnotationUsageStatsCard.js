import React from 'react';
import { StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../constants/colors';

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

export default function AnnotationUsageStatsCard({ title, stats, isLoading }) {
  if (isLoading) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>{title}</Text>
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
        <Text style={styles.title}>{title}</Text>
        <View style={styles.emptyContainer}>
          <Ionicons name="document-text-outline" size={36} color={colors.textTertiary} />
          <Text style={styles.emptyText}>No journal entries yet</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>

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

      {stats.journalsWithAnyAnnotation > 0 ? (
        <Text style={styles.multiHint}>
          {stats.journalsWithMultipleAnnotations || 0} of {stats.journalsWithAnyAnnotation} annotated
          {' '}({formatPercent(stats.journalsWithMultipleAnnotations || 0, stats.journalsWithAnyAnnotation)})
          {' '}used 2+ annotation types
        </Text>
      ) : null}

      <View style={styles.detailSection}>
        {ANNOTATION_LABELS.map(({ key, label, icon }) => (
          <View key={key} style={styles.annotationRow}>
            <Ionicons name={icon} size={18} color={colors.textSecondary} style={styles.annotationIcon} />
            <Text style={styles.annotationLabel}>{label}</Text>
            <Text style={styles.annotationCount}>
              {stats.counts[key]} ({formatPercent(stats.counts[key], stats.journalsWithAnyAnnotation)})
            </Text>
          </View>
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
  annotationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  annotationIcon: {
    marginRight: 10,
  },
  annotationLabel: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
  },
  annotationCount: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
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
