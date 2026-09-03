import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import ScreenHeader from './components/ScreenHeader';
import ScaleVisualizer from './components/ScaleVisualizer';
import LocalMediaViewer from './components/LocalMediaViewer';
import Button from './components/Button';
import colors from './constants/colors';
import { fetchJournalById, fetchScaleById } from './utils/api';

const { width: screenWidth } = Dimensions.get('window');

export default function JournalViewScreen({ journalId, initialData, onBack, onClose, onEdit }) {
  const [journalData, setJournalData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchJournalDetails();
  }, [journalId, initialData]);

  const fetchJournalDetails = async () => {
    try {
      setLoading(true);

      // Always fetch full journal data to ensure we have the complete scale info
      let fullData;
      if (journalId) {
        fullData = await fetchJournalById(journalId);
      } else if (initialData?._id) {
        fullData = await fetchJournalById(initialData._id);
      } else {
        throw new Error('No journal ID provided');
      }

      console.log('Fetched full journal data:', fullData);

      // Check if scale is populated
      if (fullData.reportingScaleId && typeof fullData.reportingScaleId === 'string') {
        // Scale is not populated, fetch it
        console.log('Scale not populated, fetching scale:', fullData.reportingScaleId);
        const scale = await fetchScaleById(fullData.reportingScaleId);
        console.log('Fetched scale:', scale);
        fullData.reportingScaleId = scale;
      } else if (!fullData.reportingScaleId) {
        throw new Error('Journal entry has no scale associated with it');
      }

      console.log('Final journal data with scale:', fullData);
      setJournalData(fullData);
      setError(null);
    } catch (err) {
      console.error('Error fetching journal details:', err);
      setError(err.message || 'Failed to load journal entry');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <ScreenHeader onBack={onBack} onClose={onClose} />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading journal entry...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <ScreenHeader onBack={onBack} onClose={onClose} />
        <View style={styles.centerContainer}>
          <Ionicons name="alert-circle-outline" size={64} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!journalData) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <ScreenHeader onBack={onBack} onClose={onClose} />
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>No journal data available</Text>
        </View>
      </SafeAreaView>
    );
  }

  const scale = journalData.reportingScaleId;
  const mediaItems = journalData.mediaLinks || [];
  const regularMedia = mediaItems.filter(m => m.mediaType !== 'DRAWING');
  const drawings = mediaItems.filter(m => m.mediaType === 'DRAWING');

  // Format date
  const journalDate = new Date(journalData.journalDate || journalData.created || journalData.createdAt);
  const formattedDate = journalDate.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const formattedTime = journalDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <ScreenHeader onBack={onBack} onClose={onClose} />

      {/* Scrollable Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Date & Mood Value Hero Section */}
        <View style={styles.heroSection}>
          <Text style={styles.dateText}>{formattedDate}</Text>
          <Text style={styles.timeText}>{formattedTime}</Text>

          {/* Large Mood Display */}
          <View style={styles.moodHeroContainer}>
            <View style={styles.moodValueCircle}>
              <Text style={styles.moodValueText}>{journalData.reportedValue}</Text>
            </View>
            <View style={styles.scaleRangeContainer}>
              <Text style={styles.scaleRangeText}>
                Scale: {scale?.min ?? 1} - {scale?.max ?? 10}
              </Text>
              {scale?.interval && scale.interval > 1 && (
                <Text style={styles.scaleIntervalText}>
                  (intervals of {scale.interval})
                </Text>
              )}
            </View>
          </View>

          {/* Scale Visualizer */}
          {scale && (
            <View style={styles.scaleVisualizerWrapper}>
              <ScaleVisualizer
                min={scale?.min ?? 1}
                max={scale.max ?? 10}
                steps={scale.interval ?? 1}
                trackColor={colors.moodSelectionHighlight}
                dotColor="#FB923C"
              />
              {/* Value indicator on scale */}
              <View style={styles.valueIndicatorContainer}>
                <View
                  style={[
                    styles.valueIndicator,
                    {
                      left: `${((journalData.reportedValue - (scale?.min ?? 1)) / ((scale?.max ?? 10) - (scale?.min ?? 1))) * 100}%`
                    }
                  ]}
                >
                  <View style={styles.valueIndicatorDot} />
                  <View style={styles.valueIndicatorLine} />
                </View>
              </View>
            </View>
          )}

          {scale?.label && (
            <View style={styles.scaleLabelCard}>
              <Ionicons name="information-circle-outline" size={16} color={colors.textTertiary} />
              <Text style={styles.scaleLabelText}>{scale.label}</Text>
            </View>
          )}
        </View>

        {/* Description Section */}
        {journalData.description && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="document-text-outline" size={20} color={colors.textTertiary} />
              <Text style={styles.sectionTitle}>Description</Text>
            </View>
            <View style={styles.contentCard}>
              <Text style={styles.descriptionText}>{journalData.description}</Text>
            </View>
          </View>
        )}

        {/* Tags Section */}
        {journalData.tags && journalData.tags.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="pricetags-outline" size={20} color={colors.textTertiary} />
              <Text style={styles.sectionTitle}>Tags</Text>
            </View>
            <View style={styles.tagsContainer}>
              {journalData.tags.map((tag, index) => (
                <View key={index} style={styles.tagChip}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Media Section */}
        {regularMedia.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="image-outline" size={20} color={colors.textTertiary} />
              <Text style={styles.sectionTitle}>Media</Text>
            </View>
            <View style={styles.mediaGrid}>
              {regularMedia.map((media, index) => (
                <View key={index} style={styles.mediaContainer}>
                  <LocalMediaViewer
                    mediaLink={media.mediaLink}
                    mediaType={media.mediaType}
                    style={styles.mediaItem}
                    imageStyle={styles.mediaImage}
                  />
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Drawing Section */}
        {drawings.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="brush-outline" size={20} color={colors.textTertiary} />
              <Text style={styles.sectionTitle}>Drawing</Text>
            </View>
            {drawings.map((drawing, index) => (
              <View key={index} style={styles.drawingContainer}>
                <LocalMediaViewer
                  mediaLink={drawing.mediaLink}
                  mediaType={drawing.mediaType}
                  style={styles.drawingItem}
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Sticky Footer with Edit Button */}
      {onEdit && (
        <View style={styles.footer}>
          <Button
            variant="primary"
            title="Edit journal entry"
            onPress={() => onEdit(journalData)}
            icon={<Ionicons name="create-outline" size={20} color={colors.white} />}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundMoodJournal,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 100, // Extra space for sticky footer
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  errorText: {
    marginTop: 16,
    fontSize: 16,
    color: colors.error,
    fontWeight: '500',
    textAlign: 'center',
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 32,
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  dateText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 4,
    textAlign: 'center',
  },
  timeText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textTertiary,
    marginBottom: 24,
  },
  moodHeroContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  moodValueCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.moodSelectionHighlight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  moodValueText: {
    fontSize: 56,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scaleRangeContainer: {
    alignItems: 'center',
  },
  scaleRangeText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  scaleIntervalText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textTertiary,
    marginTop: 2,
  },
  scaleVisualizerWrapper: {
    width: '100%',
    position: 'relative',
    marginTop: 8,
  },
  valueIndicatorContainer: {
    position: 'absolute',
    top: -8,
    left: 0,
    right: 0,
    height: 60,
    pointerEvents: 'none',
  },
  valueIndicator: {
    position: 'absolute',
    alignItems: 'center',
    transform: [{ translateX: -10 }], // Center the indicator
  },
  valueIndicatorDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FB923C',
    borderWidth: 3,
    borderColor: colors.white,
  },
  valueIndicatorLine: {
    width: 2,
    height: 20,
    backgroundColor: '#FB923C',
    opacity: 0.4,
  },
  scaleLabelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 16,
  },
  scaleLabelText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  contentCard: {
    borderRadius: 12,
    padding: 18,
  },
  descriptionText: {
    fontSize: 15,
    lineHeight: 24,
    color: colors.textSecondary,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tagChip: {
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  mediaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  mediaContainer: {
    width: (screenWidth - 52) / 2, // 2 columns with padding and gap
  },
  mediaItem: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
  },
  mediaImage: {
    borderRadius: 12,
  },
  drawingContainer: {
    width: '100%',
    aspectRatio: 1,
  },
  drawingItem: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    backgroundColor: colors.white,
  },
  footer: {
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 12,
    backgroundColor: colors.backgroundMoodJournal,
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
  },
});
