import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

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
  const [userPreferences, setUserPreferences] = useState({});
  const [localOnboardingComplete, setLocalOnboardingComplete] = useState(false);
  const { user, updateUser } = useAuth();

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

  const completeOnboarding = () => {
    // Update the user's onboardingComplete property and save preferences
    updateUser({ 
      onboardingComplete: true,
      preferences: userPreferences // Save preferences to user profile
    });
    // Also update local state immediately
    setLocalOnboardingComplete(true);
    // In a real app, you would also save this to your backend/database
  };

  const updatePreferences = (preferences) => {
    const newPreferences = { ...userPreferences, ...preferences };
    setUserPreferences(newPreferences);
    
    // Also update the user profile with preferences
    updateUser({ preferences: newPreferences });
  };

  const value = {
    currentStep,
    onboardingComplete: localOnboardingComplete || user?.onboardingComplete || false,
    userPreferences,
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