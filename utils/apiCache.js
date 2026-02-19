/**
 * API Cache Service
 * Provides in-memory caching with TTL and smart invalidation
 */

class APICache {
  constructor() {
    this.cache = new Map();
    this.listeners = new Set();
  }

  /**
   * Generate a cache key from endpoint and params
   */
  generateKey(endpoint, params = {}) {
    const paramString = Object.keys(params).length > 0
      ? JSON.stringify(params)
      : '';
    return `${endpoint}${paramString}`;
  }

  /**
   * Get cached data if it exists and is not expired
   */
  get(key, maxAge = 60000) { // Default 1 minute
    const cached = this.cache.get(key);

    if (!cached) {
      return null;
    }

    const age = Date.now() - cached.timestamp;
    if (age > maxAge) {
      console.log('[Cache] Cache expired for key:', key, 'Age:', age, 'Max:', maxAge);
      this.cache.delete(key);
      return null;
    }

    console.log('[Cache] Cache hit for key:', key, 'Age:', age);
    return cached.data;
  }

  /**
   * Set cached data with current timestamp
   */
  set(key, data) {
    console.log('[Cache] Setting cache for key:', key);
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
    });
    this.notifyListeners();
  }

  /**
   * Invalidate cache entries matching a pattern
   */
  invalidate(pattern) {
    console.log('[Cache] Invalidating cache for pattern:', pattern);
    const keysToDelete = [];

    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => {
      console.log('[Cache] Deleting cache key:', key);
      this.cache.delete(key);
    });

    this.notifyListeners();
  }

  /**
   * Clear all cache
   */
  clear() {
    console.log('[Cache] Clearing all cache');
    this.cache.clear();
    this.notifyListeners();
  }

  /**
   * Subscribe to cache changes
   */
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Notify all listeners of cache changes
   */
  notifyListeners() {
    this.listeners.forEach(listener => listener());
  }

  /**
   * Get cache statistics
   */
  getStats() {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    };
  }
}

// Singleton instance
const apiCache = new APICache();

/**
 * Cache configuration for different data types
 */
export const CACHE_CONFIG = {
  // Static data - cache for 5 minutes
  ACTIVE_SCALE: 5 * 60 * 1000,
  SCALE_BY_ID: 5 * 60 * 1000,
  USER_PREFERENCES: 5 * 60 * 1000,

  // Dynamic data - cache for 1 minute
  MONTH_JOURNALS: 1 * 60 * 1000,
  ALL_JOURNALS: 1 * 60 * 1000,
  SCALE_REVIEWS: 1 * 60 * 1000,

  // Lists - cache for 2 minutes
  SCALE_RECORDS: 2 * 60 * 1000,
  PARTICIPANTS: 2 * 60 * 1000,

  // Very dynamic - cache for 30 seconds
  JOURNAL_BY_ID: 30 * 1000,
};

/**
 * Cache invalidation patterns
 */
export const invalidateJournals = () => {
  apiCache.invalidate('/journal');
};

export const invalidateScales = () => {
  apiCache.invalidate('/scale');
};

export const invalidateScaleReviews = () => {
  apiCache.invalidate('/scale-review');
};

export const invalidateAll = () => {
  apiCache.clear();
};

export default apiCache;
