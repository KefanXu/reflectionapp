import React from 'react';
import { StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../constants/colors';
import PinnableCardTitle from './PinnableCardTitle';

const formatPercent = (count, total) => {
  if (!total || total === 0) return '0%';
  return `${Math.round((count / total) * 100)}%`;
};

const formatNormalized = (value) => {
  if (value === null || value === undefined) return '—';
  return `${Math.round(value * 100)}%`;
};

const formatAvgScore = (avgNormalized, totalReports) => {
  if (avgNormalized === null || avgNormalized === undefined) return '—';
  return `${Math.round(avgNormalized * 100)}%`;
};

const getScoreBarWidth = (avgNormalized) => {
  if (avgNormalized === null || avgNormalized === undefined) return '0%';
  return `${Math.max(6, Math.min(100, avgNormalized * 100))}%`;
};

const formatDelta = (delta) => {
  if (delta == null) return null;
  const sign = delta >= 0 ? '+' : '';
  return `${sign}${Math.round(delta * 100)}%`;
};

function ComparisonRow({ item, rank, isCohort }) {
  const metaParts = [
    `${item.reportCount} report${item.reportCount === 1 ? '' : 's'}`,
  ];

  if (isCohort && item.participantCount > 0) {
    metaParts.unshift(
      `${item.participantCount} participant${item.participantCount === 1 ? '' : 's'}`
    );
  }

  if (item.isActive) {
    metaParts.push('Active');
  }

  return (
    <View style={[styles.comparisonRow, rank === 1 && item.reportCount > 0 && styles.comparisonRowTop]}>
      <View style={styles.comparisonHeader}>
        <View style={styles.rankBadge}>
          <Text style={styles.rankText}>{item.reportCount > 0 ? `#${rank}` : '—'}</Text>
        </View>
        <View style={styles.comparisonMain}>
          <View style={styles.comparisonTitleRow}>
            <Text style={styles.comparisonLabel}>{item.label}</Text>
            <View style={styles.avgScoreBlock}>
              <Text style={styles.overallScore}>{formatAvgScore(item.avgNormalized)}</Text>
              <Text style={styles.avgScoreCaption}>avg score</Text>
            </View>
          </View>
          <Text style={styles.comparisonMeta}>{metaParts.join(' · ')}</Text>
          {item.avgRaw != null ? (
            <Text style={styles.comparisonRange}>
              Avg raw score: {Number(item.avgRaw).toFixed(1)}
              {item.max != null ? ` / ${item.max}` : ''}
            </Text>
          ) : null}
          {item.rawMin != null && item.rawMax != null ? (
            <View style={styles.minMaxRow}>
              <View style={styles.minMaxItem}>
                <Text style={styles.minMaxLabel}>Min reported</Text>
                <Text style={styles.minMaxValue}>{item.rawMin}</Text>
              </View>
              <View style={styles.minMaxDivider} />
              <View style={styles.minMaxItem}>
                <Text style={styles.minMaxLabel}>Max reported</Text>
                <Text style={styles.minMaxValue}>{item.rawMax}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.overallBarTrack}>
        <View
          style={[
            styles.overallBarFill,
            { width: getScoreBarWidth(item.avgNormalized) },
            item.avgNormalized == null && styles.overallBarFillEmpty,
          ]}
        />
      </View>
    </View>
  );
}

export default function ReportUsageStatsCard({
  title,
  stats,
  isLoading,
  isCohort = false,
  isPinned = false,
  onTogglePin,
}) {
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
          <Text style={styles.loadingText}>Loading report stats...</Text>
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
          <Ionicons name="bar-chart-outline" size={36} color={colors.textTertiary} />
          <Text style={styles.emptyText}>No reports yet</Text>
        </View>
      </View>
    );
  }

  const comparisons = stats.scaleComparisons || [];
  const secondaryValue = isCohort
    ? stats.participantsWithReports ?? stats.totalReports
    : stats.uniqueReportingDays ?? 0;
  const secondaryLabel = isCohort ? 'Participants Reporting' : 'Reporting Days';
  const phase2Reports = stats.phase2Reports || 0;
  const totalReports = stats.totalReports || 0;

  return (
    <View style={styles.card}>
      <PinnableCardTitle
        title={title}
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        titleStyle={styles.title}
      />

      <View style={styles.phase2Box}>
        <Text style={styles.phase2Title}>Submitted with Phase 2 enabled</Text>
        <View style={styles.phase2Row}>
          <Text style={styles.phase2Value}>{phase2Reports}</Text>
          <Text style={styles.phase2Of}>of {totalReports} reports</Text>
          <View style={styles.phase2PercentBadge}>
            <Text style={styles.phase2PercentText}>
              {formatPercent(phase2Reports, totalReports)}
            </Text>
          </View>
        </View>
        <Text style={styles.phase2Hint}>
          Count of reports that include annotations (only available when Phase 2 is on).
        </Text>
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{stats.totalReports}</Text>
          <Text style={styles.summaryLabel}>Total Reports</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{secondaryValue}</Text>
          <Text style={styles.summaryLabel}>{secondaryLabel}</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{formatAvgScore(stats.avgNormalized)}</Text>
          <Text style={styles.summaryLabel}>Avg Score</Text>
        </View>
      </View>

      {isCohort && stats.avgReportsPerParticipant != null && (
        <Text style={styles.subtitleLine}>
          Avg {stats.avgReportsPerParticipant} reports per participant
        </Text>
      )}

      {!isCohort && stats.spanDays != null && (
        <Text style={styles.subtitleLine}>
          {stats.totalReports} reports over {stats.spanDays} day{stats.spanDays === 1 ? '' : 's'}
        </Text>
      )}

      {stats.scoreByAnnotation && (
        <View style={styles.annotationInsight}>
          <Text style={styles.insightTitle}>Report score by annotation use</Text>
          {stats.scoreByAnnotation.withAnnotation && (
            <View style={styles.insightRow}>
              <Ionicons name="create-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.insightLabel}>With annotations</Text>
              <Text style={styles.insightValue}>
                {stats.scoreByAnnotation.withAnnotation.count} reports · avg {formatAvgScore(stats.scoreByAnnotation.withAnnotation.avgNormalized)}
              </Text>
            </View>
          )}
          {stats.scoreByAnnotation.withoutAnnotation && (
            <View style={styles.insightRow}>
              <Ionicons name="remove-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.insightLabel}>Score only</Text>
              <Text style={styles.insightValue}>
                {stats.scoreByAnnotation.withoutAnnotation.count} reports · avg {formatAvgScore(stats.scoreByAnnotation.withoutAnnotation.avgNormalized)}
              </Text>
            </View>
          )}
        </View>
      )}

      {!isCohort && stats.recentTrend && (
        <View style={styles.trendBox}>
          <Text style={styles.insightTitle}>Recent trend</Text>
          <Text style={styles.trendText}>
            Last {stats.recentTrend.recentCount}: avg {formatAvgScore(stats.recentTrend.recentAvg)}
            {' · '}
            Prior {stats.recentTrend.priorCount}: avg {formatAvgScore(stats.recentTrend.priorAvg)}
          </Text>
          <Text style={[styles.trendDelta, (stats.recentTrend.delta ?? 0) >= 0 ? styles.trendUp : styles.trendDown]}>
            {formatDelta(stats.recentTrend.delta)}
          </Text>
        </View>
      )}

      <View style={styles.detailSection}>
        <Text style={styles.sectionHeading}>
          {isCohort ? 'Average score by scale' : 'Breakdown by scale'}
        </Text>
        {isCohort ? (
          <Text style={styles.sectionHint}>
            Normalized average across all reports from participants who used each scale config.
          </Text>
        ) : null}

        {comparisons.length === 0 ? (
          <Text style={styles.emptyInlineText}>No scorable reports yet</Text>
        ) : (
          comparisons.map((item, index) => (
            <ComparisonRow
              key={item.key}
              item={item}
              rank={index + 1}
              isCohort={isCohort}
            />
          ))
        )}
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
  phase2Box: {
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  phase2Title: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 8,
  },
  phase2Row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 8,
  },
  phase2Value: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.primary,
  },
  phase2Of: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  phase2PercentBadge: {
    marginLeft: 'auto',
    backgroundColor: colors.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  phase2PercentText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  phase2Hint: {
    fontSize: 12,
    color: colors.textTertiary,
    lineHeight: 16,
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
  subtitleLine: {
    fontSize: 12,
    color: colors.textTertiary,
    marginBottom: 12,
    lineHeight: 16,
  },
  annotationInsight: {
    backgroundColor: colors.gray50,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  trendBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  insightTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  insightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 6,
  },
  insightLabel: {
    fontSize: 13,
    color: colors.textPrimary,
    flex: 1,
  },
  insightValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  trendText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  trendDelta: {
    fontSize: 14,
    fontWeight: '700',
  },
  trendUp: {
    color: colors.success,
  },
  trendDown: {
    color: colors.error,
  },
  detailSection: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingTop: 12,
    marginTop: 4,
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
    marginBottom: 8,
    lineHeight: 16,
  },
  comparisonRow: {
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    marginTop: 8,
    backgroundColor: colors.gray50,
  },
  comparisonRowTop: {
    borderColor: colors.primary,
    backgroundColor: '#F8FAFF',
  },
  comparisonHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rankText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  comparisonMain: {
    flex: 1,
  },
  comparisonTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  comparisonLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  overallScore: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primary,
  },
  avgScoreBlock: {
    alignItems: 'flex-end',
  },
  avgScoreCaption: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginTop: 2,
  },
  comparisonMeta: {
    fontSize: 12,
    color: colors.textTertiary,
    marginTop: 2,
  },
  comparisonRange: {
    fontSize: 12,
    color: colors.textTertiary,
    marginTop: 2,
  },
  minMaxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  minMaxItem: {
    flex: 1,
    alignItems: 'center',
  },
  minMaxDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.borderLight,
  },
  minMaxLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  minMaxValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  overallBarTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.borderLight,
    marginTop: 10,
    overflow: 'hidden',
  },
  overallBarFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  overallBarFillEmpty: {
    backgroundColor: colors.gray300,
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
  emptyInlineText: {
    fontSize: 14,
    color: colors.textTertiary,
    paddingVertical: 8,
  },
});
