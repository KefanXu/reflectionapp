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
          // If scale is not populated, we can't display it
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
