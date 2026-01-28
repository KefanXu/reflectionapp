import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Modal,
  TouchableWithoutFeedback,
  Platform,
  StatusBar,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from './AuthContext';
import { usePhase } from './PhaseContext';
import MoodJournalScreen from './MoodJournalScreen';
import MoodDetailsScreen from './MoodDetailsScreen';
import SuccessScreen from './SuccessScreen';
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
import NormalizedValueVisualization from './components/NormalizedValueVisualization';
import ReflectionCalendar from './components/ReflectionCalendar';
import Button from './components/Button';
import colors from './constants/colors';
import calendarData from './data/calendarData.json';
import { fetchMonthJournals, createJournalEntry, updateJournalEntry, fetchScaleReviews, fetchActiveScale, fetchScaleById } from './utils/api';

export default function DashboardScreen() {
  const { user, logout } = useAuth();
  const { isPhase2Enabled } = usePhase();
  const [showMoodJournal, setShowMoodJournal] = useState(false);
  const [showMoodDetails, setShowMoodDetails] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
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

  // API data state
  const [journalRecords, setJournalRecords] = useState([]);
  const [scaleReviews, setScaleReviews] = useState([]);
  const [activeScale, setActiveScale] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingScale, setIsLoadingScale] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [hasScaleError, setHasScaleError] = useState(false);
  const [currentDisplayMonth, setCurrentDisplayMonth] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1
  });

  // Calendar data from JSON file (no longer needed - using API data)
  // const completedDays = calendarData.completedDays;

  // Fetch journal records and scale reviews for current month
  useEffect(() => {
    loadMonthData(currentDisplayMonth.year, currentDisplayMonth.month);
    loadActiveScale();
  }, []);

  // Load active reflection scale
  const loadActiveScale = async () => {
    try {
      setIsLoadingScale(true);
      setHasScaleError(false);

      const scale = await fetchActiveScale();
      setActiveScale(scale);
    } catch (error) {
      console.error('Error loading active scale:', error);

      // Handle 401 Unauthorized - logout user
      if (error.isUnauthorized || error.status === 401) {
        alert('Your session has expired. Please login again.');
        logout();
        return;
      }

      setHasScaleError(true);
      setActiveScale(null);
    } finally {
      setIsLoadingScale(false);
    }
  };

  const loadMonthData = async (year, month) => {
    try {
      setIsLoading(true);
      setHasError(false);

      // Fetch journal records and scale reviews with individual error handling
      const journalsPromise = fetchMonthJournals(year, month).catch(error => {
        console.warn('Failed to fetch journals:', error);
        return []; // Return empty array on error
      });

      const reviewsPromise = fetchScaleReviews(year, month).catch(error => {
        console.warn('Failed to fetch scale reviews:', error);
        return []; // Return empty array on error
      });

      // Fetch both in parallel
      const [journals, reviews] = await Promise.all([journalsPromise, reviewsPromise]);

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

      setHasError(true);
      setJournalRecords([]); // Set empty array to show zero state
      setScaleReviews([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Handler for calendar month change
  const handleCalendarMonthChange = (year, month) => {
    console.log('Calendar month changed to:', year, month);
    loadMonthData(year, month);
  };

  // Check if today's journal exists
  const hasTodayJournal = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return journalRecords.some(record => {
      const journalDate = new Date(record.journalDate);
      journalDate.setHours(0, 0, 0, 0);
      return journalDate.getTime() === today.getTime();
    });
  };

  // Check if today is a weekly review day (Saturday)
  const isTodayWeeklyReviewDay = () => {
    const today = new Date();
    return today.getDay() === 6; // 6 = Saturday
  };

  // Check if today's scale review exists
  const hasTodayScaleReview = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return scaleReviews.some(review => {
      const reviewDate = new Date(review.time);
      reviewDate.setHours(0, 0, 0, 0);
      return reviewDate.getTime() === today.getTime();
    });
  };

  // Format date for todo display
  const formatDate = (date) => {
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    return date.toLocaleDateString('en-GB', options);
  };

  // Generate dynamic todo tasks
  const getTodoTasks = () => {
    const tasks = [];
    const today = new Date();

    // Show "Weekly scale review" only if today is Saturday AND review doesn't exist
    if (isTodayWeeklyReviewDay() && !hasTodayScaleReview()) {
      tasks.push({
        id: 1,
        date: formatDate(today),
        task: 'Weekly scale review',
        action: 'weeklyReview',
      });
    }

    // Show "Journal your mood" if today's journal doesn't exist
    if (!hasTodayJournal()) {
      tasks.push({
        id: 2,
        date: formatDate(today),
        task: 'Journal your mood',
        action: 'journalMood',
      });
    }

    return tasks;
  };

  const todoTasks = getTodoTasks();

  const handleSubmitMoodJournal = async (data) => {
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

      // Prepare journal entry data matching the API schema
      const journalEntry = {
        reportingScaleId: editingJournalData?.reportingScaleId?._id || editingJournalData?.reportingScaleId || currentActiveScale._id,
        reportedValue: moodValue,
        journalDate: editingJournalData?.journalDate || new Date().toISOString(),
        description: descriptionData || '',
        tags: tagData || [],
        mediaLinks: mediaData || [],
        // Add drawing data if needed
        // drawing: drawingData,
      };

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

      // Clear edit state
      setEditingJournalId(null);
      setEditingJournalData(null);

      // Show success screen immediately
      setShowSuccess(true);

      // Reload month data in the background to update UI (includes journals and scale reviews)
      loadMonthData(currentDisplayMonth.year, currentDisplayMonth.month);
    } catch (error) {
      console.error('Error saving mood journal:', error);

      // Handle 401 Unauthorized - logout user
      if (error.isUnauthorized || error.status === 401) {
        alert('Your session has expired. Please login again.');
        logout();
        return;
      }

      // Show user-friendly error message
      const errorMessage = error.message || 'Failed to save journal entry. Please try again.';
      alert(errorMessage);
    }
  };

  const handleJournalMood = () => {
    // Clear any edit state when starting a new journal
    setEditingJournalId(null);
    setEditingJournalData(null);
    setShowMoodJournal(true);
  };

  const handleMoodJournalBack = () => {
    setShowMoodJournal(false);
  };

  const handleMoodJournalClose = () => {
    setShowMoodJournal(false);
    // Clear edit state on close
    setEditingJournalId(null);
    setEditingJournalData(null);
  };

  const handleMoodJournalNext = (value) => {
    setMoodValue(value);
    setShowMoodJournal(false);

    // Phase 1: Skip mood details and submit directly
    if (!isPhase2Enabled) {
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
  };

  const handleMoodDetailsNext = (data) => {
    setMoodData(data);
    handleSubmitMoodJournal(data);
  };

  const handleSuccessBackToDashboard = () => {
    setShowSuccess(false);
    setShowMoodDetails(false);
    setShowMoodJournal(false);
    setMoodValue(null);
    setMoodData(null);
    setEditingJournalId(null);
    setEditingJournalData(null);
  };

  const handleSuccessEditResponse = () => {
    setShowSuccess(false);
    setShowMoodDetails(false);
    setMoodValue(null);
    setMoodData(null);
    // Go back to mood journal screen to edit (keep editing state)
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

  const handleWeeklyReview = () => {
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
  const handleQuestion4Next = (answer) => {
    const finalAnswers = { ...weeklyReviewAnswers, question4: answer };
    setWeeklyReviewAnswers(finalAnswers);

    // All questions completed - submit answers
    console.log('Weekly review completed with answers:', finalAnswers);
    // TODO: Submit answers to API

    // Show completion screen
    setShowWeeklyQuestion4(false);
    setShowWeeklyCompletion(true);
  };

  const handleQuestion4Back = () => {
    setShowWeeklyQuestion4(false);
    setShowWeeklyQuestion3(true);
  };

  // API submission function
  const submitWeeklyReviewAnswers = async (answers, wantsToChangeScale) => {
    try {
      // TODO: Replace with your actual API endpoint
      const response = await fetch('YOUR_API_ENDPOINT/weekly-review', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Add authorization header if needed
          // 'Authorization': `Bearer ${userToken}`,
        },
        body: JSON.stringify({
          userId: user?.id,
          answers: answers,
          wantsToChangeScale: wantsToChangeScale,
          timestamp: new Date().toISOString(),
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to submit weekly review');
      }

      const result = await response.json();
      console.log('Weekly review submitted successfully:', result);
      return result;
    } catch (error) {
      console.error('Error submitting weekly review:', error);
      // Handle error (show alert, etc.)
      throw error;
    }
  };

  // Completion screen handlers
  const handleCompletionYes = async () => {
    console.log('User wants to try a different scale');

    // Submit answers to API
    try {
      await submitWeeklyReviewAnswers(weeklyReviewAnswers, true);
    } catch (error) {
      console.error('Failed to submit answers:', error);
    }

    // Navigate to scale change screen
    setShowWeeklyCompletion(false);
    setShowChangeScale(true);
  };

  const handleCompletionNo = async () => {
    console.log('User wants to keep current scale');

    // Submit answers to API
    try {
      await submitWeeklyReviewAnswers(weeklyReviewAnswers, false);
    } catch (error) {
      console.error('Failed to submit answers:', error);
    }

    handleWeeklyReviewClose();
  };

  // Change scale screen handlers
  const handleUseSelectedScale = async () => {
    const startTime = Date.now();
    console.log('[Dashboard] handleUseSelectedScale called at:', startTime);

    // Reload the active scale from the API to get fresh data
    await loadActiveScale();

    const afterLoadTime = Date.now();
    console.log('[Dashboard] loadActiveScale completed in', afterLoadTime - startTime, 'ms');

    handleWeeklyReviewClose();

    const endTime = Date.now();
    console.log('[Dashboard] handleUseSelectedScale total time:', endTime - startTime, 'ms');
  };

  const handleCreateNewScale = () => {
    // Navigate to OnboardingScreen4 to create new scale
    setCreateScaleSource('changeScale');
    setShowChangeScale(false);
    setShowCreateScale(true);
  };

  const handleChangeScaleClose = () => {
    handleWeeklyReviewClose();
  };

  const handleTodoAction = (action) => {
    if (action === 'weeklyReview') {
      handleWeeklyReview();
    } else if (action === 'journalMood') {
      handleJournalMood();
    }
  };

  const handleViewAllScales = () => {
    setShowChangeScale(true);
  };

  const handleCreateScale = () => {
    setCreateScaleSource('dashboard');
    setShowCreateScale(true);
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
    // Scale created via OnboardingScreen4 - reload active scale
    setShowCreateScale(false);
    setCreateScaleSource(null);
    await loadActiveScale();
  };

  const handleAccountSettingsBack = () => {
    setShowAccountSettings(false);
  };

  const handleCalendarJournalAction = async (date, isEdit) => {
    console.log('Calendar journal action:', { date, isEdit, isPhase2Enabled });

    if (isEdit) {
      // Find the existing journal entry for this date
      const selectedDate = new Date(date.year, date.month, date.dayNumber);
      selectedDate.setHours(0, 0, 0, 0);

      const existingJournal = journalRecords.find(record => {
        const journalDate = new Date(record.journalDate);
        journalDate.setHours(0, 0, 0, 0);
        return journalDate.getTime() === selectedDate.getTime();
      });

      if (existingJournal) {
        console.log('Found existing journal to edit:', existingJournal);

        // Fetch the scale that was used for this journal
        try {
          let journalScale;
          let scaleId;

          // Get the scale ID from the journal
          if (existingJournal.reportingScaleId && typeof existingJournal.reportingScaleId === 'object') {
            // Backend populated the scale object
            console.log('Scale already populated in journal');
            journalScale = existingJournal.reportingScaleId;
          } else if (existingJournal.reportingScaleId && typeof existingJournal.reportingScaleId === 'string') {
            // Backend returned just the ID, fetch the full scale
            scaleId = existingJournal.reportingScaleId;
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
            reportedValue: existingJournal.reportedValue
          });

          setActiveScale(journalScale);
        } catch (error) {
          console.error('Error loading scale for journal:', error);
          Alert.alert(
            'Error',
            'Failed to load the scale for this journal entry. Please try again.',
            [{ text: 'OK' }]
          );
          return;
        }

        // Set editing state AFTER loading scale
        setEditingJournalId(existingJournal._id);
        setEditingJournalData(existingJournal);
        setMoodValue(existingJournal.reportedValue);

        // Always show MoodJournalScreen first to allow user to see/edit the value
        // Then they can proceed to details if in Phase 2
        setShowMoodJournal(true);
      } else {
        console.warn('No journal found for this date');
        alert('No journal entry found for this date');
      }
    } else {
      // New journal entry
      setEditingJournalId(null);
      setEditingJournalData(null);
      setShowMoodJournal(true);
    }
  };

  // Show account settings screen if active
  if (showAccountSettings) {
    return (
      <AccountSettingsScreen onBack={handleAccountSettingsBack} />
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
        initialAnswer={weeklyReviewAnswers.question4}
        onNext={handleQuestion4Next}
        onBack={handleQuestion4Back}
        onClose={handleWeeklyReviewClose}
      />
    );
  }

  // Show weekly question 3 screen if active
  if (showWeeklyQuestion3) {
    return (
      <WeeklyReviewQuestion3Screen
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
      />
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Logo size="small" />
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
          ) : todoTasks.length === 0 ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="checkmark-circle-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>All caught up!</Text>
              <Text style={styles.zeroStateText}>You have no pending tasks for today</Text>
            </View>
          ) : (
            todoTasks.map((item, index) => {
              const showDate = index === 0 || todoTasks[index - 1].date !== item.date;
              return (
                <View key={item.id}>
                  {showDate && (
                    <Text style={styles.todoDate}>{item.date}</Text>
                  )}
                  <Button
                    variant="primary"
                    title={item.task}
                    onPress={() => handleTodoAction(item.action)}
                    style={styles.todoButton}
                  />
                </View>
              );
            })
          )}
        </View>

        {/* Journal Trends Section */}
        <View style={[styles.section, styles.trendsSection]}>
          <Text style={styles.sectionTitle}>Journal trends</Text>

          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading trends...</Text>
            </View>
          ) : (
            <>
              {/* Scale Trend Visualization - Using dummy data temporarily */}
              <ScaleTrendVisualization data={null} />

              {/* Normalized Value Visualization - Using dummy data temporarily */}
              <NormalizedValueVisualization data={null} />
            </>
          )}
        </View>

        {/* Reflection Calendar Section */}
        <View style={styles.section}>
          <ReflectionCalendar
            reflectionInterval={7}
            journalRecords={journalRecords}
            onMonthChange={handleCalendarMonthChange}
            onJournalAction={handleCalendarJournalAction}
          />
        </View>

        {/* Your Reflection Scale Section */}
        <View style={styles.section}>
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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 16,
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
    borderRadius: 12,
    padding: 20,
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
    shadowColor: colors.black,
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.1,
    shadowRadius: 0,
    elevation: 8,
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
}); 