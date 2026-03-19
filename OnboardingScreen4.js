import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  ScrollView,
  Keyboard,
  TouchableWithoutFeedback,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useOnboarding } from './OnboardingContext';
import { createScale, updateActiveScale } from './utils/api';
import Logo from './components/Logo';
import Button from './components/Button';
import colors from './constants/colors';

export default function OnboardingScreen4({ onNext, onBack, useApi = false }) {
  const [scaleConfig, setScaleConfig] = useState({
    minimum: 1,
    maximum: 10,
    interval: 1,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { updatePreferences } = useOnboarding();

  const handleNext = async () => {
    try {
      setIsSubmitting(true);

      console.log('Creating scale with config:', {
        min: scaleConfig.minimum,
        max: scaleConfig.maximum,
        interval: scaleConfig.interval,
      });

      // Create the scale first
      const newScale = await createScale({
        min: scaleConfig.minimum,
        max: scaleConfig.maximum,
        interval: scaleConfig.interval,
      });

      console.log('Scale created successfully:', newScale);

      // Set it as the active scale
      await updateActiveScale(newScale._id);

      console.log('Scale set as active');

      // Then proceed to next screen (which will trigger completeOnboarding)
      onNext();
    } catch (error) {
      console.error('Error creating scale:', error);

      let errorMessage = 'Failed to create scale. Please try again.';

      if (error.status === 498 || error.status === 401) {
        errorMessage = 'Your session has expired. Please log in again.';
      } else if (error.message) {
        errorMessage = `Error: ${error.message}`;
      }

      alert(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSuggestionTag = (min, max, interval = 1) => {
    setScaleConfig({
      minimum: min,
      maximum: max,
      interval: interval,
    });
  };

  const updateScaleConfig = (field, value) => {
    const numValue = parseInt(value) || 0;
    setScaleConfig(prev => ({
      ...prev,
      [field]: numValue,
    }));
  };

  const dismissKeyboard = () => {
    Keyboard.dismiss();
  };

  const renderSuggestionTag = (label, min, max, interval = 1) => {
    const isSelected = 
      scaleConfig.minimum === min && 
      scaleConfig.maximum === max && 
      scaleConfig.interval === interval;

    return (
      <TouchableOpacity
        style={[
          styles.suggestionTag,
          isSelected && styles.suggestionTagSelected
        ]}
        onPress={() => handleSuggestionTag(min, max, interval)}
      >
        <Text style={[
          styles.suggestionTagText,
          isSelected && styles.suggestionTagTextSelected
        ]}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Logo size="small" />
        </View>
        <View style={styles.headerRight} />
      </View>

      {/* Scrollable Content */}
      <TouchableWithoutFeedback onPress={dismissKeyboard}>
        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Main Content */}
          <View style={styles.content}>
            <Text style={styles.heading}>Select a scale</Text>
            
            <Text style={styles.description}>
              What scale would you prefer to rate your mental wellbeing on?
            </Text>

            {/* Suggestion Tags */}
            <View style={styles.suggestionTagsContainer}>
              {renderSuggestionTag('1-5', 1, 5, 1)}
              {renderSuggestionTag('1-10', 1, 10, 1)}
              {renderSuggestionTag('1-100', 1, 100, 1)}
            </View>

            {/* Input Fields */}
            <View style={styles.inputFieldsContainer}>
              <View style={styles.inputField}>
                <Text style={styles.inputLabel}>Minimum value</Text>
                <TextInput
                  style={styles.textInput}
                  value={scaleConfig.minimum.toString()}
                  onChangeText={(value) => updateScaleConfig('minimum', value)}
                  keyboardType="numeric"
                  placeholder="1"
                  placeholderTextColor={colors.gray400}
                  returnKeyType="next"
                />
              </View>

              <View style={styles.inputField}>
                <Text style={styles.inputLabel}>Maximum value</Text>
                <TextInput
                  style={styles.textInput}
                  value={scaleConfig.maximum.toString()}
                  onChangeText={(value) => updateScaleConfig('maximum', value)}
                  keyboardType="numeric"
                  placeholder="10"
                  placeholderTextColor={colors.gray400}
                  returnKeyType="next"
                />
              </View>

              <View style={styles.inputField}>
                <Text style={styles.inputLabel}>Interval</Text>
                <TextInput
                  style={styles.textInput}
                  value={scaleConfig.interval.toString()}
                  onChangeText={(value) => updateScaleConfig('interval', value)}
                  keyboardType="numeric"
                  placeholder="1"
                  placeholderTextColor={colors.gray400}
                  returnKeyType="done"
                />
              </View>
            </View>
          </View>
        </ScrollView>
      </TouchableWithoutFeedback>

      {/* Bottom Button - Fixed at bottom */}
      <View style={styles.bottomContainer}>
        <Button
          variant="primary"
          title={isSubmitting ? "Creating..." : "Next"}
          onPress={handleNext}
          disabled={isSubmitting}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 0) + 16 : 16,
    backgroundColor: colors.white,
  },
  backButton: {
    padding: 4,
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerRight: {
    width: 32,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 20,
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    color: colors.textSecondary,
    lineHeight: 24,
    marginBottom: 32,
  },
  suggestionTagsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 40,
  },
  suggestionTag: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  suggestionTagSelected: {
    backgroundColor: colors.infoLight,
    borderColor: colors.primary,
  },
  suggestionTagText: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  suggestionTagTextSelected: {
    fontWeight: '600',
  },
  inputFieldsContainer: {
    gap: 24,
  },
  inputField: {
    marginBottom: 8,
  },
  inputLabel: {
    fontSize: 16,
    color: colors.textSecondary,
    fontWeight: '500',
    marginBottom: 8,
  },
  textInput: {
    fontSize: 16,
    color: colors.textPrimary,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  bottomContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
}); 