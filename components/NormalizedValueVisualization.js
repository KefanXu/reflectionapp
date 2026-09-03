import React from 'react';
import { StyleSheet, View, ScrollView, Text } from 'react-native';
import { colors } from '../constants/colors';

const NormalizedValueVisualization = ({ data, maxItems = 7 }) => {
  // Transform API data to visualization format
  const transformData = (records) => {
    if (!records || !Array.isArray(records) || records.length === 0) {
      return [];
    }

    return records
      .map(record => {
        // Get scale information - handle both populated and non-populated cases
        let min, max;
        if (record.reportingScaleId && typeof record.reportingScaleId === 'object') {
          min = record.reportingScaleId.min;
          max = record.reportingScaleId.max;
        } else {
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
  };

  const sourceData = transformData(data);
  // Keep the most recent entry on the left and allow horizontal scrolling for older history.
  const displayData = sourceData;
  const shouldEnableScroll = sourceData.length > maxItems;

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
    // Position pill 4px above the top of the bar
    // The bar sits at the bottom and has height barHeight
    // So to be 4px above it, the pill should be at bottom: barHeight + 4
    const pillBottom = barHeight + 4;

    return (
      <View key={item.id} style={[styles.itemContainer, { marginLeft: index === 0 ? 5 : ITEM_SPACING, minWidth: 30 }]}>
        {/* Bar container with pill inside */}
        <View style={[styles.barContainer, { height: MAX_BAR_HEIGHT }]}>
          {/* Value pill above the bar */}
          <View style={[styles.valuePill, { position: 'absolute', bottom: pillBottom }]}>
            <Text style={styles.valueLabel} numberOfLines={1}>
              {item.reportedValue}
            </Text>
          </View>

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
          scrollEnabled={shouldEnableScroll}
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
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  scrollContent: {
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContainer: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: 140,
  },
  barContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: 8,
  },
  bar: {
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  valuePill: {
    backgroundColor: colors.white,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    minWidth: 24,
  },
  valueLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textPrimary,
    includeFontPadding: false,
    textAlignVertical: 'center',
    textAlign: 'center',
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
