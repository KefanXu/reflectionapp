import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  Platform,
  StatusBar as RNStatusBar,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import ScaleVisualizer from './components/ScaleVisualizer';
import MediaSelectionScreen from './MediaSelectionScreen';
import TagSelectionScreen from './TagSelectionScreen';
import DescriptionScreen from './DescriptionScreen';
import DrawingScreen from './DrawingScreen';
import Button from './components/Button';
import ScreenHeader from './components/ScreenHeader';
import LocalMediaViewer from './components/LocalMediaViewer';
import colors from './constants/colors';
import { createJournalEntry, updateJournalEntry } from './utils/api';
import { useAuth } from './AuthContext';

export default function MoodDetailsScreen({ moodValue, activeScale, initialData, isEdit, journalId, onNext, onBack, onClose }) {
  const { user } = useAuth();
  const userId = user?.id;

  const [selectedOptions, setSelectedOptions] = useState({
    media: false,
    tags: false,
    description: false,
    drawing: false,
  });
  const [showMediaSelection, setShowMediaSelection] = useState(false);
  const [showTagSelection, setShowTagSelection] = useState(false);
  const [showDescription, setShowDescription] = useState(false);
  const [showDrawing, setShowDrawing] = useState(false);
  const [mediaData, setMediaData] = useState(null);
  const [tagData, setTagData] = useState(null);
  const [descriptionData, setDescriptionData] = useState(null);
  const [drawingData, setDrawingData] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pre-populate form when editing
  useEffect(() => {
    if (initialData) {
      console.log('Pre-populating mood details with initial data:', initialData);

      if (initialData.description) {
        setDescriptionData(initialData.description);
        setSelectedOptions(prev => ({ ...prev, description: true }));
      }

      if (initialData.tags && initialData.tags.length > 0) {
        setTagData(initialData.tags);
        setSelectedOptions(prev => ({ ...prev, tags: true }));
      }

      if (initialData.mediaLinks && initialData.mediaLinks.length > 0) {
        // Separate drawing links from regular media links
        const drawingLink = initialData.mediaLinks.find(m => m.mediaType === 'DRAWING');
        const regularMedia = initialData.mediaLinks.find(m => m.mediaType !== 'DRAWING');

        if (regularMedia) {
          setMediaData({ mediaLink: regularMedia.mediaLink, mediaType: regularMedia.mediaType });
          setSelectedOptions(prev => ({ ...prev, media: true }));
        }

        if (drawingLink) {
          setDrawingData({ mediaLink: drawingLink.mediaLink, mediaType: drawingLink.mediaType, hasContent: true });
          setSelectedOptions(prev => ({ ...prev, drawing: true }));
        }
      }
    }
  }, [initialData]);

  const handleOptionToggle = (option) => {
    if (option === 'media') {
      setShowMediaSelection(true);
    } else if (option === 'tags') {
      setShowTagSelection(true);
    } else if (option === 'description') {
      setShowDescription(true);
    } else if (option === 'drawing') {
      setShowDrawing(true);
    } else {
      setSelectedOptions(prev => ({
        ...prev,
        [option]: !prev[option],
      }));
    }
  };

  const handleClose = () => {
    Alert.alert(
      'Discard Record',
      'Are you sure you want to discard this record?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: onClose },
      ]
    );
  };

  const handleNext = async () => {
    // Validate active scale
    if (!activeScale || !activeScale._id) {
      Alert.alert(
        'Error',
        'No active reporting scale found. Please create a scale first.',
        [{ text: 'OK' }]
      );
      return;
    }

    setIsSubmitting(true);

    try {
      // Build the mediaLinks array from local file paths
      const mediaLinks = [];

      if (mediaData?.mediaLink) {
        mediaLinks.push({ mediaLink: mediaData.mediaLink, mediaType: mediaData.mediaType });
      }

      if (drawingData?.mediaLink) {
        mediaLinks.push({ mediaLink: drawingData.mediaLink, mediaType: drawingData.mediaType });
      }

      // Prepare journal data as plain JSON – media is referenced by local path
      const journalData = {
        reportingScaleId: (isEdit && initialData?.reportingScaleId?._id) || (isEdit && initialData?.reportingScaleId) || activeScale._id,
        reportedValue: moodValue,
        journalDate: (isEdit && initialData?.journalDate) || new Date().toISOString(),
      };

      if (descriptionData && descriptionData.trim() !== '') {
        journalData.description = descriptionData;
      }

      if (tagData && tagData.length > 0) {
        journalData.tags = tagData;
      }

      if (mediaLinks.length > 0) {
        journalData.mediaLinks = mediaLinks;
      }

      console.log('Submitting journal (JSON with local paths):', JSON.stringify(journalData, null, 2));
      console.log('isEdit:', isEdit, 'journalId:', journalId);

      // Submit to API using JSON (no FormData) – media stays on device
      let response;
      if (isEdit && journalId) {
        response = await updateJournalEntry(journalId, journalData);
        console.log('Journal updated successfully:', response);
      } else {
        response = await createJournalEntry(journalData);
        console.log('Journal created successfully:', response);
      }

      // Call onNext with success data
      onNext({
        success: true,
        journalId: response._id,
        moodValue,
        selectedOptions,
        mediaData,
        tagData,
        descriptionData,
        drawingData,
      });
    } catch (error) {
      console.error('Error submitting journal:', error);

      let errorMessage = 'Failed to create journal entry. Please try again.';

      if (error.status === 400) {
        errorMessage = error.message || 'Invalid data. Please check your input.';
      } else if (error.status === 401) {
        errorMessage = 'Session expired. Please login again.';
      } else if (error.message) {
        errorMessage = error.message;
      }

      Alert.alert('Error', errorMessage, [{ text: 'OK' }]);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMediaSelectionBack = () => {
    setShowMediaSelection(false);
  };

  const handleMediaSelectionClose = () => {
    setShowMediaSelection(false);
  };

  const handleMediaSelectionSave = (data) => {
    // data is { mediaLink, mediaType } or null (user skipped)
    if (data) {
      setMediaData({ mediaLink: data.mediaLink, mediaType: data.mediaType });
      setSelectedOptions(prev => ({ ...prev, media: true }));
    }
    setShowMediaSelection(false);
  };

  const handleTagSelectionBack = () => {
    setShowTagSelection(false);
  };

  const handleTagSelectionClose = () => {
    setShowTagSelection(false);
  };

  const handleTagSelectionSave = (data) => {
    setTagData(data.tags);
    setSelectedOptions(prev => ({
      ...prev,
      tags: true,
    }));
    setShowTagSelection(false);
  };

  const handleDescriptionBack = () => {
    setShowDescription(false);
  };

  const handleDescriptionClose = () => {
    setShowDescription(false);
  };

  const handleDescriptionSave = (data) => {
    setDescriptionData(data.description);
    setSelectedOptions(prev => ({
      ...prev,
      description: true,
    }));
    setShowDescription(false);
  };

  const handleDrawingBack = () => {
    setShowDrawing(false);
  };

  const handleDrawingClose = () => {
    setShowDrawing(false);
  };

  const handleDrawingSave = (data) => {
    // data.drawing is { mediaLink, mediaType, hasContent } or null
    if (data.drawing) {
      setDrawingData(data.drawing);
      setSelectedOptions(prev => ({ ...prev, drawing: true }));
    }
    setShowDrawing(false);
  };

  const renderOptionButton = (icon, text, option, isSelected) => {
    // Show media thumbnail for 'media', tag names for 'tags', checkmark for others
    const previewItem = option === 'media' ? mediaData : null;
    const hasPreview = isSelected && previewItem?.mediaLink;
    const hasTags = option === 'tags' && isSelected && tagData && tagData.length > 0;

    return (
      <TouchableOpacity
        style={[
          styles.optionButton,
          isSelected && styles.optionButtonSelected,
        ]}
        onPress={() => handleOptionToggle(option)}
      >
        <View style={styles.optionButtonRow}>
          <Ionicons
            name={icon}
            size={20}
            color={isSelected ? colors.primary : colors.textPrimary}
          />
          <Text style={[
            styles.optionButtonText,
            isSelected && styles.optionButtonTextSelected
          ]}>
            {text}
          </Text>
          {hasPreview ? (
            <LocalMediaViewer
              mediaLink={previewItem.mediaLink}
              mediaType={previewItem.mediaType}
              style={styles.mediaThumbnail}
              imageStyle={styles.mediaThumbnailImage}
              compact
            />
          ) : !hasTags && isSelected ? (
            <Ionicons
              name="checkmark-circle"
              size={24}
              color="#10B981"
            />
          ) : null}
        </View>
        {hasTags && (
          <View style={styles.tagPreviewContainer}>
            {tagData.slice(0, 3).map((tag, index) => (
              <View key={index} style={styles.tagPill}>
                <Text style={styles.tagPillText}>{tag}</Text>
              </View>
            ))}
            {tagData.length > 3 && (
              <Text style={styles.moreTagsText}>+{tagData.length - 3}</Text>
            )}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  // Calculate progress bar width based on mood value
  const maxValue = activeScale?.max ?? 10;
  const progressWidth = (moodValue / maxValue) * 100;

  // Show drawing screen if active
  if (showDrawing) {
    return (
      <DrawingScreen
        userId={userId}
        onSave={handleDrawingSave}
        onBack={handleDrawingBack}
        onClose={handleDrawingClose}
        initialDrawing={drawingData || null}
      />
    );
  }

  // Show description screen if active
  if (showDescription) {
    return (
      <DescriptionScreen
        onSave={handleDescriptionSave}
        onBack={handleDescriptionBack}
        onClose={handleDescriptionClose}
        initialDescription={descriptionData || ''}
      />
    );
  }

  // Show tag selection screen if active
  if (showTagSelection) {
    return (
      <TagSelectionScreen
        onSave={handleTagSelectionSave}
        onBack={handleTagSelectionBack}
        onClose={handleTagSelectionClose}
        initialTags={tagData || []}
      />
    );
  }

  // Show media selection screen if active
  if (showMediaSelection) {
    return (
      <MediaSelectionScreen
        initialMedia={mediaData}
        userId={userId}
        onSave={handleMediaSelectionSave}
        onBack={handleMediaSelectionBack}
        onClose={handleMediaSelectionClose}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <ScreenHeader onBack={onBack} onClose={handleClose} />

      {/* Scrollable Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.question}>What best describes this feeling?</Text>

        {/* Scale Visualizer */}
        <View style={styles.scaleVisualizerContainer}>
          <ScaleVisualizer
            min={activeScale?.min ?? 1}
            max={activeScale?.max ?? 10}
            steps={activeScale?.interval ?? 1}
            trackColor={colors.moodSelectionHighlight}
            dotColor="#FB923C"
          />
        </View>

        {/* Mood Value Display */}
        <View style={styles.moodValueContainer}>
          <View style={styles.moodValueCircle}>
            <Text style={styles.moodValueText}>{moodValue}</Text>
          </View>
          <Text style={styles.moodValueLabel}>out of {activeScale?.max ?? 10}</Text>
        </View>

        {/* Option Buttons */}
        <View style={styles.optionsContainer}>
          {renderOptionButton('image-outline', 'Add media', 'media', selectedOptions.media)}
          {renderOptionButton('pricetags-outline', 'Add tags', 'tags', selectedOptions.tags)}
          {renderOptionButton('document-text-outline', 'Add a description', 'description', selectedOptions.description)}
          {renderOptionButton('brush-outline', 'Add a drawing or a sketch', 'drawing', selectedOptions.drawing)}
        </View>
      </ScrollView>

      {/* Sticky Footer */}
      <View style={styles.footer}>
        <Button
          variant="primary"
          title={isSubmitting ? "Submitting..." : "Submit"}
          onPress={handleNext}
          disabled={isSubmitting}
        />
        {isSubmitting && (
          <ActivityIndicator
            size="small"
            color={colors.primaryDark}
            style={styles.loadingIndicator}
          />
        )}
      </View>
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
    paddingTop: 40,
    paddingBottom: 20,
    alignItems: 'center',
  },
  question: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 32,
    textAlign: 'center',
  },
  scaleVisualizerContainer: {
    width: '100%',
  },
  moodValueContainer: {
    alignItems: 'center',
    marginBottom: 64,
    marginTop: 8,
  },
  moodValueCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.moodSelectionHighlight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  moodValueText: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  moodValueLabel: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 8,
  },
  optionsContainer: {
    width: '100%',
    gap: 16,
  },
  optionButton: {
    paddingVertical: 18,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(0, 0, 0, 0.2)',
    borderStyle: 'dashed',
  },
  optionButtonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionButtonSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.white,
    borderStyle: 'solid',
  },
  optionButtonText: {
    fontSize: 15,
    color: colors.textPrimary,
    marginLeft: 12,
    fontWeight: '500',
    flex: 1,
  },
  optionButtonTextSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  mediaThumbnail: {
    width: 44,
    height: 44,
    borderRadius: 6,
  },
  mediaThumbnailImage: {
    width: 44,
    height: 44,
    borderRadius: 6,
  },
  tagPreviewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    marginTop: 12,
    marginLeft: 32,
  },
  tagPill: {
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tagPillText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  moreTagsText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
  },
  footer: {
    backgroundColor: colors.backgroundMoodJournal,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
  },
  loadingIndicator: {
    marginTop: 8,
  },
}); 