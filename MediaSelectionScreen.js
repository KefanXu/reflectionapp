import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ActivityIndicator,
  ScrollView,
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

const MAX_MEDIA_ITEMS = 10;

export default function MediaSelectionScreen({ initialMedia = null, userId, onSave, onBack, onClose }) {
  const normalizedInitialMedia = Array.isArray(initialMedia)
    ? initialMedia
    : initialMedia?.mediaLink
      ? [initialMedia]
      : [];

  // mediaItems hold [{ localUri, mediaType }] after files are copied to documents.
  const [mediaItems, setMediaItems] = useState(
    normalizedInitialMedia
      .filter((item) => item?.mediaLink && item?.mediaType)
      .map((item) => ({ localUri: item.mediaLink, mediaType: item.mediaType }))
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

  const appendAssets = async (assets) => {
    if (!Array.isArray(assets) || assets.length === 0) {
      return;
    }

    const remainingSlots = MAX_MEDIA_ITEMS - mediaItems.length;
    if (remainingSlots <= 0) {
      Alert.alert('Limit reached', `You can add up to ${MAX_MEDIA_ITEMS} images or videos to one journal entry.`);
      return;
    }

    const assetsToSave = assets.slice(0, remainingSlots);

    setIsSaving(true);
    try {
      const savedItems = [];

      for (const asset of assetsToSave) {
        const mediaType = resolveMediaType(asset.uri, asset.mimeType ?? asset.type);

        if (mediaType !== 'IMAGE' && mediaType !== 'VIDEO') {
          continue;
        }

        const { localUri } = await copyMediaToDocuments(asset.uri, mediaType, userId);
        savedItems.push({ localUri, mediaType });
      }

      setMediaItems((prev) => [...prev, ...savedItems]);

      if (assets.length > remainingSlots) {
        Alert.alert('Limit reached', `Only the first ${remainingSlots} selected item(s) were added.`);
      }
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

    if (mediaItems.length >= MAX_MEDIA_ITEMS) {
      Alert.alert('Limit reached', `You can add up to ${MAX_MEDIA_ITEMS} images or videos to one journal entry.`);
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: false,
        allowsMultipleSelection: true,
        selectionLimit: MAX_MEDIA_ITEMS - mediaItems.length,
        quality: 0.8,
      });

      if (!result.canceled && Array.isArray(result.assets) && result.assets.length > 0) {
        await appendAssets(result.assets);
      }
    } catch (error) {
      console.error('Error selecting media:', error);
      Alert.alert('Error', 'Failed to select media. Please try again.');
    }
  };

  const handleUseCamera = async () => {
    const hasPermission = await requestCameraPermissions();
    if (!hasPermission) return;

    if (mediaItems.length >= MAX_MEDIA_ITEMS) {
      Alert.alert('Limit reached', `You can add up to ${MAX_MEDIA_ITEMS} images or videos to one journal entry.`);
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: false,
        quality: 0.8,
        videoMaxDuration: 60,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        await appendAssets([result.assets[0]]);
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    }
  };

  const handleSave = () => {
    onSave(
      mediaItems.map((mediaItem) => ({
        mediaLink: mediaItem.localUri,
        mediaType: mediaItem.mediaType,
      }))
    );
  };

  const handleClose = () => {
    if (mediaItems.length > 0) {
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

  const handleRemoveMedia = (indexToRemove) => {
    setMediaItems((prev) => prev.filter((_, index) => index !== indexToRemove));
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

    if (mediaItems.length === 0) {
      return (
        <TouchableOpacity style={styles.mediaSelector} onPress={handleSelectMedia}>
          <View style={styles.mediaPlaceholder}>
            <Ionicons name="image-outline" size={48} color={colors.textPrimary} />
            <Text style={styles.mediaPlaceholderText}>
              Tap to select images or videos
            </Text>
            <Text style={styles.mediaPlaceholderSubtext}>Choose up to {MAX_MEDIA_ITEMS} items</Text>
          </View>
        </TouchableOpacity>
      );
    }

    return (
      <View style={styles.mediaPreview}>
        <Text style={styles.selectionCountText}>
          {mediaItems.length} {mediaItems.length === 1 ? 'attachment' : 'attachments'} selected
        </Text>
        <View style={styles.mediaGrid}>
          {mediaItems.map((mediaItem, index) => (
            <View key={`${mediaItem.localUri}-${index}`} style={styles.mediaTile}>
              <LocalMediaViewer
                mediaLink={mediaItem.localUri}
                mediaType={mediaItem.mediaType}
                style={styles.selectedMedia}
                imageStyle={styles.selectedMedia}
              />
              <TouchableOpacity
                style={styles.removeMediaButton}
                onPress={() => handleRemoveMedia(index)}
              >
                <Ionicons name="close" size={14} color={colors.white} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
        <TouchableOpacity
          style={styles.changeMediaButton}
          onPress={handleSelectMedia}
        >
          <Text style={styles.changeMediaText}>Add more from library</Text>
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
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.question}>
          Add images or videos that help you journal your mood.
        </Text>

        {/* Media Selection Area */}
        <View style={styles.mediaContainer}>
          {renderMediaPreview()}
        </View>
      </ScrollView>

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
  },
  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 24,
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
  mediaPlaceholderSubtext: {
    fontSize: 13,
    color: colors.textTertiary,
    marginTop: 8,
    textAlign: 'center',
  },
  mediaPreview: {
    width: '100%',
  },
  selectionCountText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 12,
  },
  mediaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  selectedMedia: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  mediaTile: {
    width: '48%',
    aspectRatio: 1,
    position: 'relative',
  },
  removeMediaButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(17, 24, 39, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  changeMediaButton: {
    marginTop: 16,
    alignSelf: 'center',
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