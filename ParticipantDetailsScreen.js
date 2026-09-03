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
import Logo from './components/Logo';
import Button from './components/Button';
import AnnotationUsageStatsCard from './components/AnnotationUsageStatsCard';
import ScaleUsageStatsCard from './components/ScaleUsageStatsCard';
import ReportUsageStatsCard from './components/ReportUsageStatsCard';
import colors from './constants/colors';
import {
  fetchUserById,
  fetchUserJournals,
  fetchUserScales,
  fetchUserScaleReviews,
} from './utils/api';
import { computeAnnotationStats } from './utils/annotationStats';
import { computeScaleStats } from './utils/scaleStats';
import { computeReportStats } from './utils/reportStats';

export default function ParticipantDetailsScreen({
  userId,
  onBack,
  onViewJournals,
  onViewScales,
}) {
  const [userDetails, setUserDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [annotationStats, setAnnotationStats] = useState(null);
  const [scaleStats, setScaleStats] = useState(null);
  const [reportStats, setReportStats] = useState(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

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
      setAnnotationStats(computeAnnotationStats(journals));
      setScaleStats(computeScaleStats(scales, reviews));
      setReportStats(computeReportStats(journals, scales));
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
            </>
          )}
        </View>

        {/* Per-user report stats */}
        {!isLoading && !hasError && (
          <ReportUsageStatsCard
            title="Reports for this participant"
            stats={reportStats}
            isLoading={isLoadingStats}
          />
        )}

        {/* Per-user annotation stats */}
        {!isLoading && !hasError && (
          <AnnotationUsageStatsCard
            title="Annotation usage for this participant"
            stats={annotationStats}
            isLoading={isLoadingStats}
          />
        )}

        {/* Per-user scale usage & ratings */}
        {!isLoading && !hasError && (
          <ScaleUsageStatsCard
            title="Scale usage & ratings for this participant"
            stats={scaleStats}
            isLoading={isLoadingStats}
          />
        )}

        {/* Navigation Options */}
        {!isLoading && !hasError && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>View Participant Data</Text>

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
        )}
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
