import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  validateToken,
  fetchPreferences,
  fetchPhase,
  authenticateUser,
  persistLoginCredentials,
  clearStoredCredentials,
  clearStoredSession,
  reauthenticateStoredSession,
} from './utils/api';

const AuthContext = createContext();
const AUTH_TOKEN_KEY = 'jwt_token';
const USER_DATA_KEY = 'user_data';
const PHASE_STORAGE_KEY = 'isPhase2Enabled';

const parseStoredUser = async () => {
  try {
    const storedUserData = await AsyncStorage.getItem(USER_DATA_KEY);
    return storedUserData ? JSON.parse(storedUserData) : null;
  } catch (error) {
    console.warn('[AuthContext] Could not parse stored user data');
    return null;
  }
};

const resolveUserType = (userData, fallback = 'USER') => (
  userData?.userType || userData?.user_type || userData?.type || fallback
);

const buildUserData = ({
  authUser = null,
  storedUser = null,
  fallbackEmail = '',
  preferences,
  phase,
}) => {
  const resolvedPreferences = preferences ?? storedUser?.preferences ?? {};
  const resolvedPhase = phase ?? storedUser?.phase ?? 1;

  return {
    id: authUser?.id ?? storedUser?.id,
    name: authUser?.name ?? storedUser?.name,
    email: authUser?.email ?? storedUser?.email ?? fallbackEmail,
    userType: resolveUserType(authUser, storedUser?.userType || 'USER'),
    onboardingComplete: resolvedPreferences.onboardingCompleted ?? storedUser?.onboardingComplete ?? false,
    phase: resolvedPhase,
    preferences: resolvedPreferences,
  };
};

const persistResolvedUser = async (userData) => {
  await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(userData));
  await AsyncStorage.setItem(PHASE_STORAGE_KEY, JSON.stringify(userData.phase === 2));
};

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
      let token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
      let storedUser = await parseStoredUser();

      if (!token) {
        try {
          console.log('[AuthContext] No stored token found, attempting silent sign-in');
          const restoredSession = await reauthenticateStoredSession();
          token = restoredSession?.token || null;
          storedUser = await parseStoredUser();
        } catch (error) {
          console.log('[AuthContext] No stored session could be restored');
        }
      }

      if (!token) {
        console.log('[AuthContext] No stored token found');
        setIsLoading(false);
        return;
      }

      if (storedUser) {
        console.log('[AuthContext] Restoring cached user while refreshing session');
        setUser(storedUser);
        setIsAuthenticated(true);
      }

      console.log('[AuthContext] Found stored token, fetching user data...');

      try {
        let authUser = storedUser;
        if (!authUser) {
          authUser = await validateToken();
        }

        const [preferencesResponse, phaseResponse] = await Promise.all([
          fetchPreferences(),
          fetchPhase()
        ]);

        const prefs = preferencesResponse?.preferences || {};
        const userPhase = phaseResponse?.phase || 1;
        const userData = buildUserData({
          authUser,
          storedUser,
          fallbackEmail: storedUser?.email,
          preferences: prefs,
          phase: userPhase,
        });

        console.log('[AuthContext] User data loaded:', userData);

        await persistResolvedUser(userData);
        setUser(userData);
        setIsAuthenticated(true);
      } catch (error) {
        console.warn('[AuthContext] Failed to fetch user data:', error);

        if (error.isUnauthorized || error.status === 401 || error.status === 498) {
          await clearStoredSession();
          await clearStoredCredentials();
          setUser(null);
          setIsAuthenticated(false);
          return;
        }

        if (storedUser) {
          console.log('[AuthContext] Keeping cached user session after refresh failure');
          setUser(storedUser);
          setIsAuthenticated(true);
          return;
        }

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
      const { token, userData } = await authenticateUser(email, password);
      await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
      await persistLoginCredentials(email, password);

      console.log('[AuthContext] Token stored successfully:', {
        preview: token.substring(0, 20) + '...',
        length: token.length
      });

      let resolvedAuthUser = userData;
      if (!resolvedAuthUser || !resolvedAuthUser.id) {
        try {
          resolvedAuthUser = await validateToken();
        } catch (error) {
          console.warn('[AuthContext] Failed to validate token after login:', error);
        }
      }

      console.log('[AuthContext] Fetching user preferences and phase...');

      let finalUserData;
      try {
        const [preferencesResponse, phaseResponse] = await Promise.all([
          fetchPreferences(),
          fetchPhase()
        ]);

        const prefs = preferencesResponse?.preferences || {};
        const userPhase = phaseResponse?.phase || 1;

        console.log('[AuthContext] Preferences:', prefs);
        console.log('[AuthContext] Phase:', userPhase);

        finalUserData = buildUserData({
          authUser: resolvedAuthUser,
          fallbackEmail: email,
          preferences: prefs,
          phase: userPhase,
        });
      } catch (error) {
        console.warn('[AuthContext] Failed to refresh profile after login:', error);

        if (error.isUnauthorized || error.status === 401 || error.status === 498) {
          await clearStoredSession();
          await clearStoredCredentials();
          return {
            success: false,
            error: 'Your session could not be restored. Please try signing in again.'
          };
        }

        finalUserData = buildUserData({
          authUser: resolvedAuthUser,
          fallbackEmail: email,
        });
      }

      console.log('[AuthContext] Final user data:', finalUserData);
      console.log('[AuthContext] User type set to:', finalUserData.userType);

      await persistResolvedUser(finalUserData);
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

  const logout = async ({ clearCredentials = true } = {}) => {
    try {
      await clearStoredSession();
      if (clearCredentials) {
        await clearStoredCredentials();
      }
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
      await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(updatedUser));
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