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
import AudioRecordingScreen from './AudioRecordingScreen';
import TagSelectionScreen from './TagSelectionScreen';
import DescriptionScreen from './DescriptionScreen';
import DrawingScreen from './DrawingScreen';
import Button from './components/Button';
import ScreenHeader from './components/ScreenHeader';
import LocalMediaViewer from './components/LocalMediaViewer';
import colors from './constants/colors';
import { createJournalEntry, updateJournalEntry } from './utils/api';
import { useAuth } from './AuthContext';

const getDefaultSelectedOptions = () => ({
  media: false,
  audio: false,
  tags: false,
  description: false,
  drawing: false,
});

export default function MoodDetailsScreen({ moodValue, activeScale, initialData, isEdit, journalId, onNext, onBack, onClose }) {
  const { user } = useAuth();
  const userId = user?.id;

  const [selectedOptions, setSelectedOptions] = useState(getDefaultSelectedOptions());
  const [showMediaSelection, setShowMediaSelection] = useState(false);
  const [showAudioRecording, setShowAudioRecording] = useState(false);
  const [showTagSelection, setShowTagSelection] = useState(false);
  const [showDescription, setShowDescription] = useState(false);
  const [showDrawing, setShowDrawing] = useState(false);
  const [mediaData, setMediaData] = useState([]);
  const [audioData, setAudioData] = useState(null);
  const [tagData, setTagData] = useState([]);
  const [descriptionData, setDescriptionData] = useState('');
  const [drawingData, setDrawingData] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pre-populate form when editing
  useEffect(() => {
    if (!initialData) {
      setMediaData([]);
      setAudioData(null);
      setTagData([]);
      setDescriptionData('');
      setDrawingData(null);
      setSelectedOptions(getDefaultSelectedOptions());
      return;
    }

    console.log('Pre-populating mood details with initial data:', initialData);

    const nextDescription = typeof initialData.description === 'string' ? initialData.description : '';
    const nextTags = Array.isArray(initialData.tags) ? initialData.tags : [];
    const mediaLinks = Array.isArray(initialData.mediaLinks) ? initialData.mediaLinks : [];
    const nextMedia = mediaLinks
      .filter((item) => item?.mediaLink && item?.mediaType && item.mediaType !== 'DRAWING' && item.mediaType !== 'AUDIO')
      .map((item) => ({ mediaLink: item.mediaLink, mediaType: item.mediaType }));
    const nextAudio = mediaLinks.find((item) => item?.mediaLink && item?.mediaType === 'AUDIO') || null;
    const nextDrawing = mediaLinks.find((item) => item?.mediaLink && item?.mediaType === 'DRAWING') || null;

    setDescriptionData(nextDescription);
    setTagData(nextTags);
    setMediaData(nextMedia);
    setAudioData(nextAudio ? { mediaLink: nextAudio.mediaLink, mediaType: nextAudio.mediaType } : null);
    setDrawingData(nextDrawing ? {
      mediaLink: nextDrawing.mediaLink,
      mediaType: nextDrawing.mediaType,
      hasContent: true,
    } : null);
    setSelectedOptions({
      media: nextMedia.length > 0,
      audio: !!nextAudio?.mediaLink,
      tags: nextTags.length > 0,
      description: nextDescription.trim().length > 0,
      drawing: !!nextDrawing?.mediaLink,
    });
  }, [initialData]);

  const handleOptionToggle = (option) => {
    if (option === 'media') {
      setShowMediaSelection(true);
    } else if (option === 'audio') {
      setShowAudioRecording(true);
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
      const mediaLinks = mediaData
        .filter((item) => item?.mediaLink && item?.mediaType)
        .map((item) => ({ mediaLink: item.mediaLink, mediaType: item.mediaType }));

      if (audioData?.mediaLink) {
        mediaLinks.push({ mediaLink: audioData.mediaLink, mediaType: audioData.mediaType });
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

      if (descriptionData.trim() !== '') {
        journalData.description = descriptionData.trim();
      }

      if (tagData.length > 0) {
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
        journal: {
          ...journalData,
          ...response,
          _id: response?._id || response?.id || journalId,
        },
        moodValue,
        selectedOptions,
        mediaData,
        audioData,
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
    const nextMediaData = Array.isArray(data)
      ? data.filter((item) => item?.mediaLink && item?.mediaType)
      : [];

    setMediaData(nextMediaData);
    setSelectedOptions(prev => ({ ...prev, media: nextMediaData.length > 0 }));
    setShowMediaSelection(false);
  };

  const handleAudioRecordingBack = () => {
    setShowAudioRecording(false);
  };

  const handleAudioRecordingClose = () => {
    setShowAudioRecording(false);
  };

  const handleAudioRecordingSave = (data) => {
    const nextAudioData = data?.mediaLink ? { mediaLink: data.mediaLink, mediaType: data.mediaType } : null;
    setAudioData(nextAudioData);
    setSelectedOptions(prev => ({ ...prev, audio: !!nextAudioData?.mediaLink }));
    setShowAudioRecording(false);
  };

  const handleTagSelectionBack = () => {
    setShowTagSelection(false);
  };

  const handleTagSelectionClose = () => {
    setShowTagSelection(false);
  };

  const handleTagSelectionSave = (data) => {
    const nextTags = Array.isArray(data.tags) ? data.tags : [];
    setTagData(nextTags);
    setSelectedOptions(prev => ({
      ...prev,
      tags: nextTags.length > 0,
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
    const nextDescription = typeof data.description === 'string' ? data.description : '';
    setDescriptionData(nextDescription);
    setSelectedOptions(prev => ({
      ...prev,
      description: nextDescription.trim().length > 0,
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
    const nextDrawing = data.drawing?.mediaLink ? data.drawing : null;
    setDrawingData(nextDrawing);
    setSelectedOptions(prev => ({ ...prev, drawing: !!nextDrawing?.mediaLink }));
    setShowDrawing(false);
  };

  const renderOptionButton = (icon, text, option, isSelected) => {
    const hasMediaPreview = option === 'media' && mediaData.length > 0;
    const hasAudioPreview = option === 'audio' && !!audioData?.mediaLink;
    const hasTags = option === 'tags' && tagData.length > 0;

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
          {hasMediaPreview ? (
            <View style={styles.mediaPreviewGroup}>
              {mediaData.slice(0, 2).map((item, index) => (
                <LocalMediaViewer
                  key={`${item.mediaLink}-${index}`}
                  mediaLink={item.mediaLink}
                  mediaType={item.mediaType}
                  style={styles.mediaThumbnail}
                  imageStyle={styles.mediaThumbnailImage}
                  compact
                />
              ))}
              {mediaData.length > 2 ? (
                <View style={styles.moreMediaBadge}>
                  <Text style={styles.moreMediaBadgeText}>+{mediaData.length - 2}</Text>
                </View>
              ) : null}
            </View>
          ) : hasAudioPreview ? (
            <View style={styles.audioPreviewBadge}>
              <Ionicons name="mic" size={16} color={colors.primaryDark} />
              <Text style={styles.audioPreviewText}>Voice note</Text>
            </View>
          ) : !hasTags && isSelected ? (
            <Ionicons
              name="checkmark-circle"
              size={24}
              color="#10B981"
            />
          ) : null}
        </View>
        {hasMediaPreview ? (
          <Text style={styles.optionHelperText}>
            {mediaData.length} {mediaData.length === 1 ? 'attachment' : 'attachments'} selected
          </Text>
        ) : null}
        {hasAudioPreview ? (
          <Text style={styles.optionHelperText}>One voice note recorded</Text>
        ) : null}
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
        initialDescription={descriptionData}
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
        initialTags={tagData}
      />
    );
  }

  // Show audio recording screen if active
  if (showAudioRecording) {
    return (
      <AudioRecordingScreen
        initialAudio={audioData}
        userId={userId}
        onSave={handleAudioRecordingSave}
        onBack={handleAudioRecordingBack}
        onClose={handleAudioRecordingClose}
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
          {renderOptionButton('mic-outline', 'Add a voice note', 'audio', selectedOptions.audio)}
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
  mediaPreviewGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  moreMediaBadge: {
    width: 44,
    height: 44,
    borderRadius: 6,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  moreMediaBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  audioPreviewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.primaryLight,
  },
  audioPreviewText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  optionHelperText: {
    marginTop: 12,
    marginLeft: 32,
    fontSize: 12,
    color: colors.textTertiary,
    fontWeight: '500',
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