import React from 'react';
import { useOnboarding } from './OnboardingContext';
import OnboardingScreen1 from './OnboardingScreen1';
import OnboardingScreen2 from './OnboardingScreen2';
import OnboardingScreen3 from './OnboardingScreen3';
import OnboardingScreen4 from './OnboardingScreen4';

export default function OnboardingFlow() {
  const { currentStep, nextStep, previousStep, completeOnboarding } = useOnboarding();

  const handleNext = () => {
    if (currentStep < 4) {
      nextStep();
    } else {
      completeOnboarding();
    }
  };

  const handleBack = () => {
    previousStep();
  };

  switch (currentStep) {
    case 1:
      return <OnboardingScreen1 onNext={handleNext} />;
    case 2:
      return <OnboardingScreen2 onNext={handleNext} onBack={handleBack} />;
    case 3:
      return <OnboardingScreen3 onNext={handleNext} onBack={handleBack} />;
    case 4:
      return <OnboardingScreen4 onNext={handleNext} onBack={handleBack} />;
    default:
      return <OnboardingScreen1 onNext={handleNext} />;
  }
} 