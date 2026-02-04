import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { updatePhase as updatePhaseAPI, fetchPhase as fetchPhaseAPI } from './utils/api';

const PhaseContext = createContext();

export function PhaseProvider({ children }) {
  const [isPhase2Enabled, setIsPhase2Enabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Load phase preference from storage on mount
  useEffect(() => {
    loadPhasePreference();
  }, []);

  const loadPhasePreference = async () => {
    try {
      const value = await AsyncStorage.getItem('isPhase2Enabled');
      if (value !== null) {
        setIsPhase2Enabled(JSON.parse(value));
      }
    } catch (error) {
      console.error('Error loading phase preference:', error);
    } finally {
      setIsLoading(false);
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
