import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ActivityIndicator,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import Button from './components/Button';
import ScreenHeader from './components/ScreenHeader';
import LocalMediaViewer from './components/LocalMediaViewer';
import colors from './constants/colors';
import { copyMediaToDocuments, resolveMediaType } from './utils/mediaStorage';

export default function MediaSelectionScreen({ initialMedia = null, userId, onSave, onBack, onClose }) {
  // mediaItem holds { localUri, mediaType } after the file is copied to documents.
  // Initialise from initialMedia so re-opening the screen shows the previously selected file.
  const [mediaItem, setMediaItem] = useState(
    initialMedia?.mediaLink ? { localUri: initialMedia.mediaLink, mediaType: initialMedia.mediaType } : null
  );
  const [isSaving, setIsSaving] = useState(false);

  const requestPermissions = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Please grant permission to access your media library.',
        [{ text: 'OK' }]
      );
      return false;
    }
    return true;
  };

  const requestCameraPermissions = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Camera Permission Required',
        'Please grant permission to access your camera.',
        [{ text: 'OK' }]
      );
      return false;
    }
    return true;
  };

  const pickAndCopy = async (asset) => {
    setIsSaving(true);
    try {
      const mediaType = resolveMediaType(asset.uri, asset.mimeType ?? asset.type);
      const { localUri } = await copyMediaToDocuments(asset.uri, mediaType, userId);
      setMediaItem({ localUri, mediaType });
    } catch (error) {
      console.error('Error saving media to device:', error);
      Alert.alert('Error', 'Failed to save media to device. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectMedia = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        await pickAndCopy(result.assets[0]);
      }
    } catch (error) {
      console.error('Error selecting media:', error);
      Alert.alert('Error', 'Failed to select media. Please try again.');
    }
  };

  const handleUseCamera = async () => {
    const hasPermission = await requestCameraPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        await pickAndCopy(result.assets[0]);
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    }
  };

  const handleSave = () => {
    if (mediaItem) {
      // Pass { mediaLink, mediaType } matching the API schema
      onSave({ mediaLink: mediaItem.localUri, mediaType: mediaItem.mediaType });
    } else {
      onSave(null);
    }
  };

  const handleClose = () => {
    if (mediaItem) {
      Alert.alert(
        'Discard Media',
        'Are you sure you want to discard the selected media?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: onClose },
        ]
      );
    } else {
      onClose();
    }
  };

  const renderMediaPreview = () => {
    if (isSaving) {
      return (
        <View style={[styles.mediaSelector, styles.loadingContainer]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.savingText}>Saving to device…</Text>
        </View>
      );
    }

    if (!mediaItem) {
      return (
        <TouchableOpacity style={styles.mediaSelector} onPress={handleSelectMedia}>
          <View style={styles.mediaPlaceholder}>
            <Ionicons name="image-outline" size={48} color={colors.textPrimary} />
            <Text style={styles.mediaPlaceholderText}>
              Tap to select photos, videos, or audio
            </Text>
          </View>
        </TouchableOpacity>
      );
    }

    return (
      <View style={styles.mediaPreview}>
        <LocalMediaViewer
          mediaLink={mediaItem.localUri}
          mediaType={mediaItem.mediaType}
          style={styles.selectedMedia}
          imageStyle={styles.selectedMedia}
        />
        <TouchableOpacity
          style={styles.changeMediaButton}
          onPress={handleSelectMedia}
        >
          <Text style={styles.changeMediaText}>Change Media</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <ScreenHeader onBack={onBack} onClose={handleClose} />

      {/* Main Content */}
      <View style={styles.content}>
        <Text style={styles.question}>
          Add images or videos that help you journal your mood?
        </Text>
        
        {/* Media Selection Area */}
        <View style={styles.mediaContainer}>
          {renderMediaPreview()}
        </View>
      </View>

      {/* Footer with Camera and Save Buttons */}
      <View style={styles.footer}>
        <Button
          variant="secondary"
          title="Use camera"
          onPress={handleUseCamera}
          style={styles.cameraButton}
        />
        <Button variant="primary" title="Save" onPress={handleSave} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundMoodJournal,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 40,
    alignItems: 'center',
  },
  question: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 40,
    textAlign: 'center',
  },
  mediaContainer: {
    width: '100%',
    marginBottom: 24,
  },
  mediaSelector: {
    width: '100%',
    borderWidth: 2,
    borderColor: 'rgba(0, 0, 0, 0.2)',
    borderStyle: 'dashed',
    borderRadius: 12,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
  },
  mediaPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  mediaPlaceholderText: {
    fontSize: 16,
    color: colors.textPrimary,
    marginTop: 12,
    textAlign: 'center',
  },
  mediaPreview: {
    width: '100%',
    alignItems: 'center',
  },
  selectedMedia: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginBottom: 12,
  },
  changeMediaButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: colors.gray100,
    borderRadius: 6,
  },
  changeMediaText: {
    color: colors.primaryDark,
    fontSize: 14,
    fontWeight: '500',
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  cameraButton: {
    marginBottom: 12,
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  savingText: {
    fontSize: 14,
    color: colors.textTertiary,
  },
}); 