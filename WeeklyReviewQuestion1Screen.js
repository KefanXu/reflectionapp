import React, { useState } from 'react';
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
import Logo from './components/Logo';
import ScaleVisualizer from './components/ScaleVisualizer';
import QuestionOption from './components/QuestionOption';
import Button from './components/Button';
import colors from './constants/colors';

export default function WeeklyReviewQuestion1Screen({
  initialAnswer,
  onNext,
  onBack,
  onClose,
}) {
  const [selectedAnswer, setSelectedAnswer] = useState(initialAnswer || null);

  const options = [
    { id: 7, text: '7. Very satisfied' },
    { id: 6, text: '6. Satisfied' },
    { id: 5, text: '5. Somewhat satisfied' },
    { id: 4, text: '4. Neutral' },
    { id: 3, text: '3. Somewhat dissatisfied' },
    { id: 2, text: '2. Dissatisfied' },
    { id: 1, text: '1. Very dissatisfied' },
  ];

  const handleNext = () => {
    if (selectedAnswer !== null) {
      onNext(selectedAnswer);
    }
  };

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

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Scale Visualizer */}
        <ScaleVisualizer min={1} max={10} steps={1} />

        {/* Question Number */}
        <Text style={styles.questionNumber}>Question 1/4</Text>

        {/* Question Text */}
        <Text style={styles.questionText}>
          To what extent does the current scale reflect the full range of how you express yourself?
        </Text>

        {/* Answer Options */}
        <View style={styles.optionsContainer}>
          {options.map((option) => (
            <QuestionOption
              key={option.id}
              text={option.text}
              selected={selectedAnswer === option.id}
              onPress={() => setSelectedAnswer(option.id)}
            />
          ))}
        </View>
      </ScrollView>

      {/* Sticky Next Button */}
      <View style={styles.footer}>
        <Button
          variant="primary"
          title="Next"
          onPress={handleNext}
          disabled={!selectedAnswer}
        />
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
  questionNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
    marginTop: 24,
    marginBottom: 16,
  },
  questionText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 26,
  },
  optionsContainer: {
    marginTop: 8,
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
