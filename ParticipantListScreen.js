import React, { useState, useEffect, useMemo } from 'react';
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
import AnnotationUsageStatsCard from './components/AnnotationUsageStatsCard';
import ScaleUsageStatsCard from './components/ScaleUsageStatsCard';
import ReportUsageStatsCard from './components/ReportUsageStatsCard';
import PinnableCardTitle from './components/PinnableCardTitle';
import colors from './constants/colors';
import usePinnedCards from './hooks/usePinnedCards';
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

const getParticipantId = (participant) =>
  String(participant?.userId || participant?._id || '');

const OVERVIEW_CARD_ORDER = ['reports', 'annotations', 'scales', 'participants'];

export default function ParticipantListScreen({
  onSelectParticipant,
  excludedUserIds = [],
  onExcludeUsers,
  onIncludeUsers,
  onClearExclusions,
}) {
  const { user, logout } = useAuth();
  const [participants, setParticipants] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [perUserStats, setPerUserStats] = useState({});
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const { orderedIds: overviewCardOrder, isPinned, togglePin } = usePinnedCards(
    'overview',
    OVERVIEW_CARD_ORDER,
  );

  const excludedSet = useMemo(
    () => new Set((excludedUserIds || []).map(String)),
    [excludedUserIds]
  );

  const { annotationStats, scaleStats, reportStats } = useMemo(() => {
    const included = Object.entries(perUserStats)
      .filter(([userId]) => !excludedSet.has(String(userId)))
      .map(([, stats]) => stats);

    return {
      annotationStats: mergeAnnotationStats(included.map((item) => item?.annotation)),
      scaleStats: mergeScaleStats(included.map((item) => item?.scale)),
      reportStats: mergeReportStats(included.map((item) => item?.report)),
    };
  }, [perUserStats, excludedSet]);

  useEffect(() => {
    loadParticipants();
  }, []);

  const loadParticipants = async () => {
    try {
      setIsLoading(true);
      setHasError(false);

      console.log('[ParticipantList] Fetching participants...');
      const participantIds = await fetchParticipants();
      console.log('[ParticipantList] Participant IDs received:', participantIds);

      if (!participantIds || participantIds.length === 0) {
        console.log('[ParticipantList] No participants found');
        setParticipants([]);
        setPerUserStats({});
        setIsLoadingStats(false);
        return;
      }

      console.log('[ParticipantList] Fetching details for', participantIds.length, 'participants');
      const participantDetails = await Promise.all(
        participantIds.map(async (userId) => {
          try {
            const userDetails = await fetchUserById(userId);
            return userDetails;
          } catch (error) {
            console.error('[ParticipantList] Error fetching user details for', userId, error);
            return { userId, error: true };
          }
        })
      );

      setParticipants(participantDetails);

      const detailsById = new Map(
        participantDetails.map((details) => {
          const id = getParticipantId(details) || String(details?.userId || details?._id || '');
          return [id, details];
        })
      );

      setIsLoadingStats(true);
      try {
        const statsEntries = await Promise.all(
          participantIds.map(async (userId) => {
            const id = String(userId);
            try {
              const [journals, scales, reviews] = await Promise.all([
                fetchUserJournals(userId),
                fetchUserScales(userId),
                fetchUserScaleReviews(userId),
              ]);
              const details = detailsById.get(id);
              const scaleStats = computeScaleStats(scales, reviews);
              return [
                id,
                {
                  annotation: computeAnnotationStats(journals, scales),
                  scale: scaleStats
                    ? {
                        ...scaleStats,
                        participant: {
                          id,
                          name: details?.name || details?.email || `User ${id}`,
                        },
                      }
                    : null,
                  report: computeReportStats(journals, scales),
                },
              ];
            } catch {
              return [id, { annotation: null, scale: null, report: null }];
            }
          })
        );
        setPerUserStats(Object.fromEntries(statsEntries));
      } catch {
        setPerUserStats({});
      } finally {
        setIsLoadingStats(false);
      }
    } catch (error) {
      console.error('[ParticipantList] Error loading participants:', error);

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

  const exitSelectMode = () => {
    setIsSelecting(false);
    setSelectedIds([]);
  };

  const toggleSelected = (userId) => {
    const id = String(userId);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExcludeSelected = () => {
    if (selectedIds.length === 0) return;
    onExcludeUsers?.(selectedIds);
    exitSelectMode();
  };

  const handleToggleExcludeOne = (userId, currentlyExcluded) => {
    if (currentlyExcluded) {
      onIncludeUsers?.(userId);
    } else {
      onExcludeUsers?.(userId);
    }
  };

  const selectableParticipants = participants.filter((p) => {
    const id = getParticipantId(p);
    return id && !excludedSet.has(id);
  });

  const allSelectableSelected =
    selectableParticipants.length > 0 &&
    selectableParticipants.every((p) => selectedIds.includes(getParticipantId(p)));

  const handleSelectAllVisible = () => {
    if (allSelectableSelected) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(selectableParticipants.map(getParticipantId));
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

        {excludedUserIds.length > 0 ? (
          <View style={styles.exclusionBanner}>
            <View style={styles.exclusionBannerTextWrap}>
              <Ionicons name="eye-off-outline" size={18} color={colors.primaryDark} />
              <Text style={styles.exclusionBannerText}>
                {excludedUserIds.length} participant{excludedUserIds.length === 1 ? '' : 's'}{' '}
                excluded from overview stats
              </Text>
            </View>
            <TouchableOpacity onPress={onClearExclusions} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.exclusionClearText}>Restore all</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Overview cards (pin order persisted) */}
        {overviewCardOrder.map((cardId) => {
          if (cardId === 'reports') {
            return (
              <ReportUsageStatsCard
                key="reports"
                title="Participants' reports overview"
                stats={reportStats}
                isLoading={isLoading && isLoadingStats}
                isCohort
                isPinned={isPinned('reports')}
                onTogglePin={() => togglePin('reports')}
              />
            );
          }
          if (cardId === 'annotations') {
            return (
              <AnnotationUsageStatsCard
                key="annotations"
                title="Annotation usage overview"
                stats={annotationStats}
                isLoading={isLoading && isLoadingStats}
                exportScope="cohort"
                isPinned={isPinned('annotations')}
                onTogglePin={() => togglePin('annotations')}
              />
            );
          }
          if (cardId === 'scales') {
            return (
              <ScaleUsageStatsCard
                key="scales"
                title="Scale usage & ratings overview"
                stats={scaleStats}
                isLoading={isLoading && isLoadingStats}
                isPinned={isPinned('scales')}
                onTogglePin={() => togglePin('scales')}
              />
            );
          }
          if (cardId === 'participants') {
            return (
              <View key="participants">
                <View style={styles.titleContainer}>
                  <View style={styles.titleRow}>
                    <View style={styles.titleTextWrap}>
                      <PinnableCardTitle
                        title="Participants"
                        isPinned={isPinned('participants')}
                        onTogglePin={() => togglePin('participants')}
                        titleStyle={styles.title}
                        rightAccessory={
                          !isLoading && !hasError && participants.length > 0 ? (
                            <TouchableOpacity
                              style={styles.selectModeButton}
                              onPress={() => (isSelecting ? exitSelectMode() : setIsSelecting(true))}
                            >
                              <Text style={styles.selectModeButtonText}>
                                {isSelecting ? 'Cancel' : 'Select'}
                              </Text>
                            </TouchableOpacity>
                          ) : null
                        }
                      />
                      <Text style={styles.subtitle}>
                        {isSelecting
                          ? 'Select participants to exclude from overview stats'
                          : 'Select a participant to view their responses'}
                      </Text>
                    </View>
                  </View>
                </View>

                {isSelecting ? (
                  <View style={styles.selectionBar}>
                    <TouchableOpacity onPress={handleSelectAllVisible}>
                      <Text style={styles.selectionBarAction}>
                        {allSelectableSelected ? 'Deselect all' : 'Select all'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.excludeSelectedButton,
                        selectedIds.length === 0 && styles.excludeSelectedButtonDisabled,
                      ]}
                      onPress={handleExcludeSelected}
                      disabled={selectedIds.length === 0}
                    >
                      <Ionicons name="eye-off-outline" size={16} color={colors.white} />
                      <Text style={styles.excludeSelectedButtonText}>
                        Exclude{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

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
                    participants.map((participant) => {
                      const userId = getParticipantId(participant);
                      const isExcluded = excludedSet.has(userId);
                      const isSelected = selectedIds.includes(userId);

                      return (
                        <TouchableOpacity
                          key={userId}
                          style={[
                            styles.participantCard,
                            isExcluded && styles.participantCardExcluded,
                            isSelecting && isSelected && styles.participantCardSelected,
                          ]}
                          onPress={() => {
                            if (isSelecting) {
                              if (isExcluded) return;
                              toggleSelected(userId);
                              return;
                            }
                            onSelectParticipant(userId);
                          }}
                          activeOpacity={isSelecting && isExcluded ? 1 : 0.7}
                        >
                          {isSelecting ? (
                            <View
                              style={[
                                styles.checkbox,
                                isSelected && styles.checkboxSelected,
                                isExcluded && styles.checkboxDisabled,
                              ]}
                            >
                              {isSelected ? (
                                <Ionicons name="checkmark" size={16} color={colors.white} />
                              ) : null}
                            </View>
                          ) : (
                            <View style={[styles.participantIcon, isExcluded && styles.participantIconExcluded]}>
                              <MaterialCommunityIcons
                                name="account"
                                size={24}
                                color={isExcluded ? colors.textTertiary : colors.primary}
                              />
                            </View>
                          )}
                          <View style={styles.participantInfo}>
                            <Text style={[styles.participantName, isExcluded && styles.participantNameExcluded]}>
                              {participant.name || participant.email || `User ${userId}`}
                            </Text>
                            <Text style={styles.participantId}>ID: {userId}</Text>
                            {isExcluded ? (
                              <Text style={styles.excludedBadge}>Excluded from overview</Text>
                            ) : null}
                          </View>
                          {!isSelecting ? (
                            <TouchableOpacity
                              style={styles.excludeIconButton}
                              onPress={() => handleToggleExcludeOne(userId, isExcluded)}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                              <Ionicons
                                name={isExcluded ? 'eye-outline' : 'eye-off-outline'}
                                size={22}
                                color={isExcluded ? colors.primary : colors.textTertiary}
                              />
                            </TouchableOpacity>
                          ) : null}
                          {!isSelecting ? (
                            <Ionicons name="chevron-forward" size={24} color={colors.textTertiary} />
                          ) : null}
                        </TouchableOpacity>
                      );
                    })
                  )}
                </View>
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
  exclusionBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  exclusionBannerTextWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exclusionBannerText: {
    flex: 1,
    fontSize: 13,
    color: colors.primaryDark,
    fontWeight: '500',
  },
  exclusionClearText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  titleContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 0,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textTertiary,
    marginTop: 4,
  },
  selectModeButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.primaryLight,
  },
  selectModeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  selectionBar: {
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.backgroundCard,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectionBarAction: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  excludeSelectedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  excludeSelectedButtonDisabled: {
    opacity: 0.45,
  },
  excludeSelectedButtonText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '600',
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
  participantCardExcluded: {
    backgroundColor: colors.gray50,
    borderColor: colors.gray200,
  },
  participantCardSelected: {
    borderColor: colors.primary,
    backgroundColor: '#F8FAFF',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    backgroundColor: colors.white,
  },
  checkboxSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkboxDisabled: {
    opacity: 0.4,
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
  participantIconExcluded: {
    backgroundColor: colors.gray200,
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
  participantNameExcluded: {
    color: colors.textTertiary,
  },
  participantId: {
    fontSize: 14,
    color: colors.textTertiary,
  },
  excludedBadge: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textTertiary,
  },
  excludeIconButton: {
    padding: 6,
    marginRight: 4,
  },
});
