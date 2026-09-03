import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Modal,
  TouchableWithoutFeedback,
  Platform,
  StatusBar,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { useAuth } from './AuthContext';
import { usePhase } from './PhaseContext';
import MoodJournalScreen from './MoodJournalScreen';
import MoodDetailsScreen from './MoodDetailsScreen';
import SuccessScreen from './SuccessScreen';
import JournalViewScreen from './JournalViewScreen';
import WeeklyScaleReviewScreen from './WeeklyScaleReviewScreen';
import WeeklyReviewQuestion1Screen from './WeeklyReviewQuestion1Screen';
import WeeklyReviewQuestion2Screen from './WeeklyReviewQuestion2Screen';
import WeeklyReviewQuestion3Screen from './WeeklyReviewQuestion3Screen';
import WeeklyReviewQuestion4Screen from './WeeklyReviewQuestion4Screen';
import WeeklyReviewCompletionScreen from './WeeklyReviewCompletionScreen';
import ChangeReflectionScaleScreen from './ChangeReflectionScaleScreen';
import OnboardingScreen4 from './OnboardingScreen4';
import AccountSettingsScreen from './AccountSettingsScreen';
import Logo from './components/Logo';
import ScaleVisualizer from './components/ScaleVisualizer';
import ScaleTrendVisualization from './components/ScaleTrendVisualization';
import JournalScoreCardGallery from './components/JournalScoreCardGallery';
import ReflectionCalendar from './components/ReflectionCalendar';
import Button from './components/Button';
import DashboardOnboarding, { useDashboardOnboarding } from './components/DashboardOnboarding';
import colors from './constants/colors';
import calendarData from './data/calendarData.json';
import { fetchMonthJournals, createJournalEntry, updateJournalEntry, fetchScaleReviews, fetchActiveScale, fetchScaleById, fetchAllJournalRecords, fetchScaleRecords, createScaleReview, updateScaleReview, fetchJournalById, normalizeJournalRecord } from './utils/api';
import { compareCalendarDates, getCalendarDateParts, isSameCalendarDay } from './utils/dateUtils';
import { requestNotificationPermissions, scheduleJournalReminders, scheduleReflectionDayReminders, cleanupNotifications, debugScheduledNotifications } from './utils/notificationService';

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { isPhase2Enabled } = usePhase();
  const { shouldShow: shouldShowOnboarding, isLoading: isLoadingOnboarding } = useDashboardOnboarding(user);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showMoodJournal, setShowMoodJournal] = useState(false);
  const [showMoodDetails, setShowMoodDetails] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showJournalView, setShowJournalView] = useState(false);
  const [viewingJournal, setViewingJournal] = useState(null);
  const [showWeeklyReview, setShowWeeklyReview] = useState(false);
  const [showWeeklyQuestion1, setShowWeeklyQuestion1] = useState(false);
  const [showWeeklyQuestion2, setShowWeeklyQuestion2] = useState(false);
  const [showWeeklyQuestion3, setShowWeeklyQuestion3] = useState(false);
  const [showWeeklyQuestion4, setShowWeeklyQuestion4] = useState(false);
  const [showWeeklyCompletion, setShowWeeklyCompletion] = useState(false);
  const [showChangeScale, setShowChangeScale] = useState(false);
  const [showCreateScale, setShowCreateScale] = useState(false);
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [createScaleSource, setCreateScaleSource] = useState(null); // Track where create scale was opened from
  const [changeScaleSource, setChangeScaleSource] = useState(null); // Track where the scale list was opened from
  const [weeklyReviewAnswers, setWeeklyReviewAnswers] = useState({
    question1: null,
    question2: null,
    question3: null,
    question4: null,
  });
  const [moodValue, setMoodValue] = useState(null);
  const [moodData, setMoodData] = useState(null);
  const [showMenu, setShowMenu] = useState(false);
  const [editingJournalId, setEditingJournalId] = useState(null); // Track if we're editing an existing journal
  const [editingJournalData, setEditingJournalData] = useState(null); // Store the journal data being edited
  const [selectedJournalDate, setSelectedJournalDate] = useState(null); // Store the selected date for new journal entries
  const [editingScaleReviewId, setEditingScaleReviewId] = useState(null); // Track if we're editing an existing scale review

  // API data state
  const [journalRecords, setJournalRecords] = useState([]);
  const [allJournalRecords, setAllJournalRecords] = useState([]);
  const [scaleReviews, setScaleReviews] = useState([]);
  const [activeScale, setActiveScale] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingScale, setIsLoadingScale] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [hasScaleError, setHasScaleError] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [rateLimitResetTime, setRateLimitResetTime] = useState(null);
  const [currentDisplayMonth, setCurrentDisplayMonth] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1
  });

  // Calendar data from JSON file (no longer needed - using API data)
  // const completedDays = calendarData.completedDays;

  // Show onboarding after data loads (only for first-time users who have completed main onboarding)
  useEffect(() => {
    if (!isLoadingOnboarding && shouldShowOnboarding && !isLoading && !isLoadingScale) {
      // Delay slightly to ensure UI elements are mounted and measurable
      const timer = setTimeout(() => {
        console.log('[Dashboard] Showing dashboard onboarding for first-time user');
        setShowOnboarding(true);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isLoadingOnboarding, shouldShowOnboarding, isLoading, isLoadingScale]);

  // Track if cleanup is complete to prevent scheduling before cleanup
  const [cleanupComplete, setCleanupComplete] = useState(false);

  // Fetch journal records and scale reviews for current month
  useEffect(() => {
    console.log('[Dashboard] useEffect - Initial load for:', currentDisplayMonth.year, currentDisplayMonth.month);

    // Clean up any buggy notifications from previous app versions - MUST complete before scheduling
    const cleanupAndDebug = async () => {
      await cleanupNotifications();
      console.log('[Dashboard] After cleanup, current notifications:');
      await debugScheduledNotifications();
      setCleanupComplete(true); // Allow scheduling now
    };
    cleanupAndDebug();

    loadMonthData(currentDisplayMonth.year, currentDisplayMonth.month);
    loadActiveScale();
    loadAllJournalRecords();
  }, []);

  // Reload month data whenever currentDisplayMonth changes
  useEffect(() => {
    console.log('[Dashboard] useEffect - currentDisplayMonth changed to:', currentDisplayMonth.year, currentDisplayMonth.month);
    loadMonthData(currentDisplayMonth.year, currentDisplayMonth.month);
  }, [currentDisplayMonth.year, currentDisplayMonth.month]);

  // Set up notifications based on user preferences
  useEffect(() => {
    const setupNotifications = async () => {
      if (!user || !user.preferences) {
        console.log('[Notifications] No user preferences available yet');
        return;
      }

      console.log('[Notifications] Setting up notifications for user');

      // Request permissions
      const hasPermission = await requestNotificationPermissions();

      if (hasPermission) {
        console.log('[Notifications] Permission granted, scheduling reminders');
        await scheduleJournalReminders(user.preferences);
      } else {
        console.log('[Notifications] Permission denied, cannot schedule reminders');
      }
    };

    setupNotifications();
  }, [user?.preferences]);

  // Set up reflection day notifications based on journal records
  // IMPORTANT: Only runs after cleanup is complete to prevent race conditions
  useEffect(() => {
    if (!cleanupComplete) {
      console.log('[Notifications] Waiting for cleanup to complete before scheduling');
      return;
    }

    const setupReflectionDayNotifications = async () => {
      if (!isPhase2Enabled) {
        console.log('[Notifications] Phase 2 disabled, skipping reflection day reminders');
        return;
      }

      if (!user || !user.preferences || !user.preferences.reminderTime) {
        console.log('[Notifications] No user preferences or reminder time available');
        return;
      }

      const hasJournals = allJournalRecords && allJournalRecords.length > 0;

      if (!hasJournals) {
        console.log('[Notifications] No journal records available yet for reflection day reminders');
        return;
      }

      console.log('[Notifications] Cleanup complete, now checking reflection day reminders');

      // Request permissions (in case not already done)
      const hasPermission = await requestNotificationPermissions();

      if (hasPermission) {
        // The service function now handles all the duplicate checking internally
        await scheduleReflectionDayReminders(allJournalRecords, user.preferences.reminderTime);

        // Wait a moment for notifications to be fully persisted, then debug
        console.log('[Notifications] Waiting 500ms for notifications to be persisted...');
        await new Promise(resolve => setTimeout(resolve, 500));
        console.log('[Notifications] After scheduling:');
        await debugScheduledNotifications();
      } else {
        console.log('[Notifications] Permission denied, cannot schedule reflection day reminders');
      }
    };

    setupReflectionDayNotifications();
  }, [cleanupComplete, isPhase2Enabled, allJournalRecords, user?.preferences?.reminderTime]);

  // Load active reflection scale
  const loadActiveScale = async (forceRefresh = false) => {
    try {
      console.log('[Dashboard] ===== LOADING ACTIVE SCALE =====');
      setIsLoadingScale(true);
      setHasScaleError(false);

      const scale = await fetchActiveScale(forceRefresh);
      console.log('[Dashboard] Fetched active scale:', scale);
      console.log('[Dashboard] Active scale ID:', scale?._id);
      console.log('[Dashboard] Active scale status:', scale?.status);
      console.log('[Dashboard] Active scale isActive:', scale?.isActive);
      setActiveScale(scale);
      console.log('[Dashboard] ===== ACTIVE SCALE LOADED =====');
    } catch (error) {
      console.error('[Dashboard] Error loading active scale:', error);

      // Handle 401 Unauthorized - logout user
      if (error.isUnauthorized || error.status === 401) {
        alert('Your session has expired. Please login again.');
        logout();
        return;
      }

      setHasScaleError(true);
      setActiveScale(null);
      console.log('[Dashboard] Set activeScale to null due to error');
    } finally {
      setIsLoadingScale(false);
    }
  };

  // Load all journal records for trend visualizations
  const loadAllJournalRecords = async (forceRefresh = false) => {
    try {
      const allRecords = await fetchAllJournalRecords(forceRefresh);
      console.log('Loaded all journal records:', allRecords.length, 'records');
      console.log('Sample record:', allRecords[0]);

      // Get unique scale IDs that need to be fetched
      const scaleIds = new Set();
      allRecords.forEach(record => {
        if (record.reportingScaleId && typeof record.reportingScaleId === 'string') {
          scaleIds.add(record.reportingScaleId);
        }
      });

      console.log('Fetching', scaleIds.size, 'unique scales');

      // Fetch all unique scales in parallel
      const scaleMap = new Map();
      await Promise.all(
        Array.from(scaleIds).map(async (scaleId) => {
          try {
            const scale = await fetchScaleById(scaleId);
            scaleMap.set(scaleId, scale);
          } catch (error) {
            console.error('Failed to fetch scale:', scaleId, error);
          }
        })
      );

      // Populate scale data for each record
      const recordsWithScales = allRecords.map(record => {
        // If scale is already populated, return as-is
        if (record.reportingScaleId && typeof record.reportingScaleId === 'object') {
          return record;
        }

        // If scale is just an ID, get it from the map
        if (record.reportingScaleId && typeof record.reportingScaleId === 'string') {
          const scale = scaleMap.get(record.reportingScaleId);
          if (scale) {
            return {
              ...record,
              reportingScaleId: scale,
            };
          }
        }

        return record;
      });

      console.log('Records with populated scales:', recordsWithScales.length);
      setAllJournalRecords(recordsWithScales);
    } catch (error) {
      console.error('Error loading all journal records:', error);

      // Handle 401 Unauthorized - logout user
      if (error.isUnauthorized || error.status === 401) {
        alert('Your session has expired. Please login again.');
        logout();
        return;
      }

      // Handle 429 Rate Limiting - keep existing data
      if (error.isRateLimited || error.status === 429) {
        console.warn('[Dashboard] Rate limited on all journal records');
        return;
      }

      setAllJournalRecords([]);
    }
  };

  const loadMonthData = async (year, month, forceRefresh = false) => {
    try {
      console.log('[Dashboard] loadMonthData - Loading data for:', year, month, 'forceRefresh:', forceRefresh);
      setIsLoading(true);
      setHasError(false);
      setIsRateLimited(false);

      // Fetch journal records and scale reviews with individual error handling
      const journalsPromise = fetchMonthJournals(year, month, forceRefresh).catch(error => {
        console.warn('Failed to fetch journals:', error);
        if (error.isRateLimited || error.status === 429) {
          throw error; // Re-throw rate limit errors to be caught by outer catch
        }
        return []; // Return empty array on other errors
      });

      const reviewsPromise = fetchScaleReviews(year, month, forceRefresh).catch(error => {
        console.warn('Failed to fetch scale reviews:', error);
        if (error.isRateLimited || error.status === 429) {
          throw error; // Re-throw rate limit errors to be caught by outer catch
        }
        return []; // Return empty array on other errors
      });

      // Fetch both in parallel
      const [journals, reviews] = await Promise.all([journalsPromise, reviewsPromise]);

      console.log('[Dashboard] loadMonthData - Fetched journals:', journals.length, 'records');
      console.log('[Dashboard] loadMonthData - Sample journal:', journals[0]);
      console.log('[Dashboard] loadMonthData - Fetched reviews:', reviews.length, 'records');

      setJournalRecords(journals);
      setScaleReviews(reviews);
      setCurrentDisplayMonth({ year, month });
    } catch (error) {
      console.error('Error loading month data:', error);

      // Handle 401 Unauthorized - logout user
      if (error.isUnauthorized || error.status === 401) {
        alert('Your session has expired. Please login again.');
        logout();
        return;
      }

      // Handle 429 Rate Limiting
      if (error.isRateLimited || error.status === 429) {
        console.warn('[Dashboard] Rate limited!');
        setIsRateLimited(true);
        // Set reset time to 15 minutes from now
        const resetTime = new Date();
        resetTime.setMinutes(resetTime.getMinutes() + 15);
        setRateLimitResetTime(resetTime);
        // Keep existing data if available, don't clear it
        return;
      }

      setHasError(true);
      setJournalRecords([]); // Set empty array to show zero state
      setScaleReviews([]);
    } finally {
      setIsLoading(false);
    }
  };

  const mergeJournalRecordIntoState = (record) => {
    const normalizedRecord = normalizeJournalRecord(record);

    if (!normalizedRecord?._id) {
      return;
    }

    setAllJournalRecords(prevRecords => {
      const withoutRecord = prevRecords.filter(item => item._id !== normalizedRecord._id);
      return [...withoutRecord, normalizedRecord].sort((a, b) => compareCalendarDates(a.journalDate, b.journalDate));
    });

    const journalParts = getCalendarDateParts(normalizedRecord.journalDate);
    if (!journalParts || journalParts.year !== currentDisplayMonth.year || journalParts.month + 1 !== currentDisplayMonth.month) {
      return;
    }

    setJournalRecords(prevRecords => {
      const withoutRecord = prevRecords.filter(item => item._id !== normalizedRecord._id);
      return [...withoutRecord, normalizedRecord].sort((a, b) => compareCalendarDates(a.journalDate, b.journalDate));
    });
  };

  // Handler for calendar month change
  const handleCalendarMonthChange = (year, month) => {
    console.log('Calendar month changed to:', year, month);
    loadMonthData(year, month, false); // Use cache when changing months
  };

  // Handler for pull-to-refresh
  const handleRefresh = async () => {
    console.log('[Dashboard] ===== PULL TO REFRESH TRIGGERED =====');
    setIsRefreshing(true);

    try {
      // Force refresh all data from server
      console.log('[Dashboard] Fetching fresh data from server...');
      await Promise.all([
        loadMonthData(currentDisplayMonth.year, currentDisplayMonth.month, true),
        loadActiveScale(true),
        loadAllJournalRecords(true),
      ]);
      console.log('[Dashboard] All data refreshed successfully');
    } catch (error) {
      console.error('[Dashboard] Error during refresh:', error);

      // Show alert for rate limiting during pull-to-refresh
      if (error.isRateLimited || error.status === 429) {
        Alert.alert(
          'Too Many Requests',
          'You\'ve made too many requests. Please wait 15 minutes before trying again.',
          [{ text: 'OK' }]
        );
      }
    } finally {
      console.log('[Dashboard] ===== PULL TO REFRESH COMPLETED =====');
      setIsRefreshing(false);
    }
  };

  // Check if today's journal exists
  const hasTodayJournal = () => {
    const today = new Date();

    console.log('[Dashboard] Checking if today has journal. Today:', today.toDateString());
    console.log('[Dashboard] journalRecords:', journalRecords.length, 'records');
    journalRecords.forEach(record => {
      console.log('[Dashboard] Record journalDate:', record.journalDate);
    });

    const hasJournal = journalRecords.some(record => {
      return isSameCalendarDay(record.journalDate, today);
    });

    console.log('[Dashboard] hasTodayJournal:', hasJournal);
    return hasJournal;
  };

  // Match the calendar's UTC-normalized reflection-day calculation.
  const getDaysUntilReflection = () => {
    if (!allJournalRecords || allJournalRecords.length === 0) {
      return null;
    }

    try {
      const sortedJournals = [...allJournalRecords].sort((a, b) => {
        return compareCalendarDates(a.journalDate, b.journalDate);
      });

      const firstJournalParts = getCalendarDateParts(sortedJournals[0].journalDate);
      if (!firstJournalParts) {
        return null;
      }

      const firstJournalUTC = Date.UTC(
        firstJournalParts.year,
        firstJournalParts.month,
        firstJournalParts.day
      );

      const today = new Date();
      const todayUTC = Date.UTC(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
      );

      const daysSinceFirst = Math.floor((todayUTC - firstJournalUTC) / (24 * 60 * 60 * 1000));
      const dayInPattern = daysSinceFirst % 7;

      if (daysSinceFirst < 6) {
        return 6 - daysSinceFirst;
      }

      return dayInPattern === 6 ? 0 : 6 - dayInPattern;
    } catch (error) {
      console.error('[Dashboard] Error calculating reflection day:', error);
      return null;
    }
  };

  // Check if today's scale review exists
  const getTodayScaleReview = () => {
    const today = new Date();

    return scaleReviews.find(review => {
      return isSameCalendarDay(review.time, today);
    }) || null;
  };

  const hasTodayScaleReview = () => {
    return !!getTodayScaleReview();
  };

  // Format date for todo display
  const formatDate = (date) => {
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    return date.toLocaleDateString('en-GB', options);
  };

  // Generate dynamic todo tasks
  const getTodoTasks = () => {
    const tasks = [];

    // Show "Journal your mood" if today's journal doesn't exist
    if (!hasTodayJournal()) {
      tasks.push({
        id: 1,
        date: formatDate(new Date()),
        task: 'Journal your mood',
        action: 'journalMood',
      });
    }

    return tasks;
  };

  const shouldShowReviewScaleTodoButton = getDaysUntilReflection() === 0 && !hasTodayScaleReview();
  const todoTasks = getTodoTasks();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Refs for onboarding spotlight
  const addEntryRef = useRef(null);
  const calendarRef = useRef(null);
  const trendsRef = useRef(null);
  const scalesRef = useRef(null);
  const scrollViewRef = useRef(null);

  const handleSubmitMoodJournal = async (data) => {
    // Prevent double submission
    if (isSubmitting) {
      console.log('[Journal] Already submitting, ignoring duplicate call');
      return;
    }

    setIsSubmitting(true);

    // Clear rate limit state when attempting a new submission
    setIsRateLimited(false);
    setRateLimitResetTime(null);

    // Extract all the details from each step
    const {
      moodValue,
      selectedOptions,
      mediaData,
      tagData,
      descriptionData,
      drawingData,
    } = data;

    try {
      // Ensure active scale is loaded
      let currentActiveScale = activeScale;
      if (!currentActiveScale || !currentActiveScale._id) {
        console.log('Active scale not loaded, fetching...');
        currentActiveScale = await fetchActiveScale();
        setActiveScale(currentActiveScale);
      }

      // Check if active scale exists
      if (!currentActiveScale || !currentActiveScale._id) {
        alert('No active reporting scale found. Please create a scale first.');
        return;
      }

      // Ensure tags is always an array
      console.log('[Journal] tagData before processing:', tagData, 'type:', typeof tagData);
      const tags = Array.isArray(tagData) ? tagData : (tagData ? [tagData] : []);
      console.log('[Journal] tags after processing:', tags);

      // Prepare journal entry data matching the API schema
      const journalEntry = {
        reportingScaleId: editingJournalData?.reportingScaleId?._id || editingJournalData?.reportingScaleId || currentActiveScale._id,
        reportedValue: moodValue,
        journalDate: editingJournalData?.journalDate || selectedJournalDate || new Date().toISOString(),
      };

      // Only add optional fields if they have values
      if (descriptionData && descriptionData.trim()) {
        journalEntry.description = descriptionData.trim();
      }

      if (tags && tags.length > 0) {
        journalEntry.tags = tags;
      }

      if (mediaData && Array.isArray(mediaData) && mediaData.length > 0) {
        journalEntry.mediaLinks = mediaData;
      }

      console.log(editingJournalId ? 'Updating' : 'Creating', 'journal entry:', journalEntry);

      // Update or create based on whether we're editing
      let result;
      if (editingJournalId) {
        result = await updateJournalEntry(editingJournalId, journalEntry);
        console.log('Mood journal updated successfully:', result);
      } else {
        result = await createJournalEntry(journalEntry);
        console.log('Mood journal saved successfully:', result);
      }

      mergeJournalRecordIntoState({
        ...journalEntry,
        ...result,
        _id: result?._id || result?.id || editingJournalId,
      });

      // Clear edit state and selected date
      setEditingJournalId(null);
      setEditingJournalData(null);
      setSelectedJournalDate(null);

      // Show success screen immediately
      setShowSuccess(true);

      // Reload month data in the background to update UI (includes journals and scale reviews)
      // Cache was already invalidated by the API call, so this will fetch fresh data
      loadMonthData(currentDisplayMonth.year, currentDisplayMonth.month, true);
      // Reload all journal records for trend visualizations
      loadAllJournalRecords(true);
    } catch (error) {
      console.error('Error saving mood journal:', error);

      // Handle 401 Unauthorized - logout user
      if (error.isUnauthorized || error.status === 401) {
        alert('Your session has expired. Please login again.');
        logout();
        return;
      }

      // Handle 429 Rate Limiting
      if (error.isRateLimited || error.status === 429) {
        setIsRateLimited(true);
        const resetTime = new Date();
        resetTime.setMinutes(resetTime.getMinutes() + 15);
        setRateLimitResetTime(resetTime);

        Alert.alert(
          'Too Many Requests',
          `You've made too many requests. Please wait 15 minutes before trying again.\n\nTry again after ${resetTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          [{ text: 'OK' }]
        );
        return;
      }

      // Show user-friendly error message
      const errorMessage = error.message || 'Failed to save journal entry. Please try again.';
      alert(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJournalMood = () => {
    // Clear any edit state when starting a new journal
    setEditingJournalId(null);
    setEditingJournalData(null);
    setSelectedJournalDate(null);
    setShowMoodJournal(true);
  };

  const handleMoodJournalBack = () => {
    setShowMoodJournal(false);
  };

  const handleMoodJournalClose = () => {
    setShowMoodJournal(false);
    // Clear edit state and selected date on close
    setEditingJournalId(null);
    setEditingJournalData(null);
    setSelectedJournalDate(null);
  };

  const handleMoodJournalNext = (value) => {
    console.log('[Dashboard] handleMoodJournalNext - isPhase2Enabled:', isPhase2Enabled, 'user.phase:', user?.phase);
    setMoodValue(value);
    setShowMoodJournal(false);

    // Phase 1: Skip mood details and submit directly
    if (!isPhase2Enabled) {
      console.log('[Dashboard] Phase 1 detected - submitting directly without details screen');
      // Create minimal mood data for Phase 1
      const phase1Data = {
        moodValue: value,
        selectedOptions: {},
        mediaData: null,
        tagData: [],
        descriptionData: '',
        drawingData: null,
      };
      handleSubmitMoodJournal(phase1Data);
    } else {
      console.log('[Dashboard] Phase 2 detected - showing details screen');
      // Phase 2: Show mood details screen
      setShowMoodDetails(true);
    }
  };

  const handleMoodDetailsBack = () => {
    setShowMoodDetails(false);
    setShowMoodJournal(true);
  };

  const handleMoodDetailsClose = () => {
    setShowMoodDetails(false);
    setShowMoodJournal(false);
    setEditingJournalId(null);
    setEditingJournalData(null);
    setSelectedJournalDate(null);
  };

  const handleMoodDetailsNext = (data) => {
    setMoodData(data);
    mergeJournalRecordIntoState(data.journal);
    // Journal was already submitted by MoodDetailsScreen (with media support).
    // Do NOT call handleSubmitMoodJournal here — that would create a duplicate entry.
    setEditingJournalId(null);
    setEditingJournalData(null);
    setSelectedJournalDate(null);
    setShowSuccess(true);
    // Refresh data in background (cache was invalidated by MoodDetailsScreen's API call)
    loadMonthData(currentDisplayMonth.year, currentDisplayMonth.month, true);
    loadAllJournalRecords(true);
  };

  const handleSuccessBackToDashboard = () => {
    setShowSuccess(false);
    setShowMoodDetails(false);
    setShowMoodJournal(false);
    setMoodValue(null);
    setMoodData(null);
    setEditingJournalId(null);
    setEditingJournalData(null);
    setSelectedJournalDate(null);

    // Refresh data when returning to dashboard (cache already invalidated)
    loadMonthData(currentDisplayMonth.year, currentDisplayMonth.month, true);
    loadAllJournalRecords(true);
  };

  const handleSuccessEditResponse = async () => {
    setShowSuccess(false);

    // Refresh data in the background to get the latest journal entry (cache already invalidated)
    loadMonthData(currentDisplayMonth.year, currentDisplayMonth.month, true);
    loadAllJournalRecords(true);

    // Keep the editing state and go back to mood journal screen
    // (editingJournalId, editingJournalData, and moodValue are already set)
    setShowMoodJournal(true);
  };

  const handleSignOut = () => {
    setShowMenu(false);
    logout();
  };

  const handleAccountSettings = () => {
    setShowMenu(false);
    setShowAccountSettings(true);
  };

  const handleReplayOnboarding = () => {
    setShowMenu(false);
    setShowOnboarding(true);
  };

  const handleWeeklyReview = () => {
    const todayScaleReview = getTodayScaleReview();

    if (todayScaleReview) {
      const answers = {
        question1: todayScaleReview.questions[0] || null,
        question2: todayScaleReview.questions[1] || null,
        question3: todayScaleReview.questions[2] || null,
        question4: todayScaleReview.questions[3] || null,
      };

      setEditingScaleReviewId(todayScaleReview._id);
      setWeeklyReviewAnswers(answers);
      setShowWeeklyReview(true);
      return;
    }

    setEditingScaleReviewId(null);
    setWeeklyReviewAnswers({
      question1: null,
      question2: null,
      question3: null,
      question4: null,
    });
    setShowWeeklyReview(true);
  };

  const handleWeeklyReviewBack = () => {
    setShowWeeklyReview(false);
  };

  const handleWeeklyReviewClose = () => {
    setShowWeeklyReview(false);
    setShowWeeklyQuestion1(false);
    setShowWeeklyQuestion2(false);
    setShowWeeklyQuestion3(false);
    setShowWeeklyQuestion4(false);
    setShowWeeklyCompletion(false);
    setShowChangeScale(false);
    setWeeklyReviewAnswers({
      question1: null,
      question2: null,
      question3: null,
      question4: null,
    });
  };

  const handleWeeklyReviewNext = () => {
    setShowWeeklyReview(false);
    setShowWeeklyQuestion1(true);
  };

  // Question 1 handlers
  const handleQuestion1Next = (answer) => {
    setWeeklyReviewAnswers({ ...weeklyReviewAnswers, question1: answer });
    setShowWeeklyQuestion1(false);
    setShowWeeklyQuestion2(true);
  };

  const handleQuestion1Back = () => {
    setShowWeeklyQuestion1(false);
    setShowWeeklyReview(true);
  };

  // Question 2 handlers
  const handleQuestion2Next = (answer) => {
    setWeeklyReviewAnswers({ ...weeklyReviewAnswers, question2: answer });
    setShowWeeklyQuestion2(false);
    setShowWeeklyQuestion3(true);
  };

  const handleQuestion2Back = () => {
    setShowWeeklyQuestion2(false);
    setShowWeeklyQuestion1(true);
  };

  // Question 3 handlers
  const handleQuestion3Next = (answer) => {
    setWeeklyReviewAnswers({ ...weeklyReviewAnswers, question3: answer });
    setShowWeeklyQuestion3(false);
    setShowWeeklyQuestion4(true);
  };

  const handleQuestion3Back = () => {
    setShowWeeklyQuestion3(false);
    setShowWeeklyQuestion2(true);
  };

  // Question 4 handlers
  const handleQuestion4Next = async (answer) => {
    // Prevent double submission
    if (isSubmittingReview) {
      console.log('[Review] Already submitting, ignoring duplicate call');
      return;
    }

    setIsSubmittingReview(true);

    const finalAnswers = { ...weeklyReviewAnswers, question4: answer };
    setWeeklyReviewAnswers(finalAnswers);

    // All questions completed - submit answers
    console.log('Weekly review completed with answers:', finalAnswers);

    // Submit to API
    try {
      await submitWeeklyReviewAnswers(finalAnswers);

      // Show completion screen
      setShowWeeklyQuestion4(false);
      setShowWeeklyCompletion(true);
    } catch (error) {
      console.error('Failed to submit weekly review:', error);
      // Continue to completion screen even if submission fails
      setShowWeeklyQuestion4(false);
      setShowWeeklyCompletion(true);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleQuestion4Back = () => {
    setShowWeeklyQuestion4(false);
    setShowWeeklyQuestion3(true);
  };

  // API submission function
  const submitWeeklyReviewAnswers = async (answers) => {
    try {
      if (!activeScale?._id) {
        throw new Error('No active scale found');
      }

      // Format the questions array from the answers object
      const questions = [
        answers.question1,
        answers.question2,
        answers.question3,
        answers.question4,
      ].filter(q => q !== null && q !== undefined);

      const reviewData = {
        reportingScaleId: activeScale._id,
        questions: questions,
      };

      let result;
      if (editingScaleReviewId) {
        // Update existing review
        console.log('Updating scale review:', editingScaleReviewId, reviewData);
        result = await updateScaleReview(editingScaleReviewId, reviewData);
        console.log('Scale review updated successfully:', result);
      } else {
        // Create new review
        console.log('Creating new scale review:', reviewData);
        result = await createScaleReview(reviewData);
        console.log('Scale review created successfully:', result);
      }

      // Clear editing state
      setEditingScaleReviewId(null);

      // Reload scale reviews for the current month (cache already invalidated)
      await loadMonthData(currentDisplayMonth.year, currentDisplayMonth.month, false);

      return result;
    } catch (error) {
      console.error('Error submitting weekly review:', error);

      // Handle 401 Unauthorized - logout user
      if (error.isUnauthorized || error.status === 401) {
        Alert.alert('Session Expired', 'Your session has expired. Please login again.');
        logout();
        return;
      }

      // Show error alert to user
      Alert.alert(
        'Submission Error',
        'Failed to submit your weekly review. Please try again.',
        [{ text: 'OK' }]
      );
      throw error;
    }
  };

  // Completion screen handlers
  const handleCompletionYes = () => {
    console.log('User wants to try a different scale');

    // Navigate to scale change screen (from weekly review context)
    setShowWeeklyCompletion(false);
    setShowChangeScale(true);
    setCreateScaleSource('weeklyReview'); // Track that we're in weekly review flow
  };

  const handleCompletionNo = () => {
    console.log('User wants to keep current scale');

    handleWeeklyReviewClose();
  };

  // Change scale screen handlers
  const handleUseSelectedScale = async (updatedScale) => {
    const startTime = Date.now();
    console.log('[Dashboard] handleUseSelectedScale called at:', startTime);
    console.log('[Dashboard] Updated scale passed from ChangeScale:', updatedScale);

    // If we received the updated scale from the API response, use it directly
    // This avoids a race condition where GET /scale/active returns 404
    if (updatedScale) {
      console.log('[Dashboard] Using scale from update response instead of fetching');
      setActiveScale(updatedScale);
      setIsLoadingScale(false);
      setHasScaleError(false);
    } else {
      // Fallback: Reload the active scale from the API
      console.log('[Dashboard] No scale provided, fetching from API');
      await loadActiveScale();
    }

    const afterLoadTime = Date.now();
    console.log('[Dashboard] Scale update completed in', afterLoadTime - startTime, 'ms');

    // If we're in weekly review flow, close everything
    if (createScaleSource === 'weeklyReview') {
      handleWeeklyReviewClose();
      setCreateScaleSource(null);
    } else {
      // Otherwise just close the change scale screen
      setShowChangeScale(false);
    }

    setChangeScaleSource(null);

    const endTime = Date.now();
    console.log('[Dashboard] handleUseSelectedScale total time:', endTime - startTime, 'ms');
  };

  const handleCreateNewScale = () => {
    // Navigate to OnboardingScreen4 to create new scale
    const previousSource = createScaleSource || 'changeScale';
    setCreateScaleSource(previousSource);
    setChangeScaleSource(null);
    setShowChangeScale(false);
    setShowCreateScale(true);
  };

  const handleChangeScaleClose = () => {
    // If we're in weekly review flow, close everything
    if (createScaleSource === 'weeklyReview') {
      handleWeeklyReviewClose();
      setCreateScaleSource(null);
    } else {
      // Otherwise just close the change scale screen
      setShowChangeScale(false);
    }

    setChangeScaleSource(null);
  };

  const handleTodoAction = (action) => {
    if (action === 'weeklyReview') {
      handleWeeklyReview();
    } else if (action === 'journalMood') {
      handleJournalMood();
    }
  };

  const handleViewAllScales = () => {
    setChangeScaleSource('dashboardViewAllScales');
    setShowChangeScale(true);
  };

  const handleReviewScaleFromScaleList = () => {
    setShowChangeScale(false);
    setChangeScaleSource(null);
    handleWeeklyReview();
  };

  const handleCreateScale = async () => {
    try {
      // Check if any scales exist for this user
      const existingScales = await fetchScaleRecords();

      if (existingScales && existingScales.length > 0) {
        // Scales exist, go to change scale screen
        console.log('User has', existingScales.length, 'existing scales, showing change scale screen');
        setShowChangeScale(true);
      } else {
        // No scales, go to create scale screen
        console.log('User has no scales, showing create scale screen');
        setCreateScaleSource('dashboard');
        setShowCreateScale(true);
      }
    } catch (error) {
      console.error('Error checking for existing scales:', error);
      // On error, default to create scale screen
      setCreateScaleSource('dashboard');
      setShowCreateScale(true);
    }
  };

  const handleCreateScaleBack = () => {
    setShowCreateScale(false);
    // If opened from change scale screen, go back to it
    if (createScaleSource === 'changeScale') {
      setShowChangeScale(true);
    }
    setCreateScaleSource(null);
  };

  const handleCreateScaleNext = async () => {
    // Scale created via OnboardingScreen4 - reload active scale (cache already invalidated)
    setShowCreateScale(false);
    setCreateScaleSource(null);
    await loadActiveScale(false);
  };

  const handleAccountSettingsBack = () => {
    setShowAccountSettings(false);
  };

  const handleCalendarJournalAction = async (date, isEdit, journalEntry = null) => {
    console.log('Calendar journal action:', { date, isEdit, journalEntry, isPhase2Enabled });

    if (isEdit) {
      // Use the specific journal entry passed, or find the first one for this date (fallback)
      let existingJournal = journalEntry;

      if (!existingJournal) {
        const selectedDate = new Date(date.year, date.month, date.dayNumber);
        selectedDate.setHours(0, 0, 0, 0);

        existingJournal = journalRecords.find(record => {
          return isSameCalendarDay(record.journalDate, selectedDate);
        });
      }

      if (existingJournal) {
        console.log('Found existing journal to edit:', existingJournal);

        // Fetch full journal details with description, tags, media, etc.
        try {
          console.log('Fetching full journal details for:', existingJournal._id);
          const fullJournalData = await fetchJournalById(existingJournal._id);
          console.log('Full journal data:', fullJournalData);

          let journalScale;
          let scaleId;

          // Get the scale ID from the journal
          if (fullJournalData.reportingScaleId && typeof fullJournalData.reportingScaleId === 'object') {
            // Backend populated the scale object
            console.log('Scale already populated in journal');
            journalScale = fullJournalData.reportingScaleId;
          } else if (fullJournalData.reportingScaleId && typeof fullJournalData.reportingScaleId === 'string') {
            // Backend returned just the ID, fetch the full scale
            scaleId = fullJournalData.reportingScaleId;
            console.log('Fetching scale by ID:', scaleId);
            journalScale = await fetchScaleById(scaleId);
            console.log('Fetched scale:', journalScale);
          } else {
            // No scale ID in journal - this shouldn't happen but handle it
            console.error('No reportingScaleId found in journal');
            Alert.alert(
              'Error',
              'Unable to load the scale used for this journal entry. Please try again or contact support.',
              [{ text: 'OK' }]
            );
            return;
          }

          if (!journalScale) {
            Alert.alert(
              'Error',
              'Failed to load the scale for this journal entry. Please try again.',
              [{ text: 'OK' }]
            );
            return;
          }

          console.log('Using scale for editing:', {
            min: journalScale.min,
            max: journalScale.max,
            interval: journalScale.interval,
            reportedValue: fullJournalData.reportedValue
          });

          setActiveScale(journalScale);

          // Set editing state AFTER loading scale with full journal data
          setEditingJournalId(fullJournalData._id);
          setEditingJournalData(fullJournalData);
          setMoodValue(fullJournalData.reportedValue);
        } catch (error) {
          console.error('Error loading journal details:', error);
          Alert.alert(
            'Error',
            'Failed to load the journal details. Please try again.',
            [{ text: 'OK' }]
          );
          return;
        }

        // Always show MoodJournalScreen first to allow user to see/edit the value
        // Then they can proceed to details if in Phase 2
        setShowMoodJournal(true);
      } else {
        console.warn('No journal found for this date');
        alert('No journal entry found for this date');
      }
    } else {
      // New journal entry - set the selected date
      setEditingJournalId(null);
      setEditingJournalData(null);

      // Create a date object for the selected date
      const selectedDate = new Date(date.year, date.month, date.dayNumber);
      setSelectedJournalDate(selectedDate.toISOString());

      setShowMoodJournal(true);
    }
  };

  const handleCalendarScaleReviewAction = (date, reviewData) => {
    console.log('Calendar scale review action:', { date, reviewData });

    if (reviewData) {
      // Edit existing review - prepopulate answers from reviewData.questions
      console.log('Editing scale review with data:', reviewData.questions, 'ID:', reviewData._id);

      // Map the questions array to the answers object format
      const answers = {
        question1: reviewData.questions[0] || null,
        question2: reviewData.questions[1] || null,
        question3: reviewData.questions[2] || null,
        question4: reviewData.questions[3] || null,
      };

      setEditingScaleReviewId(reviewData._id);
      setWeeklyReviewAnswers(answers);
      setShowWeeklyReview(true);
    } else {
      // Create new review - reset answers and editing state
      setEditingScaleReviewId(null);
      setWeeklyReviewAnswers({
        question1: null,
        question2: null,
        question3: null,
        question4: null,
      });
      setShowWeeklyReview(true);
    }
  };

  const handleViewJournal = (entry) => {
    console.log('View journal action:', entry);
    setViewingJournal(entry);
    setShowJournalView(true);
  };

  const handleCloseJournalView = () => {
    setShowJournalView(false);
    setViewingJournal(null);
  };

  const handleEditFromView = async (journalEntry) => {
    console.log('Edit from view screen:', journalEntry);

    // Close the view screen first
    setShowJournalView(false);
    setViewingJournal(null);

    // Use the same edit logic as calendar edit
    try {
      console.log('Fetching full journal details for:', journalEntry._id);
      const fullJournalData = await fetchJournalById(journalEntry._id);
      console.log('Full journal data:', fullJournalData);

      let journalScale;
      let scaleId;

      // Get the scale ID from the journal
      if (fullJournalData.reportingScaleId && typeof fullJournalData.reportingScaleId === 'object') {
        console.log('Scale already populated in journal');
        journalScale = fullJournalData.reportingScaleId;
      } else if (fullJournalData.reportingScaleId && typeof fullJournalData.reportingScaleId === 'string') {
        scaleId = fullJournalData.reportingScaleId;
        console.log('Fetching scale by ID:', scaleId);
        journalScale = await fetchScaleById(scaleId);
        console.log('Fetched scale:', journalScale);
      } else {
        console.error('No reportingScaleId found in journal');
        Alert.alert(
          'Error',
          'Unable to load the scale used for this journal entry. Please try again or contact support.',
          [{ text: 'OK' }]
        );
        return;
      }

      if (!journalScale) {
        Alert.alert(
          'Error',
          'Failed to load the scale for this journal entry. Please try again.',
          [{ text: 'OK' }]
        );
        return;
      }

      console.log('Using scale for editing:', {
        min: journalScale.min,
        max: journalScale.max,
        interval: journalScale.interval,
        reportedValue: fullJournalData.reportedValue
      });

      setActiveScale(journalScale);
      setEditingJournalId(fullJournalData._id);
      setEditingJournalData(fullJournalData);
      setMoodValue(fullJournalData.reportedValue);
      setShowMoodJournal(true);
    } catch (error) {
      console.error('Error loading journal details:', error);
      Alert.alert(
        'Error',
        'Failed to load the journal details. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  // Show journal view screen if active
  if (showJournalView && viewingJournal) {
    return (
      <JournalViewScreen
        journalId={viewingJournal._id}
        initialData={viewingJournal}
        onBack={handleCloseJournalView}
        onClose={handleCloseJournalView}
        onEdit={handleEditFromView}
      />
    );
  }

  // Show create scale screen if active
  if (showCreateScale) {
    return (
      <OnboardingScreen4
        onNext={handleCreateScaleNext}
        onBack={handleCreateScaleBack}
        useApi={true}
      />
    );
  }

  // Show change scale screen if active
  if (showChangeScale) {
    return (
      <ChangeReflectionScaleScreen
        currentScaleId={1}
        availableScales={[
          { id: 1, min: 1, max: 10, steps: 1, isActive: true },
          { id: 2, min: 1, max: 7, steps: 1, isActive: false },
          { id: 3, min: 1, max: 100, steps: 5, isActive: false },
        ]}
        onUseSelected={handleUseSelectedScale}
        onCreateNew={handleCreateNewScale}
        onReviewScale={changeScaleSource === 'dashboardViewAllScales' ? handleReviewScaleFromScaleList : undefined}
        onClose={handleChangeScaleClose}
      />
    );
  }

  // Show weekly completion screen if active
  if (showWeeklyCompletion) {
    return (
      <WeeklyReviewCompletionScreen
        onYes={handleCompletionYes}
        onNo={handleCompletionNo}
        onClose={handleWeeklyReviewClose}
      />
    );
  }

  // Show weekly question 4 screen if active
  if (showWeeklyQuestion4) {
    return (
      <WeeklyReviewQuestion4Screen
        activeScale={activeScale}
        initialAnswer={weeklyReviewAnswers.question4}
        onNext={handleQuestion4Next}
        onBack={handleQuestion4Back}
        onClose={handleWeeklyReviewClose}
        isSubmitting={isSubmittingReview}
      />
    );
  }

  // Show weekly question 3 screen if active
  if (showWeeklyQuestion3) {
    return (
      <WeeklyReviewQuestion3Screen
        activeScale={activeScale}
        initialAnswer={weeklyReviewAnswers.question3}
        onNext={handleQuestion3Next}
        onBack={handleQuestion3Back}
        onClose={handleWeeklyReviewClose}
      />
    );
  }

  // Show weekly question 2 screen if active
  if (showWeeklyQuestion2) {
    return (
      <WeeklyReviewQuestion2Screen
        activeScale={activeScale}
        initialAnswer={weeklyReviewAnswers.question2}
        onNext={handleQuestion2Next}
        onBack={handleQuestion2Back}
        onClose={handleWeeklyReviewClose}
      />
    );
  }

  // Show weekly question 1 screen if active
  if (showWeeklyQuestion1) {
    return (
      <WeeklyReviewQuestion1Screen
        activeScale={activeScale}
        initialAnswer={weeklyReviewAnswers.question1}
        onNext={handleQuestion1Next}
        onBack={handleQuestion1Back}
        onClose={handleWeeklyReviewClose}
      />
    );
  }

  // Show weekly review screen if active
  if (showWeeklyReview) {
    return (
      <WeeklyScaleReviewScreen
        activeScale={activeScale}
        onNext={handleWeeklyReviewNext}
        onBack={handleWeeklyReviewBack}
        onClose={handleWeeklyReviewClose}
      />
    );
  }

  // Show success screen if active
  if (showSuccess) {
    return (
      <SuccessScreen
        onBackToDashboard={handleSuccessBackToDashboard}
        onEditResponse={handleSuccessEditResponse}
        isEdit={editingJournalId !== null}
        journalDate={editingJournalData?.journalDate || selectedJournalDate}
      />
    );
  }

  // Show mood details screen if active
  if (showMoodDetails) {
    return (
      <MoodDetailsScreen
        moodValue={moodValue}
        activeScale={activeScale}
        initialData={editingJournalData}
        isEdit={!!editingJournalId}
        journalId={editingJournalId}
        onNext={handleMoodDetailsNext}
        onBack={handleMoodDetailsBack}
        onClose={handleMoodDetailsClose}
      />
    );
  }

  // Show mood journaling screen if active
  if (showMoodJournal) {
    return (
      <MoodJournalScreen
        activeScale={activeScale}
        initialValue={editingJournalData?.reportedValue}
        onNext={handleMoodJournalNext}
        onBack={handleMoodJournalBack}
        onClose={handleMoodJournalClose}
        isSubmitting={isSubmitting}
      />
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top || (Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0),
            paddingBottom: insets.bottom + 20,
          }
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary} // iOS spinner color
            colors={[colors.primary, colors.primaryDark]} // Android spinner colors
            progressBackgroundColor={colors.white} // Android background
            title="Pull to refresh" // iOS text (optional)
            titleColor={colors.textSecondary} // iOS text color
          />
        }
      >
          {/* Header */}
          <View style={styles.header}>
          <View style={styles.headerBrandSection}>
            <Logo size="small" />
            <TouchableOpacity
              style={styles.helpButton}
              onPress={handleReplayOnboarding}
              accessibilityRole="button"
              accessibilityLabel="Show dashboard tutorial"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="help-circle-outline" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.userSection} onPress={() => setShowMenu(true)}>
            <Text style={styles.userName}>{user?.name}</Text>
            <Ionicons name="chevron-down" size={16} color="#374151" />
          </TouchableOpacity>
        </View>

        {/* Dropdown Menu Modal */}
        <Modal
          visible={showMenu}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowMenu(false)}
        >
          <TouchableWithoutFeedback onPress={() => setShowMenu(false)}>
            <View style={styles.modalOverlay}>
              <TouchableWithoutFeedback>
                <View style={styles.menuContainer}>
                  <TouchableOpacity
                    style={styles.menuItem}
                    onPress={handleAccountSettings}
                  >
                    <Ionicons name="settings-outline" size={20} color="#374151" />
                    <Text style={styles.menuItemText}>Account settings</Text>
                  </TouchableOpacity>

                  <View style={styles.menuDivider} />

                  <TouchableOpacity
                    style={styles.menuItem}
                    onPress={handleSignOut}
                  >
                    <Ionicons name="log-out-outline" size={20} color="#EF4444" />
                    <Text style={[styles.menuItemText, styles.signOutText]}>Sign out</Text>
                  </TouchableOpacity>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        {/* To Dos Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>To dos</Text>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading...</Text>
            </View>
          ) : isRateLimited ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="time-outline" size={48} color={colors.error} />
              <Text style={styles.rateLimitTitle}>Too many requests</Text>
              <Text style={styles.rateLimitText}>
                You've made too many requests. Please wait 15 minutes before trying again.
              </Text>
              {rateLimitResetTime && (
                <Text style={styles.rateLimitTimer}>
                  Try again after {rateLimitResetTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              )}
            </View>
          ) : hasError ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="cloud-offline-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>Unable to load tasks</Text>
              <Text style={styles.zeroStateText}>Check your connection and try again</Text>
              <View style={{ marginTop: 16 }}>
                <Button
                  variant="primary"
                  title="Retry"
                  onPress={() => loadMonthData(currentDisplayMonth.year, currentDisplayMonth.month)}
                />
              </View>
            </View>
          ) : !shouldShowReviewScaleTodoButton && todoTasks.length === 0 ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="checkmark-circle-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>All caught up!</Text>
              <Text style={styles.zeroStateText}>You have no pending tasks for today</Text>
            </View>
          ) : (
            <>
              <Text style={styles.todoDate}>{formatDate(new Date())}</Text>
              {todoTasks.map((item) => (
                <View key={item.id}>
                  <Button
                    variant="primary"
                    title={item.task}
                    onPress={() => handleTodoAction(item.action)}
                    style={styles.todoButton}
                  />
                </View>
              ))}
              {shouldShowReviewScaleTodoButton ? (
                <Button
                  variant="primary"
                  title="Review my reflection scale"
                  onPress={handleWeeklyReview}
                  style={[styles.todoButton, styles.reviewScaleButton]}
                  textStyle={styles.reviewScaleButtonText}
                />
              ) : null}
            </>
          )}
        </View>

        {/* Your Reflection Scale Section */}
        <View ref={scalesRef} collapsable={false} style={styles.section}>
          <Text style={styles.sectionTitle}>Your reflection scale</Text>

          {isLoadingScale ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading scale...</Text>
            </View>
          ) : !activeScale ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons
                name={hasScaleError ? "cloud-offline-outline" : "options-outline"}
                size={48}
                color={colors.textTertiary}
              />
              <Text style={styles.zeroStateTitle}>
                {hasScaleError ? "Unable to load scale" : "No reflection scale set"}
              </Text>
              <Text style={styles.zeroStateText}>
                {hasScaleError
                  ? "Check your connection and try again"
                  : "Create a reflection scale to start tracking your wellbeing"}
              </Text>
              <View style={{ marginTop: 16 }}>
                {hasScaleError ? (
                  <Button
                    variant="primary"
                    title="Retry"
                    onPress={loadActiveScale}
                  />
                ) : (
                  <Button
                    variant="primary"
                    title="Set reflection scale"
                    onPress={handleCreateScale}
                  />
                )}
              </View>
            </View>
          ) : (
            <>
              <ScaleVisualizer
                min={activeScale.min}
                max={activeScale.max}
                steps={activeScale.interval}
              />

              <Button
                variant="primary"
                title="View all scales"
                onPress={handleViewAllScales}
              />
            </>
          )}
        </View>

        {/* Reflection Calendar Section */}
        <View ref={calendarRef} collapsable={false} style={styles.section}>
          {console.log('[Dashboard] Rendering calendar with allJournalRecords:', allJournalRecords.length, 'records')}
          {console.log('[Dashboard] Sample allJournalRecord:', allJournalRecords[0])}
          <ReflectionCalendar
            reflectionInterval={7}
            journalRecords={journalRecords}
            allJournalRecords={allJournalRecords}
            scaleReviews={scaleReviews}
            onMonthChange={handleCalendarMonthChange}
            onJournalAction={handleCalendarJournalAction}
            onViewJournal={handleViewJournal}
            onScaleReviewAction={handleCalendarScaleReviewAction}
          />

          {/* Add Entry Button */}
          <View ref={addEntryRef} collapsable={false} style={{ marginTop: 16 }}>
            <Button
              variant="primary"
              title="Add an entry"
              onPress={() => {
                setEditingJournalId(null);
                setEditingJournalData(null);
                setSelectedJournalDate(new Date().toISOString());
                setShowMoodJournal(true);
              }}
            />
          </View>

          {shouldShowReviewScaleTodoButton ? (
            <View style={{ marginTop: 12 }}>
              <Button
                variant="primary"
                title="Review my reflection scale"
                onPress={handleWeeklyReview}
                style={styles.reviewScaleButton}
                textStyle={styles.reviewScaleButtonText}
              />
            </View>
          ) : null}
        </View>

        {/* Journal Trends Section */}
        <View ref={trendsRef} collapsable={false} style={[styles.section, styles.trendsSection]}>
          <Text style={styles.sectionTitle}>Journal trends</Text>

          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading trends...</Text>
            </View>
          ) : allJournalRecords.length === 0 ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="analytics-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>No trends yet</Text>
              <Text style={styles.zeroStateText}>Start journaling to see your mood trends</Text>
            </View>
          ) : (
            <>
              {/* Scale Trend Visualization - Using real data */}
              <ScaleTrendVisualization data={allJournalRecords} />

              <JournalScoreCardGallery
                data={allJournalRecords}
                onCardPress={handleViewJournal}
                footerText="Tap to view the full journal entry"
              />
            </>
          )}
        </View>

      </ScrollView>

      {/* Dashboard Onboarding */}
      <DashboardOnboarding
        visible={showOnboarding}
        onComplete={() => setShowOnboarding(false)}
        refs={{
          addEntryRef,
          calendarRef,
          trendsRef,
          scalesRef,
        }}
        scrollViewRef={scrollViewRef}
      />

      {/* Account Settings Modal */}
      <Modal
        visible={showAccountSettings}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={handleAccountSettingsBack}
      >
        <AccountSettingsScreen onBack={handleAccountSettingsBack} />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerBrandSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  helpButton: {
    marginLeft: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSecondary,
    marginRight: 4,
  },
  section: {
    backgroundColor: colors.backgroundCard,
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  trendsSection: {
    paddingBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  graphContainer: {
    marginBottom: 16,
  },
  sliderGraph: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 80,
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  sliderBar: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  sliderHandle: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.white,
  },
  barGraph: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 80,
    backgroundColor: colors.primaryLight,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  barContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bar: {
    width: 8,
    borderRadius: 4,
  },
  scaleInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  scaleInfoText: {
    fontSize: 14,
    color: colors.textTertiary,
    fontWeight: '500',
  },
  sliderContainer: {
    marginBottom: 16,
  },
  sliderTrack: {
    height: 6,
    backgroundColor: colors.primaryLight,
    borderRadius: 3,
    position: 'relative',
  },
  sliderThumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    backgroundColor: colors.white,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.primary,
    top: -7,
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  sliderLabel: {
    fontSize: 14,
    color: colors.textTertiary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.modalOverlay,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 60,
    paddingRight: 20,
  },
  menuContainer: {
    backgroundColor: colors.white,
    borderRadius: 12,
    minWidth: 200,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  menuItemText: {
    fontSize: 16,
    color: colors.textSecondary,
    marginLeft: 12,
    fontWeight: '500',
  },
  signOutText: {
    color: colors.error,
  },
  menuDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginHorizontal: 8,
  },
  todoDate: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: 12,
    marginBottom: 8,
  },
  todoButton: {
    marginBottom: 12,
  },
  reviewScaleButton: {
    backgroundColor: colors.success,
  },
  reviewScaleButtonText: {
    color: colors.white,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.textTertiary,
  },
  zeroStateContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zeroStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: 16,
    marginBottom: 8,
  },
  zeroStateText: {
    fontSize: 14,
    color: colors.textTertiary,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  rateLimitTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.error,
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  rateLimitText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 20,
    lineHeight: 20,
  },
  rateLimitTimer: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: 12,
    textAlign: 'center',
  },
}); 