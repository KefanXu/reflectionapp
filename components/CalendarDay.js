import React from 'react';
import { StyleSheet, View, TouchableOpacity, Text } from 'react-native';

export default function CalendarDay({
  isCompleted,
  isReviewDay,
  isReviewCompleted,
  isCurrentMonth,
  isToday,
  isFuture,
  isPast,
  scoreDisplay,
  hasMultipleEntries,
  onPress
}) {
  const getCircleStyle = () => {
    // Completed day: Green with checkmark
    if (isCompleted) {
      if (isToday) {
        return [styles.dayCircle, styles.completedDay, styles.todayHighlight];
      }
      return [styles.dayCircle, styles.completedDay];
    }

    // Future days: White with grey stroke
    if (isFuture || isToday) {
      if (isToday) {
        return [styles.dayCircle, styles.upcomingDay, styles.todayHighlight];
      }
      return [styles.dayCircle, styles.upcomingDay];
    }

    // Past days (not completed): Grey
    if (isPast) {
      return [styles.dayCircle, styles.pastDay];
    }

    // Default
    return [styles.dayCircle, styles.upcomingDay];
  };

  const getContainerOpacity = () => {
    // Dim overflow days (not in current month)
    return isCurrentMonth ? 1 : 0.3;
  };

  const getContainerStyle = () => {
    return styles.dayContainer;
  };

  const getReviewIndicatorColor = () => {
    if (isReviewCompleted) {
      return '#10B981'; // Dark green for completed reviews (colors.success)
    }
    // Red for incomplete reviews (past or today review days that weren't completed)
    if (!isReviewCompleted && (isPast || isToday)) {
      return '#EF4444'; // Red for incomplete (colors.error)
    }
    // Blue for future review days
    return '#8B9FFF';
  };

  return (
    <View style={[getContainerStyle(), { opacity: getContainerOpacity() }]}>
      <TouchableOpacity
        style={getCircleStyle()}
        onPress={onPress}
        disabled={!onPress}
      >
        {isCompleted ? (
          <View style={styles.completedContent}>
            {hasMultipleEntries ? (
              <Text style={styles.multipleEntriesIndicator}>...</Text>
            ) : null}
            <Text
              style={[
                styles.scoreText,
                hasMultipleEntries && styles.scoreTextWithIndicator,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {scoreDisplay || '--'}
            </Text>
          </View>
        ) : null}
      </TouchableOpacity>
      {isReviewDay && (
        <View style={[styles.reviewIndicator, { backgroundColor: getReviewIndicatorColor() }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dayContainer: {
    width: '14.28%', // Exactly 1/7 of the width
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    position: 'relative',
  },
  todayContainer: {
    width: '14.28%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  dayCircle: {
    width: '85%', // 85% of the container to add spacing between rectangles
    aspectRatio: 1, // This ensures perfect squares (height = width)
    borderRadius: 8, // Rounded corners for rounded rectangle
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedContent: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  multipleEntriesIndicator: {
    position: 'absolute',
    top: 2,
    fontSize: 10,
    lineHeight: 10,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: 0.4,
  },
  scoreText: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
    width: '100%',
  },
  scoreTextWithIndicator: {
    marginTop: 6,
  },
  completedDay: {
    backgroundColor: '#A7D9A5', // Green for completed days with score
  },
  pastDay: {
    backgroundColor: '#E5E7EB', // Light grey for past days (not completed)
  },
  upcomingDay: {
    backgroundColor: '#FFFFFF', // White for future days
    borderWidth: 2,
    borderColor: '#E5E7EB', // Light grey stroke
  },
  reflectionDay: {
    backgroundColor: '#F5B8C8', // Pastel pink/red circle for reflection days (end of week - Saturday)
  },
  todayHighlight: {
    borderWidth: 3,
    borderColor: '#5B7FE8', // Blue circular ring around today
  },
  reviewIndicator: {
    position: 'absolute',
    bottom: 6,
    alignSelf: 'center',
    width: 8,
    height: 8,
    borderRadius: 4,
    // backgroundColor is set dynamically based on review completion status
  },
});
