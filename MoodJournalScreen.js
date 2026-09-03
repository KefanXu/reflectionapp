import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Modal,
  TextInput,
  Alert,
  ScrollView,
  Dimensions,
  Animated,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import Logo from './components/Logo';
import Button from './components/Button';
import colors from './constants/colors';

const { width: screenWidth } = Dimensions.get('window');
const ITEM_WIDTH = 140;

export default function MoodJournalScreen({ activeScale, initialValue, onNext, onBack, onClose, isSubmitting = false }) {
  // Use active scale values or fallback to defaults
  const MIN_VALUE = activeScale?.min ?? 1;
  const MAX_VALUE = activeScale?.max ?? 10;
  const STEP = activeScale?.interval ?? 1;

  const defaultValue = initialValue !== undefined && initialValue !== null
    ? initialValue
    : Math.round((MIN_VALUE + MAX_VALUE - 1) / 2);

  const [selectedValue, setSelectedValue] = useState(defaultValue);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualValue, setManualValue] = useState('');
  const [isSliding, setIsSliding] = useState(false);
  const scrollViewRef = useRef(null);

  // Update selectedValue when initialValue or activeScale changes (when editing)
  useEffect(() => {
    if (initialValue !== undefined && initialValue !== null && activeScale) {
      console.log('Setting initial value for editing:', initialValue, 'with scale:', activeScale);
      // Snap to nearest valid value if corrupted
      const snappedValue = Math.round(initialValue / STEP) * STEP;
      const clampedValue = Math.max(MIN_VALUE, Math.min(MAX_VALUE, snappedValue));
      console.log('Snapped value:', snappedValue, 'Clamped value:', clampedValue);
      setSelectedValue(clampedValue);
    }
  }, [initialValue, STEP, MIN_VALUE, MAX_VALUE, activeScale]);

  // Log scale information for debugging
  useEffect(() => {
    console.log('MoodJournalScreen activeScale:', {
      min: MIN_VALUE,
      max: MAX_VALUE,
      step: STEP,
      scale: activeScale
    });
  }, [activeScale, MIN_VALUE, MAX_VALUE, STEP]);

  const handleSliderChange = (value) => {
    const roundedValue = Math.round(value / STEP) * STEP;
    setSelectedValue(roundedValue);
  };

  const handleSlidingStart = () => {
    setIsSliding(true);
  };

  const handleSlidingComplete = (value) => {
    const roundedValue = Math.round(value / STEP) * STEP;
    setSelectedValue(roundedValue);
    setIsSliding(false);
  };

  // Generate numbers based on interval
  // Start with MIN_VALUE, then use intervals from 0 base
  const numbers = [MIN_VALUE]; // Always include the minimum

  // Calculate the first interval-aligned value after MIN_VALUE
  const firstAlignedValue = Math.ceil(MIN_VALUE / STEP) * STEP;

  // Add interval-aligned values
  for (let i = firstAlignedValue; i <= MAX_VALUE; i += STEP) {
    if (i !== MIN_VALUE) { // Don't add MIN_VALUE again
      numbers.push(i);
    }
  }

  const handleCarouselScroll = (event) => {
    const { contentOffset } = event.nativeEvent;
    // Calculate which item index is centered
    const index = Math.round(contentOffset.x / ITEM_WIDTH);
    // Get value directly from numbers array
    const value = numbers[Math.min(index, numbers.length - 1)];
    if (value !== undefined && value !== selectedValue) {
      setSelectedValue(value);
    }
  };

  // Auto-center the carousel when selectedValue changes (e.g., from slider)
  useEffect(() => {
    if (scrollViewRef.current) {
      const index = numbers.indexOf(selectedValue);
      if (index !== -1) {
        const targetOffset = index * ITEM_WIDTH;
        scrollViewRef.current.scrollTo({
          x: targetOffset,
          animated: !isSliding, // Don't animate while actively sliding for smooth updates
        });
      }
    }
  }, [selectedValue, numbers, isSliding]);

  const handleManualSubmit = () => {
    const numValue = parseInt(manualValue);
    if (!isNaN(numValue) && numValue >= MIN_VALUE && numValue <= MAX_VALUE) {
      setSelectedValue(numValue);
      setShowManualModal(false);
      setManualValue('');
    } else {
      Alert.alert('Invalid Value', `Please enter a number between ${MIN_VALUE} and ${MAX_VALUE}`);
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

  const renderNumberItem = (value, index) => {
    const isSelected = value === selectedValue;

    return (
      <View key={`${value}-${index}`} style={styles.numberItem}>
        <Text style={[
          styles.numberText,
          isSelected && styles.selectedNumberText,
        ]}>
          {value}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerButton} onPress={onBack}>
          <Ionicons name="arrow-back" size={28} color="#15263E" />
        </TouchableOpacity>

        <Logo size="small" />

        <TouchableOpacity style={styles.headerButton} onPress={handleClose}>
          <Ionicons name="close" size={28} color="#15263E" />
        </TouchableOpacity>
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        <Text style={styles.question}>How are you feeling{'\n'}right now?</Text>

        {/* Slider */}
        <View style={styles.sliderContainer}>
          <Slider
            style={styles.slider}
            minimumValue={MIN_VALUE}
            maximumValue={MAX_VALUE}
            step={STEP}
            value={selectedValue}
            onSlidingStart={handleSlidingStart}
            onValueChange={handleSliderChange}
            onSlidingComplete={handleSlidingComplete}
            minimumTrackTintColor="#F59E0B"
            maximumTrackTintColor="#FDE8D0"
            thumbTintColor="#FFFFFF"
          />
          <View style={styles.sliderLabels}>
            <Text style={styles.sliderLabel}>{MIN_VALUE}</Text>
            <Text style={styles.sliderLabel}>{MAX_VALUE}</Text>
          </View>
        </View>

        {/* Number Carousel */}
        <View style={styles.carouselWrapper}>
          {/* Center highlight circle */}
          <View style={styles.centerHighlight}>
            <View style={styles.selectedCircle} />
          </View>

          <ScrollView
            ref={scrollViewRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carouselContent}
            onMomentumScrollEnd={handleCarouselScroll}
            snapToInterval={ITEM_WIDTH}
            decelerationRate={0.98}
            scrollEventThrottle={16}
            style={styles.carouselContainer}
          >
            {numbers.map((num, idx) => renderNumberItem(num, idx))}
          </ScrollView>
        </View>

        <Text style={styles.scaleText}>out of {MAX_VALUE}</Text>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Button
          variant="secondary"
          title="Enter manually"
          onPress={() => setShowManualModal(true)}
        />
        <Button
          variant="primary"
          title="Record mood"
          onPress={() => onNext(selectedValue)}
          loading={isSubmitting}
          disabled={isSubmitting}
        />
      </View>

      {/* Manual Input Modal */}
      <Modal
        visible={showManualModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowManualModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Enter mood value</Text>
            
            <TextInput
              style={styles.modalInput}
              placeholder={`Enter a number between ${MIN_VALUE} and ${MAX_VALUE}`}
              value={manualValue}
              onChangeText={setManualValue}
              keyboardType="numeric"
              maxLength={3}
              autoFocus
            />
            
            <View style={styles.modalButtons}>
              <Button
                variant="secondary"
                title="Cancel"
                onPress={() => {
                  setShowManualModal(false);
                  setManualValue('');
                }}
                style={{ flex: 1 }}
              />

              <Button
                variant="primary"
                title="Submit"
                onPress={handleManualSubmit}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundMoodJournal,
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
    paddingHorizontal: 40,
    paddingTop: 40,
    alignItems: 'center',
  },
  question: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 30,
    textAlign: 'center',
    lineHeight: 36,
  },
  sliderContainer: {
    width: '100%',
    marginBottom: 30,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  sliderLabel: {
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  carouselWrapper: {
    width: screenWidth,
    height: 200,
    marginBottom: 20,
    position: 'relative',
  },
  centerHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    pointerEvents: 'none',
    zIndex: 0,
  },
  selectedCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: colors.moodSelectionHighlight,
  },
  carouselContainer: {
    width: screenWidth,
    height: 200,
  },
  carouselContent: {
    paddingHorizontal: screenWidth / 2 - ITEM_WIDTH / 2,
    alignItems: 'center',
  },
  numberItem: {
    width: ITEM_WIDTH,
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
  },
  numberText: {
    fontSize: 72,
    color: colors.textPrimary,
    opacity: 0.25,
    fontWeight: 'bold',
  },
  selectedNumberText: {
    fontSize: 72,
    color: colors.textPrimary,
    opacity: 1,
    fontWeight: 'bold',
  },
  scaleText: {
    fontSize: 24,
    color: colors.textPrimary,
    marginBottom: 30,
    fontWeight: 'bold',
  },
  footer: {
    width: '100%',
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.modalOverlayDark,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 24,
    width: '80%',
    maxWidth: 300,
    shadowColor: colors.black,
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.1,
    shadowRadius: 0,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.primaryDark,
    marginBottom: 16,
    textAlign: 'center',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
}); 