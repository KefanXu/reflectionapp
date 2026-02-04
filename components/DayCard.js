import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import colors from '../constants/colors';

function PieChart({ value, maxValue }) {
  // Handle edge cases
  if (!value || !maxValue || maxValue === 0) {
    return (
      <Svg width={40} height={40} viewBox="0 0 40 40">
        <Circle
          cx={20}
          cy={20}
          r={20}
          fill={colors.indigo100}
        />
      </Svg>
    );
  }

  const percentage = Math.min(Math.max(value / maxValue, 0), 1); // Clamp between 0 and 1
  const radius = 20;

  // Calculate the path for the pie chart
  const angle = percentage * 360;
  const radians = (angle - 90) * (Math.PI / 180);

  const x = radius + Math.cos(radians) * radius;
  const y = radius + Math.sin(radians) * radius;

  const largeArcFlag = angle > 180 ? 1 : 0;

  // If percentage is 1 (100%), draw a full circle to avoid path issues
  if (percentage >= 0.999) {
    return (
      <Svg width={40} height={40} viewBox="0 0 40 40">
        <Circle
          cx={radius}
          cy={radius}
          r={radius}
          fill={colors.indigo500}
        />
      </Svg>
    );
  }

  const pathData = `
    M ${radius} ${radius}
    L ${radius} 0
    A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x} ${y}
    Z
  `;

  return (
    <Svg width={40} height={40} viewBox="0 0 40 40">
      <Circle
        cx={radius}
        cy={radius}
        r={radius}
        fill={colors.indigo100}
      />
      <Path
        d={pathData}
        fill={colors.indigo500}
      />
    </Svg>
  );
}

export default function DayCard({ date, value, maxValue, onPress }) {
  // Provide defaults for undefined values
  const displayValue = value ?? 0;
  const displayMaxValue = maxValue;
  const displayDate = date ?? 'Unknown date';

  const CardWrapper = onPress ? TouchableOpacity : View;

  return (
    <CardWrapper style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.header}>
        <Text style={styles.dateText}>{displayDate}</Text>
        <PieChart value={displayValue} maxValue={displayMaxValue} />
      </View>
      <Text style={styles.valueText}>
        {displayValue}/{displayMaxValue}
      </Text>
    </CardWrapper>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  dateText: {
    fontSize: 12,
    color: colors.textTertiary,
    flex: 1,
    marginRight: 8,
  },
  valueText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.textPrimary,
  },
});
