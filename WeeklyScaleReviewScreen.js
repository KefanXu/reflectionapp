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
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScaleVisualizer from './components/ScaleVisualizer';
import DayCard from './components/DayCard';
import Logo from './components/Logo';
import Button from './components/Button';
import colors from './constants/colors';
import { fetchJournalRecordsByScale, fetchJournalById } from './utils/api';
import { usePhase } from './PhaseContext';

export default function WeeklyScaleReviewScreen({ activeScale, onNext, onBack, onClose }) {
  const { isPhase2Enabled } = usePhase();
  const [journalRecords, setJournalRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showDetailsDrawer, setShowDetailsDrawer] = useState(false);
  const [selectedJournal, setSelectedJournal] = useState(null);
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

      // Get last 7 records (or less if fewer exist)
      const recentRecords = records.slice(-7);
      setJournalRecords(recentRecords);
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

  const handleDayCardPress = async (record) => {
    if (!isPhase2Enabled) return;

    setSelectedJournal(record);
    setShowDetailsDrawer(true);
    setIsLoadingDetails(true);

    try {
      const details = await fetchJournalById(record._id);
      console.log('[WeeklyScaleReview] Fetched journal details:', JSON.stringify(details, null, 2));
      console.log('[WeeklyScaleReview] Description exists?', !!details.description);
      console.log('[WeeklyScaleReview] Description value:', details.description);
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
      setSelectedJournal(null);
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

        {/* Loading State */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.indigo500} />
            <Text style={styles.loadingText}>Loading journal records...</Text>
          </View>
        ) : journalRecords.length === 0 ? (
          /* Zero State */
          <View style={styles.zeroStateContainer}>
            <Ionicons name="document-outline" size={48} color={colors.textTertiary} />
            <Text style={styles.zeroStateTitle}>No journal records found</Text>
            <Text style={styles.zeroStateText}>
              Start journaling with this scale to see your mood history here
            </Text>
          </View>
        ) : (
          /* Day Cards Grid */
          <View style={styles.cardsGrid}>
            {journalRecords.map((record, index) => (
              <View key={record._id || index} style={styles.cardWrapper}>
                <DayCard
                  date={formatDate(record.journalDate)}
                  value={record.reportedValue}
                  maxValue={activeScale?.max || 10}
                  onPress={isPhase2Enabled ? () => handleDayCardPress(record) : undefined}
                />
              </View>
            ))}
          </View>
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
                <>
                  {/* Reported Value */}
                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Reported Value</Text>
                    <Text style={styles.detailValue}>{journalDetails.reportedValue}</Text>
                  </View>

                  {/* Description */}
                  {(() => {
                    console.log('[WeeklyScaleReview Render] Checking description:', {
                      exists: !!journalDetails.description,
                      value: journalDetails.description,
                      type: typeof journalDetails.description,
                      length: journalDetails.description?.length
                    });
                    return null;
                  })()}
                  {journalDetails.description && journalDetails.description.trim() !== '' && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Description</Text>
                      <Text style={styles.detailText}>{journalDetails.description}</Text>
                    </View>
                  )}

                  {/* Tags */}
                  {journalDetails.tags && journalDetails.tags.length > 0 && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Tags</Text>
                      <View style={styles.tagsContainer}>
                        {journalDetails.tags.map((tag, index) => (
                          <View key={index} style={styles.tag}>
                            <Text style={styles.tagText}>{tag}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {/* Media */}
                  {journalDetails.mediaLinks && journalDetails.mediaLinks.length > 0 && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Media</Text>
                      <View style={styles.mediaContainer}>
                        {journalDetails.mediaLinks.map((media, index) => (
                          <View key={index} style={styles.mediaItem}>
                            <Image
                              source={{ uri: media.uploadedImage }}
                              style={styles.mediaImage}
                              resizeMode="cover"
                            />
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {/* Drawing */}
                  {journalDetails.drawing && journalDetails.drawing.uploadedImage && (
                    <View style={styles.detailSection}>
                      <Text style={styles.detailLabel}>Drawing</Text>
                      <Image
                        source={{ uri: journalDetails.drawing.uploadedImage }}
                        style={styles.drawingImage}
                        resizeMode="contain"
                      />
                    </View>
                  )}
                </>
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
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  cardWrapper: {
    width: '48%',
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
