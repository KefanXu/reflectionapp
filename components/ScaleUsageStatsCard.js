import React, { useState } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../constants/colors';
import { SCALE_REVIEW_QUESTION_META } from '../utils/scaleStats';
import PinnableCardTitle from './PinnableCardTitle';

const formatAverage = (average) => {
  if (average === null || average === undefined) return '—';
  return Number(average).toFixed(1);
};

const getScoreBarWidth = (average) => {
  if (average === null || average === undefined) return '0%';
  return `${Math.max(8, Math.min(100, (average / 5) * 100))}%`;
};

const getDeltaLabel = (item, bestScale) => {
  if (!bestScale || !item?.overallAverage || !bestScale.overallAverage) return null;
  if (item.key === bestScale.key) return 'Highest rated';

  const delta = Math.round((item.overallAverage - bestScale.overallAverage) * 10) / 10;
  if (delta === 0) return 'Tied for highest';
  return `${delta > 0 ? '+' : ''}${delta.toFixed(1)} vs top`;
};

function QuestionMiniBars({ questionAverages }) {
  return (
    <View style={styles.miniBars}>
      {SCALE_REVIEW_QUESTION_META.map((meta, index) => {
        const average = questionAverages?.[index];
        return (
          <View key={meta.shortLabel} style={styles.miniBarItem}>
            <Text style={styles.miniBarLabel}>{meta.shortLabel}</Text>
            <View style={styles.miniBarTrack}>
              <View
                style={[
                  styles.miniBarFill,
                  { width: getScoreBarWidth(average) },
                  average == null && styles.miniBarFillEmpty,
                ]}
              />
            </View>
            <Text style={styles.miniBarValue}>{formatAverage(average)}</Text>
          </View>
        );
      })}
    </View>
  );
}

const formatCreatedDate = (dateString) => {
  if (!dateString) return null;
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

function ComparisonRow({ item, rank, bestScale, comparisonMode }) {
  const [showParticipants, setShowParticipants] = useState(false);
  const deltaLabel = getDeltaLabel(item, bestScale);
  const participants = Array.isArray(item.participants) ? item.participants : [];
  const participantCount = item.participantCount ?? participants.length;
  const metaParts = [
    `${item.reviewCount} review${item.reviewCount === 1 ? '' : 's'}`,
  ];

  if (comparisonMode === 'config' && item.scaleCount > 0) {
    metaParts.unshift(`${item.scaleCount} scale${item.scaleCount === 1 ? '' : 's'}`);
  }

  if (comparisonMode === 'scale' && item.key) {
    metaParts.push(`ID …${String(item.key).slice(-4)}`);
  }

  if (item.isActive) {
    metaParts.push('Active');
  }

  const createdLabel = formatCreatedDate(item.createdAt);

  return (
    <View style={[styles.comparisonRow, rank === 1 && item.reviewCount > 0 && styles.comparisonRowTop]}>
      <View style={styles.comparisonHeader}>
        <View style={styles.rankBadge}>
          <Text style={styles.rankText}>{item.reviewCount > 0 ? `#${rank}` : '—'}</Text>
        </View>
        <View style={styles.comparisonMain}>
          <View style={styles.comparisonTitleRow}>
            <Text style={styles.comparisonLabel}>{item.label}</Text>
            <Text style={styles.overallScore}>{formatAverage(item.overallAverage)}</Text>
          </View>
          <Text style={styles.comparisonMeta}>{metaParts.join(' · ')}</Text>
          {createdLabel ? (
            <View style={styles.createdRow}>
              <Ionicons name="time-outline" size={12} color={colors.textTertiary} />
              <Text style={styles.createdText}>Created {createdLabel}</Text>
            </View>
          ) : null}
          {deltaLabel ? (
            <Text style={[styles.deltaLabel, rank === 1 && styles.deltaLabelTop]}>
              {deltaLabel}
            </Text>
          ) : null}

          {comparisonMode === 'config' ? (
            <TouchableOpacity
              style={styles.participantsToggle}
              onPress={() => setShowParticipants((prev) => !prev)}
              disabled={participantCount === 0}
              activeOpacity={participantCount === 0 ? 1 : 0.7}
            >
              <Ionicons name="people-outline" size={14} color={colors.primary} />
              <Text style={styles.participantsToggleText}>
                {participantCount} unique participant{participantCount === 1 ? '' : 's'}
              </Text>
              {participantCount > 0 ? (
                <Ionicons
                  name={showParticipants ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={colors.textSecondary}
                />
              ) : null}
            </TouchableOpacity>
          ) : null}

          {comparisonMode === 'config' && showParticipants && participantCount > 0 ? (
            <View style={styles.participantsList}>
              {participants.map((participant) => (
                <Text key={participant.id} style={styles.participantName}>
                  {participant.name}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.overallBarTrack}>
        <View
          style={[
            styles.overallBarFill,
            { width: getScoreBarWidth(item.overallAverage) },
            item.overallAverage == null && styles.overallBarFillEmpty,
          ]}
        />
      </View>

      {item.reviewCount > 0 ? (
        <QuestionMiniBars questionAverages={item.questionAverages} />
      ) : (
        <Text style={styles.noReviewsText}>No reviews for this scale yet</Text>
      )}
    </View>
  );
}

export default function ScaleUsageStatsCard({
  title,
  stats,
  isLoading,
  isPinned = false,
  onTogglePin,
}) {
  const questionLegend = (
    <View style={styles.questionLegend}>
      <Text style={styles.questionLegendTitle}>Rating questions</Text>
      {SCALE_REVIEW_QUESTION_META.map((meta) => (
        <View key={meta.shortLabel} style={styles.questionLegendRow}>
          <Text style={styles.questionLegendLabel}>{meta.shortLabel}</Text>
          <Text style={styles.questionLegendText}>{meta.fullLabel}</Text>
        </View>
      ))}
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.card}>
        <PinnableCardTitle
          title={title}
          isPinned={isPinned}
          onTogglePin={onTogglePin}
          titleStyle={styles.title}
        />
        {questionLegend}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Loading scale stats...</Text>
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
        {questionLegend}
        <View style={styles.emptyContainer}>
          <Ionicons name="analytics-outline" size={36} color={colors.textTertiary} />
          <Text style={styles.emptyText}>No scales or reviews yet</Text>
        </View>
      </View>
    );
  }

  const comparisons = stats.scaleComparisons || [];
  const comparisonMode = stats.comparisonMode || 'scale';
  const sectionTitle = comparisonMode === 'config'
    ? 'Compare scale configurations'
    : 'Compare this participant’s scales';
  const sectionHint = comparisonMode === 'config'
    ? 'Grouped by max/step. Ranked by overall review average (1–5). Tap unique participants to see names (based on currently visible participants).'
    : 'Each scale summarized and ranked by overall review average (1–5).';

  return (
    <View style={styles.card}>
      <PinnableCardTitle
        title={title}
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        titleStyle={styles.title}
      />
      {questionLegend}

      <View style={styles.summaryRow}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{stats.totalScales}</Text>
          <Text style={styles.summaryLabel}>Total Scales</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{stats.totalReviews}</Text>
          <Text style={styles.summaryLabel}>Reviews</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{stats.scalesWithReviews}</Text>
          <Text style={styles.summaryLabel}>Rated</Text>
        </View>
      </View>

      {stats.bestScale && stats.worstScale && stats.bestScale.key !== stats.worstScale.key ? (
        <View style={styles.insightBox}>
          <Text style={styles.insightTitle}>Quick comparison</Text>
          <Text style={styles.insightText}>
            Highest: {stats.bestScale.label} ({formatAverage(stats.bestScale.overallAverage)})
          </Text>
          <Text style={styles.insightText}>
            Lowest: {stats.worstScale.label} ({formatAverage(stats.worstScale.overallAverage)})
          </Text>
        </View>
      ) : null}

      <View style={styles.detailSection}>
        <Text style={styles.sectionHeading}>{sectionTitle}</Text>
        <Text style={styles.sectionHint}>{sectionHint}</Text>

        {comparisons.length === 0 ? (
          <Text style={styles.emptyInlineText}>No scales to compare yet</Text>
        ) : stats.totalReviews === 0 ? (
          <Text style={styles.emptyInlineText}>Scales exist, but none have been reviewed yet</Text>
        ) : (
          comparisons.map((item, index) => (
            <ComparisonRow
              key={item.key}
              item={item}
              rank={index + 1}
              bestScale={stats.bestScale}
              comparisonMode={comparisonMode}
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
  questionLegend: {
    backgroundColor: colors.gray50,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  questionLegendTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 10,
  },
  questionLegendRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
    gap: 10,
  },
  questionLegendLabel: {
    width: 52,
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    paddingTop: 1,
  },
  questionLegendText: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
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
  insightBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  insightTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  insightText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 2,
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
    marginBottom: 12,
    lineHeight: 16,
  },
  comparisonRow: {
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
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
  comparisonMeta: {
    fontSize: 12,
    color: colors.textTertiary,
    marginTop: 2,
  },
  createdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  createdText: {
    fontSize: 11,
    color: colors.textTertiary,
  },
  deltaLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: 4,
  },
  deltaLabelTop: {
    color: colors.primaryDark,
  },
  participantsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingVertical: 4,
  },
  participantsToggleText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  participantsList: {
    marginTop: 6,
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  participantName: {
    fontSize: 13,
    color: colors.textPrimary,
    paddingVertical: 3,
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
  miniBars: {
    marginTop: 10,
    gap: 6,
  },
  miniBarItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniBarLabel: {
    width: 52,
    fontSize: 11,
    color: colors.textSecondary,
  },
  miniBarTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.borderLight,
    overflow: 'hidden',
    marginHorizontal: 8,
  },
  miniBarFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: colors.secondary,
  },
  miniBarFillEmpty: {
    backgroundColor: colors.gray300,
  },
  miniBarValue: {
    width: 28,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'right',
  },
  noReviewsText: {
    marginTop: 10,
    fontSize: 12,
    color: colors.textTertiary,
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
