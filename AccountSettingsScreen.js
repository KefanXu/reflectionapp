import React, { useState } from 'react';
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
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Button from './components/Button';
import TextInput from './components/TextInput';
import colors from './constants/colors';
import { useAuth } from './AuthContext';
import { usePhase } from './PhaseContext';
import PreferencesEditFlow from './PreferencesEditFlow';
import { changePassword } from './utils/api';

export default function AccountSettingsScreen({ onBack }) {
  const { user } = useAuth();
  const { isPhase2Enabled, setPhase2Enabled } = usePhase();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [isEditingPreferences, setIsEditingPreferences] = useState(false);

  // Get user preferences from user object
  const preferences = user?.preferences || {};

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
      </ScrollView>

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
});
