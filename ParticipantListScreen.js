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
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from './AuthContext';
import Logo from './components/Logo';
import AnnotationUsageStatsCard from './components/AnnotationUsageStatsCard';
import ScaleUsageStatsCard from './components/ScaleUsageStatsCard';
import ReportUsageStatsCard from './components/ReportUsageStatsCard';
import colors from './constants/colors';
import {
  fetchParticipants,
  fetchUserById,
  fetchUserJournals,
  fetchUserScales,
  fetchUserScaleReviews,
} from './utils/api';
import { computeAnnotationStats, mergeAnnotationStats } from './utils/annotationStats';
import { computeScaleStats, mergeScaleStats } from './utils/scaleStats';
import { computeReportStats, mergeReportStats } from './utils/reportStats';

export default function ParticipantListScreen({ onSelectParticipant }) {
  const { user, logout } = useAuth();
  const [participants, setParticipants] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [annotationStats, setAnnotationStats] = useState(null);
  const [scaleStats, setScaleStats] = useState(null);
  const [reportStats, setReportStats] = useState(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  useEffect(() => {
    loadParticipants();
  }, []);

  const loadParticipants = async () => {
    try {
      setIsLoading(true);
      setHasError(false);

      // Fetch list of participant IDs
      console.log('[ParticipantList] Fetching participants...');
      const participantIds = await fetchParticipants();
      console.log('[ParticipantList] Participant IDs received:', participantIds);
      console.log('[ParticipantList] Type:', typeof participantIds, 'IsArray:', Array.isArray(participantIds), 'Length:', participantIds?.length);

      if (!participantIds || participantIds.length === 0) {
        console.log('[ParticipantList] No participants found');
        setParticipants([]);
        setAnnotationStats(null);
        setScaleStats(null);
        setReportStats(null);
        setIsLoadingStats(false);
        return;
      }

      // Fetch user details for each participant
      console.log('[ParticipantList] Fetching details for', participantIds.length, 'participants');
      const participantDetails = await Promise.all(
        participantIds.map(async (userId) => {
          try {
            console.log('[ParticipantList] Fetching details for userId:', userId);
            const userDetails = await fetchUserById(userId);
            console.log('[ParticipantList] Received details for userId:', userId, userDetails);
            return userDetails;
          } catch (error) {
            console.error('[ParticipantList] Error fetching user details for', userId, error);
            return { userId, error: true };
          }
        })
      );

      console.log('[ParticipantList] All participant details:', participantDetails);
      setParticipants(participantDetails);

      // Fetch journals/scales/reviews for cohort stats
      setIsLoadingStats(true);
      try {
        const perUserStats = await Promise.all(
          participantIds.map(async (userId) => {
            try {
              const [journals, scales, reviews] = await Promise.all([
                fetchUserJournals(userId),
                fetchUserScales(userId),
                fetchUserScaleReviews(userId),
              ]);
              return {
                annotation: computeAnnotationStats(journals),
                scale: computeScaleStats(scales, reviews),
                report: computeReportStats(journals, scales),
              };
            } catch {
              return { annotation: null, scale: null, report: null };
            }
          })
        );
        setAnnotationStats(mergeAnnotationStats(perUserStats.map((item) => item?.annotation)));
        setScaleStats(mergeScaleStats(perUserStats.map((item) => item?.scale)));
        setReportStats(mergeReportStats(perUserStats.map((item) => item?.report)));
      } catch {
        setAnnotationStats(null);
        setScaleStats(null);
        setReportStats(null);
      } finally {
        setIsLoadingStats(false);
      }
    } catch (error) {
      console.error('[ParticipantList] Error loading participants:', error);
      console.error('[ParticipantList] Error details:', {
        message: error.message,
        status: error.status,
        isUnauthorized: error.isUnauthorized,
        stack: error.stack
      });

      if (error.isUnauthorized || error.status === 401) {
        alert('Your session has expired. Please login again.');
        logout();
        return;
      }

      if (error.status === 429) {
        alert('Too many requests. Please wait a moment and try again.');
        setHasError(true);
        return;
      }

      // Show generic error alert
      const errorMessage = error.message || error.data || 'Failed to load participants. Please try again.';
      alert(`Error: ${errorMessage}`);

      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = () => {
    setShowMenu(false);
    logout();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Fixed Header */}
        <View style={styles.headerContainer}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <MaterialCommunityIcons name="database-search" size={28} color={colors.primary} />
              <Text style={styles.headerTitle}>Researcher Portal</Text>
            </View>
            <TouchableOpacity style={styles.userSection} onPress={() => setShowMenu(!showMenu)}>
              <Text style={styles.userName}>{user?.name}</Text>
              <Ionicons name="chevron-down" size={16} color="#374151" />
            </TouchableOpacity>
          </View>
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
                  <TouchableOpacity style={styles.menuItem} onPress={handleSignOut}>
                    <Ionicons name="log-out-outline" size={20} color="#EF4444" />
                    <Text style={[styles.menuItemText, styles.signOutText]}>Sign out</Text>
                  </TouchableOpacity>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>

        {/* Participants' reports overview */}
        <ReportUsageStatsCard
          title="Participants' reports overview"
          stats={reportStats}
          isLoading={isLoading && isLoadingStats}
          isCohort
        />

        {/* Annotation usage overview */}
        <AnnotationUsageStatsCard
          title="Annotation usage overview"
          stats={annotationStats}
          isLoading={isLoading && isLoadingStats}
        />

        {/* Scale usage & ratings overview */}
        <ScaleUsageStatsCard
          title="Scale usage & ratings overview"
          stats={scaleStats}
          isLoading={isLoading && isLoadingStats}
        />

        {/* Title */}
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Participants</Text>
          <Text style={styles.subtitle}>Select a participant to view their responses</Text>
        </View>

        {/* Participants List */}
        <View style={styles.section}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading participants...</Text>
            </View>
          ) : hasError ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="cloud-offline-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>Unable to load participants</Text>
              <Text style={styles.zeroStateText}>Check your connection and try again</Text>
              <TouchableOpacity style={styles.retryButton} onPress={loadParticipants}>
                <Text style={styles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : participants.length === 0 ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="people-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>No participants</Text>
              <Text style={styles.zeroStateText}>There are no participants to display</Text>
            </View>
          ) : (
            participants.map((participant) => (
              <TouchableOpacity
                key={participant.userId || participant._id}
                style={styles.participantCard}
                onPress={() => onSelectParticipant(participant.userId || participant._id)}
              >
                <View style={styles.participantIcon}>
                  <MaterialCommunityIcons name="account" size={24} color={colors.primary} />
                </View>
                <View style={styles.participantInfo}>
                  <Text style={styles.participantName}>
                    {participant.name || participant.email || `User ${participant.userId || participant._id}`}
                  </Text>
                  <Text style={styles.participantId}>
                    ID: {participant.userId || participant._id}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color={colors.textTertiary} />
              </TouchableOpacity>
            ))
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
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.modalOverlay,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: Platform.OS === 'ios' ? 100 : 60,
    paddingRight: 20,
  },
  menuContainer: {
    backgroundColor: colors.white,
    borderRadius: 12,
    minWidth: 200,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 0,
    elevation: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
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
  titleContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textTertiary,
  },
  section: {
    backgroundColor: colors.backgroundCard,
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 12,
    padding: 20,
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
  participantCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  participantIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  participantInfo: {
    flex: 1,
  },
  participantName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  participantId: {
    fontSize: 14,
    color: colors.textTertiary,
  },
});
