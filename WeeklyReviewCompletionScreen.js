import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import Logo from './components/Logo';
import Button from './components/Button';
import colors from './constants/colors';

function CheckIcon() {
  return (
    <View style={styles.checkCircle}>
      <Svg width="44" height="44" viewBox="0 0 22 22" fill="none">
        <Path
          d="M18.3333 5.5L8.24996 15.5833L3.66663 11"
          stroke="#15263E"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

export default function WeeklyReviewCompletionScreen({ onYes, onNo, onClose }) {
  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerPlaceholder} />
        <Logo size="small" />
        <TouchableOpacity onPress={onClose} style={styles.headerButton}>
          <Ionicons name="close" size={24} color="#111827" />
        </TouchableOpacity>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {/* Check Icon */}
        <CheckIcon />

        {/* Title */}
        <Text style={styles.title}>
          You've completed your{'\n'}weekly review.
        </Text>

        {/* Question */}
        <Text style={styles.question}>
          Would you like to try a{'\n'}different scale to report{'\n'}on next week?
        </Text>

        {/* Options */}
        <View style={styles.optionsContainer}>
          <Button variant="secondary" title="Yes" onPress={onYes} />
          <View style={styles.buttonSpacing} />
          <Button variant="secondary" title="No" onPress={onNo} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.successBackground,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 12 : 12,
    backgroundColor: colors.successBackground,
  },
  headerPlaceholder: {
    width: 40,
  },
  headerButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
  },
  checkCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.successMedium,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 60,
    lineHeight: 32,
  },
  question: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 40,
    lineHeight: 26,
  },
  optionsContainer: {
    width: '100%',
    maxWidth: 400,
  },
  buttonSpacing: {
    height: 12,
  },
});
