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
import { PanGestureHandler, State } from 'react-native-gesture-handler';
import { useOnboarding } from './OnboardingContext';
import { usePreferencesEdit } from './PreferencesEditFlow';
import Logo from './components/Logo';
import Button from './components/Button';
import colors from './constants/colors';

export default function OnboardingScreen3({ onNext, onBack }) {
  // Try to get context from preferences edit first (more specific), then fall back to onboarding
  const preferencesEditContext = usePreferencesEdit();
  const onboardingContext = useOnboarding();

  // Use preferences edit context if it's the real one (has the flag)
  const onboarding = preferencesEditContext.isPreferencesEdit ? preferencesEditContext : onboardingContext;

  const existingReminderTime = onboarding?.preferences?.reminderTime;

  // Check if reminderTime is valid (has hour and minute properties)
  const hasValidReminderTime = existingReminderTime &&
                                 typeof existingReminderTime.hour === 'number' &&
                                 typeof existingReminderTime.minute === 'number';

  const [selectedTime, setSelectedTime] = useState({
    hours: hasValidReminderTime ? existingReminderTime.hour : 21,
    minutes: hasValidReminderTime ? existingReminderTime.minute : 0
  });
  // Always default to enabled (true) so user can set a reminder time
  // Only disable if user clicks "Do not remind me"
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const { updatePreferences } = onboarding;

  const handleNext = () => {
    const reminderTime = reminderEnabled ? { hour: selectedTime.hours, minute: selectedTime.minutes } : null;
    updatePreferences({ reminderTime });
    onNext();
  };

  const handleSkipReminder = () => {
    // Disable reminder and save null, then move to next screen
    updatePreferences({ reminderTime: null });
    onNext();
  };

  const incrementHours = () => {
    setSelectedTime(prev => ({
      ...prev,
      hours: (prev.hours + 1) % 24
    }));
  };

  const decrementHours = () => {
    setSelectedTime(prev => ({
      ...prev,
      hours: prev.hours === 0 ? 23 : prev.hours - 1
    }));
  };

  const incrementMinutes = () => {
    setSelectedTime(prev => ({
      ...prev,
      minutes: (prev.minutes + 1) % 60
    }));
  };

  const decrementMinutes = () => {
    setSelectedTime(prev => ({
      ...prev,
      minutes: prev.minutes === 0 ? 59 : prev.minutes - 1
    }));
  };

  const onHoursGestureEvent = (event) => {
    const { translationY, state } = event.nativeEvent;
    
    if (state === State.ACTIVE) {
      // Calculate how many steps to change based on swipe distance
      const steps = Math.floor(Math.abs(translationY) / 20); // 20px per step
      const direction = translationY < 0 ? 1 : -1;
      
      if (steps > 0) {
        setSelectedTime(prev => {
          let newHours = prev.hours + (direction * steps);
          // Wrap around for 24-hour format
          if (newHours < 0) newHours = 23;
          if (newHours > 23) newHours = 0;
          return { ...prev, hours: newHours };
        });
      }
    }
  };

  const onMinutesGestureEvent = (event) => {
    const { translationY, state } = event.nativeEvent;
    
    if (state === State.ACTIVE) {
      // Calculate how many steps to change based on swipe distance
      const steps = Math.floor(Math.abs(translationY) / 20); // 20px per step
      const direction = translationY < 0 ? 1 : -1;
      
      if (steps > 0) {
        setSelectedTime(prev => {
          let newMinutes = prev.minutes + (direction * steps);
          // Wrap around for 60-minute format
          if (newMinutes < 0) newMinutes = 59;
          if (newMinutes > 59) newMinutes = 0;
          return { ...prev, minutes: newMinutes };
        });
      }
    }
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
        <Text style={styles.heading}>Select a time</Text>
        
        <Text style={styles.description}>
          Select a time of day for you that you prefer to be reminded about this process.
        </Text>

        {/* Time Picker */}
        <View style={styles.timePickerContainer}>
          <View style={styles.timeDisplay}>
            {/* Hours */}
            <View style={styles.timeUnit}>
              <TouchableOpacity
                style={styles.arrowButton}
                onPress={incrementHours}
              >
                <Ionicons name="chevron-up" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
              
              <PanGestureHandler onGestureEvent={onHoursGestureEvent}>
                <View style={styles.timeNumber}>
                  <Text style={styles.timeText}>
                    {selectedTime.hours.toString().padStart(2, '0')}
                  </Text>
                </View>
              </PanGestureHandler>
              
              <TouchableOpacity
                style={styles.arrowButton}
                onPress={decrementHours}
              >
                <Ionicons name="chevron-down" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Separator */}
            <Text style={styles.timeSeparator}>:</Text>

            {/* Minutes */}
            <View style={styles.timeUnit}>
              <TouchableOpacity
                style={styles.arrowButton}
                onPress={incrementMinutes}
              >
                <Ionicons name="chevron-up" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
              
              <PanGestureHandler onGestureEvent={onMinutesGestureEvent}>
                <View style={styles.timeNumber}>
                  <Text style={styles.timeText}>
                    {selectedTime.minutes.toString().padStart(2, '0')}
                  </Text>
                </View>
              </PanGestureHandler>
              
              <TouchableOpacity
                style={styles.arrowButton}
                onPress={decrementMinutes}
              >
                <Ionicons name="chevron-down" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      {/* Bottom Buttons */}
      <View style={styles.bottomContainer}>
        <Button
          variant="secondary"
          title="Do not remind me"
          onPress={handleSkipReminder}
        />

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
  description: {
    fontSize: 16,
    color: colors.textSecondary,
    lineHeight: 24,
    marginBottom: 60,
  },
  timePickerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  timeDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeUnit: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowButton: {
    padding: 8,
    marginVertical: 4,
  },
  timeNumber: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  timeText: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  timeSeparator: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.textPrimary,
    marginHorizontal: 20,
  },
  bottomContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 12,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
}); 