import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

function PieChart({ value, maxValue }) {
  const percentage = value / maxValue;
  const radius = 20;
  const strokeWidth = radius * 2;
  const normalizedRadius = radius - strokeWidth / 2;
  const circumference = normalizedRadius * 2 * Math.PI;

  // Calculate the path for the pie chart
  const angle = percentage * 360;
  const radians = (angle - 90) * (Math.PI / 180);

  const x = radius + Math.cos(radians) * radius;
  const y = radius + Math.sin(radians) * radius;

  const largeArcFlag = angle > 180 ? 1 : 0;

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
        fill="#C7D2FE"
      />
      <Path
        d={pathData}
        fill="#6366F1"
      />
    </Svg>
  );
}

export default function DayCard({ dayNumber, date, value, maxValue }) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View>
          <Text style={styles.dayLabel}>Day {dayNumber.toString().padStart(2, '0')}</Text>
          <Text style={styles.dateText}>{date}</Text>
        </View>
        <PieChart value={value} maxValue={maxValue} />
      </View>
      <Text style={styles.valueText}>
        {value}/{maxValue}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  dayLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  dateText: {
    fontSize: 12,
    color: '#6B7280',
  },
  valueText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#111827',
  },
});
