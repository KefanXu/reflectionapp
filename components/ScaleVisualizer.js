import React from 'react';
import { StyleSheet, View, Text } from 'react-native';

export default function ScaleVisualizer({
  min = 1,
  max = 10,
  steps = 1,
  trackColor = '#C7D2FE',
  dotColor = '#6366F1',
  width = '100%',
}) {
  // Calculate number of dots between endpoints
  const totalDots = Math.floor((max - min) / steps) - 1;

  // Cap the number of visible dots to prevent overflow (max ~20 dots for reasonable spacing)
  const maxVisibleDots = 20;
  const numDots = Math.min(totalDots, maxVisibleDots);

  return (
    <View style={[styles.container, { width }]}>
      {/* Scale visualizer */}
      <View style={[styles.scaleWrapper, { backgroundColor: trackColor }]}>
        {/* Left white circle - positioned absolutely */}
        <View style={[styles.endpoint, styles.leftEndpoint]} />

        {/* Dots in the middle - in a flex container */}
        <View style={styles.dotsContainer}>
          {[...Array(numDots)].map((_, index) => (
            <View
              key={index}
              style={[styles.dot, { backgroundColor: dotColor }]}
            />
          ))}
        </View>

        {/* Right white circle - positioned absolutely */}
        <View style={[styles.endpoint, styles.rightEndpoint]} />
      </View>

      {/* Labels */}
      <View style={styles.labelsContainer}>
        <Text style={styles.label}>{min}</Text>
        <Text style={styles.label}>{max}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 20,
  },
  scaleWrapper: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 6,
    minHeight: 44, // Ensure enough height for endpoints
  },
  endpoint: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 4,
    position: 'absolute',
    zIndex: 2,
  },
  leftEndpoint: {
    left: 6,
  },
  rightEndpoint: {
    right: 6,
  },
  dotsContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    marginHorizontal: 44, // Space for endpoints (32px width + some padding)
    overflow: 'hidden', // Prevent any overflow
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 1, // Small margin between dots
  },
  labelsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingHorizontal: 5,
  },
  label: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
});
