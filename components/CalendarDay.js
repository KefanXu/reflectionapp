import React from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const CheckIcon = ({ color = '#111827' }) => (
  <Svg width="16" height="16" viewBox="0 0 22 22" fill="none">
    <Path
      d="M18.3333 5.5L8.24996 15.5833L3.66663 11"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function CalendarDay({
  isCompleted,
  isReflectionDay,
  isToday,
  isFuture,
  isPast,
  onPress
}) {
  const getCircleStyle = () => {
    // Completed day: Green with checkmark (check this BEFORE reflection day)
    if (isCompleted && !isReflectionDay) {
      if (isToday) {
        return [styles.dayCircle, styles.completedDay, styles.todayHighlight];
      }
      return [styles.dayCircle, styles.completedDay];
    }

    // Reflection day (Saturday) - always red, with or without checkmark
    if (isReflectionDay) {
      if (isToday) {
        return [styles.dayCircle, styles.reflectionDay, styles.todayHighlight];
      }
      return [styles.dayCircle, styles.reflectionDay];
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

  const getContainerStyle = () => {
    return styles.dayContainer;
  };

  const getCheckColor = () => {
    return '#111827'; // Dark checkmark for all completed days (both journal and reflection)
  };

  return (
    <View style={getContainerStyle()}>
      <TouchableOpacity
        style={getCircleStyle()}
        onPress={onPress}
        disabled={!onPress}
      >
        {(isCompleted || (isReflectionDay && isCompleted)) && <CheckIcon color={getCheckColor()} />}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  dayContainer: {
    width: '14.28%', // Exactly 1/7 of the width
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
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
});
