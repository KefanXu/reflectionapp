import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { updatePreferences as updatePreferencesAPI } from './utils/api';

const OnboardingContext = createContext();

export const useOnboarding = () => {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
};

export const OnboardingProvider = ({ children }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [preferences, setPreferences] = useState({});
  const [localOnboardingComplete, setLocalOnboardingComplete] = useState(false);
  const { user, updateUser } = useAuth();
  const preferencesRef = React.useRef(preferences);

  // Keep ref in sync with preferences
  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  // Function to manually set the current step
  const setStep = (step) => {
    setCurrentStep(step);
  };

  // Sync with user's onboarding status
  useEffect(() => {
    if (user?.onboardingComplete) {
      setLocalOnboardingComplete(true);
    }
  }, [user?.onboardingComplete]);

  const nextStep = () => {
    setCurrentStep(currentStep + 1);
  };

  const previousStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const completeOnboarding = async () => {
    try {
      // Use the ref to get the latest preferences
      const currentPreferences = preferencesRef.current;

      // Build the preferences payload
      const preferencesPayload = {
        journalFrequency: currentPreferences.journalFrequency || 'daily',
        onboardingCompleted: true,
      };

      // Add custom frequency if applicable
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

      // Make the API call to update preferences
      await updatePreferencesAPI(preferencesPayload);

      // Update the user's onboardingComplete property
      updateUser({
        onboardingComplete: true,
        preferences: currentPreferences
      });

      // Also update local state immediately
      setLocalOnboardingComplete(true);
    } catch (error) {
      console.error('Error completing onboarding:', error);
      throw error; // Re-throw to let caller handle it
    }
  };

  const updatePreferences = (newPrefs, callback) => {
    const updatedPreferences = { ...preferences, ...newPrefs };
    setPreferences(updatedPreferences);

    // Also update the user profile with preferences
    updateUser({ preferences: updatedPreferences });

    // Call callback with updated preferences if provided
    if (callback) {
      callback(updatedPreferences);
    }

    // Return the updated preferences for immediate use
    return updatedPreferences;
  };

  const value = {
    currentStep,
    setCurrentStep: setStep,
    onboardingComplete: localOnboardingComplete || user?.onboardingComplete || false,
    preferences,
    nextStep,
    previousStep,
    completeOnboarding,
    updatePreferences,
  };

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}; 