import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useOnboarding } from './OnboardingContext';
import { usePreferencesEdit } from './PreferencesEditFlow';
import SingleSelectOptions from './components/SingleSelectOptions';
import Logo from './components/Logo';
import Button from './components/Button';
import colors from './constants/colors';

export default function OnboardingScreen2({ onNext, onBack }) {
  // Try to get context from preferences edit first, then fall back to onboarding
  const preferencesEditContext = usePreferencesEdit();
  const onboardingContext = useOnboarding();
  const onboarding = preferencesEditContext.isPreferencesEdit ? preferencesEditContext : onboardingContext;

  const [selectedFrequency, setSelectedFrequency] = useState(
    onboarding?.preferences?.journalFrequency || 'daily'
  );
  const { updatePreferences } = onboarding;

  const frequencyOptions = [
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'custom', label: 'On specific weekdays' },
  ];

  const handleNext = () => {
    // Save the selected frequency to preferences first
    updatePreferences({ journalFrequency: selectedFrequency });
    // Pass the selected frequency to onNext so it can be used immediately
    onNext(selectedFrequency);
  };

  const handleFrequencySelect = (frequency) => {
    setSelectedFrequency(frequency);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Logo size="small" />
        </View>
        <View style={styles.headerRight} />
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        <Text style={styles.heading}>Frequency</Text>
        
        <Text style={styles.question}>
          How frequently would you like to journal your mental status?
        </Text>

        <SingleSelectOptions
          options={frequencyOptions}
          selectedValue={selectedFrequency}
          onSelect={handleFrequencySelect}
        />
      </View>

      {/* Bottom Button */}
      <View style={styles.bottomContainer}>
        <Button
          variant="primary"
          title="Next"
          onPress={handleNext}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 0) + 16 : 16,
    backgroundColor: colors.white,
  },
  backButton: {
    padding: 4,
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerRight: {
    width: 32,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 40,
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  question: {
    fontSize: 16,
    color: colors.textSecondary,
    lineHeight: 24,
    marginBottom: 32,
  },
  bottomContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
}); 