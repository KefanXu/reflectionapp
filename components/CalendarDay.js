import React from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const CheckIcon = ({ color = '#111827' }) => (
  <Svg width="14" height="14" viewBox="0 0 22 22" fill="none">
    <Path
      d="M18.3333 5.5L8.24996 15.5833L3.66663 11"
      stroke={color}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function CalendarDay({
  isCompleted,
  isReflectionDay,
  isReviewDay,
  isReviewCompleted,
  isCurrentMonth,
  isToday,
  isFuture,
  isPast,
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

  const getCheckColor = () => {
    return '#111827'; // Dark checkmark for all completed days (both journal and reflection)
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
        {isCompleted && <CheckIcon color={getCheckColor()} />}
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
    width: '85%', // 85% of the container to add spacing between circles
    aspectRatio: 1, // This ensures perfect circles (height = width)
    borderRadius: 999, // Large number to ensure full circle
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedDay: {
    backgroundColor: '#A7D9A5', // Green for completed days with checkmark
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
