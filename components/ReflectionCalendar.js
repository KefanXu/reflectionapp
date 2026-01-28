import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Modal, TouchableWithoutFeedback } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
  journalRecords = [], // Array of journal records from API
  onMonthChange, // Callback when month changes: (year, month) => void
  onJournalAction, // Callback when user wants to journal: (date, isEdit) => void
}) {
  const { isPhase2Enabled } = usePhase();
  const [monthOffset, setMonthOffset] = useState(0); // 0 = current month, -1 = prev month, +1 = next month
  const [selectedDate, setSelectedDate] = useState(null); // {dayNumber, month, year, isCompleted, isReflectionDay}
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

  // Week day labels
  const weekDays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  // Month names for display
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                      'July', 'August', 'September', 'October', 'November', 'December'];

  // Calculate start date (2 weeks before reference date's week starts)
  // We want today's week to be in row 3
  const startDate = new Date(referenceDate);
  startDate.setDate(referenceDate.getDate() - referenceDate.getDay() - 14); // Go back to Sunday of 2 weeks ago

  // Create a 7x4 grid = 28 circles (4 weeks)
  const totalCells = 28;
  const calendarDays = [];

  // Fill the grid with exactly 28 dates
  for (let i = 0; i < totalCells; i++) {
    const columnIndex = i % 7; // 0-6, where 6 is Saturday (last column)

    // Calculate the date for this cell
    const cellDate = new Date(startDate);
    cellDate.setDate(startDate.getDate() + i);

    const cellDayOfMonth = cellDate.getDate();
    const cellMonth = cellDate.getMonth();
    const cellYear = cellDate.getFullYear();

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

    // Only past dates or today can be marked as completed
    const isCompleted = (isPast || isToday) && completedDaysForMonth.includes(cellDayOfMonth);

    calendarDays.push({
      dayNumber: cellDayOfMonth,
      month: cellMonth,
      year: cellYear,
      position: i,
      isCompleted,
      isReflectionDay,
      isToday,
      isFuture,
      isPast,
    });
  }

  // Handler for day press
  const handleDayPress = (dayData) => {
    setSelectedDate({
      dayNumber: dayData.dayNumber,
      month: dayData.month,
      year: dayData.year,
      isCompleted: dayData.isCompleted,
      isReflectionDay: dayData.isReflectionDay,
    });
  };

  // Handler for closing tooltip
  const handleCloseTooltip = () => {
    setSelectedDate(null);
  };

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
    startDate: startDate.toDateString(),
    firstDay: calendarDays[0].dayNumber,
    lastDay: calendarDays[27].dayNumber,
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

      {/* Calendar Grid - 7x4 = 28 circles */}
      <View style={styles.calendarGrid}>
        {calendarDays.map((dayData) => (
          <CalendarDay
            key={`day-${dayData.position}`}
            isCompleted={dayData.isCompleted}
            isReflectionDay={dayData.isReflectionDay}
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
          <View style={[styles.legendDot, { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#D1D5DB' }]} />
          <Text style={styles.legendText}>Journal day</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#F5B8C8' }]} />
          <Text style={styles.legendText}>Reflection day</Text>
        </View>
      </View>

      {/* Tooltip Modal */}
      <Modal
        visible={selectedDate !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCloseTooltip}
      >
        <TouchableWithoutFeedback onPress={handleCloseTooltip}>
          <View style={styles.tooltipOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.tooltipContainer}>
                {/* Close button */}
                <TouchableOpacity
                  style={styles.tooltipCloseButton}
                  onPress={handleCloseTooltip}
                >
                  <Ionicons name="close" size={20} color="#6B7280" />
                </TouchableOpacity>

                <Text style={styles.tooltipDate}>
                  {selectedDate && `${monthNames[selectedDate.month]} ${selectedDate.dayNumber}, ${selectedDate.year}`}
                </Text>
                {selectedDate && selectedDate.isReflectionDay && (
                  <Text style={styles.tooltipLabel}>Reflection Day</Text>
                )}
                {selectedDate && selectedDate.isCompleted && (
                  <View style={styles.tooltipStatusContainer}>
                    <CheckIcon color="#059669" size={16} />
                    <Text style={styles.tooltipStatusCompleted}>Completed</Text>
                  </View>
                )}
                {selectedDate && !selectedDate.isCompleted && (
                  <Text style={styles.tooltipStatus}>Not completed</Text>
                )}

                {/* Action button */}
                <Button
                  variant="primary"
                  title={selectedDate && selectedDate.isCompleted ? 'Edit response' : 'Add a journal'}
                  onPress={() => {
                    const isEdit = selectedDate?.isCompleted || false;
                    handleCloseTooltip();

                    // Call the parent callback to handle journaling
                    if (onJournalAction) {
                      onJournalAction(selectedDate, isEdit);
                    } else {
                      console.log(isEdit ? 'Edit response' : 'Add journal', selectedDate);
                    }
                  }}
                  style={styles.tooltipButton}
                />
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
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
  legendDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 8,
  },
  legendText: {
    fontSize: 14,
    color: '#111827',
  },
  tooltipOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tooltipContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    minWidth: 250,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.1,
    shadowRadius: 0,
    elevation: 8,
    position: 'relative',
  },
  tooltipCloseButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 4,
    zIndex: 10,
  },
  tooltipDate: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 12,
  },
  tooltipLabel: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '600',
    marginBottom: 12,
  },
  tooltipStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignSelf: 'flex-start',
    marginBottom: 20,
  },
  tooltipStatusCompleted: {
    fontSize: 13,
    color: '#059669',
    fontWeight: '600',
    marginLeft: 6,
  },
  tooltipStatus: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 20,
  },
  tooltipButton: {
    marginTop: 4,
  },
});
