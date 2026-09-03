import React from 'react';
import { StyleSheet, View, ScrollView, Text } from 'react-native';
import { colors } from '../constants/colors';

const ScaleTrendVisualization = ({ data, maxItems = 7 }) => {
  const formatScoreValue = (value) => {
    if (typeof value !== 'number') {
      const numericValue = Number(value);
      if (!Number.isFinite(numericValue)) {
        return '--';
      }

      return Number.isInteger(numericValue)
        ? String(numericValue)
        : Number(numericValue.toFixed(1)).toString();
    }

    return Number.isInteger(value)
      ? String(value)
      : Number(value.toFixed(1)).toString();
  };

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
          console.log('[ScaleTrend] Record missing populated scale:', record._id);
          return null;
        }

        return {
          id: record._id,
          min,
          max,
          reportedValue: record.reportedValue,
          date: record.journalDate,
          scoreScaleLabel: `${formatScoreValue(record.reportedValue)}/${formatScoreValue(max)}`,
        };
      })
      .filter(item => item !== null) // Remove items without scale data
      .sort((a, b) => new Date(b.date) - new Date(a.date)); // Sort by date, most recent first

    console.log('[ScaleTrend] Transformed to', transformed.length, 'displayable items');
    return transformed;
  };

  const sourceData = transformData(data);
  // Keep the most recent entry on the left and allow horizontal scrolling for older history.
  const displayData = sourceData;
  const shouldEnableScroll = sourceData.length > maxItems;
  console.log('[ScaleTrend] Displaying', displayData.length, 'items');

  // Constants for visualization
  const ITEM_SPACING = 12; // Horizontal spacing between items
  const MAX_LINE_HEIGHT = 80; // Maximum height for the largest scale
  const DOT_SIZE = 12;
  const LINE_WIDTH = 3;

  // Find the largest scale maximum so every line height stays proportional.
  const maxScaleValue = Math.max(
    ...displayData.map((item) => {
      const numericMax = Number(item.max);
      return Number.isFinite(numericMax) ? numericMax : 0;
    }),
    1
  );

  // Calculate the line height from the scale maximum so 10 is exactly 2x 5.
  const calculateLineHeight = (max) => {
    const numericMax = Number(max);

    if (!Number.isFinite(numericMax) || numericMax <= 0) {
      return 0;
    }

    return (numericMax / maxScaleValue) * MAX_LINE_HEIGHT;
  };

  const getNormalizedProgress = (max, reportedValue) => {
    const numericMax = Number(max);
    const numericReportedValue = Number(reportedValue);

    if (!Number.isFinite(numericMax) || numericMax <= 0) {
      return 0;
    }

    const clampedValue = Number.isFinite(numericReportedValue)
      ? Math.max(0, Math.min(numericMax, numericReportedValue))
      : 0;

    return clampedValue / numericMax;
  };

  // Calculate the position of the dot on the vertical line
  const calculateDotPosition = (normalizedProgress, lineHeight) => {
    const position = lineHeight - normalizedProgress * lineHeight;

    // Position from top (inverted because higher values should be at the top)
    // This returns the position of the CENTER of the dot
    // Clamp the position so the dot doesn't overflow the line
    // The dot extends DOT_SIZE/2 above and below its center position
    const halfDot = DOT_SIZE / 2;
    const minPosition = halfDot; // Top boundary
    const maxPosition = lineHeight - halfDot; // Bottom boundary

    return Math.max(minPosition, Math.min(maxPosition, position));
  };

  const calculateLineOffset = (normalizedProgress, lineHeight, dotPositionOnLine) => {
    const desiredDotCenter = MAX_LINE_HEIGHT - normalizedProgress * MAX_LINE_HEIGHT;
    const offset = desiredDotCenter - dotPositionOnLine;

    return Math.max(0, Math.min(MAX_LINE_HEIGHT - lineHeight, offset));
  };

  const renderScaleItem = (item, index) => {
    const lineHeight = calculateLineHeight(item.max);
    const normalizedProgress = getNormalizedProgress(item.max, item.reportedValue);
    const dotPositionOnLine = calculateDotPosition(normalizedProgress, lineHeight);
    const lineOffset = calculateLineOffset(normalizedProgress, lineHeight, dotPositionOnLine);

    return (
      <View key={item.id} style={[styles.itemContainer, { marginLeft: index === 0 ? 5 : ITEM_SPACING, minWidth: 44 }]}>
        <View style={styles.valuePill}>
          <Text style={styles.valueLabel} numberOfLines={1}>
            {item.scoreScaleLabel}
          </Text>
        </View>

        {/* Vertical line representing the range */}
        <View style={[styles.lineContainer, { height: MAX_LINE_HEIGHT }]}>
          <View style={[styles.lineTrack, { height: lineHeight, marginTop: lineOffset }]}>
            <View style={[styles.verticalLine, { height: lineHeight, width: LINE_WIDTH }]} />

            {/* Dot representing the reported value on the actual line */}
            <View
              style={[
                styles.dot,
                {
                  width: DOT_SIZE,
                  height: DOT_SIZE,
                  top: dotPositionOnLine - DOT_SIZE / 2,
                }
              ]}
            />
          </View>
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
          scrollEnabled={shouldEnableScroll}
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
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingTop: 20,
    paddingBottom: 16,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  scrollContent: {
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContainer: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    height: 148,
  },
  valuePill: {
    backgroundColor: colors.white,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    minWidth: 24,
    marginBottom: 8,
  },
  valueLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textPrimary,
    includeFontPadding: false,
    textAlignVertical: 'center',
    textAlign: 'center',
  },
  lineContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  lineTrack: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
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
    borderWidth: 2.5,
    borderColor: colors.white,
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
