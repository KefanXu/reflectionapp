import React, { useEffect } from 'react';
import { Alert } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider, useAuth } from './AuthContext';
import { OnboardingProvider, useOnboarding } from './OnboardingContext';
import { PhaseProvider } from './PhaseContext';
import { setLogoutCallback } from './utils/api';
import LoginScreen from './LoginScreen';
import DashboardScreen from './DashboardScreen';
import OnboardingFlow from './OnboardingFlow';

function AppContent() {
  const { isAuthenticated, user, isLoading, logout } = useAuth();
  const { onboardingComplete } = useOnboarding();

  // Set up automatic logout callback
  useEffect(() => {
    setLogoutCallback(() => {
      console.log('Auto-logout triggered due to invalid/expired token');

      // Show alert to user
      Alert.alert(
        'Session Expired',
        'Your session has expired. Please log in again.',
        [
          {
            text: 'OK',
            onPress: () => logout()
          }
        ],
        { cancelable: false }
      );
    });
  }, [logout]);

  if (isLoading) {
    return null; // Or a loading screen
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  // Check if user has completed onboarding
  // Skip onboarding if user.onboardingComplete is true
  if (isAuthenticated && user && !user.onboardingComplete && !onboardingComplete) {
    return <OnboardingFlow />;
  }

  return <DashboardScreen />;
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <OnboardingProvider>
          <PhaseProvider>
            <AppContent />
          </PhaseProvider>
        </OnboardingProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
