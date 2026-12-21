import React from 'react';
import { StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../constants/colors';
import PinnableCardTitle from './PinnableCardTitle';

const formatAvgNumber = (value) => {
  if (value === null || value === undefined) return '—';
  return Number(value).toFixed(1);
};

function WeekCard({ week }) {
  const scale = week.scale;
  const reports = week.reports || {};
  const weekNumber = week.weekNumber || week.periodNumber;
  const dayLabel = week.daySpan === 1
    ? '1 day'
    : `${week.daySpan || 0} days`;

  let badgeLabel = 'Same scale';
  let badgeStyle = styles.carriedBadge;
  let badgeTextStyle = styles.carriedBadgeText;
  if (week.isFirstScale || weekNumber === 1) {
    badgeLabel = 'First scale';
    badgeStyle = styles.changedBadge;
    badgeTextStyle = styles.changedBadgeText;
  } else if (week.scaleChanged) {
    badgeLabel = week.isShortWeek ? 'Changed early' : 'Scale changed';
    badgeStyle = styles.changedBadge;
    badgeTextStyle = styles.changedBadgeText;
  } else if (week.isShortWeek) {
    badgeLabel = 'Short week';
    badgeStyle = styles.carriedBadge;
    badgeTextStyle = styles.carriedBadgeText;
  } else if (week.isLongWeek) {
    badgeLabel = 'Extended week';
    badgeStyle = styles.carriedBadge;
    badgeTextStyle = styles.carriedBadgeText;
  }

  return (
    <View style={[styles.weekCard, week.scaleChanged && styles.weekCardChanged]}>
      <View style={styles.weekHeader}>
        <View style={styles.weekTitleBlock}>
          <Text style={styles.weekNumber}>Week {weekNumber}</Text>
          <Text style={styles.weekDates}>
            {week.startDateLabel} – {week.endDateLabel}
            {week.daySpan != null ? ` · ${dayLabel}` : ''}
          </Text>
        </View>
        <View style={badgeStyle}>
          <Text style={badgeTextStyle}>{badgeLabel}</Text>
        </View>
      </View>

      {scale ? (
        <View style={styles.scaleBlock}>
          <Text style={styles.scaleLabel}>{scale.label}</Text>
          <Text style={styles.scaleMeta}>
            Range {scale.min}–{scale.max}
            {scale.createdDateLabel ? ` · created ${scale.createdDateLabel}` : ''}
          </Text>
          {scale._id ? (
            <Text style={styles.scaleId}>ID …{String(scale._id).slice(-6)}</Text>
          ) : null}
        </View>
      ) : (
        <Text style={styles.emptyWeekText}>No scale available for this week</Text>
      )}

      {week.review ? (
        <View style={styles.reviewBox}>
          <View style={styles.reviewHeader}>
            <Text style={styles.reviewTitle}>Scale review</Text>
            <Text style={styles.reviewOverall}>
              {week.review.overallAverage != null
                ? Number(week.review.overallAverage).toFixed(1)
                : '—'}
              <Text style={styles.reviewOverallSuffix}> / 5</Text>
            </Text>
          </View>
          <Text style={styles.reviewMeta}>
            {week.review.reviewCount} review{week.review.reviewCount === 1 ? '' : 's'}
            {week.review.latestReviewDateLabel
              ? ` · latest ${week.review.latestReviewDateLabel}`
              : ''}
          </Text>
          <View style={styles.reviewQuestions}>
            {(week.review.questionAverages || []).map((question) => (
              <View key={question.shortLabel} style={styles.reviewQuestionRow}>
                <Text style={styles.reviewQuestionLabel}>{question.shortLabel}</Text>
                <Text style={styles.reviewQuestionValue}>
                  {question.average != null ? Number(question.average).toFixed(1) : '—'}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : scale ? (
        <Text style={styles.noReviewText}>No review ratings for this scale yet</Text>
      ) : null}

      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{reports.reportCount || 0}</Text>
          <Text style={styles.statLabel}>Reports</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{formatAvgNumber(reports.avgRaw)}</Text>
          <Text style={styles.statLabel}>
            Avg{scale?.max != null ? ` / ${scale.max}` : ''}
          </Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{reports.annotatedCount || 0}</Text>
          <Text style={styles.statLabel}>Annotated</Text>
        </View>
      </View>

      {reports.rawMin != null && reports.rawMax != null ? (
        <Text style={styles.minMaxText}>
          Reported min {reports.rawMin} · max {reports.rawMax}
        </Text>
      ) : reports.reportCount === 0 ? (
        <Text style={styles.minMaxText}>No reports in this week</Text>
      ) : null}
    </View>
  );
}

export default function WeeklyScaleTimelineCard({
  title,
  timeline,
  isLoading,
  isPinned = false,
  onTogglePin,
}) {
  const defaultTitle = 'Weekly scale timeline';
  const weeks = timeline?.weeks || timeline?.periods || [];
  const resolvedTitle = title || defaultTitle;

  if (isLoading) {
    return (
      <View style={styles.card}>
        <PinnableCardTitle
          title={resolvedTitle}
          isPinned={isPinned}
          onTogglePin={onTogglePin}
          titleStyle={styles.title}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Loading weekly timeline...</Text>
        </View>
      </View>
    );
  }

  if (!timeline) {
    return (
      <View style={styles.card}>
        <PinnableCardTitle
          title={resolvedTitle}
          isPinned={isPinned}
          onTogglePin={onTogglePin}
          titleStyle={styles.title}
        />
        <View style={styles.emptyContainer}>
          <Ionicons name="calendar-outline" size={36} color={colors.textTertiary} />
          <Text style={styles.emptyText}>No scales yet to build a weekly timeline</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <PinnableCardTitle
        title={resolvedTitle}
        isPinned={isPinned}
        onTogglePin={onTogglePin}
        titleStyle={styles.title}
      />

      <View style={styles.anchorBox}>
        <View style={styles.anchorHeader}>
          <Ionicons name="flag-outline" size={16} color={colors.primaryDark} />
          <Text style={styles.anchorTitle}>First scale created</Text>
        </View>
        <Text style={styles.anchorDate}>{timeline.firstScaleDateLabel}</Text>
        <Text style={styles.anchorHint}>
          Weeks are normally 7 days. If the scale changes earlier, that week is
          shorter and the next week starts on the change day. If a scale lasts
          longer than 7 days, it continues in more 7-day weeks. Leftover days
          at the end (with no scale change) stay in the last week, even if that
          makes it a bit over 7 days. Averages only use reports on that week’s
          scale. Showing {weeks.length} week{weeks.length === 1 ? '' : 's'} over
          the first {timeline.targetWeekCount || 6}×7 days.
          {timeline.firstScale?.label ? ` First scale: ${timeline.firstScale.label}.` : ''}
        </Text>
      </View>

      {weeks.map((week) => (
        <WeekCard
          key={`week-${week.weekNumber}-${week.scale?._id || 'none'}-${week.startDate}`}
          week={week}
        />
      ))}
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
  anchorBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  anchorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  anchorTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  anchorDate: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 4,
  },
  anchorHint: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  weekCard: {
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    backgroundColor: colors.gray50,
  },
  weekCardChanged: {
    borderColor: colors.primary,
    backgroundColor: '#F8FAFF',
  },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  weekTitleBlock: {
    flex: 1,
  },
  weekNumber: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  weekDates: {
    fontSize: 12,
    color: colors.textTertiary,
    marginTop: 2,
  },
  changedBadge: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  changedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.white,
  },
  carriedBadge: {
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  carriedBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  scaleBlock: {
    marginBottom: 10,
  },
  scaleLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  scaleMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  scaleId: {
    fontSize: 11,
    color: colors.textTertiary,
    marginTop: 2,
  },
  reviewBox: {
    backgroundColor: colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 10,
    marginBottom: 10,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  reviewTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  reviewOverall: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
  },
  reviewOverallSuffix: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textTertiary,
  },
  reviewMeta: {
    fontSize: 11,
    color: colors.textTertiary,
    marginBottom: 8,
  },
  reviewQuestions: {
    gap: 4,
  },
  reviewQuestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewQuestionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  reviewQuestionValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  noReviewText: {
    fontSize: 12,
    color: colors.textTertiary,
    marginBottom: 10,
  },
  emptyWeekText: {
    fontSize: 13,
    color: colors.textTertiary,
    marginBottom: 10,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textTertiary,
    textTransform: 'uppercase',
    marginTop: 2,
    textAlign: 'center',
  },
  minMaxText: {
    marginTop: 8,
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
    textAlign: 'center',
  },
});
