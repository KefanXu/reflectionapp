import React from 'react';
import { StyleSheet, View, Text } from 'react-native';

const DEFAULT_METRICS = {
  containerPaddingTop: 20,
  containerPaddingBottom: 20,
  scaleBorderRadius: 20,
  scalePaddingVertical: 6,
  scalePaddingHorizontal: 6,
  scaleMinHeight: 44,
  endpointSize: 32,
  endpointInset: 6,
  dotsMarginHorizontal: 44,
  dotSize: 6,
  labelsMarginTop: 12,
  labelsPaddingHorizontal: 5,
  labelFontSize: 20,
  valueIndicatorSpace: 34,
  valueIndicatorTop: -30,
  valueIndicatorWidth: 68,
  valueBadgePaddingHorizontal: 10,
  valueBadgePaddingVertical: 5,
  valueBadgeFontSize: 12,
  valueStemHeight: 52,
};

const COMPACT_METRICS = {
  containerPaddingTop: 10,
  containerPaddingBottom: 6,
  scaleBorderRadius: 16,
  scalePaddingVertical: 4,
  scalePaddingHorizontal: 4,
  scaleMinHeight: 30,
  endpointSize: 20,
  endpointInset: 4,
  dotsMarginHorizontal: 28,
  dotSize: 4,
  labelsMarginTop: 8,
  labelsPaddingHorizontal: 2,
  labelFontSize: 12,
  valueIndicatorSpace: 24,
  valueIndicatorTop: -21,
  valueIndicatorWidth: 56,
  valueBadgePaddingHorizontal: 8,
  valueBadgePaddingVertical: 3,
  valueBadgeFontSize: 11,
  valueStemHeight: 32,
};

const formatScaleValue = (value) => {
  const numericValue = typeof value === 'number' ? value : Number(value);

  if (!Number.isFinite(numericValue)) {
    return String(value ?? '--');
  }

  if (Number.isInteger(numericValue)) {
    return String(numericValue);
  }

  return Number(numericValue.toFixed(1)).toString();
};

export default function ScaleVisualizer({
  min = 1,
  max = 10,
  steps = 1,
  trackColor = '#C7D2FE',
  dotColor = '#6366F1',
  width = '100%',
  compact = false,
  value = null,
}) {
  const metrics = compact ? COMPACT_METRICS : DEFAULT_METRICS;

  // Calculate number of dots between endpoints
  const totalDots = Math.floor((max - min) / steps) - 1;

  // Cap the number of visible dots to prevent overflow (max ~20 dots for reasonable spacing)
  const maxVisibleDots = 20;
  const numDots = Math.min(totalDots, maxVisibleDots);

  const numericMin = typeof min === 'number' ? min : Number(min);
  const numericMax = typeof max === 'number' ? max : Number(max);
  const hasExplicitValue = value !== null && value !== undefined && value !== '';
  const numericValue = hasExplicitValue
    ? (typeof value === 'number' ? value : Number(value))
    : null;
  const hasValueIndicator =
    hasExplicitValue &&
    Number.isFinite(numericMin) &&
    Number.isFinite(numericMax) &&
    Number.isFinite(numericValue);

  const valueProgress = hasValueIndicator && numericMax > numericMin
    ? Math.min(Math.max((numericValue - numericMin) / (numericMax - numericMin), 0), 1)
    : 0;

  return (
    <View
      style={[
        styles.container,
        {
          width,
          paddingTop: hasValueIndicator ? metrics.valueIndicatorSpace : metrics.containerPaddingTop,
          paddingBottom: metrics.containerPaddingBottom,
        },
      ]}
    >
      {/* Scale visualizer */}
      <View
        style={[
          styles.scaleWrapper,
          {
            backgroundColor: trackColor,
            borderRadius: metrics.scaleBorderRadius,
            paddingVertical: metrics.scalePaddingVertical,
            paddingHorizontal: metrics.scalePaddingHorizontal,
            minHeight: metrics.scaleMinHeight,
          },
        ]}
      >
        {/* Left white circle - positioned absolutely */}
        <View
          style={[
            styles.endpoint,
            {
              width: metrics.endpointSize,
              height: metrics.endpointSize,
              borderRadius: metrics.endpointSize / 2,
              left: metrics.endpointInset,
            },
          ]}
        />

        {/* Dots in the middle - in a flex container */}
        <View style={[styles.dotsContainer, { marginHorizontal: metrics.dotsMarginHorizontal }]}>
          {[...Array(numDots)].map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                {
                  backgroundColor: dotColor,
                  width: metrics.dotSize,
                  height: metrics.dotSize,
                  borderRadius: metrics.dotSize / 2,
                },
              ]}
            />
          ))}
        </View>

        {/* Right white circle - positioned absolutely */}
        <View
          style={[
            styles.endpoint,
            {
              width: metrics.endpointSize,
              height: metrics.endpointSize,
              borderRadius: metrics.endpointSize / 2,
              right: metrics.endpointInset,
            },
          ]}
        />

        {hasValueIndicator ? (
          <View
            style={[
              styles.valueTrackOverlay,
              {
                left: metrics.endpointInset + (metrics.endpointSize / 2),
                right: metrics.endpointInset + (metrics.endpointSize / 2),
              },
            ]}
          >
            <View
              style={[
                styles.valueIndicator,
                {
                  top: metrics.valueIndicatorTop,
                  width: metrics.valueIndicatorWidth,
                  transform: [{ translateX: -(metrics.valueIndicatorWidth / 2) }],
                  left: `${valueProgress * 100}%`,
                },
              ]}
            >
              <View
                style={[
                  styles.valueBadge,
                  {
                    backgroundColor: dotColor,
                    paddingHorizontal: metrics.valueBadgePaddingHorizontal,
                    paddingVertical: metrics.valueBadgePaddingVertical,
                  },
                ]}
              >
                <Text style={[styles.valueBadgeText, { fontSize: metrics.valueBadgeFontSize }]}>
                  {formatScaleValue(numericValue)}
                </Text>
              </View>
              <View
                style={[
                  styles.valueStem,
                  {
                    height: metrics.valueStemHeight,
                    backgroundColor: dotColor,
                  },
                ]}
              />
            </View>
          </View>
        ) : null}
      </View>

      {/* Labels */}
      <View
        style={[
          styles.labelsContainer,
          {
            marginTop: metrics.labelsMarginTop,
            paddingHorizontal: metrics.labelsPaddingHorizontal,
          },
        ]}
      >
        <Text style={[styles.label, { fontSize: metrics.labelFontSize }]}>{formatScaleValue(min)}</Text>
        <Text style={[styles.label, { fontSize: metrics.labelFontSize }]}>{formatScaleValue(max)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'visible',
  },
  scaleWrapper: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'visible',
  },
  endpoint: {
    backgroundColor: '#FFFFFF',
    position: 'absolute',
    zIndex: 2,
  },
  dotsContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    overflow: 'hidden',
  },
  dot: {
    marginHorizontal: 1,
  },
  labelsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontWeight: '700',
    color: '#111827',
  },
  valueTrackOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    zIndex: 4,
  },
  valueIndicator: {
    position: 'absolute',
    alignItems: 'center',
  },
  valueBadge: {
    borderRadius: 999,
    minWidth: 0,
  },
  valueBadgeText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  valueStem: {
    width: 2,
    borderRadius: 999,
    opacity: 0.6,
  },
});
