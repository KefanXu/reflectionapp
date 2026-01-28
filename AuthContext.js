import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from './utils/api';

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
      const userData = await AsyncStorage.getItem('user_data');

      if (token && userData) {
        setUser(JSON.parse(userData));
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.error('Error checking stored token:', error);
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

      try {
        data = JSON.parse(responseText);
        token = data.token;
      } catch (parseError) {
        // Response is plain text token
        token = responseText.trim();
      }

      // Store JWT token - ensure it's trimmed
      if (token) {
        const trimmedToken = token.trim();
        await AsyncStorage.setItem('jwt_token', trimmedToken);
        console.log('Token stored successfully:', {
          preview: trimmedToken.substring(0, 20) + '...',
          length: trimmedToken.length
        });
      } else {
        console.warn('No token received from login response');
        return {
          success: false,
          error: 'No authentication token received from server'
        };
      }

      // Store user data
      const userData = {
        id: data?.id || data?.userId || null,
        name: data?.name || null,
        email: data?.email || email,
        onboardingComplete: data?.onboardingCompleted || data?.onboardingComplete || false,
      };

      await AsyncStorage.setItem('user_data', JSON.stringify(userData));
      console.log('User data stored:', userData);

      setUser(userData);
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
    setUser(updatedUser);
    try {
      await AsyncStorage.setItem('user_data', JSON.stringify(updatedUser));
    } catch (error) {
      console.error('Error updating user data:', error);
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