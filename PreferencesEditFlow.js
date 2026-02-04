import React, { useState, useEffect, createContext, useContext } from 'react';
import { Alert } from 'react-native';
import { useAuth } from './AuthContext';
import { updatePreferences as updatePreferencesAPI, fetchPreferences, fetchPhase } from './utils/api';
import { scheduleJournalReminders } from './utils/notificationService';
import OnboardingScreen2 from './OnboardingScreen2';
import OnboardingScreen2_5 from './OnboardingScreen2_5';
import OnboardingScreen3 from './OnboardingScreen3';

// Create a minimal onboarding context for editing
const PreferencesEditContext = createContext();

function PreferencesEditProvider({ children, initialPreferences }) {
  const [preferences, setPreferences] = useState(initialPreferences);
  const preferencesRef = React.useRef(preferences);

  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  const updatePreferences = (newPrefs) => {
    const updated = { ...preferences, ...newPrefs };
    setPreferences(updated);
    // Update ref immediately
    preferencesRef.current = updated;
    return updated;
  };

  const value = {
    preferences,
    updatePreferences,
    preferencesRef, // Expose the ref
    isPreferencesEdit: true, // Flag to identify this as preferences edit context
  };

  return (
    <PreferencesEditContext.Provider value={value}>
      {children}
    </PreferencesEditContext.Provider>
  );
}

// Hook to use the preferences edit context
export function usePreferencesEdit() {
  const context = useContext(PreferencesEditContext);
  if (!context) {
    // Fallback to a dummy context if not wrapped
    return {
      preferences: {},
      updatePreferences: () => {},
      preferencesRef: { current: {} },
      isPreferencesEdit: false,
    };
  }
  return context;
}

function PreferencesEditFlowContent({ onClose, preferencesRef }) {
  const { user, updateUser } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const { preferences, updatePreferences } = usePreferencesEdit();

  const handleNext = async (selectedFrequency) => {
    // Step 1: Frequency selection
    if (currentStep === 1) {
      const frequency = selectedFrequency || preferences.journalFrequency;
      if (frequency === 'custom') {
        setCurrentStep(2);
      } else {
        setCurrentStep(3);
      }
    }
    // Step 2: Custom weekday selection
    else if (currentStep === 2) {
      setCurrentStep(3);
    }
    // Step 3: Time selection - save and close
    else if (currentStep === 3) {
      await savePreferences();
    }
  };

  const handleBack = () => {
    if (currentStep === 2) {
      setCurrentStep(1);
    } else if (currentStep === 3) {
      if (preferences.journalFrequency === 'custom') {
        setCurrentStep(2);
      } else {
        setCurrentStep(1);
      }
    } else {
      onClose();
    }
  };

  const savePreferences = async () => {
    try {
      // Use the ref to get the latest preferences state
      const currentPreferences = preferencesRef.current;

      const preferencesPayload = {
        journalFrequency: currentPreferences.journalFrequency || 'daily',
      };

      if (currentPreferences.journalFrequency === 'custom' && currentPreferences.customFrequency) {
        preferencesPayload.customFrequency = currentPreferences.customFrequency;
      }

      // Add reminder time if set and valid
      if (currentPreferences.reminderTime &&
          typeof currentPreferences.reminderTime === 'object' &&
          currentPreferences.reminderTime.hour !== undefined &&
          currentPreferences.reminderTime.minute !== undefined) {
        preferencesPayload.reminderTime = currentPreferences.reminderTime;
      }

      await updatePreferencesAPI(preferencesPayload);
      console.log('[PreferencesEdit] Preferences updated');

      // Fetch fresh data from backend
      const [preferencesResponse, phaseResponse] = await Promise.all([
        fetchPreferences(),
        fetchPhase()
      ]);

      const prefs = preferencesResponse?.preferences || {};
      const userPhase = phaseResponse?.phase || 1;

      // Update user with fresh data
      updateUser({
        onboardingComplete: prefs.onboardingCompleted || false,
        phase: userPhase,
        preferences: prefs,
      });

      console.log('[PreferencesEdit] User data refreshed');

      // Reschedule notifications with updated preferences
      try {
        console.log('[PreferencesEdit] Rescheduling notifications with updated preferences');
        await scheduleJournalReminders(prefs);
        console.log('[PreferencesEdit] Notifications rescheduled successfully');
      } catch (notificationError) {
        console.error('[PreferencesEdit] Error rescheduling notifications:', notificationError);
        // Don't block the success message if notifications fail
      }

      Alert.alert('Success', 'Preferences updated successfully', [
        { text: 'OK', onPress: onClose }
      ]);
    } catch (error) {
      console.error('Error saving preferences:', error);
      let errorMessage = 'Failed to save preferences. Please try again.';
      if (error.status === 498 || error.status === 401) {
        errorMessage = 'Your session has expired. Please log in again.';
      } else if (error.message) {
        errorMessage = `Error: ${error.message}`;
      }
      Alert.alert('Error', errorMessage);
    }
  };

  if (currentStep === 1) {
    return (
      <OnboardingScreen2
        onNext={handleNext}
        onBack={handleBack}
      />
    );
  } else if (currentStep === 2) {
    return (
      <OnboardingScreen2_5
        onNext={handleNext}
        onBack={handleBack}
      />
    );
  } else if (currentStep === 3) {
    return (
      <OnboardingScreen3
        onNext={handleNext}
        onBack={handleBack}
      />
    );
  }

  return null;
}

export default function PreferencesEditFlow({ onClose }) {
  const { user } = useAuth();

  const initialPreferences = {
    journalFrequency: user?.preferences?.journalFrequency || 'daily',
    customFrequency: user?.preferences?.customFrequency || null,
    reminderTime: user?.preferences?.reminderTime || null,
  };

  // We need to pass the ref from the provider to the content
  // Let's restructure this
  return (
    <PreferencesEditProvider initialPreferences={initialPreferences}>
      <PreferencesEditFlowContentWrapper onClose={onClose} />
    </PreferencesEditProvider>
  );
}

function PreferencesEditFlowContentWrapper({ onClose }) {
  const { preferencesRef } = usePreferencesEdit();
  return <PreferencesEditFlowContent onClose={onClose} preferencesRef={preferencesRef} />;
}
