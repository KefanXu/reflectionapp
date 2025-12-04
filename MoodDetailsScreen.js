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
import colors from './constants/colors';
import { createJournalWithMedia, fetchActiveScale } from './utils/api';

export default function MoodDetailsScreen({ moodValue, activeScale, onNext, onBack, onClose }) {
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
      // Prepare journal data
      const journalData = {
        reportingScaleId: activeScale._id,
        reportedValue: moodValue,
        journalDate: new Date().toISOString(),
      };

      // Add optional data if available
      if (descriptionData) {
        journalData.description = descriptionData;
      }

      if (tagData && tagData.length > 0) {
        journalData.tags = tagData;
      }

      if (mediaData) {
        journalData.media = mediaData;
      }

      if (drawingData) {
        journalData.drawing = drawingData;
      }

      console.log('Submitting journal:', journalData);

      // Submit to API
      const response = await createJournalWithMedia(journalData);

      console.log('Journal created successfully:', response);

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
    setMediaData(data.media);
    setSelectedOptions(prev => ({
      ...prev,
      media: true,
    }));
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
    setDrawingData(data.drawing);
    setSelectedOptions(prev => ({
      ...prev,
      drawing: true,
    }));
    setShowDrawing(false);
  };

  const renderOptionButton = (icon, text, option, isSelected) => {
    return (
      <TouchableOpacity
        style={[
          styles.optionButton,
          isSelected && styles.optionButtonSelected
        ]}
        onPress={() => handleOptionToggle(option)}
      >
        <Ionicons 
          name={icon} 
          size={20} 
          color={isSelected ? '#1E40AF' : '#6B7280'} 
        />
        <Text style={[
          styles.optionButtonText,
          isSelected && styles.optionButtonTextSelected
        ]}>
          {text}
        </Text>
        {isSelected && (
          <Ionicons 
            name="checkmark-circle" 
            size={20} 
            color="#10B981" 
            style={styles.checkmark}
          />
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
        onSave={handleDrawingSave}
        onBack={handleDrawingBack}
        onClose={handleDrawingClose}
        initialDrawing={drawingData?.uploadedImage || null}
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
            trackColor="#FED7AA"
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
          {renderOptionButton('image', 'Add media', 'media', selectedOptions.media)}
          {renderOptionButton('pricetag', 'Add tags', 'tags', selectedOptions.tags)}
          {renderOptionButton('book', 'Add a description', 'description', selectedOptions.description)}
          {renderOptionButton('pencil', 'Add a drawing or a sketch', 'drawing', selectedOptions.drawing)}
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
    marginBottom: 32,
    marginTop: 24,
  },
  moodValueCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#FED7AA',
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
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  optionsContainer: {
    width: '100%',
    gap: 16,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 20,
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.gray300,
    borderStyle: 'dashed',
  },
  optionButtonSelected: {
    borderColor: colors.primaryDark,
    backgroundColor: colors.infoLight,
  },
  optionButtonText: {
    fontSize: 15,
    color: colors.textSecondary,
    marginLeft: 12,
    fontWeight: '500',
    flex: 1,
  },
  optionButtonTextSelected: {
    color: colors.primaryDark,
    fontWeight: '600',
  },
  checkmark: {
    marginLeft: 'auto',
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