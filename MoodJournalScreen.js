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
const ITEM_WIDTH = 120;

export default function MoodJournalScreen({ activeScale, onNext, onBack, onClose }) {
  // Use active scale values or fallback to defaults
  const MIN_VALUE = activeScale?.min ?? 0;
  const MAX_VALUE = activeScale?.max ?? 10;
  const STEP = activeScale?.interval ?? 1;

  const [selectedValue, setSelectedValue] = useState(3);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualValue, setManualValue] = useState('');
  const scrollViewRef = useRef(null);

  const handleSliderChange = (value) => {
    const roundedValue = Math.round(value / STEP) * STEP;
    setSelectedValue(roundedValue);
  };

  const handleCarouselScroll = (event) => {
    const { contentOffset } = event.nativeEvent;
    // Calculate which item index is centered
    const index = Math.round(contentOffset.x / ITEM_WIDTH);
    // Convert index to value
    const value = Math.max(MIN_VALUE, Math.min(MAX_VALUE, MIN_VALUE + index * STEP));
    if (value !== selectedValue) {
      setSelectedValue(value);
    }
  };

  // Auto-center the carousel when selectedValue changes (e.g., from slider)
  useEffect(() => {
    if (scrollViewRef.current) {
      const index = (selectedValue - MIN_VALUE) / STEP;
      const targetOffset = index * ITEM_WIDTH;
      scrollViewRef.current.scrollTo({
        x: targetOffset,
        animated: true,
      });
    }
  }, [selectedValue]);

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

  const numbers = [];
  for (let i = MIN_VALUE; i <= MAX_VALUE; i += STEP) {
    numbers.push(i);
  }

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
        <Text style={styles.question}>How are you feeling{'\n'}today?</Text>

        {/* Slider */}
        <View style={styles.sliderContainer}>
          <Slider
            style={styles.slider}
            minimumValue={MIN_VALUE}
            maximumValue={MAX_VALUE}
            step={STEP}
            value={selectedValue}
            onValueChange={handleSliderChange}
            onSlidingComplete={handleSliderChange}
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
            decelerationRate="fast"
            scrollEventThrottle={16}
            style={styles.carouselContainer}
          >
            {numbers.map((num, idx) => renderNumberItem(num, idx))}
          </ScrollView>
        </View>

        <Text style={styles.scaleText}>out of {MAX_VALUE}</Text>

        {/* Enter Manually Button */}
        <View style={styles.manualButtonContainer}>
          <Button
            variant="secondary"
            title="Enter manually"
            onPress={() => setShowManualModal(true)}
          />
        </View>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Button variant="primary" title="Record mood" onPress={() => onNext(selectedValue)} />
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
    paddingHorizontal: 40,
    paddingTop: 40,
    alignItems: 'center',
  },
  question: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 50,
    textAlign: 'center',
    lineHeight: 36,
  },
  sliderContainer: {
    width: '100%',
    marginBottom: 40,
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
    backgroundColor: '#F5E6D3',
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
    color: colors.gray300,
    fontWeight: 'bold',
  },
  selectedNumberText: {
    fontSize: 72,
    color: colors.textPrimary,
    fontWeight: 'bold',
  },
  scaleText: {
    fontSize: 18,
    color: colors.textPrimary,
    marginBottom: 30,
    fontWeight: '500',
  },
  manualButtonContainer: {
    width: '100%',
    marginBottom: 24,
  },
  footer: {
    width: '100%',
    paddingHorizontal: 20,
    paddingBottom: 20,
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