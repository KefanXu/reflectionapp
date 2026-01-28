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

const ScaleTrendVisualization = ({ data, maxItems = 7 }) => {
  // Use dummy data for now - will be replaced with API data
  const sourceData = data || dummyData;
  // Take only the last maxItems entries (most recent) and reverse to show oldest to newest (left to right)
  const displayData = sourceData.slice(0, maxItems).reverse();

  // Constants for visualization
  const ITEM_SPACING = 12; // Horizontal spacing between items
  const MAX_LINE_HEIGHT = 80; // Maximum height for the largest range
  const DOT_SIZE = 12;
  const LINE_WIDTH = 3;
  const LABEL_HEIGHT = 24; // Space reserved for date label

  // Find the maximum range in the data to normalize line heights
  const maxRange = Math.max(...displayData.map(item => item.max - item.min));

  // Calculate the line height based on the scale range
  const calculateLineHeight = (min, max) => {
    const range = max - min;
    return (range / maxRange) * MAX_LINE_HEIGHT;
  };

  // Calculate the position of the dot on the vertical line
  const calculateDotPosition = (min, max, reportedValue, lineHeight) => {
    const range = max - min;
    const valueFromMin = reportedValue - min;
    // Position from top (inverted because higher values should be at the top)
    return lineHeight - (valueFromMin / range) * lineHeight;
  };

  const renderScaleItem = (item, index) => {
    const lineHeight = calculateLineHeight(item.min, item.max);
    const dotPosition = calculateDotPosition(item.min, item.max, item.reportedValue, lineHeight);

    return (
      <View key={item.id} style={[styles.itemContainer, { marginLeft: index === 0 ? 5 : ITEM_SPACING, minWidth: 30 }]}>
        {/* Vertical line representing the range */}
        <View style={[styles.lineContainer, { height: MAX_LINE_HEIGHT }]}>
          <View style={[styles.verticalLine, { height: lineHeight, width: LINE_WIDTH }]} />

          {/* Dot representing the reported value */}
          <View
            style={[
              styles.dot,
              {
                width: DOT_SIZE,
                height: DOT_SIZE,
                top: dotPosition - DOT_SIZE / 2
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
          {displayData.map((item, index) => renderScaleItem(item, index))}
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContainer: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    height: 120,
  },
  lineContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  dateLabelContainer: {
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  verticalLine: {
    backgroundColor: colors.trendLineColor,
    borderRadius: 2,
  },
  dot: {
    position: 'absolute',
    backgroundColor: colors.trendDotColor,
    borderRadius: 100,
    borderWidth: 2,
    borderColor: colors.white,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 0,
    elevation: 4,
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

export default ScaleTrendVisualization;
