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
import SingleSelectOptions from './components/SingleSelectOptions';
import Logo from './components/Logo';
import Button from './components/Button';
import colors from './constants/colors';

export default function OnboardingScreen2({ onNext, onBack }) {
  const [selectedFrequency, setSelectedFrequency] = useState('daily');
  const { updatePreferences } = useOnboarding();

  const frequencyOptions = [
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'weekdays', label: 'On specific weekdays' },
  ];

  const handleNext = () => {
    // Save the selected frequency to preferences
    updatePreferences({ journalingFrequency: selectedFrequency });
    onNext();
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
    width: 32, // Same width as back button for centering
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 40,
  },
  heading: {
    fontSize: 28,
    fontWeight: 'bold',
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
    paddingBottom: 20,
    backgroundColor: colors.white,
  },
}); 