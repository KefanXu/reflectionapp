import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useOnboarding } from './OnboardingContext';
import { usePreferencesEdit } from './PreferencesEditFlow';
import MultiSelectDays from './components/MultiSelectDays';
import Logo from './components/Logo';
import Button from './components/Button';
import colors from './constants/colors';

export default function OnboardingScreen2_5({ onNext, onBack }) {
  // Try to get context from preferences edit first, then fall back to onboarding
  const preferencesEditContext = usePreferencesEdit();
  const onboardingContext = useOnboarding();
  const context = preferencesEditContext.isPreferencesEdit ? preferencesEditContext : onboardingContext;

  const { preferences, updatePreferences } = context;
  const [selectedDays, setSelectedDays] = useState(
    preferences?.customFrequency?.daysOfWeek || [1, 3, 5]
  );

  const handleNext = () => {
    // Save the selected days to preferences
    updatePreferences({
      customFrequency: {
        daysOfWeek: selectedDays,
        timesPerDay: 1, // Default to 1 time per day
      },
    });
    onNext();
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

      {/* Scrollable Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.heading}>Select days</Text>

        <Text style={styles.question}>
          Which days of the week would you like to journal?
        </Text>

        <MultiSelectDays
          selectedDays={selectedDays}
          onSelect={setSelectedDays}
        />

        {selectedDays.length === 0 && (
          <Text style={styles.errorText}>
            Please select at least one day
          </Text>
        )}
      </ScrollView>

      {/* Bottom Button */}
      <View style={styles.bottomContainer}>
        <Button
          variant="primary"
          title="Next"
          onPress={handleNext}
          disabled={selectedDays.length === 0}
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 40,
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
  errorText: {
    fontSize: 14,
    color: colors.error,
    marginTop: 16,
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
