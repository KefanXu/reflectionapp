import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScaleVisualizer from './components/ScaleVisualizer';
import DayCard from './components/DayCard';
import Logo from './components/Logo';
import Button from './components/Button';
import colors from './constants/colors';

export default function WeeklyScaleReviewScreen({ onNext, onBack, onClose }) {
  // Sample data - replace with actual data from your state management
  const scaleConfig = {
    min: 1,
    max: 10,
    steps: 1,
  };

  const weeklyData = [
    { day: 1, date: 'Sat, Jul 07', value: 8 },
    { day: 2, date: 'Sat, Jul 07', value: 5 },
    { day: 3, date: 'Sat, Jul 07', value: 8 },
    { day: 4, date: 'Sat, Jul 07', value: 6 },
    { day: 5, date: 'Sat, Jul 07', value: 7 },
    { day: 6, date: 'Sat, Jul 07', value: 9 },
    { day: 7, date: 'Sat, Jul 07', value: 4 },
  ];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.headerButton}>
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Logo size="small" />
        <TouchableOpacity onPress={onClose} style={styles.headerButton}>
          <Ionicons name="close" size={24} color="#111827" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Title */}
        <Text style={styles.title}>Let's review your current{'\n'}mood reporting scale</Text>

        {/* Scale Visualizer */}
        <ScaleVisualizer
          min={scaleConfig.min}
          max={scaleConfig.max}
          steps={scaleConfig.steps}
          trackColor="#C7D2FE"
          dotColor="#6366F1"
        />

        {/* Day Cards Grid */}
        <View style={styles.cardsGrid}>
          {weeklyData.map((item) => (
            <View key={item.day} style={styles.cardWrapper}>
              <DayCard
                dayNumber={item.day}
                date={item.date}
                value={item.value}
                maxValue={scaleConfig.max}
              />
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Sticky Next Button */}
      <View style={styles.footer}>
        <Button variant="primary" title="Next" onPress={onNext} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.indigo50,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 12 : 12,
    backgroundColor: colors.indigo50,
  },
  headerButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    textAlign: 'center',
    marginTop: 24,
    marginBottom: 16,
    lineHeight: 32,
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  cardWrapper: {
    width: '48%',
  },
  footer: {
    backgroundColor: colors.indigo50,
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingBottom: Platform.OS === 'ios' ? 16 : 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.05)',
  },
});
