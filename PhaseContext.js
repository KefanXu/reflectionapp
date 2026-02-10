import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { updatePhase as updatePhaseAPI, fetchPhase as fetchPhaseAPI } from './utils/api';

const PhaseContext = createContext();

export function PhaseProvider({ children }) {
  const [isPhase2Enabled, setIsPhase2Enabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [lastKnownValue, setLastKnownValue] = useState(null);

  // Load phase preference from storage on mount and set up listener
  useEffect(() => {
    loadPhasePreference();

    // Set up interval to check for changes (workaround for AsyncStorage not having listeners)
    // Only update state if value actually changed
    const interval = setInterval(() => {
      loadPhasePreference(true); // Pass silent flag to skip logging
    }, 2000); // Check every 2 seconds instead of 1

    return () => clearInterval(interval);
  }, []);

  const loadPhasePreference = async (silent = false) => {
    try {
      const value = await AsyncStorage.getItem('isPhase2Enabled');

      // Only log and update if value has changed
      if (value !== lastKnownValue) {
        if (!silent) {
          console.log('[PhaseContext] Phase value changed:', value);
        }
        setLastKnownValue(value);

        if (value !== null) {
          const phase2Enabled = JSON.parse(value);
          setIsPhase2Enabled(phase2Enabled);
        }
      }
    } catch (error) {
      console.error('Error loading phase preference:', error);
    } finally {
      if (isLoading) {
        setIsLoading(false);
      }
    }
  };

  const setPhase2Enabled = async (enabled) => {
    try {
      const phase = enabled ? 2 : 1;
      console.log('[PhaseContext] Updating phase to:', phase);

      // Update backend
      await updatePhaseAPI(phase);

      // Fetch fresh phase to confirm
      const phaseResponse = await fetchPhaseAPI();
      const confirmedPhase = phaseResponse?.phase || phase;
      const isPhase2 = confirmedPhase === 2;

      // Update local state
      await AsyncStorage.setItem('isPhase2Enabled', JSON.stringify(isPhase2));
      setIsPhase2Enabled(isPhase2);

      console.log('[PhaseContext] Phase updated to:', confirmedPhase);
    } catch (error) {
      console.error('[PhaseContext] Error updating phase:', error);
      throw error;
    }
  };

  return (
    <PhaseContext.Provider
      value={{
        isPhase2Enabled,
        setPhase2Enabled,
        isLoading,
      }}
    >
      {children}
    </PhaseContext.Provider>
  );
}

export function usePhase() {
  const context = useContext(PhaseContext);
  if (!context) {
    throw new Error('usePhase must be used within a PhaseProvider');
  }
  return context;
}
