import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Modal, TouchableWithoutFeedback, ScrollView, Animated } from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import CalendarDay from './CalendarDay';
import Button from './Button';
import colors from '../constants/colors';
import { usePhase } from '../PhaseContext';

const CheckIcon = ({ color = '#111827', size = 16 }) => (
  <Svg width={size} height={size} viewBox="0 0 22 22" fill="none">
    <Path
      d="M18.3333 5.5L8.24996 15.5833L3.66663 11"
      stroke={color}
      strokeWidth="2"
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

  // Convert journal records to completed days for the current displayed month
  const getCompletedDaysFromJournals = () => {
    const displayedMonth = referenceDate.getMonth();
    const displayedYear = referenceDate.getFullYear();

    const completed = journalRecords
      .filter(record => {
        const journalDate = new Date(record.journalDate);
        return journalDate.getMonth() === displayedMonth &&
               journalDate.getFullYear() === displayedYear;
      })
      .map(record => new Date(record.journalDate).getDate());

    console.log('Completed days from API:', {
      displayedMonth: displayedMonth + 1,
      displayedYear,
      totalRecords: journalRecords.length,
      completedDays: completed
    });

    return completed;
  };

  const completedDaysForMonth = getCompletedDaysFromJournals();

  // Get completed review days from scale reviews
  const getCompletedReviewDays = () => {
    const displayedMonth = referenceDate.getMonth();
    const displayedYear = referenceDate.getFullYear();

    const completed = scaleReviews
      .filter(review => {
        const reviewDate = new Date(review.time);
        return reviewDate.getMonth() === displayedMonth &&
               reviewDate.getFullYear() === displayedYear;
      })
      .map(review => new Date(review.time).getDate());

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
        const dateA = new Date(a.created || a.createdAt);
        const dateB = new Date(b.created || b.createdAt);
        console.log('[ReviewDays] Comparing dates:', dateA, dateB);
        return dateA - dateB;
      });

      console.log('[ReviewDays] First journal record:', sortedJournals[0]);

      const firstJournalCreatedAt = sortedJournals[0].created || sortedJournals[0].createdAt;
      console.log('[ReviewDays] First journal created/createdAt string:', firstJournalCreatedAt);

      const firstJournalDate = new Date(firstJournalCreatedAt);
      console.log('[ReviewDays] First journal Date object:', firstJournalDate);
      console.log('[ReviewDays] First journal date valid?', !isNaN(firstJournalDate.getTime()));

      if (isNaN(firstJournalDate.getTime())) {
        console.error('[ReviewDays] Invalid date from created/createdAt:', firstJournalCreatedAt);
        return [];
      }

      console.log('[ReviewDays] First journal entry date:', firstJournalDate.toISOString());

      // Calculate review days: every 7 days starting 7 days AFTER first journal date
      const reviewDays = [];
      const monthStart = new Date(displayedYear, displayedMonth, 1);
      const monthEnd = new Date(displayedYear, displayedMonth + 1, 0);

      console.log('[ReviewDays] Month range:', monthStart.toISOString(), 'to', monthEnd.toISOString());

      // Calculate days difference using timestamps to avoid date overflow
      const firstJournalTime = firstJournalDate.getTime();
      const monthStartTime = monthStart.getTime();
      const dayInMs = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds

      // First review is 7 days after the first journal
      const firstReviewTime = firstJournalTime + dayInMs;

      console.log('[ReviewDays] Timestamps - firstJournal:', firstJournalTime, 'firstReview:', firstReviewTime, 'monthStart:', monthStartTime);

      // Calculate how many 7-day cycles have passed since first review day
      let cyclesSinceFirstReview = Math.floor((monthStartTime - firstReviewTime) / dayInMs);
      if (cyclesSinceFirstReview < 0) cyclesSinceFirstReview = 0;

      console.log('[ReviewDays] Cycles since first review:', cyclesSinceFirstReview);

      // Start from the first review day in or after this month
      let reviewTime = firstReviewTime + (cyclesSinceFirstReview * dayInMs);

      console.log('[ReviewDays] Starting review time:', new Date(reviewTime).toISOString());

      // Collect all review days in this month
      let iterations = 0;
      const maxIterations = 10; // Safety limit (max ~2.5 months)

      while (reviewTime <= monthEnd.getTime() && iterations < maxIterations) {
        const reviewDate = new Date(reviewTime);

        console.log('[ReviewDays] Iteration', iterations, '- Review date:', reviewDate.toISOString());

        if (reviewDate >= monthStart && reviewDate <= monthEnd) {
          const dayOfMonth = reviewDate.getDate();
          console.log('[ReviewDays] Adding day:', dayOfMonth);
          reviewDays.push(dayOfMonth);
        }

        reviewTime += dayInMs;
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

    // Every circle gets a date assigned
    const isReflectionDay = columnIndex === 6; // Saturday (end of week)

    // Only mark as completed if it's in the displayed month (not overflow days)
    const isCompleted = isCurrentMonth && (isPast || isToday) && completedDaysForMonth.includes(cellDayOfMonth);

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
      isReflectionDay,
      isReviewDay,
      isReviewCompleted,
      isCurrentMonth,
      isToday,
      isFuture,
      isPast,
    });
  }

  // Handler for day press
  const handleDayPress = (dayData) => {
    // Find all journal entries for this date
    const selectedDateObj = new Date(dayData.year, dayData.month, dayData.dayNumber);
    selectedDateObj.setHours(0, 0, 0, 0);

    const entriesForDate = journalRecords
      .filter(record => {
        const journalDate = new Date(record.journalDate);
        journalDate.setHours(0, 0, 0, 0);
        return journalDate.getTime() === selectedDateObj.getTime();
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
      isReflectionDay: dayData.isReflectionDay,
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

  // Calculate days until next reflection (next Saturday)
  const todayPosition = calendarDays.findIndex(day => day && day.isToday);
  const todayColumn = todayPosition >= 0 ? todayPosition % 7 : today.getDay();
  const daysUntilReflection = (6 - todayColumn + 7) % 7 || 7; // Days until Saturday

  // Calculate progress percentage for the progress bar
  const daysSinceLastReflection = todayColumn === 6 ? 7 : todayColumn;
  const progressPercentage = (daysSinceLastReflection / 7) * 100;

  return (
    <View style={styles.container}>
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

      {/* Title with days until reflection */}
      <Text style={styles.title}>
        {daysUntilReflection === 0 || (todayColumn === 6)
          ? 'Reflection day!'
          : `${daysUntilReflection} day${daysUntilReflection !== 1 ? 's' : ''} till reflection`}
      </Text>

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${progressPercentage}%` }
            ]}
          />
        </View>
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
            isReflectionDay={dayData.isReflectionDay}
            isReviewDay={dayData.isReviewDay}
            isReviewCompleted={dayData.isReviewCompleted}
            isCurrentMonth={dayData.isCurrentMonth}
            isToday={dayData.isToday}
            isFuture={dayData.isFuture}
            isPast={dayData.isPast}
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
                selectedDateObj.setHours(0, 0, 0, 0);
                const reviewForDate = scaleReviews.find(review => {
                  const reviewDate = new Date(review.time);
                  reviewDate.setHours(0, 0, 0, 0);
                  return reviewDate.getTime() === selectedDateObj.getTime();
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
    marginBottom: 24,
  },
  progressBar: {
    height: 12,
    backgroundColor: '#E5E7EB',
    borderRadius: 6,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#8B9FFF',
    borderRadius: 6,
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
    borderRadius: 8,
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
    backgroundColor: colors.white,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 0,
    elevation: 2,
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
    backgroundColor: colors.white,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 0,
    elevation: 2,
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
