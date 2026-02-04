import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Logo from './components/Logo';
import Button from './components/Button';
import colors from './constants/colors';

export default function SuccessScreen({ onBackToDashboard, onEditResponse, isEdit = false, journalDate = null }) {
  // Determine the success message based on context
  const getSuccessMessage = () => {
    // If we have a journal date, check if it's today
    if (journalDate) {
      const selectedDate = new Date(journalDate);
      selectedDate.setHours(0, 0, 0, 0);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const isToday = selectedDate.getTime() === today.getTime();

      if (isEdit) {
        return isToday
          ? "You've updated today's journal entry."
          : "You've updated your journal entry.";
      } else {
        return isToday
          ? "You've completed your reflection today."
          : "You've added a journal entry.";
      }
    }

    // Fallback messages
    return isEdit
      ? "You've updated your journal entry."
      : "You've completed your reflection today.";
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerButton} onPress={onBackToDashboard}>
          <Ionicons name="arrow-back" size={28} color={colors.textPrimary} />
        </TouchableOpacity>

        <Logo size="small" />

        <TouchableOpacity style={styles.headerButton} onPress={onBackToDashboard}>
          <Ionicons name="close" size={28} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {/* Success Icon */}
        <View style={styles.successIcon}>
          <Ionicons name="checkmark" size={48} color="#059669" />
        </View>

        {/* Success Message */}
        <Text style={styles.successMessage}>
          {getSuccessMessage()}
        </Text>
      </View>

      {/* Action Buttons */}
      <View style={styles.footer}>
        <Button variant="primary" title="Back to dashboard" onPress={onBackToDashboard} />
        <Button variant="secondary" title="Edit my response" onPress={onEditResponse} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.successUltraLight,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 0) + 16 : 16,
  },
  headerButton: {
    padding: 4,
    width: 40,
    alignItems: 'center',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.successLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  successMessage: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 12,
  },
}); 