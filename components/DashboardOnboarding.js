import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import colors from '../constants/colors';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const STORAGE_KEY = '@dashboard_onboarding_completed';

/**
 * DashboardOnboarding - Interactive onboarding tour for first-time users
 *
 * Features:
 * - Spotlight overlay highlighting key UI elements
 * - Step-by-step tooltips with contextual information
 * - Skip functionality at any time
 * - Persistent storage to show only once
 * - Respects app design language
 * - Auto-scrolls to highlighted elements
 *
 * @param {boolean} visible - Controls visibility of onboarding
 * @param {function} onComplete - Callback when onboarding is completed or skipped
 * @param {object} refs - Object containing refs to UI elements to highlight
 *   - addEntryRef: Reference to the dashboard add entry CTA
 *   - calendarRef: Reference to calendar section
 *   - trendsRef: Reference to trends section
 *   - scalesRef: Reference to scales button
 * @param {object} scrollViewRef - Reference to dashboard ScrollView for auto-scrolling
 */
export default function DashboardOnboarding({ visible, onComplete, refs, scrollViewRef }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [measurements, setMeasurements] = useState({});
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const spotlightAnim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const spotlightSizeAnim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const tooltipPosAnim = useRef(new Animated.Value(100)).current;
  const tooltipOpacityAnim = useRef(new Animated.Value(0)).current;

  // Onboarding steps configuration
  const steps = [
    {
      id: 'addEntry',
      title: 'Add a journal',
      description: 'Tap here to create a new journal entry and track your mood anytime',
      icon: 'add-circle-outline',
      refKey: 'addEntryRef',
    },
    {
      id: 'calendar',
      title: 'View your journals',
      description: 'Browse your past journal entries and see your mood history on the calendar',
      icon: 'calendar-outline',
      refKey: 'calendarRef',
    },
    {
      id: 'trends',
      title: 'Explore your trends',
      description: 'Visualize your mood patterns over time with interactive charts and insights',
      icon: 'analytics-outline',
      refKey: 'trendsRef',
    },
    {
      id: 'scales',
      title: 'Manage reflection scales',
      description: 'View and update your reflection scales to customize how you track your wellbeing',
      icon: 'options-outline',
      refKey: 'scalesRef',
    },
  ];

  // Fade in animation on mount
  useEffect(() => {
    if (visible) {
      setCurrentStep(0);
      setMeasurements({});
      fadeAnim.setValue(0);
      spotlightAnim.setValue({ x: 0, y: 0 });
      spotlightSizeAnim.setValue({ x: 0, y: 0 });

      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: false,
      }).start();

      // Start pulsing animation
      startPulseAnimation();

      // Initialize tooltip opacity
      tooltipOpacityAnim.setValue(0);
    }
  }, [visible]);

  // Pulse animation for spotlight
  const startPulseAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: false,
        }),
      ])
    ).start();
  };

  // Measure UI elements when step changes
  useEffect(() => {
    if (visible && currentStep < steps.length) {
      measureElement();
    }
  }, [currentStep, visible]);

  const showTooltipFallback = (reason) => {
    console.warn(`[Onboarding] ${reason}`);
    setMeasurements({});
    Animated.timing(tooltipOpacityAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  const measureElement = () => {
    const step = steps[currentStep];
    const ref = refs?.[step.refKey];

    if (!ref?.current) {
      showTooltipFallback(`Ref not found for step: ${step.id} (${step.refKey})`);
      return;
    }

    // Fade out tooltip during transition
    Animated.timing(tooltipOpacityAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: false,
    }).start();

    // First, scroll to element to bring it into view
    scrollToElement(ref, () => {
      // After scroll completes, measure the element
      setTimeout(() => {
        try {
          if (!ref.current || typeof ref.current.measureInWindow !== 'function') {
            showTooltipFallback(
              `measureInWindow unavailable for step: ${step.id} (${step.refKey})`
            );
            return;
          }

          ref.current.measureInWindow((x, y, width, height) => {
            console.log(`[Onboarding] Step ${currentStep} (${step.id}) measured:`, {
              x, y, width, height,
              screenHeight: SCREEN_HEIGHT,
              screenWidth: SCREEN_WIDTH
            });

            const hasValidMeasurement = [x, y, width, height].every(
              (value) => typeof value === 'number' && Number.isFinite(value)
            ) && width > 0 && height > 0;

            if (!hasValidMeasurement) {
              showTooltipFallback(
                `Invalid measurement for step: ${step.id} (${step.refKey})`
              );
              return;
            }

            // measureInWindow gives coordinates relative to the window
            // This already accounts for scroll position
            const padding = 12;
            const newMeasurements = {
              x: Math.max(0, x - padding),
              y: Math.max(0, y - padding),
              width: width + padding * 2,
              height: height + padding * 2,
            };

            console.log(`[Onboarding] Spotlight will be positioned at:`, newMeasurements);

            // Animate spotlight to new position
            // Note: Using useNativeDriver: false because we're animating layout properties
            Animated.parallel([
              Animated.spring(spotlightAnim, {
                toValue: { x: newMeasurements.x, y: newMeasurements.y },
                useNativeDriver: false, // Must be false for position
                tension: 50,
                friction: 10,
              }),
              Animated.spring(spotlightSizeAnim, {
                toValue: { x: newMeasurements.width, y: newMeasurements.height },
                useNativeDriver: false, // Must be false for size
                tension: 50,
                friction: 10,
              }),
            ]).start(() => {
              // After spotlight animation, fade in tooltip
              setMeasurements(newMeasurements);
              Animated.timing(tooltipOpacityAnim, {
                toValue: 1,
                duration: 300,
                useNativeDriver: false, // Changed to false to match other animations
              }).start();
            });
          });
        } catch (error) {
          showTooltipFallback(
            `measureInWindow failed for step: ${step.id} (${step.refKey})`
          );
        }
      }, 400); // Wait for scroll animation to complete
    });
  };

  const scrollToElement = (ref, callback) => {
    if (!scrollViewRef?.current || !ref?.current) {
      callback?.();
      return;
    }

    // Try to get the native handle for measureLayout
    try {
      const scrollViewHandle = scrollViewRef.current.getNode?.() || scrollViewRef.current;

      // Measure element position relative to ScrollView
      ref.current.measureLayout(
        scrollViewHandle,
        (x, y, width, height) => {
          console.log(`[Onboarding] Element position in ScrollView:`, { x, y, width, height });

          // Calculate scroll position to center element vertically
          const viewportHeight = SCREEN_HEIGHT;
          const headerHeight = Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 100 : 150;
          const availableHeight = viewportHeight - headerHeight;

          // Scroll so element is in the middle of available space
          const scrollTo = y - (availableHeight / 2) + (height / 2);

          console.log(`[Onboarding] Scrolling to position:`, scrollTo);

          scrollViewRef.current.scrollTo({
            y: Math.max(0, scrollTo),
            animated: true,
          });

          // Call callback after scroll animation
          setTimeout(() => {
            callback?.();
          }, 350);
        },
        (error) => {
          console.warn(`[Onboarding] measureLayout failed, skipping scroll:`, error);
          // Continue anyway without scrolling
          callback?.();
        }
      );
    } catch (error) {
      console.warn(`[Onboarding] Error in scrollToElement:`, error);
      // Continue anyway without scrolling
      callback?.();
    }
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handleSkip = async () => {
    await AsyncStorage.setItem(STORAGE_KEY, 'true');
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: false,
    }).start(() => {
      onComplete?.();
    });
  };

  const handleComplete = async () => {
    await AsyncStorage.setItem(STORAGE_KEY, 'true');
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: false,
    }).start(() => {
      onComplete?.();
    });
  };

  // Calculate tooltip position
  const getTooltipPosition = () => {
    if (measurements.x === undefined || measurements.y === undefined) {
      return { top: 100, left: 32, width: SCREEN_WIDTH - 64 };
    }

    const tooltipHeight = 160;
    const tooltipWidth = SCREEN_WIDTH - 64;
    const spotlightTop = measurements.y;
    const spotlightBottom = measurements.y + measurements.height;
    const spotlightLeft = measurements.x;
    const spotlightRight = measurements.x + measurements.width;

    // Safe margins from screen edges
    const topMargin = Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 70 : 90;
    const bottomMargin = 90;
    const sideMargin = 32;

    // Calculate available space
    const spaceAbove = spotlightTop - topMargin;
    const spaceBelow = SCREEN_HEIGHT - spotlightBottom - bottomMargin;

    console.log(`[Onboarding] Step ${currentStep} tooltip calculation:`, {
      spotlightTop,
      spotlightBottom,
      spotlightLeft,
      spotlightRight,
      spaceAbove,
      spaceBelow,
      tooltipHeight,
      screenHeight: SCREEN_HEIGHT,
      topMargin,
      bottomMargin
    });

    let top;
    const gap = 16; // Reduced gap

    // Determine best position based on available space
    if (spaceBelow >= tooltipHeight + gap) {
      // Enough space below - position there
      top = spotlightBottom + gap;
      // Ensure it doesn't go off bottom
      const maxTop = SCREEN_HEIGHT - tooltipHeight - bottomMargin;
      top = Math.min(top, maxTop);
      console.log(`[Onboarding] Positioning below at:`, top);
    } else if (spaceAbove >= tooltipHeight + gap) {
      // Enough space above - position there
      top = spotlightTop - tooltipHeight - gap;
      // Ensure it doesn't go off top
      top = Math.max(top, topMargin);
      console.log(`[Onboarding] Positioning above at:`, top);
    } else {
      // Not enough clear space - choose the larger area
      if (spaceBelow > spaceAbove) {
        // Bottom area is larger
        top = SCREEN_HEIGHT - tooltipHeight - bottomMargin;
        console.log(`[Onboarding] Limited space - positioning at bottom:`, top);
      } else {
        // Top area is larger
        top = topMargin;
        console.log(`[Onboarding] Limited space - positioning at top:`, top);
      }
    }

    // Final safety clamp
    top = Math.max(topMargin, Math.min(top, SCREEN_HEIGHT - tooltipHeight - bottomMargin));

    console.log(`[Onboarding] Final tooltip position:`, { top, left: sideMargin, width: tooltipWidth });

    return {
      top,
      left: sideMargin,
      width: tooltipWidth,
    };
  };

  const currentStepData = steps[currentStep];
  const tooltipPosition = getTooltipPosition();

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="none"
      statusBarTranslucent={true}
      onRequestClose={handleSkip}
    >
      <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
        {/* Dark overlay with spotlight cutout */}
        {measurements.x !== undefined && measurements.y !== undefined ? (
          <View style={styles.overlay}>
            {/* Top section - dark overlay */}
            <Animated.View style={[styles.overlaySection, { height: spotlightAnim.y }]} />

            {/* Middle row with spotlight */}
            <Animated.View style={{ flexDirection: 'row', height: spotlightSizeAnim.y }}>
              {/* Left section - dark overlay */}
              <Animated.View style={[styles.overlaySection, { width: spotlightAnim.x }]} />

              {/* Spotlight area - clear with border */}
              <Animated.View
                style={{
                  width: spotlightSizeAnim.x,
                  height: spotlightSizeAnim.y,
                }}
                pointerEvents="none"
              >
                <Animated.View
                  style={[
                    styles.spotlightBorder,
                    {
                      transform: [{ scale: pulseAnim }],
                    },
                  ]}
                />
              </Animated.View>

              {/* Right section - dark overlay */}
              <View style={[styles.overlaySection, { flex: 1 }]} />
            </Animated.View>

            {/* Bottom section - dark overlay */}
            <View style={[styles.overlaySection, { flex: 1 }]} />
          </View>
        ) : (
          <View style={[styles.overlay, styles.fullOverlay]} />
        )}

        {/* Skip button */}
        <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>

        {/* Tooltip - animated */}
        <Animated.View
          style={[
            styles.tooltip,
            tooltipPosition,
            {
              opacity: tooltipOpacityAnim,
            },
          ]}
        >
          {/* Progress indicator */}
          <View style={styles.progressContainer}>
            <View style={styles.progressDots}>
              {steps.map((_, index) => (
                <View
                  key={index}
                  style={[
                    styles.progressDot,
                    index === currentStep && styles.progressDotActive,
                  ]}
                />
              ))}
            </View>
            <Text style={styles.progressText}>
              {currentStep + 1} of {steps.length}
            </Text>
          </View>

          {/* Content */}
          <View style={styles.tooltipContent}>
            <View style={styles.iconContainer}>
              <Ionicons
                name={currentStepData.icon}
                size={28}
                color={colors.primary}
              />
            </View>

            <Text style={styles.tooltipTitle}>{currentStepData.title}</Text>
            <Text style={styles.tooltipDescription} numberOfLines={3}>
              {currentStepData.description}
            </Text>
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.nextButton}
              onPress={handleNext}
            >
              <Text style={styles.nextButtonText}>
                {currentStep === steps.length - 1 ? 'Got it!' : 'Next'}
              </Text>
              {currentStep < steps.length - 1 && (
                <Ionicons
                  name="arrow-forward"
                  size={20}
                  color={colors.white}
                  style={styles.nextIcon}
                />
              )}
            </TouchableOpacity>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

/**
 * Hook to check if dashboard onboarding should be shown
 * Now uses the same user.onboardingComplete property as main onboarding flow
 */
export function useDashboardOnboarding(user) {
  const [shouldShow, setShouldShow] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkOnboardingStatus();
  }, [user]);

  const checkOnboardingStatus = async () => {
    try {
      // Only show dashboard onboarding if:
      // 1. User has completed main onboarding (user.onboardingComplete === true)
      // 2. User hasn't seen dashboard onboarding yet (AsyncStorage key)
      if (!user?.onboardingComplete) {
        // Main onboarding not complete - don't show dashboard onboarding
        console.log('[DashboardOnboarding] Main onboarding not complete, skipping dashboard onboarding');
        setShouldShow(false);
      } else {
        // Main onboarding complete - check if they've seen dashboard onboarding
        const dashboardOnboardingCompleted = await AsyncStorage.getItem(STORAGE_KEY);
        const shouldShowDashboard = dashboardOnboardingCompleted !== 'true';
        console.log('[DashboardOnboarding] Main onboarding complete, dashboard onboarding completed:', dashboardOnboardingCompleted, 'should show:', shouldShowDashboard);
        setShouldShow(shouldShowDashboard);
      }
    } catch (error) {
      console.error('Error checking dashboard onboarding status:', error);
      setShouldShow(false);
    } finally {
      setIsLoading(false);
    }
  };

  const resetOnboarding = async () => {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
      setShouldShow(true);
    } catch (error) {
      console.error('Error resetting onboarding:', error);
    }
  };

  return { shouldShow, isLoading, resetOnboarding };
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
  },
  overlaySection: {
    backgroundColor: colors.modalOverlayDark,
  },
  fullOverlay: {
    backgroundColor: colors.modalOverlayDark,
  },
  spotlightBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: colors.primary,
    backgroundColor: 'transparent',
    shadowColor: colors.primary,
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
  skipButton: {
    position: 'absolute',
    top: Platform.OS === 'android' ? (StatusBar.currentHeight || 0) + 16 : 60,
    right: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: colors.white,
    borderRadius: 20,
    shadowColor: colors.black,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  skipText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  tooltip: {
    position: 'absolute',
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    shadowColor: colors.black,
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 12,
  },
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  progressDots: {
    flexDirection: 'row',
    gap: 8,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.gray300,
  },
  progressDotActive: {
    backgroundColor: colors.primary,
    width: 24,
  },
  progressText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textTertiary,
  },
  tooltipContent: {
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  tooltipTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 4,
    textAlign: 'center',
  },
  tooltipDescription: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 2,
  },
  actions: {
    alignItems: 'stretch',
  },
  nextButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  nextButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.white,
  },
  nextIcon: {
    marginLeft: 8,
  },
});
