import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Platform,
  StatusBar,
  ActivityIndicator,
  Modal,
  TouchableWithoutFeedback,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Logo from './components/Logo';
import ScaleCard from './components/ScaleCard';
import Button from './components/Button';
import colors from './constants/colors';
import { fetchScaleRecords, updateActiveScale, fetchScaleReviewsByScale } from './utils/api';
import { useAuth } from './AuthContext';

export default function ChangeReflectionScaleScreen({
  onUseSelected,
  onCreateNew,
  onReviewScale,
  onClose,
}) {
  const { user } = useAuth();
  const [scales, setScales] = useState([]);
  const [selectedScaleId, setSelectedScaleId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showReviewsDrawer, setShowReviewsDrawer] = useState(false);
  const [selectedScaleForReviews, setSelectedScaleForReviews] = useState(null);
  const [scaleReviews, setScaleReviews] = useState([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [slideAnim] = useState(new Animated.Value(500));

  useEffect(() => {
    loadScales();
  }, []);

  const loadScales = async () => {
    try {
      setIsLoading(true);
      const data = await fetchScaleRecords();
      setScales(data);

      // Find and select the active scale
      const activeScale = data.find((scale) => scale.isActive || scale.status === 'ACTIVE');
      if (activeScale) {
        setSelectedScaleId(activeScale._id);
      } else {
        setSelectedScaleId(null);
      }
    } catch (error) {
      console.error('[ChangeScale] Error loading scales:', error);
      alert('Failed to load scales. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUseSelected = async () => {
    if (!selectedScaleId) {
      alert('Please select a scale first');
      return;
    }

    try {
      setIsSubmitting(true);
      const result = await updateActiveScale(selectedScaleId);

      // Pass the updated scale to the callback to avoid race condition
      // where GET /scale/active returns 404 immediately after POST succeeds
      onUseSelected(result);
    } catch (error) {
      console.error('[ChangeScale] Error updating active scale:', error);

      // Don't show alert if it's an auth error (auto-logout will handle it)
      if (error.isUnauthorized) {
        return;
      }

      // Show appropriate error message
      let errorMessage = 'Failed to update scale. Please try again.';

      if (error.isPermissionDenied) {
        errorMessage = 'You do not have permission to activate this scale. It may belong to another user or be restricted.';
      } else if (error.message) {
        errorMessage = error.message;
      }

      alert(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleScaleMenu = async (scale) => {
    setSelectedScaleForReviews(scale);
    setShowReviewsDrawer(true);
    setIsLoadingReviews(true);

    try {
      const reviews = await fetchScaleReviewsByScale(scale._id);
      setScaleReviews(reviews || []);
    } catch (error) {
      console.error('[ChangeScale] Error loading scale reviews:', error);
      setScaleReviews([]);
    } finally {
      setIsLoadingReviews(false);
    }
  };

  const handleCloseDrawer = () => {
    Animated.timing(slideAnim, {
      toValue: 500,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      setShowReviewsDrawer(false);
      setSelectedScaleForReviews(null);
      setScaleReviews([]);
    });
  };

  // Animate drawer when it opens
  useEffect(() => {
    if (showReviewsDrawer) {
      slideAnim.setValue(500);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [showReviewsDrawer]);

  // Helper to convert response numbers to labels
  const getResponseLabel = (questionIndex, responseValue) => {
    const value = parseInt(responseValue, 10);

    if (questionIndex === 0) {
      // Question 1: 5 options for satisfaction
      const labels = {
        5: 'Very satisfied',
        4: 'Satisfied',
        3: 'Neutral',
        2: 'Dissatisfied',
        1: 'Very dissatisfied',
      };
      return labels[value] || responseValue;
    } else if (questionIndex === 1) {
      // Question 2: quickness
      const labels = {
        5: 'Very quick',
        4: 'Quick',
        3: 'Neutral',
        2: 'Slow',
        1: 'Very slow',
      };
      return labels[value] || responseValue;
    } else if (questionIndex === 2) {
      // Question 3: ease of differentiation
      const labels = {
        5: 'Very easy',
        4: 'Easy',
        3: 'Neutral',
        2: 'Difficult',
        1: 'Very difficult',
      };
      return labels[value] || responseValue;
    } else if (questionIndex === 3) {
      // Question 4: overall satisfaction
      const labels = {
        5: 'Very satisfied',
        4: 'Satisfied',
        3: 'Neutral',
        2: 'Dissatisfied',
        1: 'Very dissatisfied',
      };
      return labels[value] || responseValue;
    }

    return responseValue;
  };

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
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Title */}
        <Text style={styles.title}>Change reflection scale</Text>

        {/* Loading State */}
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : scales.length === 0 ? (
          /* Zero State */
          <View style={styles.zeroStateContainer}>
            <Text style={styles.zeroStateText}>No scales found</Text>
            <Text style={styles.zeroStateSubtext}>
              Create a new scale to get started
            </Text>
          </View>
        ) : (
          /* Scale Cards */
          <View style={styles.scalesContainer}>
            {scales.map((scale) => (
              <ScaleCard
                key={scale._id}
                min={scale.min}
                max={scale.max}
                steps={scale.interval}
                isActive={scale.isActive || scale.status === 'ACTIVE'}
                selected={selectedScaleId === scale._id}
                onPress={() => setSelectedScaleId(scale._id)}
                onMenuPress={() => handleScaleMenu(scale)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Sticky Footer with buttons */}
      <View style={styles.footer}>
        {onReviewScale ? (
          <Button
            variant="primary"
            title="Review my reflection scale"
            onPress={onReviewScale}
          />
        ) : (
          <>
            <Button variant="secondary" title="Create a new scale" onPress={onCreateNew} />
            <Button
              variant="primary"
              title={isSubmitting ? "Updating..." : "Use selected"}
              onPress={handleUseSelected}
              disabled={!selectedScaleId || isSubmitting || isLoading}
            />
          </>
        )}
      </View>

      {/* Scale Reviews Drawer */}
      <Modal
        visible={showReviewsDrawer}
        transparent={true}
        animationType="fade"
        onRequestClose={handleCloseDrawer}
      >
        <View style={styles.drawerOverlay}>
          <TouchableWithoutFeedback onPress={handleCloseDrawer}>
            <View style={styles.drawerBackdrop} />
          </TouchableWithoutFeedback>

          <Animated.View
            style={[
              styles.drawerContainer,
              { transform: [{ translateY: slideAnim }] }
            ]}
          >
            {/* Drag Handle */}
            <View style={styles.drawerHandle} />

            {/* Header */}
            <View style={styles.drawerHeader}>
              <Text style={styles.drawerTitle}>Scale Reviews</Text>
              <TouchableOpacity
                onPress={handleCloseDrawer}
                style={styles.drawerCloseButton}
              >
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Scrollable Content */}
            <ScrollView
              style={styles.drawerScrollView}
              contentContainerStyle={styles.drawerContent}
              showsVerticalScrollIndicator={false}
            >
              {isLoadingReviews ? (
                <View style={styles.drawerLoadingContainer}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={styles.loadingText}>Loading reviews...</Text>
                </View>
              ) : scaleReviews.length === 0 ? (
                <View style={styles.drawerZeroState}>
                  <Ionicons name="document-text-outline" size={48} color={colors.textTertiary} />
                  <Text style={styles.zeroStateTitle}>No reviews yet</Text>
                  <Text style={styles.zeroStateSubtext}>
                    Complete a weekly scale review to see it here
                  </Text>
                </View>
              ) : (
                scaleReviews.map((review, reviewIndex) => (
                  <View key={review._id} style={styles.reviewCard}>
                    <View style={styles.reviewHeader}>
                      <Text style={styles.reviewNumber}>Review #{scaleReviews.length - reviewIndex}</Text>
                      <Text style={styles.reviewDate}>
                        {new Date(review.time).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })}
                      </Text>
                    </View>
                    <View style={styles.questionsContainer}>
                      {review.questions.map((q, qIndex) => (
                        <View key={qIndex} style={styles.questionItem}>
                          <Text style={styles.questionText}>{q.question}</Text>
                          <Text style={styles.answerText}>
                            {getResponseLabel(qIndex, q.response)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 24,
    marginTop: 8,
    textAlign: 'center',
  },
  scalesContainer: {
    marginBottom: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  zeroStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  zeroStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  zeroStateSubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  footer: {
    backgroundColor: colors.successBackground,
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingBottom: Platform.OS === 'ios' ? 16 : 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.05)',
    gap: 12,
  },
  drawerOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.modalOverlayDark,
  },
  drawerContainer: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 34,
    maxHeight: '80%',
    minHeight: 400,
  },
  drawerHandle: {
    width: 40,
    height: 4,
    backgroundColor: colors.gray300,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  drawerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  drawerCloseButton: {
    padding: 4,
  },
  drawerScrollView: {
    flexGrow: 1,
  },
  drawerContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  drawerLoadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 12,
  },
  drawerZeroState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  zeroStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: 16,
    marginBottom: 8,
  },
  reviewCard: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 0,
    elevation: 2,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  reviewNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  reviewDate: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textTertiary,
  },
  questionsContainer: {
    gap: 20,
  },
  questionItem: {
    gap: 8,
  },
  questionText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textTertiary,
    lineHeight: 18,
  },
  answerText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});
