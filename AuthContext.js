import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, validateToken, fetchPreferences, fetchPhase } from './utils/api';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check for stored token on app load
  useEffect(() => {
    checkStoredToken();
  }, []);

  const checkStoredToken = async () => {
    try {
      const token = await AsyncStorage.getItem('jwt_token');

      if (!token) {
        console.log('[AuthContext] No stored token found');
        setIsLoading(false);
        return;
      }

      console.log('[AuthContext] Found stored token, fetching user data...');

      try {
        // Fetch fresh preferences and phase
        const [preferencesResponse, phaseResponse] = await Promise.all([
          fetchPreferences(),
          fetchPhase()
        ]);

        const prefs = preferencesResponse?.preferences || {};
        const userPhase = phaseResponse?.phase || 1;

        // Get basic user info from stored data or validate token
        let storedUser = null;
        try {
          const storedUserData = await AsyncStorage.getItem('user_data');
          storedUser = storedUserData ? JSON.parse(storedUserData) : null;
        } catch (e) {
          console.warn('[AuthContext] Could not parse stored user data');
        }

        // Build user data
        const userData = {
          id: storedUser?.id,
          name: storedUser?.name,
          email: storedUser?.email,
          onboardingComplete: prefs.onboardingCompleted || false,
          phase: userPhase,
          preferences: prefs,
        };

        console.log('[AuthContext] User data loaded:', userData);

        // Save updated data
        await AsyncStorage.setItem('user_data', JSON.stringify(userData));
        await AsyncStorage.setItem('isPhase2Enabled', JSON.stringify(userPhase === 2));

        setUser(userData);
        setIsAuthenticated(true);
      } catch (error) {
        console.warn('[AuthContext] Failed to fetch user data:', error);
        // Token is invalid or expired
        await AsyncStorage.removeItem('jwt_token');
        await AsyncStorage.removeItem('user_data');
        setUser(null);
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.error('[AuthContext] Error checking stored token:', error);
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email, password) => {
    try {
      // Create timeout promise (10 seconds)
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Request timeout')), 10000);
      });

      // Create fetch promise
      const fetchPromise = fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user: email,
          password: password,
        }),
      });

      // Race between fetch and timeout
      const response = await Promise.race([fetchPromise, timeoutPromise]);

      // Get response as text first
      const responseText = await response.text();
      console.log('Response status:', response.status);
      console.log('Response text:', responseText);

      if (!response.ok) {
        // Try to parse error as JSON
        try {
          const errorData = JSON.parse(responseText);
          return {
            success: false,
            error: errorData.message || errorData.error || 'Login failed'
          };
        } catch {
          return {
            success: false,
            error: responseText || 'Login failed'
          };
        }
      }

      // For successful response, check if it's JSON or plain token
      let token;
      let data;
      let userData;

      try {
        const parsedResponse = JSON.parse(responseText);
        token = parsedResponse.token;
        // Check if user data is nested in a 'user' property
        userData = parsedResponse.user || parsedResponse;
        data = parsedResponse;
      } catch (parseError) {
        // Response is plain text token
        token = responseText.trim();
        data = null;
        userData = null;
      }

      // Store JWT token - ensure it's trimmed
      if (token) {
        const trimmedToken = token.trim();
        await AsyncStorage.setItem('jwt_token', trimmedToken);
        console.log('[AuthContext] Token stored successfully:', {
          preview: trimmedToken.substring(0, 20) + '...',
          length: trimmedToken.length
        });
      } else {
        console.warn('[AuthContext] No token received from login response');
        return {
          success: false,
          error: 'No authentication token received from server'
        };
      }

      // Fetch preferences and phase from backend
      console.log('[AuthContext] Fetching user preferences and phase...');

      const [preferencesResponse, phaseResponse] = await Promise.all([
        fetchPreferences(),
        fetchPhase()
      ]);

      // Unwrap the responses - backend returns { preferences: {...} } and { phase: 1 }
      const prefs = preferencesResponse?.preferences || {};
      const userPhase = phaseResponse?.phase || 1;

      console.log('[AuthContext] Preferences:', prefs);
      console.log('[AuthContext] Phase:', userPhase);

      // Build final user data
      const finalUserData = {
        id: userData?.id,
        name: userData?.name,
        email: userData?.email || email,
        onboardingComplete: prefs.onboardingCompleted || false,
        phase: userPhase,
        preferences: prefs,
      };

      console.log('[AuthContext] Final user data:', finalUserData);

      // Save to storage
      await AsyncStorage.setItem('user_data', JSON.stringify(finalUserData));
      await AsyncStorage.setItem('isPhase2Enabled', JSON.stringify(userPhase === 2));

      setUser(finalUserData);
      setIsAuthenticated(true);
      return { success: true };

    } catch (error) {
      console.error('Login error:', error);

      // Handle timeout specifically
      if (error.message === 'Request timeout') {
        return {
          success: false,
          error: 'Server is not responding. Please check your connection and try again.'
        };
      }

      return {
        success: false,
        error: error.message || 'An unexpected error occurred. Please try again.'
      };
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem('jwt_token');
      await AsyncStorage.removeItem('user_data');
      setUser(null);
      setIsAuthenticated(false);
    } catch (error) {
      console.error('Error during logout:', error);
    }
  };

  const updateUser = async (updates) => {
    const updatedUser = { ...user, ...updates };
    console.log('[AuthContext] Updating user:', {
      current: user,
      updates,
      result: updatedUser
    });
    setUser(updatedUser);
    try {
      await AsyncStorage.setItem('user_data', JSON.stringify(updatedUser));
      console.log('[AuthContext] User data saved to storage');
    } catch (error) {
      console.error('[AuthContext] Error updating user data:', error);
    }
  };

  const value = {
    isAuthenticated,
    user,
    login,
    logout,
    updateUser,
    isLoading,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}; 