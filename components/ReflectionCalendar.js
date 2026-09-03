import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Modal, TouchableWithoutFeedback, ScrollView, Animated } from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import CalendarDay from './CalendarDay';
import Button from './Button';
import colors from '../constants/colors';
import { usePhase } from '../PhaseContext';
import { addCalendarDays, compareCalendarDates, getCalendarDateParts, getDaysBetweenCalendarDates, isSameCalendarDay } from '../utils/dateUtils';

const CheckIcon = ({ color = '#111827', size = 16 }) => (
  <Svg width={size} height={size} viewBox="0 0 22 22" fill="none">
    <Path
      d="M18.3333 5.5L8.24996 15.5833L3.66663 11"
      stroke={color}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function ReflectionCalendar({
  completedDays = [],
  reflectionInterval = 7, // Number of days between reflections (e.g., 7 for weekly)
  journalRecords = [], // Array of journal records from API (current month)
  allJournalRecords = [], // Array of ALL journal records from API (for calculating review days)
  scaleReviews = [], // Array of scale review records from API
  onMonthChange, // Callback when month changes: (year, month) => void
  onJournalAction, // Callback when user wants to journal: (date, isEdit) => void
  onViewJournal, // Callback when user wants to view journal details: (entry) => void
  onScaleReviewAction, // Callback when user wants to do scale review: (date, reviewData) => void
  readOnly = false, // Read-only mode for researcher/admin view
}) {
  const { isPhase2Enabled } = usePhase();
  const [monthOffset, setMonthOffset] = useState(0); // 0 = current month, -1 = prev month, +1 = next month
  const [selectedDate, setSelectedDate] = useState(null); // {dayNumber, month, year, isCompleted, isReflectionDay}
  const [slideAnim] = useState(new Animated.Value(500)); // Start off-screen
  // Get current date info
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();
  const currentDayOfMonth = today.getDate();

  // Calculate the reference date based on month offset
  const referenceDate = new Date(today);
  referenceDate.setMonth(today.getMonth() + monthOffset);

  const formatScoreValue = (value) => {
    if (typeof value !== 'number') {
      const numericValue = Number(value);
      if (!Number.isFinite(numericValue)) {
        return '--';
      }

      return Number.isInteger(numericValue)
        ? String(numericValue)
        : Number(numericValue.toFixed(1)).toString();
    }

    return Number.isInteger(value)
      ? String(value)
      : Number(value.toFixed(1)).toString();
  };

  const getScaleId = (entry) => {
    if (!entry?.reportingScaleId) {
      return null;
    }

    if (typeof entry.reportingScaleId === 'object') {
      return entry.reportingScaleId._id || null;
    }

    return entry.reportingScaleId;
  };

  const getPopulatedScaleForEntry = (entry) => {
    if (!entry?.reportingScaleId) {
      return null;
    }

    if (typeof entry.reportingScaleId === 'object' && typeof entry.reportingScaleId.max === 'number') {
      return entry.reportingScaleId;
    }

    const matchingFullRecord = allJournalRecords.find((record) => record?._id === entry?._id);
    if (
      matchingFullRecord?.reportingScaleId &&
      typeof matchingFullRecord.reportingScaleId === 'object' &&
      typeof matchingFullRecord.reportingScaleId.max === 'number'
    ) {
      return matchingFullRecord.reportingScaleId;
    }

    const scaleId = getScaleId(entry);
    if (!scaleId) {
      return null;
    }

    const matchingScaleRecord = allJournalRecords.find((record) => {
      const recordScaleId = getScaleId(record);
      return recordScaleId === scaleId &&
        record?.reportingScaleId &&
        typeof record.reportingScaleId === 'object' &&
        typeof record.reportingScaleId.max === 'number';
    });

    return matchingScaleRecord?.reportingScaleId || null;
  };

  const getScaleMaxValue = (entry) => {
    const populatedScale = getPopulatedScaleForEntry(entry);

    if (populatedScale && typeof populatedScale.max === 'number') {
      return formatScoreValue(populatedScale.max);
    }

    return null;
  };

  const getJournalEntriesByDay = () => {
    const displayedMonth = referenceDate.getMonth();
    const displayedYear = referenceDate.getFullYear();
    const entriesByDay = new Map();

    journalRecords
      .filter(record => {
        const journalDate = getCalendarDateParts(record.journalDate);
        return journalDate?.month === displayedMonth &&
               journalDate?.year === displayedYear;
      })
      .forEach(record => {
        const dayOfMonth = getCalendarDateParts(record.journalDate)?.day;
        if (!dayOfMonth) {
          return;
        }
        if (!entriesByDay.has(dayOfMonth)) {
          entriesByDay.set(dayOfMonth, []);
        }
        entriesByDay.get(dayOfMonth).push(record);
      });

    entriesByDay.forEach((entries, dayOfMonth) => {
      entries.sort((a, b) => {
        const dateA = new Date(a.created || a.createdAt || a.journalDate);
        const dateB = new Date(b.created || b.createdAt || b.journalDate);
        return dateA - dateB;
      });
      entriesByDay.set(dayOfMonth, entries);
    });

    return entriesByDay;
  };

  // Convert journal records to completed days for the current displayed month
  const getCompletedDaysFromJournals = () => {
    const displayedMonth = referenceDate.getMonth();
    const displayedYear = referenceDate.getFullYear();

    const completed = journalRecords
      .filter(record => {
        const journalDate = getCalendarDateParts(record.journalDate);
        return journalDate?.month === displayedMonth &&
               journalDate?.year === displayedYear;
      })
      .map(record => getCalendarDateParts(record.journalDate)?.day)
      .filter(Boolean);

    console.log('Completed days from API:', {
      displayedMonth: displayedMonth + 1,
      displayedYear,
      totalRecords: journalRecords.length,
      completedDays: completed
    });

    return completed;
  };

  const completedDaysForMonth = getCompletedDaysFromJournals();
  const journalEntriesByDay = getJournalEntriesByDay();

  // Get completed review days from scale reviews
  const getCompletedReviewDays = () => {
    const displayedMonth = referenceDate.getMonth();
    const displayedYear = referenceDate.getFullYear();

    const completed = scaleReviews
      .filter(review => {
        const reviewDate = getCalendarDateParts(review.time);
        return reviewDate?.month === displayedMonth &&
               reviewDate?.year === displayedYear;
      })
      .map(review => getCalendarDateParts(review.time)?.day)
      .filter(Boolean);

    console.log('Completed review days from API:', {
      displayedMonth: displayedMonth + 1,
      displayedYear,
      completedReviewDays: completed
    });

    return completed;
  };

  const completedReviewDays = getCompletedReviewDays();

  // Calculate which days are review days (every 7 days from first journal entry)
  const getReviewDaysForMonth = () => {
    const displayedMonth = referenceDate.getMonth();
    const displayedYear = referenceDate.getFullYear();

    console.log('[ReviewDays] Starting calculation for:', displayedMonth + 1, '/', displayedYear);
    console.log('[ReviewDays] allJournalRecords:', allJournalRecords);

    if (!allJournalRecords || allJournalRecords.length === 0) {
      console.log('[ReviewDays] No journal records, no review days');
      return [];
    }

    try {
      // Find the first journal entry ever (earliest date) from ALL records
      console.log('[ReviewDays] Sorting', allJournalRecords.length, 'journal records');

      const sortedJournals = [...allJournalRecords].sort((a, b) => {
        return compareCalendarDates(a.journalDate, b.journalDate);
      });

      console.log('[ReviewDays] First journal record:', sortedJournals[0]);

      const firstJournalDateString = sortedJournals[0].journalDate;
      console.log('[ReviewDays] First journal journalDate string:', firstJournalDateString);

      const firstJournalDate = getCalendarDateParts(firstJournalDateString);
      console.log('[ReviewDays] First journal date parts:', firstJournalDate);
      console.log('[ReviewDays] First journal date valid?', !!firstJournalDate);

      if (!firstJournalDate) {
        console.error('[ReviewDays] Invalid date from journalDate:', firstJournalDateString);
        return [];
      }

      console.log('[ReviewDays] First journal entry date:', firstJournalDateString);

      // Calculate review days: every 7 days starting on the 7th day (6 days AFTER first journal date)
      const reviewDays = [];
      const monthStart = new Date(displayedYear, displayedMonth, 1);
      const monthEnd = new Date(displayedYear, displayedMonth + 1, 0);

      console.log('[ReviewDays] Month range:', monthStart.toISOString(), 'to', monthEnd.toISOString());

      // First review is on the 7th day (6 days after the first journal)
      const firstReviewDate = addCalendarDays(firstJournalDateString, 6);
      if (!firstReviewDate) {
        return [];
      }

      const daysFromFirstReviewToMonthStart = getDaysBetweenCalendarDates(firstReviewDate, monthStart);

      console.log('[ReviewDays] First review date:', firstReviewDate?.toISOString(), 'days to month start:', daysFromFirstReviewToMonthStart);

      // Calculate how many 7-day cycles have passed since first review day
      let cyclesSinceFirstReview = Math.floor((daysFromFirstReviewToMonthStart || 0) / 7);
      if (cyclesSinceFirstReview < 0) cyclesSinceFirstReview = 0;

      console.log('[ReviewDays] Cycles since first review:', cyclesSinceFirstReview);

      // Start from the first review day in or after this month
      let reviewDate = addCalendarDays(firstReviewDate, cyclesSinceFirstReview * 7);

      console.log('[ReviewDays] Starting review date:', reviewDate?.toISOString());

      // Collect all review days in this month
      let iterations = 0;
      const maxIterations = 10; // Safety limit (max ~2.5 months)

      while (reviewDate && compareCalendarDates(reviewDate, monthEnd) <= 0 && iterations < maxIterations) {
        console.log('[ReviewDays] Iteration', iterations, '- Review date:', reviewDate.toISOString());

        if (compareCalendarDates(reviewDate, monthStart) >= 0 && compareCalendarDates(reviewDate, monthEnd) <= 0) {
          const dayOfMonth = reviewDate.getDate();
          console.log('[ReviewDays] Adding day:', dayOfMonth);
          reviewDays.push(dayOfMonth);
        }

        reviewDate = addCalendarDays(reviewDate, 7);
        iterations++;
      }

      console.log('[ReviewDays] Final review days:', reviewDays);

      return reviewDays;
    } catch (error) {
      console.error('[ReviewDays] Error calculating review days:', error);
      console.error('[ReviewDays] Error stack:', error.stack);
      return [];
    }
  };

  const reviewDaysForMonth = getReviewDaysForMonth();

  // Week day labels
  const weekDays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  // Month names for display
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                      'July', 'August', 'September', 'October', 'November', 'December'];

  // Calculate start date - first day of the month, then go back to Sunday of that week
  const startDate = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);
  const firstDayOfWeek = startDate.getDay(); // 0 = Sunday, 1 = Monday, etc.
  startDate.setDate(startDate.getDate() - firstDayOfWeek); // Go back to Sunday

  // Calculate how many weeks we need (usually 5, sometimes 6)
  const lastDayOfMonth = new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 0);
  const lastDayOfWeek = lastDayOfMonth.getDay();
  const daysInMonth = lastDayOfMonth.getDate();

  // Calculate total weeks needed
  const totalDaysNeeded = firstDayOfWeek + daysInMonth;
  const weeksNeeded = Math.ceil(totalDaysNeeded / 7);
  const totalCells = weeksNeeded * 7;

  const calendarDays = [];

  // Fill the grid with dates
  for (let i = 0; i < totalCells; i++) {
    const columnIndex = i % 7; // 0-6, where 6 is Saturday (last column)

    // Calculate the date for this cell
    const cellDate = new Date(startDate);
    cellDate.setDate(startDate.getDate() + i);

    const cellDayOfMonth = cellDate.getDate();
    const cellMonth = cellDate.getMonth();
    const cellYear = cellDate.getFullYear();

    // Check if this day is in the current displayed month (not overflow)
    const isCurrentMonth = cellMonth === referenceDate.getMonth() &&
                          cellYear === referenceDate.getFullYear();

    // Check if this date is today
    const isToday = cellDayOfMonth === currentDayOfMonth &&
                    cellMonth === currentMonth &&
                    cellYear === currentYear;

    // Check if this date is in the future
    const isFuture = cellDate > today;

    // Check if this date is in the past
    const isPast = cellDate < today && !isToday;

    // Reflection days are no longer hardcoded to Saturday - they're calculated dynamically
    // based on when the user started journaling (handled by isReviewDay below)

    // Only mark as completed if it's in the displayed month (not overflow days)
    const isCompleted = isCurrentMonth && (isPast || isToday) && completedDaysForMonth.includes(cellDayOfMonth);
    const entriesForDay = journalEntriesByDay.get(cellDayOfMonth) || [];
    const firstEntryForDay = entriesForDay[0];
    const scaleMaxValue = getScaleMaxValue(firstEntryForDay);
    const scoreDisplay = firstEntryForDay
      ? `${formatScoreValue(firstEntryForDay.reportedValue)}${scaleMaxValue ? `/${scaleMaxValue}` : ''}`
      : null;

    // Check if review was completed for this day
    const isReviewCompleted = isCurrentMonth && completedReviewDays.includes(cellDayOfMonth);

    // Mark as review day if it's a scheduled review day OR if a review was completed on this day
    const isReviewDay = isCurrentMonth && (reviewDaysForMonth.includes(cellDayOfMonth) || isReviewCompleted);

    calendarDays.push({
      dayNumber: cellDayOfMonth,
      month: cellMonth,
      year: cellYear,
      position: i,
      isCompleted,
      isReviewDay,
      isReviewCompleted,
      isCurrentMonth,
      isToday,
      isFuture,
      isPast,
      scoreDisplay,
      hasMultipleEntries: entriesForDay.length > 1,
    });
  }

  // Handler for day press
  const handleDayPress = (dayData) => {
    // Find all journal entries for this date
    const selectedDateObj = new Date(dayData.year, dayData.month, dayData.dayNumber);
    selectedDateObj.setHours(0, 0, 0, 0);

    const entriesForDate = journalRecords
      .filter(record => {
        return isSameCalendarDay(record.journalDate, selectedDateObj);
      })
      .sort((a, b) => {
        const dateA = new Date(a.created || a.createdAt);
        const dateB = new Date(b.created || b.createdAt);
        return dateA - dateB; // Sort ascending (oldest first)
      });

    setSelectedDate({
      dayNumber: dayData.dayNumber,
      month: dayData.month,
      year: dayData.year,
      isCompleted: dayData.isCompleted,
      entries: entriesForDate,
    });
  };

  // Handler for closing tooltip
  const handleCloseTooltip = () => {
    Animated.timing(slideAnim, {
      toValue: 500,
      duration: 250,
      useNativeDriver: true,
    }).start(() => setSelectedDate(null));
  };

  // Animate drawer when it opens
  useEffect(() => {
    if (selectedDate !== null) {
      slideAnim.setValue(500); // Reset to off-screen
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [selectedDate]);

  // Handler for month navigation
  const handlePrevMonth = () => {
    const newOffset = monthOffset - 1;
    setMonthOffset(newOffset);

    // Calculate the new month and year
    const newDate = new Date(today);
    newDate.setMonth(today.getMonth() + newOffset);

    // Call the callback if provided
    if (onMonthChange) {
      onMonthChange(newDate.getFullYear(), newDate.getMonth() + 1);
    }
  };

  const handleNextMonth = () => {
    const newOffset = monthOffset + 1;
    setMonthOffset(newOffset);

    // Calculate the new month and year
    const newDate = new Date(today);
    newDate.setMonth(today.getMonth() + newOffset);

    // Call the callback if provided
    if (onMonthChange) {
      onMonthChange(newDate.getFullYear(), newDate.getMonth() + 1);
    }
  };

  // Debug: Log the date range
  console.log('Calendar Debug:', {
    today: currentDayOfMonth,
    displayMonth: referenceDate.getMonth() + 1,
    displayYear: referenceDate.getFullYear(),
    startDate: startDate.toDateString(),
    firstDay: calendarDays[0]?.dayNumber,
    lastDay: calendarDays[calendarDays.length - 1]?.dayNumber,
    totalDays: calendarDays.length,
    weeksNeeded: weeksNeeded,
    completedDaysForMonth,
    journalRecordsCount: journalRecords.length
  });

  // Calculate days until next reflection (always based on today, not displayed month)
  const calculateDaysUntilReflection = () => {
    if (!allJournalRecords || allJournalRecords.length === 0) {
      // No journal records yet, so no reflection days scheduled
      return null;
    }

    try {
      const sortedJournals = [...allJournalRecords].sort((a, b) => {
        return compareCalendarDates(a.journalDate, b.journalDate);
      });

      const firstJournalDate = sortedJournals[0].journalDate;
      if (!getCalendarDateParts(firstJournalDate)) return null;

      const todayStart = new Date(today);

      console.log('[DaysUntilReflection] First journal:', firstJournalDate);
      console.log('[DaysUntilReflection] Today:', todayStart.toDateString(), todayStart.toISOString());

      // Calculate days since first journal using UTC timestamps to avoid DST issues
      const daysSinceFirst = getDaysBetweenCalendarDates(firstJournalDate, todayStart);
      if (daysSinceFirst === null) return null;

      console.log('[DaysUntilReflection] Days since first journal:', daysSinceFirst);

      // First reflection is on day 6 (6 days after first journal)
      // Then every 7 days after that
      // So reflection days are: 6, 13, 20, 27, 34, 41, 48, 55, 62...
      // Formula: day 6 + (n * 7) where n = 0, 1, 2, 3...

      // Calculate which day in the cycle pattern we're at
      // If daysSinceFirst % 7 === 6, then it's a reflection day
      const dayInPattern = daysSinceFirst % 7;

      console.log('[DaysUntilReflection] Day in pattern (0-6):', dayInPattern);

      let daysUntilNext;

      if (daysSinceFirst < 6) {
        // Haven't reached first reflection yet
        daysUntilNext = 6 - daysSinceFirst;
      } else if (dayInPattern === 6) {
        // Today IS a reflection day (day 6, 13, 20, 27, 34...)
        daysUntilNext = 0;
      } else if (dayInPattern < 6) {
        // We're before the reflection day in this week cycle
        daysUntilNext = 6 - dayInPattern;
      } else {
        // dayInPattern is 0-5 (we're past this week's reflection, next one is in a new cycle)
        // This actually can't happen since dayInPattern is 0-6 and we check === 6 above
        // But if dayInPattern is 0, we're 1 day after reflection
        daysUntilNext = 6 - dayInPattern;
      }

      console.log('[DaysUntilReflection] Days until next reflection:', daysUntilNext);

      return daysUntilNext;
    } catch (error) {
      console.error('[ReflectionCalendar] Error calculating next reflection day:', error);
      return null;
    }
  };

  const daysUntilReflection = calculateDaysUntilReflection();

  // Calculate which days in the current cycle have been completed
  const calculateCycleDaysStatus = () => {
    if (!allJournalRecords || allJournalRecords.length === 0) {
      return Array(7).fill(false);
    }

    try {
      // Find first journal date
      const sortedJournals = [...allJournalRecords].sort((a, b) => {
        return compareCalendarDates(a.journalDate, b.journalDate);
      });

      const firstJournalDate = sortedJournals[0].journalDate;
      const todayStart = new Date(today);

      console.log('[CycleDays] First journal:', firstJournalDate);
      console.log('[CycleDays] Today:', todayStart.toDateString());

      // Calculate days since first journal using UTC to avoid DST issues
      const daysSinceFirst = getDaysBetweenCalendarDates(firstJournalDate, todayStart);
      if (daysSinceFirst === null) return Array(7).fill(false);

      console.log('[CycleDays] Days since first journal:', daysSinceFirst);

      // First reflection is on day 6 (6 days after first journal)
      // Cycles work like this:
      // Cycle 1: days 0-6 (reflection on day 6)
      // Cycle 2: days 7-13 (reflection on day 13)
      // Cycle 3: days 14-20 (reflection on day 20)
      // Pattern: reflection days are at positions 6, 13, 20, 27, 34, 41, 48, 55, 62...
      // All follow the pattern: daysSinceFirst % 7 === 6

      const dayInPattern = daysSinceFirst % 7;
      console.log('[CycleDays] Day in pattern (0-6):', dayInPattern);

      // Calculate the start of the current cycle
      // The cycle containing today started (dayInPattern) days ago
      const currentCycleStartDate = new Date(todayStart);
      currentCycleStartDate.setDate(todayStart.getDate() - dayInPattern);

      console.log('[CycleDays] Current cycle starts:', currentCycleStartDate.toDateString());
      console.log('[CycleDays] Today is day', dayInPattern + 1, 'of 7 in this cycle (0-6, where 6 is reflection day)');

      // Check which days in the current cycle have journal entries
      const cycleDaysStatus = Array(7).fill(false);

      for (let i = 0; i < 7; i++) {
        const cycleDay = new Date(currentCycleStartDate);
        cycleDay.setDate(cycleDay.getDate() + i);
        cycleDay.setHours(0, 0, 0, 0);

        console.log('[CycleDays] Checking day', i + 1, ':', cycleDay.toDateString(), 'Is future?', cycleDay > todayStart);

        // Only count as completed if it's not in the future (today or past)
        if (cycleDay <= todayStart) {
          const hasJournal = allJournalRecords.some(record => {
            return isSameCalendarDay(record.journalDate, cycleDay);
          });
          cycleDaysStatus[i] = hasJournal;
          console.log('[CycleDays] Day', i + 1, 'has journal:', hasJournal);
        }
      }

      console.log('[CycleDays] Final status:', cycleDaysStatus);
      return cycleDaysStatus;
    } catch (error) {
      console.error('[ReflectionCalendar] Error calculating cycle days:', error);
      return Array(7).fill(false);
    }
  };

  const cycleDaysStatus = calculateCycleDaysStatus();

  return (
    <View style={styles.container}>
      {/* Title with days until reflection */}
      <Text style={styles.title}>
        {daysUntilReflection === null
          ? 'Start journaling to see reflection days'
          : daysUntilReflection === 0
          ? 'Reflection day!'
          : `${daysUntilReflection} day${daysUntilReflection !== 1 ? 's' : ''} till reflection`}
      </Text>

      {/* Progress Bar - 7 Day Nodes */}
      <View style={styles.progressContainer}>
        <View style={styles.progressNodesContainer}>
          {cycleDaysStatus.map((isCompleted, index) => {
            const isReflectionDay = index === 6;
            const isLastNode = index === 6;

            // Calculate which day we're currently on
            const todayStart = new Date(today);
            todayStart.setHours(0, 0, 0, 0);

            let isCurrentDay = false;
            if (allJournalRecords && allJournalRecords.length > 0) {
              const sortedJournals = [...allJournalRecords].sort((a, b) => {
                return compareCalendarDates(a.journalDate, b.journalDate);
              });
              const daysSinceFirst = getDaysBetweenCalendarDates(sortedJournals[0].journalDate, todayStart);
              if (daysSinceFirst !== null) {
                const dayInPattern = daysSinceFirst % 7;
                isCurrentDay = dayInPattern === index;
              }
            }

            return (
              <React.Fragment key={index}>
                {/* Node */}
                <View style={styles.nodeWrapper}>
                  {/* Outer ring for current day indicator */}
                  {isCurrentDay && (
                    <View style={styles.currentDayRing} />
                  )}
                  <View
                    style={[
                      styles.progressNode,
                      isCompleted && styles.progressNodeCompleted,
                      isCurrentDay && !isCompleted && styles.progressNodeCurrent,
                    ]}
                  >
                    {isCompleted ? (
                      <CheckIcon color="#111827" size={12} />
                    ) : isReflectionDay ? (
                      <Ionicons name="star" size={16} color="#9CA3AF" />
                    ) : null}
                  </View>
                </View>

                {/* Connector Line (not after last node) */}
                {!isLastNode && (
                  <View style={[
                    styles.progressConnector,
                    isCompleted && cycleDaysStatus[index + 1] && styles.progressConnectorCompleted
                  ]} />
                )}
              </React.Fragment>
            );
          })}
        </View>
      </View>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Month Navigation Header */}
      <View style={styles.monthHeader}>
        <TouchableOpacity onPress={handlePrevMonth} style={styles.chevronButton}>
          <Ionicons name="chevron-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.monthText}>
          {monthNames[referenceDate.getMonth()]} {referenceDate.getFullYear()}
        </Text>
        <TouchableOpacity onPress={handleNextMonth} style={styles.chevronButton}>
          <Ionicons name="chevron-forward" size={24} color="#111827" />
        </TouchableOpacity>
      </View>

      {/* Week day headers */}
      <View style={styles.weekDaysContainer}>
        {weekDays.map((day, index) => (
          <Text key={index} style={styles.weekDayText}>
            {day}
          </Text>
        ))}
      </View>

      {/* Calendar Grid */}
      <View style={styles.calendarGrid}>
        {calendarDays.map((dayData) => (
          <CalendarDay
            key={`day-${dayData.position}`}
            isCompleted={dayData.isCompleted}
            isReviewDay={dayData.isReviewDay}
            isReviewCompleted={dayData.isReviewCompleted}
            isCurrentMonth={dayData.isCurrentMonth}
            isToday={dayData.isToday}
            isFuture={dayData.isFuture}
            isPast={dayData.isPast}
            scoreDisplay={dayData.scoreDisplay}
            hasMultipleEntries={dayData.hasMultipleEntries}
            onPress={() => handleDayPress(dayData)}
          />
        ))}
      </View>

      {/* Legend */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={styles.legendDayContainer}>
            <View style={[styles.legendDot, { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#D1D5DB' }]} />
          </View>
          <Text style={styles.legendText}>Journal day</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={styles.legendDayContainer}>
            <View style={[styles.legendDot, { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#D1D5DB' }]} />
            <View style={styles.legendReviewCircle} />
          </View>
          <Text style={styles.legendText}>Scale review day</Text>
        </View>
      </View>

      {/* Bottom Drawer Modal */}
      <Modal
        visible={selectedDate !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCloseTooltip}
      >
        <View style={styles.drawerOverlay}>
          <TouchableWithoutFeedback onPress={handleCloseTooltip}>
            <View style={styles.drawerBackdrop} />
          </TouchableWithoutFeedback>

          <Animated.View
            style={[
              styles.drawerContainer,
              { transform: [{ translateY: slideAnim }] }
            ]}
          >
            {/* Drag Handle */}
            <View style={styles.drawerHandle} />

            {/* Header */}
            <View style={styles.drawerHeader}>
              <Text style={styles.drawerDate}>
                {selectedDate && `${monthNames[selectedDate.month]} ${selectedDate.dayNumber}, ${selectedDate.year}`}
              </Text>
              <TouchableOpacity
                onPress={handleCloseTooltip}
                style={styles.drawerCloseButton}
              >
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Scrollable Content */}
            <ScrollView
              style={styles.drawerScrollView}
              contentContainerStyle={styles.drawerContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Journal Entries Section */}
              <View style={styles.drawerSection}>
                <Text style={styles.drawerSectionTitle}>Journal Entries</Text>
                {selectedDate && selectedDate.entries && selectedDate.entries.length > 0 ? (
                  <>
                    {selectedDate.entries.map((entry, index) => (
                      <TouchableOpacity
                        key={entry._id}
                        style={styles.entryCard}
                        onPress={() => {
                          handleCloseTooltip();
                          if (onViewJournal) {
                            onViewJournal(entry);
                          }
                        }}
                        activeOpacity={0.7}
                      >
                        <View style={styles.entryCardLeft}>
                          <View style={styles.entryNumberBadge}>
                            <Text style={styles.entryNumberText}>{index + 1}</Text>
                          </View>
                          <View>
                            <Text style={styles.entryValueLabel}>Reported Value</Text>
                            <Text style={styles.entryValue}>{entry.reportedValue}</Text>
                          </View>
                        </View>
                        {!readOnly && (
                          <TouchableOpacity
                            style={styles.entryEditButton}
                            onPress={(e) => {
                              e.stopPropagation();
                              handleCloseTooltip();
                              if (onJournalAction) {
                                onJournalAction(selectedDate, true, entry);
                              }
                            }}
                          >
                            <Feather name="edit-2" size={18} color={colors.primary} />
                          </TouchableOpacity>
                        )}
                      </TouchableOpacity>
                    ))}
                    {!readOnly && (
                      <Button
                        variant="primary"
                        title="Add another journal entry"
                        onPress={() => {
                          handleCloseTooltip();
                          if (onJournalAction) {
                            onJournalAction(selectedDate, false);
                          }
                        }}
                        style={styles.drawerButton}
                      />
                    )}
                  </>
                ) : (
                  <>
                    <Text style={styles.emptyText}>No journal entries for this day</Text>
                    {!readOnly && (
                      <Button
                        variant="primary"
                        title="Add journal entry"
                        onPress={() => {
                          handleCloseTooltip();
                          if (onJournalAction) {
                            onJournalAction(selectedDate, false);
                          }
                        }}
                        style={styles.drawerButton}
                      />
                    )}
                  </>
                )}
              </View>

              {/* Scale Review Section - Only show if review exists */}
              {selectedDate && (() => {
                const selectedDateObj = new Date(selectedDate.year, selectedDate.month, selectedDate.dayNumber);
                const reviewForDate = scaleReviews.find(review => {
                  return isSameCalendarDay(review.time, selectedDateObj);
                });

                return reviewForDate ? (
                  <View style={styles.drawerSection}>
                    <Text style={styles.drawerSectionTitle}>Scale Review</Text>
                    <View style={styles.reviewCard}>
                      <View style={styles.reviewCardContent}>
                        <View style={styles.reviewBadge}>
                          <Ionicons name="checkmark" size={20} color={colors.white} />
                        </View>
                        <Text style={styles.reviewCompletedText}>Review completed</Text>
                      </View>
                      {!readOnly && (
                        <TouchableOpacity
                          style={styles.reviewEditButton}
                          onPress={() => {
                            handleCloseTooltip();
                            if (onScaleReviewAction) {
                              onScaleReviewAction(selectedDate, reviewForDate);
                            }
                          }}
                        >
                          <Feather name="edit-2" size={18} color={colors.success} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                ) : null;
              })()}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  chevronButton: {
    padding: 8,
  },
  monthText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 16,
  },
  progressContainer: {
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginHorizontal: -20,
    marginTop: 8,
    marginBottom: 20,
  },
  progressNodesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nodeWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  currentDayRing: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#3B82F6',
    backgroundColor: 'transparent',
  },
  progressNode: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressNodeCompleted: {
    backgroundColor: '#A7D9A5',
    borderColor: '#A7D9A5',
  },
  progressNodeCurrent: {
    borderWidth: 2.5,
    borderColor: '#3B82F6',
  },
  progressConnector: {
    flex: 1,
    height: 2,
    backgroundColor: '#D1D5DB',
    marginHorizontal: 4,
  },
  progressConnectorCompleted: {
    backgroundColor: '#10B981',
  },
  weekDaysContainer: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  weekDayText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#9CA3AF',
    width: '14.28%', // 100% / 7 for exactly 7 columns
    textAlign: 'center',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 20,
  },
  emptyCell: {
    width: '14.28%',
    aspectRatio: 1,
    marginBottom: 8,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 32,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDayContainer: {
    position: 'relative',
    width: 20,
    height: 20,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendDot: {
    width: 16,
    height: 16,
    borderRadius: 4,
  },
  legendReviewCircle: {
    position: 'absolute',
    bottom: 4,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#8B9FFF',
  },
  legendText: {
    fontSize: 14,
    color: '#111827',
  },
  drawerOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.modalOverlayDark,
  },
  drawerContainer: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 34, // For safe area
    maxHeight: '80%',
    minHeight: 400,
  },
  drawerScrollView: {
    flexGrow: 1,
  },
  drawerHandle: {
    width: 40,
    height: 4,
    backgroundColor: colors.gray300,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  drawerDate: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  drawerCloseButton: {
    padding: 4,
  },
  drawerContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  drawerSection: {
    marginBottom: 24,
  },
  drawerSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  entryCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  entryCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  entryNumberBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  entryNumberText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  entryValueLabel: {
    fontSize: 12,
    color: colors.textTertiary,
    marginBottom: 2,
  },
  entryValue: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  entryEditButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: colors.primaryLight,
  },
  reviewEditButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: colors.successLight,
  },
  reviewCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
  },
  reviewCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  reviewBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewCompletedText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textTertiary,
    marginBottom: 16,
    textAlign: 'center',
  },
  drawerButton: {
    marginTop: 4,
  },
});
