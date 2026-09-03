import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import apiCache, { CACHE_CONFIG, invalidateJournals, invalidateScales, invalidateScaleReviews } from './apiCache';

// Base API URL - update this to match your backend
// export const API_BASE_URL = 'http://192.168.2.15:8000/api';
// export const API_BASE_URL = 'http://192.168.0.142:8000/api';
// export const API_BASE_URL = 'http://192.168.29.194:8000/api';
export const API_BASE_URL = 'https://app.moodloopapi.com/api';

const AUTH_TOKEN_KEY = 'jwt_token';
const USER_DATA_KEY = 'user_data';
const PHASE_STORAGE_KEY = 'isPhase2Enabled';
const LOGIN_CREDENTIALS_KEY = 'saved_login_credentials';
const LOGIN_TIMEOUT_MS = 10000;

// Logout callback - will be set by the app
let logoutCallback = null;
let isLoggingOut = false;
let reauthPromise = null;

const parseStoredJson = (value, fallback = null) => {
  if (!value) {
    return fallback;
  }

  try {
    return JSON.parse(value);
  } catch (error) {
    console.warn('[API] Failed to parse stored JSON value');
    return fallback;
  }
};

const parseResponseData = async (response) => {
  const responseText = await response.text();
  console.log('Response text length:', responseText.length);
  console.log('Response text preview:', responseText.substring(0, 200));

  try {
    const data = JSON.parse(responseText);
    console.log('Parsed response data:', typeof data, data);
    return data;
  } catch (error) {
    console.log('Failed to parse JSON:', error.message);
    return responseText;
  }
};

const getErrorMessage = (data) => (
  typeof data === 'string' ? data : (data?.message || data?.error || '')
);

const resolveUserType = (userData, fallback = 'USER') => (
  userData?.userType || userData?.user_type || userData?.type || fallback
);

const isTokenExpiredResponse = (status, data) => {
  if (status === 498) {
    return true;
  }

  if (status !== 401) {
    return false;
  }

  const errorMessage = getErrorMessage(data).toLowerCase();
  return errorMessage.includes('token') ||
    errorMessage.includes('expired') ||
    errorMessage.includes('invalid token');
};

const buildUnauthorizedError = (status, data) => ({
  status,
  message: status === 498 ? 'Invalid user token. Please login again.' : 'Session expired. Please login again.',
  isUnauthorized: true,
  data,
});

const triggerLogout = () => {
  if (logoutCallback && !isLoggingOut) {
    isLoggingOut = true;
    setTimeout(() => {
      logoutCallback();
      setTimeout(() => {
        isLoggingOut = false;
      }, 1000);
    }, 100);
  }
};

export const clearStoredSession = async () => {
  await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, USER_DATA_KEY, PHASE_STORAGE_KEY]);
  apiCache.clear();
};

export const persistLoginCredentials = async (user, password) => {
  if (!user || !password) {
    return;
  }

  try {
    await SecureStore.setItemAsync(
      LOGIN_CREDENTIALS_KEY,
      JSON.stringify({ user, password }),
      {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
      }
    );
  } catch (error) {
    console.warn('[Auth] Failed to save login credentials:', error);
  }
};

export const clearStoredCredentials = async () => {
  try {
    await SecureStore.deleteItemAsync(LOGIN_CREDENTIALS_KEY);
  } catch (error) {
    console.warn('[Auth] Failed to clear saved credentials:', error);
  }
};

const getStoredCredentials = async () => {
  try {
    const storedCredentials = await SecureStore.getItemAsync(LOGIN_CREDENTIALS_KEY);
    return parseStoredJson(storedCredentials, null);
  } catch (error) {
    console.warn('[Auth] Failed to read saved credentials:', error);
    return null;
  }
};

const updateStoredUserFromAuthResponse = async (userData, fallbackEmail) => {
  if (!userData && !fallbackEmail) {
    return;
  }

  try {
    const storedUserData = await AsyncStorage.getItem(USER_DATA_KEY);
    const storedUser = parseStoredJson(storedUserData, {}) || {};

    const mergedUser = {
      ...storedUser,
      ...(userData?.id ? { id: userData.id } : {}),
      ...(userData?.name ? { name: userData.name } : {}),
      ...(userData?.email || fallbackEmail ? { email: userData?.email || storedUser.email || fallbackEmail } : {}),
      userType: resolveUserType(userData, storedUser.userType || 'USER'),
    };

    await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(mergedUser));
  } catch (error) {
    console.warn('[Auth] Failed to update stored user data:', error);
  }
};

const storeAuthToken = async (token) => {
  const trimmedToken = token?.trim();

  if (!trimmedToken) {
    throw new Error('No authentication token received from server');
  }

  await AsyncStorage.setItem(AUTH_TOKEN_KEY, trimmedToken);
  return trimmedToken;
};

export const authenticateUser = async (user, password) => {
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Request timeout')), LOGIN_TIMEOUT_MS);
  });

  const fetchPromise = fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      user,
      password,
    }),
  });

  const response = await Promise.race([fetchPromise, timeoutPromise]);
  const responseText = await response.text();
  console.log('[Auth] Login response status:', response.status);
  console.log('[Auth] Login response text:', responseText);

  if (!response.ok) {
    const errorData = parseStoredJson(responseText, null);
    throw {
      status: response.status,
      message: errorData?.message || errorData?.error || responseText || 'Login failed',
    };
  }

  let token;
  let userData = null;

  try {
    const parsedResponse = JSON.parse(responseText);
    console.log('[Auth] Full login response:', parsedResponse);
    token = parsedResponse.token;
    userData = parsedResponse.user || parsedResponse;
  } catch (error) {
    token = responseText.trim();
  }

  return {
    token: token?.trim(),
    userData,
  };
};

export const reauthenticateStoredSession = async () => {
  if (reauthPromise) {
    return reauthPromise;
  }

  reauthPromise = (async () => {
    const credentials = await getStoredCredentials();

    if (!credentials?.user || !credentials?.password) {
      throw new Error('No saved login credentials available');
    }

    const { token, userData } = await authenticateUser(credentials.user, credentials.password);
    const trimmedToken = await storeAuthToken(token);
    await updateStoredUserFromAuthResponse(userData, credentials.user);

    return {
      token: trimmedToken,
      userData,
    };
  })();

  try {
    return await reauthPromise;
  } finally {
    reauthPromise = null;
  }
};

const getActiveToken = async (skipReauth = false) => {
  let token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);

  if (!token && !skipReauth) {
    try {
      console.log('[Auth] No token stored, attempting silent sign-in');
      const result = await reauthenticateStoredSession();
      token = result?.token || await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    } catch (error) {
      console.warn('[Auth] Silent sign-in unavailable:', error.message || error);
    }
  }

  return token;
};

const handleUnauthorizedResponse = async (status, data, retryRequest, canRetry) => {
  if (canRetry) {
    try {
      console.warn('[Auth] Token rejected, attempting silent sign-in');
      await reauthenticateStoredSession();
      return await retryRequest();
    } catch (error) {
      console.warn('[Auth] Silent sign-in failed:', error.message || error);
    }
  }

  await clearStoredSession();
  await clearStoredCredentials();
  triggerLogout();
  throw buildUnauthorizedError(status, data);
};

/**
 * Set the logout callback to be called when token expires
 * @param {function} callback - Function to call when user needs to be logged out
 */
export const setLogoutCallback = (callback) => {
  logoutCallback = callback;
};

/**
 * Reset the logout state (used for testing or after logout completes)
 */
export const resetLogoutState = () => {
  isLoggingOut = false;
};

/**
 * Makes an authenticated API request
 * @param {string} endpoint - The API endpoint (e.g., '/journal/month/2024/1')
 * @param {object} options - Fetch options (method, body, etc.)
 * @param {object} cacheOptions - Cache configuration { useCache, maxAge, forceRefresh }
 * @returns {Promise<object>} - The API response
 */
export const apiRequest = async (endpoint, options = {}, cacheOptions = {}) => {
  const { useCache = false, maxAge = 60000, forceRefresh = false } = cacheOptions;
  const { _skipReauth = false, ...fetchOptions } = options;
  const method = fetchOptions.method || 'GET';

  // Only use cache for GET requests
  if (useCache && method === 'GET' && !forceRefresh) {
    const cacheKey = apiCache.generateKey(endpoint);
    const cached = apiCache.get(cacheKey, maxAge);

    if (cached) {
      console.log('[API] Returning cached data for:', endpoint);
      return cached;
    }
  }

  try {
    const token = await getActiveToken(_skipReauth);

    console.log('API Request:', {
      endpoint: `${API_BASE_URL}${endpoint}`,
      method,
      hasToken: !!token,
      tokenPreview: token ? `${token.substring(0, 20)}...` : 'none',
      tokenLength: token ? token.length : 0
    });

    const headers = {
      'Content-Type': 'application/json',
      ...fetchOptions.headers,
    };

    if (token) {
      headers['auth-token'] = token.trim();
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...fetchOptions,
      headers,
    });

    console.log('API Response:', {
      endpoint,
      status: response.status,
      statusText: response.statusText,
      ok: response.ok
    });

    const data = await parseResponseData(response);

    if (isTokenExpiredResponse(response.status, data)) {
      return await handleUnauthorizedResponse(
        response.status,
        data,
        () => apiRequest(endpoint, { ...fetchOptions, _skipReauth: true }, cacheOptions),
        !_skipReauth
      );
    }

    if (response.status === 401) {
      const errorMessage = getErrorMessage(data);
      console.warn('Permission denied:', errorMessage);
      throw {
        status: response.status,
        message: errorMessage || 'You do not have permission to perform this action.',
        isPermissionDenied: true,
        data,
      };
    }

    if (response.status === 429) {
      console.warn('Rate limit exceeded:', data);
      throw {
        status: response.status,
        message: getErrorMessage(data) || 'Too many requests. Please wait and try again.',
        isRateLimited: true,
        data,
      };
    }

    if (!response.ok) {
      console.error('API Request Failed:', {
        endpoint: `${API_BASE_URL}${endpoint}`,
        status: response.status,
        statusText: response.statusText,
        data: data
      });
      throw {
        status: response.status,
        message: getErrorMessage(data) || `Request failed (${response.status})`,
        data,
      };
    }

    if (useCache && method === 'GET') {
      const cacheKey = apiCache.generateKey(endpoint);
      apiCache.set(cacheKey, data);
    }

    return data;
  } catch (error) {
    console.error('API Request Error:', {
      endpoint: endpoint,
      error: error,
      errorMessage: error.message,
      errorStatus: error.status
    });
    throw error;
  }
};

/**
 * Fetches journal records for a specific month
 * @param {number} year - The year (e.g., 2024)
 * @param {number} month - The month (1-12)
 * @param {boolean} forceRefresh - Force refresh from server
 * @returns {Promise<Array>} - Array of journal records
 */
export const fetchMonthJournals = async (year, month, forceRefresh = false) => {
  const data = await apiRequest(
    `/journal/month/${year}/${month}`,
    { method: 'GET' },
    { useCache: true, maxAge: CACHE_CONFIG.MONTH_JOURNALS, forceRefresh }
  );
  const arr = Array.isArray(data) ? data : [];
  return arr.map(normalizeJournalRecord);
};

/**
 * Creates a new journal entry
 * @param {object} journalData - The journal entry data
 * @returns {Promise<object>} - The created journal record
 */
export const createJournalEntry = async (journalData) => {
  console.log('createJournalEntry called with data:', JSON.stringify(journalData, null, 2));
  const startTime = Date.now();

  const result = await apiRequest('/journal/new', {
    method: 'POST',
    body: JSON.stringify(journalData),
  });

  const endTime = Date.now();
  console.log('createJournalEntry completed in', endTime - startTime, 'ms');
  console.log('createJournalEntry response:', JSON.stringify(result, null, 2));

  // Invalidate journal caches after mutation
  invalidateJournals();

  return result;
};

/**
 * Updates an existing journal entry
 * @param {string} journalId - The journal entry ID
 * @param {object} journalData - The updated journal entry data
 * @returns {Promise<object>} - The updated journal record
 */
export const updateJournalEntry = async (journalId, journalData) => {
  console.log('updateJournalEntry called with id:', journalId, 'data:', JSON.stringify(journalData, null, 2));

  // Get token for debugging
  const token = await AsyncStorage.getItem('jwt_token');
  console.log('Update request auth token present:', !!token);

  const startTime = Date.now();

  console.log('=== UPDATE JOURNAL REQUEST ===');
  console.log('Endpoint:', `${API_BASE_URL}/journal/update/${journalId}`);
  console.log('Method: PATCH');
  console.log('Request body:', JSON.stringify(journalData, null, 2));
  console.log('Headers:', {
    'Content-Type': 'application/json',
    'auth-token': token ? `${token.substring(0, 20)}...` : 'none'
  });
  console.log('=============================');

  try {
    const result = await apiRequest(`/journal/update/${journalId}`, {
      method: 'PATCH',
      body: JSON.stringify(journalData),
    });

    const endTime = Date.now();
    console.log('updateJournalEntry completed in', endTime - startTime, 'ms');
    console.log('updateJournalEntry response:', JSON.stringify(result, null, 2));

    // Invalidate journal caches after mutation
    invalidateJournals();

    return result;
  } catch (error) {
    const endTime = Date.now();
    console.error('updateJournalEntry failed in', endTime - startTime, 'ms');
    console.error('updateJournalEntry error:', JSON.stringify(error, null, 2));
    throw error;
  }
};

/**
 * Deletes a journal entry
 * @param {string} journalId - The journal entry ID
 * @returns {Promise<object>} - The deletion response
 */
export const deleteJournalEntry = async (journalId) => {
  return await apiRequest(`/journal/${journalId}`, {
    method: 'DELETE',
  });
};

/**
 * Fetches all journal records
 * @param {boolean} forceRefresh - Force refresh from server
 * @returns {Promise<Array>} - Array of all journal records
 */
export const fetchAllJournalRecords = async (forceRefresh = false) => {
  const data = await apiRequest(
    '/journal/records',
    { method: 'GET' },
    { useCache: true, maxAge: CACHE_CONFIG.ALL_JOURNALS, forceRefresh }
  );
  const arr = Array.isArray(data) ? data : [];
  return arr.map(normalizeJournalRecord);
};

/**
 * Fetches journal records for a specific scale
 * @param {string} scaleId - The scale ID (MongoDB ObjectId)
 * @returns {Promise<Array>} - Array of journal records for that scale
 */
export const fetchJournalRecordsByScale = async (scaleId) => {
  try {
    const data = await apiRequest(`/journal/scale/${scaleId}`, {
      method: 'GET',
    });
    const arr = Array.isArray(data) ? data : [];
    return arr.map(normalizeJournalRecord);
  } catch (error) {
    if (error.status === 404) {
      console.log('No journal records found for scale', scaleId);
      return [];
    }
    throw error;
  }
};

/**
 * Fetches scale reviews for a specific month
 * @param {number} year - The year (e.g., 2024)
 * @param {number} month - The month (1-12)
 * @param {boolean} forceRefresh - Force refresh from server
 * @returns {Promise<Array>} - Array of scale review records
 */
export const fetchScaleReviews = async (year, month, forceRefresh = false) => {
  try {
    const data = await apiRequest(
      `/scale-review/month/${year}/${month}`,
      { method: 'GET' },
      { useCache: true, maxAge: CACHE_CONFIG.SCALE_REVIEWS, forceRefresh }
    );
    return Array.isArray(data) ? data : [];
  } catch (error) {
    // Return empty array if no reviews found (404) or other errors
    if (error.status === 404) {
      console.log('No scale reviews found for', year, month);
      return [];
    }
    throw error;
  }
};

// All scales must start from 1. Existing database records may have min=0;
// this helper normalises any scale object so the rest of the app always sees min=1.
export const normalizeScale = (scale) => {
  if (!scale || typeof scale !== 'object') return scale;
  return { ...scale, min: 1 };
};

export const normalizeJournalRecord = (record) => {
  if (!record || typeof record !== 'object') return record;
  if (record.reportingScaleId && typeof record.reportingScaleId === 'object') {
    return { ...record, reportingScaleId: normalizeScale(record.reportingScaleId) };
  }
  return record;
};

/**
 * Fetches the currently active reflection scale
 * @param {boolean} forceRefresh - Force refresh from server
 * @returns {Promise<object|null>} - The active scale object or null if none exists
 */
export const fetchActiveScale = async (forceRefresh = false) => {
  try {
    const data = await apiRequest(
      '/scale/active',
      { method: 'GET' },
      { useCache: true, maxAge: CACHE_CONFIG.ACTIVE_SCALE, forceRefresh }
    );
    console.log('fetchActiveScale response:', JSON.stringify(data, null, 2));
    return normalizeScale(data);
  } catch (error) {
    console.log('fetchActiveScale error:', error);
    // Return null if no active scale found (404) or other errors
    if (error.status === 404) {
      return null;
    }
    throw error;
  }
};

/**
 * Fetches a specific reporting scale by ID
 * @param {string} scaleId - The scale ID
 * @returns {Promise<object>} - The scale object
 */
export const fetchScaleById = async (scaleId) => {
  try {
    console.log('fetchScaleById called with id:', scaleId);
    const data = await apiRequest(`/scale/${scaleId}`, {
      method: 'GET',
    });
    console.log('fetchScaleById response:', JSON.stringify(data, null, 2));
    return normalizeScale(data);
  } catch (error) {
    console.error('fetchScaleById error:', error);
    throw error;
  }
};

/**
 * Creates a new reflection scale
 * @param {object} scaleData - The scale configuration { min, max, interval, scaleReference }
 * @returns {Promise<object>} - The created scale object
 */
export const createScale = async (scaleData) => {
  console.log('createScale called with:', scaleData);

  // Check if token exists before making request
  const token = await AsyncStorage.getItem('jwt_token');
  console.log('Token status:', {
    exists: !!token,
    tokenPreview: token ? `${token.substring(0, 30)}...${token.substring(token.length - 10)}` : 'none',
    tokenLength: token ? token.length : 0
  });

  const result = await apiRequest('/scale/new', {
    method: 'POST',
    body: JSON.stringify({ ...scaleData, min: 1 }),
  });

  // Invalidate scale caches after mutation
  invalidateScales();

  return normalizeScale(result);
};

/**
 * Fetches all scale records
 * @returns {Promise<Array>} - Array of scale records
 */
export const fetchScaleRecords = async () => {
  const data = await apiRequest('/scale/records', {
    method: 'GET',
  });
  const arr = Array.isArray(data) ? data : [];
  return arr.map(normalizeScale);
};

/**
 * Updates the active scale
 * @param {string} scaleId - The ID of the scale to make active
 * @returns {Promise<object>} - The updated scale object
 */
export const updateActiveScale = async (scaleId) => {
  const startTime = Date.now();
  console.log('updateActiveScale called with scaleId:', scaleId);

  // Check if token exists before making request
  const token = await AsyncStorage.getItem('jwt_token');
  console.log('Token status before update:', {
    exists: !!token,
    tokenPreview: token ? `${token.substring(0, 30)}...${token.substring(token.length - 10)}` : 'none',
    tokenLength: token ? token.length : 0
  });

  const result = await apiRequest(`/scale/active/${scaleId}`, {
    method: 'POST',
  });

  const endTime = Date.now();
  console.log('updateActiveScale completed in', endTime - startTime, 'ms');
  console.log('updateActiveScale response:', JSON.stringify(result, null, 2));

  // Invalidate scale caches after mutation
  invalidateScales();

  return normalizeScale(result);
};

/**
 * Changes user password
 * @param {object} passwordData - The password change data
 * @param {string} passwordData.currentPassword - Current password
 * @param {string} passwordData.newPassword - New password
 * @returns {Promise<object>} - Success response
 */
export const changePassword = async (passwordData) => {
  console.log('changePassword called');

  const result = await apiRequest('/auth/change-password', {
    method: 'PATCH',
    body: JSON.stringify(passwordData),
  });

  console.log('changePassword response:', result);
  return result;
};

/**
 * Fetches user preferences
 * @returns {Promise<object>} - User preferences including journalFrequency, reminderTime, customFrequency, onboardingCompleted
 */
export const fetchPreferences = async () => {
  console.log('fetchPreferences called');

  const data = await apiRequest('/auth/preferences', {
    method: 'GET',
  });

  console.log('fetchPreferences response:', data);
  return data;
};

/**
 * Updates user preferences
 * @param {object} preferences - The preferences to update
 * @param {string} preferences.journalFrequency - Journal frequency: 'daily', 'weekly', or 'custom'
 * @param {object} preferences.customFrequency - Custom frequency settings (if journalFrequency is 'custom')
 * @param {Array<number>} preferences.customFrequency.daysOfWeek - Days of the week (0=Sunday, 6=Saturday)
 * @param {number} preferences.customFrequency.timesPerDay - Number of times per day
 * @param {object} preferences.reminderTime - Reminder time settings
 * @param {number} preferences.reminderTime.hour - Hour (0-23)
 * @param {number} preferences.reminderTime.minute - Minute (0-59)
 * @param {boolean} preferences.onboardingCompleted - Whether onboarding is completed
 * @returns {Promise<object>} - The updated preferences
 */
export const updatePreferences = async (preferences) => {
  console.log('updatePreferences called with:', preferences);

  return await apiRequest('/auth/preferences', {
    method: 'PATCH',
    body: JSON.stringify(preferences),
  });
};

/**
 * Fetches user phase
 * @returns {Promise<object>} - User phase data
 */
export const fetchPhase = async () => {
  console.log('fetchPhase called');

  try {
    const data = await apiRequest('/auth/phase', {
      method: 'GET',
    });

    console.log('fetchPhase response:', data);
    return data;
  } catch (error) {
    console.warn('fetchPhase failed (endpoint may not exist):', error.status);
    // Return default phase 1 if endpoint doesn't exist
    return { phase: 1 };
  }
};

/**
 * Updates user phase (admin only)
 * @param {number} phase - The phase number (1 or 2)
 * @returns {Promise<object>} - The updated user data
 */
export const updatePhase = async (phase) => {
  console.log('updatePhase called with:', phase);

  try {
    return await apiRequest('/auth/phase', {
      method: 'PATCH',
      body: JSON.stringify({ phase }),
    });
  } catch (error) {
    console.warn('updatePhase failed (endpoint may not exist):', error.status);
    // Return success response with the requested phase if endpoint doesn't exist
    return { phase };
  }
};

/**
 * Creates a new scale review
 * @param {object} reviewData - The scale review data
 * @param {string} reviewData.reportingScaleId - The scale ID being reviewed
 * @param {Array<object>} reviewData.questions - Array of question/response pairs
 * @param {string} reviewData.questions[].question - The question text
 * @param {string} reviewData.questions[].response - The response value
 * @returns {Promise<object>} - The created scale review record
 */
export const createScaleReview = async (reviewData) => {
  console.log('createScaleReview called with:', JSON.stringify(reviewData, null, 2));
  const startTime = Date.now();

  const result = await apiRequest('/scale-review/new', {
    method: 'POST',
    body: JSON.stringify(reviewData),
  });

  const endTime = Date.now();
  console.log('createScaleReview completed in', endTime - startTime, 'ms');
  console.log('createScaleReview response:', JSON.stringify(result, null, 2));

  // Invalidate scale review caches after mutation
  invalidateScaleReviews();

  return result;
};

/**
 * Updates an existing scale review
 * @param {string} reviewId - The ID of the scale review to update
 * @param {object} reviewData - The updated review data (reportingScaleId, questions array)
 * @returns {Promise<object>} - The updated scale review
 */
export const updateScaleReview = async (reviewId, reviewData) => {
  console.log('updateScaleReview called with:', reviewId, JSON.stringify(reviewData, null, 2));
  const startTime = Date.now();

  const result = await apiRequest(`/scale-review/update/${reviewId}`, {
    method: 'PATCH',
    body: JSON.stringify(reviewData),
  });

  const endTime = Date.now();
  console.log('updateScaleReview completed in', endTime - startTime, 'ms');
  console.log('updateScaleReview response:', JSON.stringify(result, null, 2));

  // Invalidate scale review caches after mutation
  invalidateScaleReviews();

  return result;
};

/**
 * Fetches all scale reviews for a specific scale
 * @param {string} scaleId - The ID of the scale
 * @returns {Promise<Array>} - Array of scale review records for this scale
 */
export const fetchScaleReviewsByScale = async (scaleId) => {
  console.log('fetchScaleReviewsByScale called with:', scaleId);
  const startTime = Date.now();

  const result = await apiRequest(`/scale-review/scale/${scaleId}`, {
    method: 'GET',
  });

  const endTime = Date.now();
  console.log('fetchScaleReviewsByScale completed in', endTime - startTime, 'ms');
  console.log('fetchScaleReviewsByScale response:', Array.isArray(result) ? `${result.length} reviews` : result);

  return result;
};

/**
 * Fetches a single journal entry by ID
 * @param {string} journalId - The ID of the journal entry
 * @returns {Promise<object>} - The journal entry with all details
 */
export const fetchJournalById = async (journalId) => {
  console.log('fetchJournalById called with:', journalId);
  const startTime = Date.now();

  const result = await apiRequest(`/journal/${journalId}`, {
    method: 'GET',
  });

  const endTime = Date.now();
  console.log('fetchJournalById completed in', endTime - startTime, 'ms');
  console.log('fetchJournalById response:', result);

  return normalizeJournalRecord(result);
};

// ========== RESEARCHER/ADMIN API FUNCTIONS ==========

/**
 * Fetches list of participant user IDs (researcher only)
 * @returns {Promise<Array>} - Array of participant user IDs
 */
export const fetchParticipants = async () => {
  console.log('[API] fetchParticipants called');

  const data = await apiRequest('/researcher/participants', {
    method: 'GET',
  });

  console.log('[API] fetchParticipants raw response:', data);
  console.log('[API] fetchParticipants response type:', typeof data);
  console.log('[API] fetchParticipants is array?:', Array.isArray(data));

  // Handle different possible response formats
  let participants = [];

  if (Array.isArray(data)) {
    participants = data;
  } else if (data && Array.isArray(data.participants)) {
    participants = data.participants;
  } else if (data && Array.isArray(data.userIds)) {
    participants = data.userIds;
  } else if (data && typeof data === 'object') {
    console.log('[API] Response is object with keys:', Object.keys(data));
    // If it's an object, check if it has a data property
    if (data.data && Array.isArray(data.data)) {
      participants = data.data;
    }
  }

  console.log('[API] fetchParticipants returning:', participants);
  return participants;
};

/**
 * Fetches a specific user's information (researcher only)
 * @param {string} userId - The user ID
 * @returns {Promise<object>} - User information
 */
export const fetchUserById = async (userId) => {
  console.log('fetchUserById called with:', userId);

  const data = await apiRequest(`/researcher/user/${userId}`, {
    method: 'GET',
  });

  console.log('fetchUserById response:', data);
  return data;
};

/**
 * Fetches all journal entries for a specific user (researcher only)
 * @param {string} userId - The user ID
 * @returns {Promise<Array>} - Array of journal entries
 */
export const fetchUserJournals = async (userId) => {
  console.log('fetchUserJournals called with:', userId);

  const data = await apiRequest(`/researcher/user/${userId}/journals`, {
    method: 'GET',
  });

  console.log('fetchUserJournals response:', data);
  const arr = Array.isArray(data) ? data : [];
  return arr.map(normalizeJournalRecord);
};

/**
 * Fetches journal entries for a specific user and month (researcher only)
 * @param {string} userId - The user ID
 * @param {number} year - The year (e.g., 2024)
 * @param {number} month - The month (1-12)
 * @returns {Promise<Array>} - Array of journal entries
 */
export const fetchUserJournalsByMonth = async (userId, year, month) => {
  console.log('fetchUserJournalsByMonth called with:', userId, year, month);

  const data = await apiRequest(`/researcher/user/${userId}/journals/month/${year}/${month}`, {
    method: 'GET',
  });

  console.log('fetchUserJournalsByMonth response:', data);
  const arr = Array.isArray(data) ? data : [];
  return arr.map(normalizeJournalRecord);
};

/**
 * Fetches all scales for a specific user (researcher only)
 * @param {string} userId - The user ID
 * @returns {Promise<Array>} - Array of scales
 */
export const fetchUserScales = async (userId) => {
  console.log('fetchUserScales called with:', userId);

  const data = await apiRequest(`/researcher/user/${userId}/scales`, {
    method: 'GET',
  });

  console.log('fetchUserScales response:', data);
  const arr = Array.isArray(data) ? data : [];
  return arr.map(normalizeScale);
};

/**
 * Fetches all scale reviews for a specific user (researcher only)
 * @param {string} userId - The user ID
 * @returns {Promise<Array>} - Array of scale reviews
 */
export const fetchUserScaleReviews = async (userId) => {
  console.log('fetchUserScaleReviews called with:', userId);

  const data = await apiRequest(`/researcher/user/${userId}/scale-reviews`, {
    method: 'GET',
  });

  console.log('fetchUserScaleReviews response:', data);
  return Array.isArray(data) ? data : [];
};

/**
 * Fetches scale reviews for a specific user and month (researcher only)
 * @param {string} userId - The user ID
 * @param {number} year - The year (e.g., 2024)
 * @param {number} month - The month (1-12)
 * @returns {Promise<Array>} - Array of scale reviews
 */
export const fetchUserScaleReviewsByMonth = async (userId, year, month) => {
  console.log('fetchUserScaleReviewsByMonth called with:', userId, year, month);

  const data = await apiRequest(`/researcher/user/${userId}/scale-reviews/month/${year}/${month}`, {
    method: 'GET',
  });

  console.log('fetchUserScaleReviewsByMonth response:', data);
  return Array.isArray(data) ? data : [];
};

/**
 * Validates the current JWT token
 * @returns {Promise<object>} - User data if token is valid
 * @throws {Error} - If token is invalid or expired
 */
export const validateToken = async () => {
  try {
    return await apiRequest('/auth/validate', {
      method: 'GET',
    });
  } catch (error) {
    console.error('Token validation error:', error);
    throw error;
  }
};

const getMediaMimeType = (media, fileExtension) => {
  if (media.type) {
    return media.type;
  }

  if (!fileExtension) {
    return 'image/jpeg';
  }

  const ext = fileExtension.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'mp4') return 'video/mp4';
  if (ext === 'mov') return 'video/quicktime';
  return 'image/jpeg';
};

const buildJournalFormData = (journalData) => {
  const formData = new FormData();
  formData.append('reportingScaleId', journalData.reportingScaleId);
  formData.append('reportedValue', journalData.reportedValue.toString());
  formData.append('journalDate', journalData.journalDate || new Date().toISOString());

  if (journalData.description) {
    formData.append('description', journalData.description.substring(0, 1000));
  }

  if (journalData.tags && journalData.tags.length > 0) {
    journalData.tags.forEach(tag => {
      formData.append('tags[]', tag.substring(0, 100));
    });
  }

  const mediaFiles = [];
  if (journalData.media) {
    if (Array.isArray(journalData.media)) {
      mediaFiles.push(...journalData.media);
    } else {
      mediaFiles.push(journalData.media);
    }
  }

  if (journalData.drawing?.uploadedImage) {
    mediaFiles.push(journalData.drawing.uploadedImage);
  }

  for (let i = 0; i < Math.min(mediaFiles.length, 10); i++) {
    const media = mediaFiles[i];
    const uri = media.uri;
    const uriParts = uri.split('.');
    const fileExtension = uriParts[uriParts.length - 1];

    formData.append('media', {
      uri,
      type: getMediaMimeType(media, fileExtension),
      name: `media_${i}.${fileExtension || 'jpg'}`,
    });
  }

  return formData;
};

const executeMultipartRequest = async (endpoint, method, buildFormData, skipReauth = false) => {
  const token = await getActiveToken(skipReauth);
  const headers = {
    'Content-Type': 'multipart/form-data',
  };

  if (token) {
    headers['auth-token'] = token.trim();
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers,
    body: buildFormData(),
  });

  console.log('API Response:', {
    endpoint,
    status: response.status,
    statusText: response.statusText
  });

  const data = await parseResponseData(response);

  if (isTokenExpiredResponse(response.status, data)) {
    return await handleUnauthorizedResponse(
      response.status,
      data,
      () => executeMultipartRequest(endpoint, method, buildFormData, true),
      !skipReauth
    );
  }

  if (response.status === 401) {
    const errorMessage = getErrorMessage(data);
    console.warn('Permission denied:', errorMessage);
    throw {
      status: response.status,
      message: errorMessage || 'You do not have permission to perform this action.',
      isPermissionDenied: true,
      data,
    };
  }

  if (!response.ok) {
    throw {
      status: response.status,
      message: getErrorMessage(data) || `Request failed (${response.status})`,
      data,
    };
  }

  return data;
};

/**
 * Creates a new journal entry with media support using multipart/form-data
 * @param {object} journalData - The journal entry data
 * @param {string} journalData.reportingScaleId - Required, MongoDB ObjectId of the reporting scale
 * @param {number} journalData.reportedValue - Required, the mood value (0-99999)
 * @param {string} journalData.description - Optional, description text (max 1000 chars)
 * @param {Array<string>} journalData.tags - Optional, array of tag strings
 * @param {Array} journalData.media - Optional, array of media objects to upload
 * @param {object} journalData.drawing - Optional, drawing data to upload as media
 * @returns {Promise<object>} - The created journal record
 */
export const createJournalWithMedia = async (journalData) => {
  try {
    console.log('Creating journal with FormData');
    const data = await executeMultipartRequest(
      '/journal/new',
      'POST',
      () => buildJournalFormData(journalData)
    );

    invalidateJournals();
    return data;
  } catch (error) {
    console.error('Error creating journal with media:', error);
    throw error;
  }
};

/**
 * Updates an existing journal entry with media support using multipart/form-data
 * @param {string} journalId - The journal entry ID to update
 * @param {object} journalData - The journal entry data
 * @returns {Promise<object>} - The updated journal record
 */
export const updateJournalWithMedia = async (journalId, journalData) => {
  try {
    console.log('Updating journal with FormData, ID:', journalId);
    const data = await executeMultipartRequest(
      `/journal/update/${journalId}`,
      'PATCH',
      () => buildJournalFormData(journalData)
    );

    invalidateJournals();
    return data;
  } catch (error) {
    console.error('Error updating journal with media:', error);
    throw error;
  }
};
