import React from 'react';
import { StyleSheet, View, ScrollView, Text } from 'react-native';
import { colors } from '../constants/colors';

const ScaleTrendVisualization = ({ data, maxItems = 7 }) => {
  // Transform API data to visualization format
  const transformData = (records) => {
    if (!records || !Array.isArray(records) || records.length === 0) {
      console.log('[ScaleTrend] No records provided');
      return [];
    }

    console.log('[ScaleTrend] Processing', records.length, 'records');

    const transformed = records
      .map(record => {
        // Get scale information - handle both populated and non-populated cases
        let min, max;
        if (record.reportingScaleId && typeof record.reportingScaleId === 'object') {
          min = record.reportingScaleId.min;
          max = record.reportingScaleId.max;
        } else {
          // If scale is not populated, we can't display it
          console.log('[ScaleTrend] Record missing populated scale:', record._id);
          return null;
        }

        return {
          id: record._id,
          min,
          max,
          reportedValue: record.reportedValue,
          date: record.journalDate,
        };
      })
      .filter(item => item !== null) // Remove items without scale data
      .sort((a, b) => new Date(b.date) - new Date(a.date)); // Sort by date, most recent first

    console.log('[ScaleTrend] Transformed to', transformed.length, 'displayable items');
    return transformed;
  };

  const sourceData = transformData(data);
  // Take only the last maxItems entries (most recent) and reverse to show oldest to newest (left to right)
  const displayData = sourceData.slice(0, maxItems).reverse();
  console.log('[ScaleTrend] Displaying', displayData.length, 'items');

  // Constants for visualization
  const ITEM_SPACING = 12; // Horizontal spacing between items
  const MAX_LINE_HEIGHT = 80; // Maximum height for the largest range
  const MIN_LINE_HEIGHT = 24; // Minimum height for the smallest range
  const DOT_SIZE = 12;
  const LINE_WIDTH = 3;
  const LABEL_HEIGHT = 24; // Space reserved for date label

  // Find the maximum range in the data to normalize line heights
  const maxRange = Math.max(...displayData.map(item => item.max - item.min));

  // Calculate the line height based on the scale range
  const calculateLineHeight = (min, max) => {
    const range = max - min;
    const calculatedHeight = (range / maxRange) * MAX_LINE_HEIGHT;
    // Ensure line height is at least MIN_LINE_HEIGHT
    return Math.max(MIN_LINE_HEIGHT, calculatedHeight);
  };

  // Calculate the position of the dot on the vertical line
  const calculateDotPosition = (min, max, reportedValue, lineHeight) => {
    const range = max - min;
    // Clamp the reported value to be within the scale range
    const clampedValue = Math.max(min, Math.min(max, reportedValue));
    const valueFromMin = clampedValue - min;
    // Position from top (inverted because higher values should be at the top)
    // This returns the position of the CENTER of the dot
    const position = lineHeight - (valueFromMin / range) * lineHeight;

    // Clamp the position so the dot doesn't overflow the line
    // The dot extends DOT_SIZE/2 above and below its center position
    const halfDot = DOT_SIZE / 2;
    const minPosition = halfDot; // Top boundary
    const maxPosition = lineHeight - halfDot; // Bottom boundary

    return Math.max(minPosition, Math.min(maxPosition, position));
  };

  const renderScaleItem = (item, index) => {
    const lineHeight = calculateLineHeight(item.min, item.max);
    const dotPositionOnLine = calculateDotPosition(item.min, item.max, item.reportedValue, lineHeight);

    // The line is centered in the container, so we need to offset the dot position
    // by the gap between the container top and where the line actually starts
    const lineOffsetFromTop = (MAX_LINE_HEIGHT - lineHeight) / 2;
    const dotCenterPosition = lineOffsetFromTop + dotPositionOnLine;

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
                top: dotCenterPosition - DOT_SIZE / 2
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
