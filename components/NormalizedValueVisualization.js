import React from 'react';
import { StyleSheet, View, ScrollView, Text } from 'react-native';
import { colors } from '../constants/colors';

// Dummy data: list of scale reports from most recent to oldest
// TODO: Remove dummy data once API integration is complete
const dummyData = [
  { id: 1, min: 1, max: 10, reportedValue: 8, date: '2025-11-25' },
  { id: 2, min: 1, max: 10, reportedValue: 6, date: '2025-11-24' },
  { id: 3, min: 1, max: 7, reportedValue: 5, date: '2025-11-23' },
  { id: 4, min: 2, max: 10, reportedValue: 7, date: '2025-11-22' },
  { id: 5, min: 1, max: 10, reportedValue: 9, date: '2025-11-21' },
  { id: 6, min: 1, max: 5, reportedValue: 3, date: '2025-11-20' },
  { id: 7, min: 3, max: 10, reportedValue: 7, date: '2025-11-19' },
  { id: 8, min: 1, max: 10, reportedValue: 6, date: '2025-11-18' },
  { id: 9, min: 1, max: 8, reportedValue: 6, date: '2025-11-17' },
  { id: 10, min: 2, max: 10, reportedValue: 5, date: '2025-11-16' },
];

const NormalizedValueVisualization = ({ data, maxItems = 7 }) => {
  // Use dummy data for now - will be replaced with API data
  const sourceData = data || dummyData;
  // Take only the last maxItems entries (most recent) and reverse to show oldest to newest (left to right)
  const displayData = sourceData.slice(0, maxItems).reverse();

  // Constants for visualization
  const ITEM_SPACING = 12; // Horizontal spacing between items
  const MAX_BAR_HEIGHT = 80; // Maximum height for bars
  const BAR_WIDTH = 8;

  // Calculate normalized value (0 to 1) based on position within scale range
  const calculateNormalizedValue = (min, max, reportedValue) => {
    const range = max - min;
    const valueFromMin = reportedValue - min;
    return valueFromMin / range;
  };

  // Calculate bar height based on normalized value
  const calculateBarHeight = (min, max, reportedValue) => {
    const normalized = calculateNormalizedValue(min, max, reportedValue);
    return normalized * MAX_BAR_HEIGHT;
  };

  const renderBarItem = (item, index) => {
    const barHeight = calculateBarHeight(item.min, item.max, item.reportedValue);

    return (
      <View key={item.id} style={[styles.itemContainer, { marginLeft: index === 0 ? 5 : ITEM_SPACING, minWidth: 30 }]}>
        {/* Bar container */}
        <View style={[styles.barContainer, { height: MAX_BAR_HEIGHT }]}>
          <View
            style={[
              styles.bar,
              {
                height: barHeight,
                width: BAR_WIDTH,
              }
            ]}
          />
        </View>

        {/* Date label aligned at bottom */}
        <View style={styles.dateLabelContainer}>
          <Text style={styles.dateLabel}>
            {new Date(item.date).getDate()}
          </Text>
          <Text style={styles.monthLabel}>
            {new Date(item.date).toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.visualizationWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {displayData.map((item, index) => renderBarItem(item, index))}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  visualizationWrapper: {
    backgroundColor: colors.trendVisualizationBackground,
    borderRadius: 8,
    paddingTop: 20,
    paddingBottom: 16,
    paddingHorizontal: 12,
  },
  scrollContent: {
    paddingHorizontal: 10,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  itemContainer: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: 120,
  },
  barContainer: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: 8,
  },
  bar: {
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  dateLabelContainer: {
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  dateLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textTertiary,
  },
  monthLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: colors.textLight,
    marginTop: 2,
  },
});

export default NormalizedValueVisualization;
