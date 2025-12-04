import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Logo from './components/Logo';
import Button from './components/Button';
import colors from './constants/colors';

export default function OnboardingScreen1({ onNext }) {
  return (
    <View style={styles.outerContainer}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.container} edges={['top']}>
        {/* Top Section - Header and Cover Image */}
        <View style={styles.topSection}>
          {/* Header */}
          <View style={styles.header}>
            <Logo size="small" />
          </View>

          <View style={styles.spacer} />

          {/* Cover Image */}
          <View style={styles.coverImageContainer}>
            <Image
              source={require('./assets/LoginCoverImage.png')}
              style={styles.coverImage}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Bottom Section - Content and Button */}
        <View style={styles.bottomSection}>
          <View>
            <Text style={styles.heading}>Get started</Text>

            <Text style={styles.description}>
              In this study, you can reflect on your mental wellbeing and discover a scale that helps you accurately journal your mental state for the day.
            </Text>
          </View>

          <Button
            variant="primary"
            title="Set up preferences"
            onPress={onNext}
          />
        </View>
      </SafeAreaView>
      <SafeAreaView style={styles.bottomSafeArea} edges={['bottom']} />
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: colors.primaryLight,
  },
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  bottomSafeArea: {
    flex: 0,
    backgroundColor: colors.white,
  },
  topSection: {
    flex: 0.4,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  header: {
    alignItems: 'flex-start',
  },
  spacer: {
    flex: 1,
  },
  coverImageContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  coverImage: {
    width: '100%',
    height: 200,
  },
  bottomSection: {
    flex: 0.6,
    backgroundColor: colors.white,
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 40,
    justifyContent: 'space-between',
  },
  heading: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  description: {
    fontSize: 16,
    color: colors.textSecondary,
    lineHeight: 24,
  },
}); 