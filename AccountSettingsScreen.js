import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  ScrollView,
  Switch,
  TouchableOpacity,
  Platform,
  StatusBar as RNStatusBar,
  Alert,
  Modal,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Button from './components/Button';
import TextInput from './components/TextInput';
import LocalMediaViewer from './components/LocalMediaViewer';
import colors from './constants/colors';
import { useAuth } from './AuthContext';
import { usePhase } from './PhaseContext';
import PreferencesEditFlow from './PreferencesEditFlow';
import { changePassword } from './utils/api';
import { listAllLocalMedia, deleteLocalMedia, formatFileSize } from './utils/mediaStorage';

const SCREEN_WIDTH = Dimensions.get('window').width;
// 3-column grid inside scrollContent (pad 20*2=40) + section card (pad 20*2=40) + 2 gaps of 2px
const GRID_GAP = 2;
const CELL_SIZE = Math.floor((SCREEN_WIDTH - 80 - GRID_GAP * 2) / 3);

export default function AccountSettingsScreen({ onBack }) {
  const { user } = useAuth();
  const { isPhase2Enabled, setPhase2Enabled } = usePhase();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [isEditingPreferences, setIsEditingPreferences] = useState(false);

  // Local media state
  const [mediaFiles, setMediaFiles] = useState([]);
  const [isLoadingMedia, setIsLoadingMedia] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null); // item open in full-screen viewer
  const [deletingUri, setDeletingUri] = useState(null); // URI currently being deleted

  // Get user preferences from user object
  const preferences = user?.preferences || {};

  const loadMedia = useCallback(async () => {
    if (!user?.id) return;
    setIsLoadingMedia(true);
    try {
      const files = await listAllLocalMedia(user.id);
      setMediaFiles(files);
    } catch (error) {
      console.error('[AccountSettings] Error listing local media:', error);
    } finally {
      setIsLoadingMedia(false);
    }
  }, []);

  useEffect(() => {
    loadMedia();
  }, [loadMedia, user?.id]);

  const handleDeleteFromViewer = () => {
    if (!selectedItem) return;
    const item = selectedItem;
    Alert.alert(
      'Delete File',
      `Delete this ${item.mediaType.toLowerCase()}? This cannot be undone.\n\nAny journal entry referencing this file will show a placeholder instead.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeletingUri(item.uri);
            try {
              await deleteLocalMedia(item.uri);
              setMediaFiles(prev => prev.filter(f => f.uri !== item.uri));
              setSelectedItem(null);
            } catch (error) {
              console.error('[AccountSettings] Error deleting media:', error);
              Alert.alert('Error', 'Failed to delete the file. Please try again.');
            } finally {
              setDeletingUri(null);
            }
          },
        },
      ]
    );
  };

  const totalSize = mediaFiles.reduce((sum, f) => sum + f.size, 0);

  const handleUpdatePassword = async () => {
    // Validation
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Error', 'Please fill in all password fields');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'New passwords do not match');
      return;
    }

    if (newPassword.length < 8) {
      Alert.alert('Error', 'Password must be at least 8 characters long');
      return;
    }

    setIsUpdatingPassword(true);

    try {
      console.log('[AccountSettings] Changing password...');

      await changePassword({
        currentPassword,
        newPassword,
      });

      console.log('[AccountSettings] Password changed successfully');

      Alert.alert('Success', 'Password updated successfully', [
        {
          text: 'OK',
          onPress: () => {
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
          }
        }
      ]);
    } catch (error) {
      console.error('[AccountSettings] Error updating password:', error);

      let errorMessage = 'Failed to update password';

      if (error.status === 401 || error.status === 498) {
        errorMessage = 'Current password is incorrect';
      } else if (error.message) {
        errorMessage = error.message;
      } else if (error.data?.message) {
        errorMessage = error.data.message;
      }

      Alert.alert('Error', errorMessage);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handlePhase2Toggle = async (value) => {
    try {
      await setPhase2Enabled(value);
      console.log('Phase 2 enabled:', value);
    } catch (error) {
      console.error('Error toggling phase:', error);
      Alert.alert('Error', 'Failed to update phase setting');
    }
  };

  const handleEditPreferences = () => {
    setIsEditingPreferences(true);
  };

  const handleClosePreferencesEdit = () => {
    setIsEditingPreferences(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerButton} onPress={onBack}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Account Settings</Text>
        <View style={styles.headerButton} />
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* User Information Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>User Information</Text>

          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <Ionicons name="person-outline" size={22} color={colors.primary} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Name</Text>
              <Text style={styles.infoValue}>{user?.name || 'Not set'}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <Ionicons name="mail-outline" size={22} color={colors.primary} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{user?.email || 'Not set'}</Text>
            </View>
          </View>
        </View>

        {/* Update Password Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Update Password</Text>

          <TextInput
            label="Current Password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Enter current password"
            secureTextEntry
            autoCapitalize="none"
          />

          <TextInput
            label="New Password"
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Enter new password"
            secureTextEntry
            autoCapitalize="none"
          />

          <TextInput
            label="Confirm New Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Confirm new password"
            secureTextEntry
            autoCapitalize="none"
            style={styles.lastInput}
          />

          <Button
            variant="primary"
            title={isUpdatingPassword ? "Updating..." : "Update Password"}
            onPress={handleUpdatePassword}
            disabled={isUpdatingPassword}
          />
        </View>

        {/* Preferences Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preferences</Text>

          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <Ionicons name="calendar-outline" size={22} color={colors.primary} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Journal Frequency</Text>
              <Text style={styles.infoValue}>
                {preferences.journalFrequency === 'daily' && 'Daily'}
                {preferences.journalFrequency === 'twice-daily' && 'Twice Daily'}
                {preferences.journalFrequency === 'weekly' && 'Weekly'}
                {preferences.journalFrequency === 'custom' && 'Custom'}
                {!preferences.journalFrequency && 'Not set'}
              </Text>
            </View>
          </View>

          {preferences.journalFrequency === 'custom' && preferences.customFrequency?.daysOfWeek && (
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Ionicons name="checkmark-circle-outline" size={22} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Selected Days</Text>
                <Text style={styles.infoValue}>
                  {preferences.customFrequency.daysOfWeek
                    .map(day => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day])
                    .join(', ')}
                </Text>
              </View>
            </View>
          )}

          {preferences.reminderTime && (
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Ionicons name="time-outline" size={22} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Reminder Time</Text>
                <Text style={styles.infoValue}>
                  {String(preferences.reminderTime.hour).padStart(2, '0')}:
                  {String(preferences.reminderTime.minute).padStart(2, '0')}
                </Text>
              </View>
            </View>
          )}

          {!preferences.reminderTime && (
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Ionicons name="notifications-off-outline" size={22} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Reminders</Text>
                <Text style={styles.infoValue}>Disabled</Text>
              </View>
            </View>
          )}

          <Button
            variant="primary"
            title="Edit Preferences"
            onPress={handleEditPreferences}
            style={styles.editPreferencesButton}
          />
        </View>

        {/* App Settings Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>App Settings</Text>

          <View style={styles.toggleRow}>
            <View style={styles.toggleContent}>
              <View style={styles.toggleIcon}>
                <Ionicons name="rocket-outline" size={22} color={colors.primary} />
              </View>
              <Text style={styles.toggleTitle}>Enable Phase 2</Text>
            </View>
            <Switch
              value={isPhase2Enabled}
              onValueChange={handlePhase2Toggle}
              trackColor={{ false: colors.gray300, true: colors.primary }}
              thumbColor={colors.white}
              ios_backgroundColor={colors.gray300}
            />
          </View>
        </View>

        {/* Local Media Storage Section */}
        <View style={styles.section}>
          <View style={styles.mediaSectionHeader}>
            <Text style={styles.sectionTitle}>Local Media Storage</Text>
            <TouchableOpacity onPress={loadMedia} style={styles.refreshButton}>
              <Ionicons name="refresh-outline" size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>

          {isLoadingMedia ? (
            <View style={styles.mediaLoadingContainer}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.mediaLoadingText}>Scanning files…</Text>
            </View>
          ) : mediaFiles.length === 0 ? (
            <View style={styles.mediaEmptyContainer}>
              <Ionicons name="images-outline" size={40} color={colors.textTertiary} />
              <Text style={styles.mediaEmptyTitle}>No media stored</Text>
              <Text style={styles.mediaEmptyText}>
                Photos, videos, and drawings from your journal entries will appear here.
              </Text>
            </View>
          ) : (
            <>
              {/* Summary row */}
              <View style={styles.mediaSummaryRow}>
                <Text style={styles.mediaSummaryText}>
                  {mediaFiles.length} file{mediaFiles.length !== 1 ? 's' : ''}
                </Text>
                <Text style={styles.mediaSummaryText}>{formatFileSize(totalSize)}</Text>
              </View>

              {/* 3-column grid – minimal tiles, tap to open full-screen viewer */}
              <View style={styles.mediaGrid}>
                {mediaFiles.map((item) => (
                  <TouchableOpacity
                    key={item.uri}
                    style={[styles.mediaCell, { width: CELL_SIZE, height: CELL_SIZE }]}
                    onPress={() => setSelectedItem(item)}
                    activeOpacity={0.8}
                  >
                    <LocalMediaViewer
                      mediaLink={item.uri}
                      mediaType={item.mediaType}
                      style={{ width: CELL_SIZE, height: CELL_SIZE }}
                      imageStyle={{ width: CELL_SIZE, height: CELL_SIZE }}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {/* Full-screen media viewer */}
      <Modal
        visible={!!selectedItem}
        animationType="fade"
        transparent
        onRequestClose={() => setSelectedItem(null)}
      >
        <View style={styles.viewerOverlay}>
          {/* Viewer header */}
          <View style={styles.viewerHeader}>
            <TouchableOpacity
              style={styles.viewerHeaderButton}
              onPress={() => setSelectedItem(null)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={24} color={colors.white} />
            </TouchableOpacity>

            <Text style={styles.viewerTypeLabel}>
              {selectedItem?.mediaType === 'DRAWING' ? 'Drawing' :
               selectedItem?.mediaType === 'VIDEO'   ? 'Video'   :
               selectedItem?.mediaType === 'AUDIO'   ? 'Audio'   : 'Image'}
            </Text>

            {deletingUri === selectedItem?.uri ? (
              <View style={styles.viewerHeaderButton}>
                <ActivityIndicator size="small" color={colors.white} />
              </View>
            ) : (
              <TouchableOpacity
                style={styles.viewerHeaderButton}
                onPress={handleDeleteFromViewer}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="trash-outline" size={22} color={colors.white} />
              </TouchableOpacity>
            )}
          </View>

          {/* Media content */}
          {selectedItem && (
            <LocalMediaViewer
              mediaLink={selectedItem.uri}
              mediaType={selectedItem.mediaType}
              style={styles.viewerMedia}
              imageStyle={styles.viewerMediaImage}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>

      {/* Preferences Edit Modal */}
      <Modal
        visible={isEditingPreferences}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <PreferencesEditFlow onClose={handleClosePreferencesEdit} />
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight || 0 : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingTop: Platform.OS === 'ios' ? 16 : 16,
  },
  headerButton: {
    padding: 4,
    width: 32,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  section: {
    backgroundColor: colors.backgroundCard,
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 24,
  },
  lastInput: {
    marginBottom: 8,
  },
  editPreferencesButton: {
    marginTop: 24,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
  },
  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  toggleContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  toggleIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  toggleTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },

  // ── Local Media Storage ───────────────────────────────────────────────────
  mediaSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 0,
  },
  refreshButton: {
    padding: 4,
    marginBottom: 24, // align with sectionTitle bottom margin
  },
  mediaLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 24,
    gap: 10,
  },
  mediaLoadingText: {
    fontSize: 14,
    color: colors.textTertiary,
  },
  mediaEmptyContainer: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 8,
  },
  mediaEmptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: 8,
  },
  mediaEmptyText: {
    fontSize: 13,
    color: colors.textTertiary,
    textAlign: 'center',
    lineHeight: 18,
  },
  mediaSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  mediaSummaryText: {
    fontSize: 13,
    color: colors.textTertiary,
    fontWeight: '500',
  },
  mediaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  mediaCell: {
    overflow: 'hidden',
    borderRadius: 2,
  },

  // ── Full-screen viewer ────────────────────────────────────────────────────
  viewerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
  },
  viewerHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 16,
    zIndex: 10,
  },
  viewerHeaderButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerTypeLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
  },
  viewerMedia: {
    width: '100%',
    height: '70%',
    borderRadius: 0,
  },
  viewerMediaImage: {
    width: '100%',
    height: '100%',
  },
});
