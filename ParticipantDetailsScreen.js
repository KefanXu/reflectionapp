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
  SafeAreaView,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AnnotationUsageStatsCard from './components/AnnotationUsageStatsCard';
import ScaleUsageStatsCard from './components/ScaleUsageStatsCard';
import ReportUsageStatsCard from './components/ReportUsageStatsCard';
import WeeklyScaleTimelineCard from './components/WeeklyScaleTimelineCard';
import PinnableCardTitle from './components/PinnableCardTitle';
import colors from './constants/colors';
import usePinnedCards from './hooks/usePinnedCards';
import {
  fetchUserById,
  fetchUserJournals,
  fetchUserScales,
  fetchUserScaleReviews,
} from './utils/api';
import { computeAnnotationStats } from './utils/annotationStats';
import { computeScaleStats } from './utils/scaleStats';
import { computeReportStats } from './utils/reportStats';
import { computeWeeklyScaleTimeline } from './utils/weeklyScaleTimeline';

const PARTICIPANT_CARD_ORDER = ['timeline', 'reports', 'annotations', 'scales', 'data'];

export default function ParticipantDetailsScreen({
  userId,
  onBack,
  onViewJournals,
  onViewScales,
  isExcluded = false,
  onExclude,
  onInclude,
}) {
  const [userDetails, setUserDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [annotationStats, setAnnotationStats] = useState(null);
  const [scaleStats, setScaleStats] = useState(null);
  const [reportStats, setReportStats] = useState(null);
  const [weeklyTimeline, setWeeklyTimeline] = useState(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const { orderedIds: participantCardOrder, isPinned, togglePin } = usePinnedCards(
    'participant',
    PARTICIPANT_CARD_ORDER,
  );

  useEffect(() => {
    loadUserDetails();
  }, [userId]);

  const loadUserDetails = async () => {
    try {
      setIsLoading(true);
      setHasError(false);
      setIsLoadingStats(true);

      const [details, journals, scales, reviews] = await Promise.all([
        fetchUserById(userId),
        fetchUserJournals(userId),
        fetchUserScales(userId),
        fetchUserScaleReviews(userId),
      ]);

      console.log('User details:', details);
      setUserDetails(details);
      setAnnotationStats(computeAnnotationStats(journals, scales));
      setScaleStats(computeScaleStats(scales, reviews));
      setReportStats(computeReportStats(journals, scales));
      setWeeklyTimeline(computeWeeklyScaleTimeline(scales, journals, reviews));
    } catch (error) {
      console.error('Error loading user details:', error);
      setHasError(true);
    } finally {
      setIsLoading(false);
      setIsLoadingStats(false);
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
              <Text style={styles.headerTitle}>Participant Details</Text>
            </View>
            <View style={{ width: 24 }} />
          </View>
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>

        {/* User Info Section */}
        <View style={styles.section}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading participant details...</Text>
            </View>
          ) : hasError ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="alert-circle-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>Unable to load details</Text>
              <Text style={styles.zeroStateText}>Check your connection and try again</Text>
              <TouchableOpacity style={styles.retryButton} onPress={loadUserDetails}>
                <Text style={styles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.userIconContainer}>
                <View style={styles.userIcon}>
                  <MaterialCommunityIcons name="account" size={64} color={colors.primary} />
                </View>
              </View>

              <Text style={styles.userName}>
                {userDetails?.name || userDetails?.email || 'Unknown User'}
              </Text>

              {userDetails?.email && (
                <Text style={styles.userEmail}>{userDetails.email}</Text>
              )}

              <View style={styles.userIdContainer}>
                <Text style={styles.userIdLabel}>User ID: </Text>
                <Text style={styles.userIdValue}>{userId}</Text>
              </View>

              {isExcluded ? (
                <View style={styles.excludedBanner}>
                  <Ionicons name="eye-off-outline" size={16} color={colors.primaryDark} />
                  <Text style={styles.excludedBannerText}>
                    This participant is excluded from overview stats
                  </Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={[
                  styles.excludeToggleButton,
                  isExcluded && styles.includeToggleButton,
                ]}
                onPress={isExcluded ? onInclude : onExclude}
              >
                <Ionicons
                  name={isExcluded ? 'eye-outline' : 'eye-off-outline'}
                  size={18}
                  color={isExcluded ? colors.primary : colors.white}
                />
                <Text
                  style={[
                    styles.excludeToggleButtonText,
                    isExcluded && styles.includeToggleButtonText,
                  ]}
                >
                  {isExcluded ? 'Include in overview' : 'Exclude from overview'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Participant stats cards (pin order persisted) */}
        {!isLoading && !hasError && participantCardOrder.map((cardId) => {
          if (cardId === 'timeline') {
            return (
              <WeeklyScaleTimelineCard
                key="timeline"
                title="Weekly scale timeline"
                timeline={weeklyTimeline}
                isLoading={isLoadingStats}
                isPinned={isPinned('timeline')}
                onTogglePin={() => togglePin('timeline')}
              />
            );
          }
          if (cardId === 'reports') {
            return (
              <ReportUsageStatsCard
                key="reports"
                title="Reports for this participant"
                stats={reportStats}
                isLoading={isLoadingStats}
                isPinned={isPinned('reports')}
                onTogglePin={() => togglePin('reports')}
              />
            );
          }
          if (cardId === 'annotations') {
            return (
              <AnnotationUsageStatsCard
                key="annotations"
                title="Annotation usage for this participant"
                stats={annotationStats}
                isLoading={isLoadingStats}
                exportScope="participant"
                isPinned={isPinned('annotations')}
                onTogglePin={() => togglePin('annotations')}
              />
            );
          }
          if (cardId === 'scales') {
            return (
              <ScaleUsageStatsCard
                key="scales"
                title="Scale usage & ratings for this participant"
                stats={scaleStats}
                isLoading={isLoadingStats}
                isPinned={isPinned('scales')}
                onTogglePin={() => togglePin('scales')}
              />
            );
          }
          if (cardId === 'data') {
            return (
              <View key="data" style={styles.section}>
                <PinnableCardTitle
                  title="View Participant Data"
                  isPinned={isPinned('data')}
                  onTogglePin={() => togglePin('data')}
                  titleStyle={styles.sectionTitle}
                />

                <TouchableOpacity style={styles.optionCard} onPress={onViewJournals}>
                  <View style={styles.optionIcon}>
                    <MaterialCommunityIcons name="book-open-page-variant" size={28} color={colors.primary} />
                  </View>
                  <View style={styles.optionInfo}>
                    <Text style={styles.optionTitle}>Journal Entries</Text>
                    <Text style={styles.optionDescription}>
                      View reported values in calendar format
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={24} color={colors.textTertiary} />
                </TouchableOpacity>

                <TouchableOpacity style={styles.optionCard} onPress={onViewScales}>
                  <View style={styles.optionIcon}>
                    <MaterialCommunityIcons name="chart-line" size={28} color={colors.primary} />
                  </View>
                  <View style={styles.optionInfo}>
                    <Text style={styles.optionTitle}>Scales & Reviews</Text>
                    <Text style={styles.optionDescription}>
                      View all scales and scale review responses
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={24} color={colors.textTertiary} />
                </TouchableOpacity>
              </View>
            );
          }
          return null;
        })}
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
    alignItems: 'center',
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
    marginBottom: 0,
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
  retryButton: {
    marginTop: 16,
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  userIconContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  userIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 16,
    color: colors.textTertiary,
    textAlign: 'center',
    marginBottom: 12,
  },
  userIdContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    backgroundColor: colors.background,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: 'center',
  },
  userIdLabel: {
    fontSize: 14,
    color: colors.textTertiary,
  },
  userIdValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  excludedBanner: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primaryLight,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  excludedBannerText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '500',
    color: colors.primaryDark,
    textAlign: 'center',
  },
  excludeToggleButton: {
    marginTop: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  includeToggleButton: {
    backgroundColor: colors.primaryLight,
  },
  excludeToggleButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.white,
  },
  includeToggleButtonText: {
    color: colors.primary,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optionInfo: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  optionDescription: {
    fontSize: 14,
    color: colors.textTertiary,
  },
});
