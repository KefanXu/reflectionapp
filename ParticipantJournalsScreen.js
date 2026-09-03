import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  StatusBar,
  Alert,
  SafeAreaView,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Logo from './components/Logo';
import ReflectionCalendar from './components/ReflectionCalendar';
import ScaleTrendVisualization from './components/ScaleTrendVisualization';
import NormalizedValueVisualization from './components/NormalizedValueVisualization';
import JournalTrendGallery from './components/JournalTrendGallery';
import colors from './constants/colors';
import { fetchUserJournals, fetchUserJournalsByMonth, fetchScaleById } from './utils/api';

export default function ParticipantJournalsScreen({ userId, onBack }) {
  const [journalRecords, setJournalRecords] = useState([]);
  const [allJournalRecords, setAllJournalRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [currentDisplayMonth, setCurrentDisplayMonth] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
  });

  useEffect(() => {
    loadAllJournals();
    loadMonthJournals(currentDisplayMonth.year, currentDisplayMonth.month);
  }, [userId]);

  const loadAllJournals = async () => {
    try {
      const allRecords = await fetchUserJournals(userId);
      console.log('Loaded all journal records for user:', userId, allRecords.length);

      // Get unique scale IDs that need to be fetched
      const scaleIds = new Set();
      allRecords.forEach((record) => {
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
      const recordsWithScales = allRecords.map((record) => {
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
      console.error('Error loading all journals:', error);
      setAllJournalRecords([]);
    }
  };

  const loadMonthJournals = async (year, month) => {
    try {
      setIsLoading(true);
      setHasError(false);

      const monthRecords = await fetchUserJournalsByMonth(userId, year, month);
      console.log('Loaded month journals:', monthRecords.length);

      setJournalRecords(monthRecords);
      setCurrentDisplayMonth({ year, month });
    } catch (error) {
      console.error('Error loading month journals:', error);
      setHasError(true);
      setJournalRecords([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCalendarMonthChange = (year, month) => {
    console.log('Calendar month changed to:', year, month);
    loadMonthJournals(year, month);
  };

  const handleCalendarJournalAction = (date, isEdit, journalEntry) => {
    // Read-only view - show alert with journal details
    if (isEdit && journalEntry) {
      Alert.alert(
        'Journal Entry',
        `Date: ${new Date(journalEntry.journalDate).toLocaleDateString()}\n` +
          `Value: ${journalEntry.reportedValue}\n` +
          `Scale: ${journalEntry.reportingScaleId?.min ?? 'N/A'} - ${journalEntry.reportingScaleId?.max || 'N/A'}`,
        [{ text: 'OK' }]
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Fixed Header */}
        <View style={styles.headerContainer}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onBack} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <MaterialCommunityIcons name="book-open-page-variant" size={24} color={colors.primary} style={{ marginRight: 8 }} />
              <Text style={styles.headerTitle}>Journal Entries</Text>
            </View>
            <View style={{ width: 24 }} />
          </View>
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>

        {/* Journal Trends Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Journal trends</Text>

          {allJournalRecords.length === 0 ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="analytics-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>No trends yet</Text>
              <Text style={styles.zeroStateText}>No journal entries found for this participant</Text>
            </View>
          ) : (
            <>
              {/* Scale Trend Visualization */}
              <ScaleTrendVisualization data={allJournalRecords} />

              {/* Normalized Value Visualization */}
              <NormalizedValueVisualization data={allJournalRecords} />

              <JournalTrendGallery data={allJournalRecords} />
            </>
          )}
        </View>

        {/* Calendar Section */}
        <View style={styles.section}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading journals...</Text>
            </View>
          ) : hasError ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="cloud-offline-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>Unable to load journals</Text>
              <Text style={styles.zeroStateText}>Check your connection and try again</Text>
            </View>
          ) : (
            <ReflectionCalendar
              reflectionInterval={7}
              journalRecords={journalRecords}
              allJournalRecords={allJournalRecords}
              scaleReviews={[]}
              onMonthChange={handleCalendarMonthChange}
              onJournalAction={handleCalendarJournalAction}
              onScaleReviewAction={() => {}}
              readOnly={true}
            />
          )}
        </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.white,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerContainer: {
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  section: {
    backgroundColor: colors.backgroundCard,
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 12,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 16,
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
  },
});
