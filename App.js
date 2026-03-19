import React, { useEffect } from 'react';
import { Alert } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './AuthContext';
import { OnboardingProvider, useOnboarding } from './OnboardingContext';
import { PhaseProvider } from './PhaseContext';
import { setLogoutCallback } from './utils/api';
import LoginScreen from './LoginScreen';
import DashboardScreen from './DashboardScreen';
import ResearcherDashboard from './ResearcherDashboard';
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

  // Debug logging
  useEffect(() => {
    console.log('[App] Render decision:', {
      isLoading,
      isAuthenticated,
      userType: user?.userType,
      userOnboardingComplete: user?.onboardingComplete,
      contextOnboardingComplete: onboardingComplete,
      userId: user?.id,
      userEmail: user?.email
    });
  }, [isLoading, isAuthenticated, user, onboardingComplete]);

  if (isLoading) {
    return null; // Or a loading screen
  }

  if (!isAuthenticated) {
    console.log('[App] Showing LoginScreen');
    return <LoginScreen />;
  }

  // Check if user is researcher or admin
  console.log('[App] Checking userType:', user?.userType, 'isResearcher:', user?.userType === 'RESEARCHER', 'isAdmin:', user?.userType === 'ADMIN');
  if (isAuthenticated && user && (user.userType === 'RESEARCHER' || user.userType === 'ADMIN')) {
    console.log('[App] Showing ResearcherDashboard for', user.userType);
    return <ResearcherDashboard />;
  }

  // Check if user has completed onboarding
  // Skip onboarding if user.onboardingComplete is true
  if (isAuthenticated && user && !user.onboardingComplete && !onboardingComplete) {
    console.log('[App] Showing OnboardingFlow');
    return <OnboardingFlow />;
  }

  console.log('[App] Showing DashboardScreen');
  return <DashboardScreen />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <AuthProvider>
          <OnboardingProvider>
            <PhaseProvider>
              <AppContent />
            </PhaseProvider>
          </OnboardingProvider>
        </AuthProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
