import React, { useState, useEffect } from 'react';
import { Alert } from 'react-native';
import { useOnboarding } from './OnboardingContext';
import { fetchActiveScale } from './utils/api';
import OnboardingScreen1 from './OnboardingScreen1';
import OnboardingScreen2 from './OnboardingScreen2';
import OnboardingScreen2_5 from './OnboardingScreen2_5';
import OnboardingScreen3 from './OnboardingScreen3';
import OnboardingScreen4 from './OnboardingScreen4';

export default function OnboardingFlow() {
  const { currentStep, nextStep, previousStep, completeOnboarding, preferences, setCurrentStep: setOnboardingStep } = useOnboarding();
  const [showScaleScreen, setShowScaleScreen] = useState(false);
  const [checkingScale, setCheckingScale] = useState(false);

  const handleNext = async (selectedFrequency) => {
    // If on screen 2, check where to go next
    if (currentStep === 2) {
      // Use the passed frequency or fall back to preferences
      const frequency = selectedFrequency || preferences.journalFrequency;
      if (frequency === 'custom') {
        // Navigate to screen 2.5 for custom weekday selection
        setOnboardingStep(2.5);
      } else {
        // Skip 2.5 and go directly to screen 3
        setOnboardingStep(3);
      }
    }
    // If on screen 2.5, go to screen 3
    else if (currentStep === 2.5) {
      setOnboardingStep(3);
    }
    // If on screen 3, check if we need to show screen 4
    else if (currentStep === 3) {
      setCheckingScale(true);
      try {
        const activeScale = await fetchActiveScale();

        // If no active scale or empty response, show screen 4
        if (!activeScale || Object.keys(activeScale).length === 0) {
          setShowScaleScreen(true);
          nextStep();
        } else {
          // Skip screen 4, go directly to completion
          try {
            await completeOnboarding();
          } catch (error) {
            console.error('Error completing onboarding:', error);
            let errorMessage = 'Failed to save preferences. Please try again.';
            if (error.status === 498 || error.status === 401) {
              errorMessage = 'Your session has expired. Please log in again.';
            } else if (error.message) {
              errorMessage = `Error: ${error.message}`;
            }
            Alert.alert('Error', errorMessage);
          }
        }
      } catch (error) {
        console.error('Error checking active scale:', error);
        // If error, show scale screen to be safe
        setShowScaleScreen(true);
        nextStep();
      } finally {
        setCheckingScale(false);
      }
    }
    // If on screen 4, complete onboarding
    else if (currentStep === 4) {
      try {
        await completeOnboarding();
      } catch (error) {
        console.error('Error completing onboarding:', error);
        let errorMessage = 'Failed to save preferences. Please try again.';
        if (error.status === 498 || error.status === 401) {
          errorMessage = 'Your session has expired. Please log in again.';
        } else if (error.message) {
          errorMessage = `Error: ${error.message}`;
        }
        Alert.alert('Error', errorMessage);
      }
    }
    // Default: just move to next step
    else {
      nextStep();
    }
  };

  const handleBack = () => {
    if (currentStep === 2.5) {
      // Go back to screen 2 from 2.5
      setOnboardingStep(2);
    } else if (currentStep === 3) {
      // Go back to screen 2.5 if we came from there, otherwise screen 2
      if (preferences.journalFrequency === 'custom') {
        setOnboardingStep(2.5);
      } else {
        setOnboardingStep(2);
      }
    } else if (currentStep === 4) {
      // Go back to screen 3
      setOnboardingStep(3);
    } else {
      previousStep();
    }
  };

  // Render the correct screen based on currentStep
  if (currentStep === 1) {
    return <OnboardingScreen1 onNext={handleNext} />;
  } else if (currentStep === 2) {
    return <OnboardingScreen2 onNext={handleNext} onBack={handleBack} />;
  } else if (currentStep === 2.5) {
    return <OnboardingScreen2_5 onNext={handleNext} onBack={handleBack} />;
  } else if (currentStep === 3) {
    return <OnboardingScreen3 onNext={handleNext} onBack={handleBack} />;
  } else if (currentStep === 4) {
    return <OnboardingScreen4 onNext={handleNext} onBack={handleBack} />;
  } else {
    return <OnboardingScreen1 onNext={handleNext} />;
  }
} 