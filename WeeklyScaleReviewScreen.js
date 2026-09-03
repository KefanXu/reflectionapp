import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Platform,
  StatusBar,
  ActivityIndicator,
  Modal,
  TouchableWithoutFeedback,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScaleVisualizer from './components/ScaleVisualizer';
import Logo from './components/Logo';
import Button from './components/Button';
import LocalMediaViewer from './components/LocalMediaViewer';
import JournalScoreCard, {
  getAttachmentMedia,
  getDescriptionText,
  getMediaLinks,
  getSketchMedia,
  getTags,
  hasAnnotationContent,
} from './components/JournalScoreCard';
import colors from './constants/colors';
import { fetchJournalRecordsByScale, fetchJournalById } from './utils/api';
import { usePhase } from './PhaseContext';

const getRecordDateValue = (record) => record?.journalDate || record?.created || record?.createdAt || null;

const getRecordTimestamp = (record) => {
  const timestamp = new Date(getRecordDateValue(record)).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
};

const mergeRecordWithDetails = (record, details) => {
  const mergedRecord = { ...record, ...details };

  if (!getDescriptionText(details) && getDescriptionText(record)) {
    mergedRecord.description = record.description;
  }

  if (getTags(details).length === 0 && getTags(record).length > 0) {
    mergedRecord.tags = record.tags;
  }

  if (getMediaLinks(details).length === 0 && getMediaLinks(record).length > 0) {
    mergedRecord.mediaLinks = record.mediaLinks;
  }

  if (
    typeof details?.reportingScaleId === 'string' &&
    record?.reportingScaleId &&
    typeof record.reportingScaleId === 'object'
  ) {
    mergedRecord.reportingScaleId = record.reportingScaleId;
  }

  return mergedRecord;
};

export default function WeeklyScaleReviewScreen({ activeScale, onNext, onBack, onClose }) {
  const { isPhase2Enabled } = usePhase();
  const { width: windowWidth } = useWindowDimensions();
  const [journalRecords, setJournalRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showDetailsDrawer, setShowDetailsDrawer] = useState(false);
  const [journalDetails, setJournalDetails] = useState(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [slideAnim] = useState(new Animated.Value(500));

  useEffect(() => {
    loadJournalRecords();
  }, [activeScale]);

  const loadJournalRecords = async () => {
    if (!activeScale?._id) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const records = await fetchJournalRecordsByScale(activeScale._id);
      const recentRecords = [...records]
        .sort((a, b) => getRecordTimestamp(b) - getRecordTimestamp(a))
        .slice(0, 7);

      const detailedResults = await Promise.allSettled(
        recentRecords.map(async (record) => {
          if (!record?._id) {
            return record;
          }

          const details = await fetchJournalById(record._id);
          return mergeRecordWithDetails(record, details);
        })
      );

      const mergedRecords = recentRecords.map((record, index) => {
        const result = detailedResults[index];
        return result?.status === 'fulfilled' ? result.value : record;
      });

      setJournalRecords(mergedRecords);
    } catch (error) {
      console.error('Error loading journal records:', error);
      setJournalRecords([]);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    return `${dayNames[date.getDay()]}, ${monthNames[date.getMonth()]} ${date.getDate().toString().padStart(2, '0')}`;
  };

  const handleJournalCardPress = async (record) => {
    if (!isPhase2Enabled) return;

    setShowDetailsDrawer(true);

    const hasLoadedDetails =
      typeof record?.description === 'string' ||
      Array.isArray(record?.tags) ||
      Array.isArray(record?.mediaLinks) ||
      !!record?.drawing;

    if (hasLoadedDetails) {
      setJournalDetails(record);
      setIsLoadingDetails(false);
      return;
    }

    setJournalDetails(null);
    setIsLoadingDetails(true);

    try {
      const details = await fetchJournalById(record._id);
      setJournalDetails(details);
    } catch (error) {
      console.error('Error loading journal details:', error);
      setJournalDetails(null);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleCloseDrawer = () => {
    Animated.timing(slideAnim, {
      toValue: 500,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      setShowDetailsDrawer(false);
      setJournalDetails(null);
    });
  };

  // Animate drawer when it opens
  useEffect(() => {
    if (showDetailsDrawer) {
      slideAnim.setValue(500);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [showDetailsDrawer]);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.headerButton}>
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Logo size="small" />
        <TouchableOpacity onPress={onClose} style={styles.headerButton}>
          <Ionicons name="close" size={24} color="#111827" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Title */}
        <Text style={styles.title}>Let's review your current{'\n'}mood reporting scale</Text>

        {/* Scale Visualizer */}
        {activeScale && (
          <ScaleVisualizer
            min={activeScale.min}
            max={activeScale.max}
            steps={activeScale.interval}
            trackColor={colors.indigo100}
            dotColor={colors.indigo500}
          />
        )}

        <View style={styles.entriesIntro}>
          <Text style={styles.entriesIntroTitle}>Recent scores and annotations</Text>
          <Text style={styles.entriesIntroText}>
            Your latest journal entries recorded with this reflection scale.
          </Text>
        </View>

        {/* Loading State */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.indigo500} />
            <Text style={styles.loadingText}>Loading scores and annotations...</Text>
          </View>
        ) : journalRecords.length === 0 ? (
          /* Zero State */
          <View style={styles.zeroStateContainer}>
            <Ionicons name="document-outline" size={48} color={colors.textTertiary} />
            <Text style={styles.zeroStateTitle}>No journal records found</Text>
            <Text style={styles.zeroStateText}>
              Start journaling with this scale to review your recent scores and annotations here
            </Text>
          </View>
        ) : (
          <>
            {journalRecords.length > 1 ? (
              <View style={styles.swipeHint}>
                <Ionicons name="swap-horizontal-outline" size={16} color={colors.textTertiary} />
                <Text style={styles.swipeHintText}>Swipe to see more</Text>
              </View>
            ) : null}
            <ScrollView
              horizontal
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              style={styles.reviewCardsContainer}
              contentContainerStyle={styles.reviewCardsScrollContent}
            >
              {journalRecords.map((record, index) => {
                return (
                  <JournalScoreCard
                    key={record._id || index}
                    record={record}
                    dateLabel={formatDate(getRecordDateValue(record))}
                    fallbackScale={activeScale}
                    style={[
                      styles.reviewCard,
                      { width: Math.max(windowWidth - 40, 0) },
                      index === journalRecords.length - 1 ? styles.reviewCardLast : null,
                    ]}
                    onPress={isPhase2Enabled ? () => handleJournalCardPress(record) : undefined}
                    footerText={isPhase2Enabled ? 'Tap to view the full journal entry' : null}
                  />
                );
              })}
            </ScrollView>
          </>
        )}
      </ScrollView>

      {/* Sticky Next Button */}
      <View style={styles.footer}>
        <Button variant="primary" title="Next" onPress={onNext} />
      </View>

      {/* Journal Details Drawer */}
      <Modal
        visible={showDetailsDrawer}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCloseDrawer}
      >
        <View style={styles.drawerOverlay}>
          <TouchableWithoutFeedback onPress={handleCloseDrawer}>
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
              <Text style={styles.drawerTitle}>Journal Details</Text>
              <TouchableOpacity
                onPress={handleCloseDrawer}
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
              {isLoadingDetails ? (
                <View style={styles.drawerLoadingContainer}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={styles.loadingText}>Loading details...</Text>
                </View>
              ) : journalDetails ? (
                (() => {
                  const detailDescription = getDescriptionText(journalDetails);
                  const detailTags = getTags(journalDetails);
                  const detailMediaItems = getAttachmentMedia(journalDetails);
                  const detailSketchItems = getSketchMedia(journalDetails);

                  return (
                <>
                  {/* Reported Value */}
                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Reported Value</Text>
                    <Text style={styles.detailValue}>{journalDetails.reportedValue}</Text>
                  </View>

                  {detailDescription ? (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Description</Text>
                      <Text style={styles.detailText}>{detailDescription}</Text>
                    </View>
                  ) : null}

                  {!hasAnnotationContent(journalDetails) ? (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Annotation</Text>
                      <Text style={[styles.detailText, styles.detailPlaceholderText]}>
                        No annotation added for this score.
                      </Text>
                    </View>
                  ) : null}

                  {/* Tags */}
                  {detailTags.length > 0 && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Tags</Text>
                      <View style={styles.tagsContainer}>
                        {detailTags.map((tag, index) => (
                          <View key={index} style={styles.tag}>
                            <Text style={styles.tagText}>{tag}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {/* Media */}
                  {detailMediaItems.length > 0 && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Media</Text>
                      <View style={styles.mediaContainer}>
                        {detailMediaItems.map((media, index) => (
                          <View key={index} style={styles.mediaItem}>
                            <LocalMediaViewer
                              mediaLink={media.mediaLink}
                              mediaType={media.mediaType}
                              style={styles.mediaImageContainer}
                              imageStyle={styles.mediaImage}
                            />
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {/* Drawing */}
                  {detailSketchItems.length > 0 && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Drawing</Text>
                      {detailSketchItems.map((sketch, index) => (
                        <LocalMediaViewer
                          key={index}
                          mediaLink={sketch.mediaLink}
                          mediaType={sketch.mediaType}
                          style={styles.drawingImage}
                          resizeMode="contain"
                        />
                      ))}
                    </View>
                  )}
                </>
                  );
                })()
              ) : (
                <View style={styles.drawerZeroState}>
                  <Ionicons name="alert-circle-outline" size={48} color={colors.textTertiary} />
                  <Text style={styles.zeroStateTitle}>Unable to load details</Text>
                  <Text style={styles.zeroStateSubtext}>
                    Please try again later
                  </Text>
                </View>
              )}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.indigo50,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 12 : 12,
    backgroundColor: colors.indigo50,
  },
  headerButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    textAlign: 'center',
    marginTop: 24,
    marginBottom: 16,
    lineHeight: 32,
  },
  entriesIntro: {
    marginTop: 16,
  },
  entriesIntroTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  entriesIntroText: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  swipeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 6,
  },
  swipeHintText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textTertiary,
  },
  reviewCardsContainer: {
    marginTop: 16,
  },
  reviewCardsScrollContent: {
    paddingVertical: 4,
  },
  reviewCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.gray200,
    padding: 16,
    marginRight: 12,
    shadowColor: colors.black,
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  reviewCardLast: {
    marginRight: 4,
  },
  reviewCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewDateText: {
    flex: 1,
    marginRight: 12,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textTertiary,
  },
  scoreBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.primaryLight,
  },
  scoreBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  reviewScaleSection: {
    marginTop: 14,
  },
  reviewAnnotationSection: {
    marginTop: 14,
  },
  reviewAnnotationLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  reviewAnnotationText: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  reviewPlaceholderText: {
    color: colors.textTertiary,
  },
  reviewTagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
  },
  reviewTagChip: {
    marginRight: 8,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.gray100,
  },
  reviewTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  reviewSupplementRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewSupplementText: {
    marginLeft: 6,
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  reviewCardFooter: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewCardFooterText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.textSecondary,
  },
  zeroStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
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
    color: colors.textSecondary,
    textAlign: 'center',
  },
  footer: {
    backgroundColor: colors.indigo50,
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingBottom: Platform.OS === 'ios' ? 16 : 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.05)',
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
    paddingBottom: 34,
    maxHeight: '80%',
    minHeight: 400,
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
  drawerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  drawerCloseButton: {
    padding: 4,
  },
  drawerScrollView: {
    flexGrow: 1,
  },
  drawerContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  drawerLoadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  drawerZeroState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  detailSection: {
    marginBottom: 24,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textTertiary,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailValue: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  detailText: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.textPrimary,
  },
  detailPlaceholderText: {
    color: colors.textTertiary,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.primary,
  },
  mediaContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  mediaItem: {
    width: '48%',
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.gray100,
  },
  mediaImageContainer: {
    width: '100%',
    height: '100%',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  drawingImage: {
    width: '100%',
    height: 300,
    borderRadius: 12,
    backgroundColor: colors.gray100,
  },
});
