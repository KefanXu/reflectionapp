import AsyncStorage from '@react-native-async-storage/async-storage';
import apiCache, { CACHE_CONFIG, invalidateJournals, invalidateScales, invalidateScaleReviews } from './apiCache';

// Base API URL - update this to match your backend
// export const API_BASE_URL = 'http://192.168.2.15:8000/api';
// export const API_BASE_URL = 'http://192.168.0.142:8000/api';
// export const API_BASE_URL = 'http://192.168.29.194:8000/api';
export const API_BASE_URL = 'https://app.moodloopapi.com/api';



// Logout callback - will be set by the app
let logoutCallback = null;
let isLoggingOut = false;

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
  const method = options.method || 'GET';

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
    // Get JWT token from storage
    const token = await AsyncStorage.getItem('jwt_token');

    console.log('API Request:', {
      endpoint: `${API_BASE_URL}${endpoint}`,
      method: options.method || 'GET',
      hasToken: !!token,
      tokenPreview: token ? `${token.substring(0, 20)}...` : 'none',
      tokenLength: token ? token.length : 0
    });

    // Prepare headers
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    // Add auth-token header if token exists
    // Trim whitespace from token to avoid issues
    if (token) {
      headers['auth-token'] = token.trim();
    }

    // Make the request
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    console.log('API Response:', {
      endpoint,
      status: response.status,
      statusText: response.statusText,
      ok: response.ok
    });

    // Parse response
    const responseText = await response.text();
    console.log('Response text length:', responseText.length);
    console.log('Response text preview:', responseText.substring(0, 200));

    let data;

    try {
      data = JSON.parse(responseText);
      console.log('Parsed response data:', typeof data, data);
    } catch (e) {
      console.log('Failed to parse JSON:', e.message);
      data = responseText;
    }

    // Handle 498 (invalid token) - clear auth tokens and logout
    if (response.status === 498) {
      console.warn('Invalid token, logging out user');
      await AsyncStorage.removeItem('jwt_token');
      await AsyncStorage.removeItem('user_data');

      // Trigger logout callback if set (only once)
      if (logoutCallback && !isLoggingOut) {
        isLoggingOut = true;
        setTimeout(() => {
          logoutCallback();
          // Reset after a delay to allow for navigation
          setTimeout(() => {
            isLoggingOut = false;
          }, 1000);
        }, 100);
      }

      throw {
        status: response.status,
        message: 'Invalid user token. Please login again.',
        isUnauthorized: true,
        data,
      };
    }

    // Handle 401 - check if it's a permission issue or token expiration
    if (response.status === 401) {
      const errorMessage = typeof data === 'string' ? data : (data.message || data.error || '');
      const isTokenExpired = errorMessage.toLowerCase().includes('token') ||
                           errorMessage.toLowerCase().includes('expired') ||
                           errorMessage.toLowerCase().includes('invalid token');

      // If it's a token issue, logout
      if (isTokenExpired) {
        console.warn('Token expired, logging out user');
        await AsyncStorage.removeItem('jwt_token');
        await AsyncStorage.removeItem('user_data');

        if (logoutCallback && !isLoggingOut) {
          isLoggingOut = true;
          setTimeout(() => {
            logoutCallback();
            setTimeout(() => {
              isLoggingOut = false;
            }, 1000);
          }, 100);
        }

        throw {
          status: response.status,
          message: 'Session expired. Please login again.',
          isUnauthorized: true,
          data,
        };
      }

      // Otherwise, it's a permission issue - don't logout
      console.warn('Permission denied:', errorMessage);
      throw {
        status: response.status,
        message: errorMessage || 'You do not have permission to perform this action.',
        isPermissionDenied: true,
        data,
      };
    }

    // Handle rate limiting (429)
    if (response.status === 429) {
      console.warn('Rate limit exceeded:', data);
      throw {
        status: response.status,
        message: typeof data === 'string' ? data : (data.message || 'Too many requests. Please wait and try again.'),
        isRateLimited: true,
        data,
      };
    }

    // Handle other errors
    if (!response.ok) {
      console.error('API Request Failed:', {
        endpoint: `${API_BASE_URL}${endpoint}`,
        status: response.status,
        statusText: response.statusText,
        data: data
      });
      throw {
        status: response.status,
        message: typeof data === 'string' ? data : (data.message || data.error || `Request failed (${response.status})`),
        data,
      };
    }

    // Cache successful GET responses if caching is enabled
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
  return Array.isArray(data) ? data : [];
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
  return Array.isArray(data) ? data : [];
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
    return Array.isArray(data) ? data : [];
  } catch (error) {
    // Return empty array if no records found (404) or other errors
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
    return data;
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
    return data;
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
    body: JSON.stringify(scaleData),
  });

  // Invalidate scale caches after mutation
  invalidateScales();

  return result;
};

/**
 * Fetches all scale records
 * @returns {Promise<Array>} - Array of scale records
 */
export const fetchScaleRecords = async () => {
  const data = await apiRequest('/scale/records', {
    method: 'GET',
  });
  return Array.isArray(data) ? data : [];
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

  return result;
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

  return result;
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
  return Array.isArray(data) ? data : [];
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
  return Array.isArray(data) ? data : [];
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
  return Array.isArray(data) ? data : [];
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
    const token = await AsyncStorage.getItem('jwt_token');

    if (!token) {
      throw new Error('No token found');
    }

    // Make a simple authenticated request to verify token
    const response = await fetch(`${API_BASE_URL}/auth/validate`, {
      method: 'GET',
      headers: {
        'auth-token': token.trim(),
      },
    });

    if (!response.ok) {
      throw new Error('Token validation failed');
    }

    const userData = await response.json();
    return userData;
  } catch (error) {
    console.error('Token validation error:', error);
    throw error;
  }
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
    const token = await AsyncStorage.getItem('jwt_token');

    // Create FormData object
    const formData = new FormData();

    // Add required fields
    formData.append('reportingScaleId', journalData.reportingScaleId);
    formData.append('reportedValue', journalData.reportedValue.toString());
    formData.append('journalDate', journalData.journalDate || new Date().toISOString());

    // Add optional description
    if (journalData.description) {
      formData.append('description', journalData.description.substring(0, 1000));
    }

    // Add optional tags - append each tag individually for proper array handling
    if (journalData.tags && journalData.tags.length > 0) {
      journalData.tags.forEach(tag => {
        formData.append('tags[]', tag.substring(0, 100));
      });
    }

    // Collect and append media files
    const mediaFiles = [];

    // Add media from media selection
    if (journalData.media) {
      if (Array.isArray(journalData.media)) {
        mediaFiles.push(...journalData.media);
      } else {
        mediaFiles.push(journalData.media);
      }
    }

    // Add drawing as media if it exists
    if (journalData.drawing?.uploadedImage) {
      mediaFiles.push(journalData.drawing.uploadedImage);
    }

    // Append each media file to FormData (up to 10 files)
    for (let i = 0; i < Math.min(mediaFiles.length, 10); i++) {
      const media = mediaFiles[i];
      const uri = media.uri;

      // Get file extension from URI
      const uriParts = uri.split('.');
      const fileExtension = uriParts[uriParts.length - 1];

      // Determine mime type
      let mimeType = 'image/jpeg';
      if (media.type) {
        mimeType = media.type;
      } else if (fileExtension) {
        const ext = fileExtension.toLowerCase();
        if (ext === 'png') mimeType = 'image/png';
        else if (ext === 'jpg' || ext === 'jpeg') mimeType = 'image/jpeg';
        else if (ext === 'gif') mimeType = 'image/gif';
        else if (ext === 'mp4') mimeType = 'video/mp4';
        else if (ext === 'mov') mimeType = 'video/quicktime';
      }

      // Create file object for React Native
      const file = {
        uri: uri,
        type: mimeType,
        name: `media_${i}.${fileExtension || 'jpg'}`,
      };

      formData.append('media', file);
    }

    console.log('Creating journal with FormData');

    // Prepare headers
    const headers = {
      'Content-Type': 'multipart/form-data',
    };

    // Add auth-token header if token exists
    // Trim whitespace from token to avoid issues
    if (token) {
      headers['auth-token'] = token.trim();
    }

    // Make the API request
    const response = await fetch(`${API_BASE_URL}/journal/new`, {
      method: 'POST',
      headers,
      body: formData,
    });

    console.log('API Response:', {
      status: response.status,
      statusText: response.statusText
    });

    // Parse response
    const responseText = await response.text();
    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      data = responseText;
    }

    // Handle 498 (invalid token) - clear storage and logout
    if (response.status === 498) {
      console.warn('Invalid token, logging out user');
      await AsyncStorage.removeItem('jwt_token');
      await AsyncStorage.removeItem('user_data');

      // Trigger logout callback if set (only once)
      if (logoutCallback && !isLoggingOut) {
        isLoggingOut = true;
        setTimeout(() => {
          logoutCallback();
          // Reset after a delay to allow for navigation
          setTimeout(() => {
            isLoggingOut = false;
          }, 1000);
        }, 100);
      }

      throw {
        status: response.status,
        message: 'Invalid user token. Please login again.',
        isUnauthorized: true,
        data,
      };
    }

    // Handle 401 - check if it's a permission issue or token expiration
    if (response.status === 401) {
      const errorMessage = typeof data === 'string' ? data : (data.message || data.error || '');
      const isTokenExpired = errorMessage.toLowerCase().includes('token') ||
                           errorMessage.toLowerCase().includes('expired') ||
                           errorMessage.toLowerCase().includes('invalid token');

      // If it's a token issue, logout
      if (isTokenExpired) {
        console.warn('Token expired, logging out user');
        await AsyncStorage.removeItem('jwt_token');
        await AsyncStorage.removeItem('user_data');

        if (logoutCallback && !isLoggingOut) {
          isLoggingOut = true;
          setTimeout(() => {
            logoutCallback();
            setTimeout(() => {
              isLoggingOut = false;
            }, 1000);
          }, 100);
        }

        throw {
          status: response.status,
          message: 'Session expired. Please login again.',
          isUnauthorized: true,
          data,
        };
      }

      // Otherwise, it's a permission issue - don't logout
      console.warn('Permission denied:', errorMessage);
      throw {
        status: response.status,
        message: errorMessage || 'You do not have permission to perform this action.',
        isPermissionDenied: true,
        data,
      };
    }

    // Handle other errors
    if (!response.ok) {
      throw {
        status: response.status,
        message: data.message || data.error || `Request failed (${response.status})`,
        data,
      };
    }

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
    const token = await AsyncStorage.getItem('jwt_token');

    // Create FormData object
    const formData = new FormData();

    // Add required fields
    formData.append('reportingScaleId', journalData.reportingScaleId);
    formData.append('reportedValue', journalData.reportedValue.toString());
    formData.append('journalDate', journalData.journalDate || new Date().toISOString());

    // Add optional description
    if (journalData.description) {
      formData.append('description', journalData.description.substring(0, 1000));
    }

    // Add optional tags - append each tag individually for proper array handling
    if (journalData.tags && journalData.tags.length > 0) {
      journalData.tags.forEach(tag => {
        formData.append('tags[]', tag.substring(0, 100));
      });
    }

    // Collect and append media files
    const mediaFiles = [];

    // Add media from media selection
    if (journalData.media) {
      if (Array.isArray(journalData.media)) {
        mediaFiles.push(...journalData.media);
      } else {
        mediaFiles.push(journalData.media);
      }
    }

    // Add drawing as media if it exists
    if (journalData.drawing?.uploadedImage) {
      mediaFiles.push(journalData.drawing.uploadedImage);
    }

    // Append each media file to FormData (up to 10 files)
    for (let i = 0; i < Math.min(mediaFiles.length, 10); i++) {
      const media = mediaFiles[i];
      const uri = media.uri;

      // Get file extension from URI
      const uriParts = uri.split('.');
      const fileExtension = uriParts[uriParts.length - 1];

      // Determine mime type
      let mimeType = 'image/jpeg';
      if (media.type) {
        mimeType = media.type;
      } else if (fileExtension) {
        const ext = fileExtension.toLowerCase();
        if (ext === 'png') mimeType = 'image/png';
        else if (ext === 'jpg' || ext === 'jpeg') mimeType = 'image/jpeg';
        else if (ext === 'gif') mimeType = 'image/gif';
        else if (ext === 'mp4') mimeType = 'video/mp4';
        else if (ext === 'mov') mimeType = 'video/quicktime';
      }

      // Create file object for React Native
      const file = {
        uri: uri,
        type: mimeType,
        name: `media_${i}.${fileExtension || 'jpg'}`,
      };

      formData.append('media', file);
    }

    console.log('Updating journal with FormData, ID:', journalId);

    // Prepare headers
    const headers = {
      'Content-Type': 'multipart/form-data',
    };

    // Add auth-token header if token exists
    if (token) {
      headers['auth-token'] = token.trim();
    }

    // Make the API request - use PATCH method for update
    const response = await fetch(`${API_BASE_URL}/journal/update/${journalId}`, {
      method: 'PATCH',
      headers,
      body: formData,
    });

    console.log('API Response:', {
      status: response.status,
      statusText: response.statusText
    });

    // Parse response
    const responseText = await response.text();
    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      data = responseText;
    }

    // Handle errors same way as create
    if (response.status === 498 || response.status === 401) {
      console.warn('Invalid token, logging out user');
      await AsyncStorage.removeItem('jwt_token');
      await AsyncStorage.removeItem('user_data');

      if (logoutCallback && !isLoggingOut) {
        isLoggingOut = true;
        setTimeout(() => {
          logoutCallback();
          setTimeout(() => {
            isLoggingOut = false;
          }, 1000);
        }, 100);
      }

      throw {
        status: response.status,
        message: 'Invalid user token. Please login again.',
        isUnauthorized: true,
        data,
      };
    }

    if (!response.ok) {
      console.error('Error updating journal with media:', { status: response.status, data });
      throw {
        status: response.status,
        message: `Request failed (${response.status})`,
        data,
      };
    }

    return data;
  } catch (error) {
    console.error('Error updating journal with media:', error);
    throw error;
  }
};
