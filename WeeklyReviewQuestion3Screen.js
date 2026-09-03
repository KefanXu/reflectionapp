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
import Button from './components/Button';
import colors from './constants/colors';
import ScaleVisualizer from './components/ScaleVisualizer';
import SingleSelectOptions from './components/SingleSelectOptions';

export default function WeeklyReviewQuestion3Screen({
  activeScale,
  initialAnswer,
  onNext,
  onBack,
  onClose,
}) {
  const [selectedAnswer, setSelectedAnswer] = useState(
    initialAnswer?.response ? parseInt(initialAnswer.response, 10) : null
  );

  const questionText = "Is it easy for you to tell the difference between two nearby ratings?";

  const options = [
    { value: 5, label: 'Very easy' },
    { value: 4, label: 'Easy' },
    { value: 3, label: 'Neutral' },
    { value: 2, label: 'Difficult' },
    { value: 1, label: 'Very difficult' },
  ];

  const handleNext = () => {
    if (selectedAnswer !== null) {
      onNext({
        question: questionText,
        response: selectedAnswer.toString(),
      });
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
        <ScaleVisualizer
          min={activeScale?.min ?? 1}
          max={activeScale?.max ?? 10}
          steps={activeScale?.interval ?? 1}
        />

        {/* Question Number */}
        <Text style={styles.questionNumber}>Question 3/4</Text>

        {/* Question Text */}
        <Text style={styles.questionText}>
          {questionText}
        </Text>

        {/* Answer Options */}
        <View style={styles.optionsContainer}>
          <SingleSelectOptions
            options={options}
            selectedValue={selectedAnswer}
            onSelect={setSelectedAnswer}
          />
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
