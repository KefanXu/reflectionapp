import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import ScaleVisualizer from './ScaleVisualizer';
import colors from '../constants/colors';

function CheckIcon() {
  return (
    <View style={styles.checkCircle}>
      <Svg width="22" height="22" viewBox="0 0 22 22" fill="none">
        <Path
          d="M18.3333 5.5L8.24996 15.5833L3.66663 11"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

function EmptyCircle() {
  return <View style={styles.emptyCircle} />;
}

export default function ScaleCard({ min, max, steps, isActive, selected, onPress, onMenuPress }) {
  return (
    <TouchableOpacity
      style={[
        styles.card,
        selected && styles.selectedCard,
      ]}
      onPress={onPress}
    >
      <View style={styles.header}>
        <View style={styles.scaleInfo}>
          <Text style={styles.infoText}>MIN: {min}</Text>
          <Text style={styles.infoText}>MAX: {max}</Text>
          <Text style={styles.infoText}>STEPS: {steps}</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={(e) => {
              e.stopPropagation();
              onMenuPress && onMenuPress();
            }}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
          {selected ? <CheckIcon /> : <EmptyCircle />}
        </View>
      </View>

      <View style={styles.visualizerContainer}>
        <ScaleVisualizer
          min={min}
          max={max}
          steps={steps}
          trackColor="rgba(139, 195, 74, 0.3)"
          dotColor="#689F38"
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'visible',
  },
  selectedCard: {
    borderColor: '#4CAF50',
    backgroundColor: 'rgba(165, 214, 167, 0.3)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  scaleInfo: {
    flexDirection: 'row',
    gap: 16,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  menuButton: {
    padding: 4,
  },
  infoText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#111827',
  },
  checkCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#111827',
    backgroundColor: 'transparent',
  },
  visualizerContainer: {
    marginTop: -12,
    marginBottom: -12,
    overflow: 'visible',
  },
});
