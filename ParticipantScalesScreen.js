import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  StatusBar,
  SafeAreaView,
  Modal,
  TouchableWithoutFeedback,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Logo from './components/Logo';
import ScaleCard from './components/ScaleCard';
import colors from './constants/colors';
import { fetchUserScales, fetchUserScaleReviews } from './utils/api';

export default function ParticipantScalesScreen({ userId, onBack }) {
  const [scales, setScales] = useState([]);
  const [allReviews, setAllReviews] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [showReviewsDrawer, setShowReviewsDrawer] = useState(false);
  const [selectedScaleForReviews, setSelectedScaleForReviews] = useState(null);
  const [filteredReviews, setFilteredReviews] = useState([]);
  const [slideAnim] = useState(new Animated.Value(500));

  useEffect(() => {
    loadData();
  }, [userId]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setHasError(false);

      const [userScales, userReviews] = await Promise.all([
        fetchUserScales(userId),
        fetchUserScaleReviews(userId),
      ]);

      const sortedScales = userScales.sort((a, b) => {
        const dateA = new Date(a.created || a.createdAt || 0);
        const dateB = new Date(b.created || b.createdAt || 0);
        return dateB - dateA;
      });

      setScales(sortedScales);
      setAllReviews(userReviews || []);
    } catch (error) {
      console.error('Error loading scales and reviews:', error);
      setHasError(true);
      setScales([]);
      setAllReviews([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleScaleMenu = (scale) => {
    setSelectedScaleForReviews(scale);

    const scaleId = scale._id;
    const reviews = allReviews.filter((r) => {
      const reviewScaleId = typeof r.reportingScaleId === 'object'
        ? r.reportingScaleId._id
        : r.reportingScaleId;
      return reviewScaleId === scaleId;
    });

    reviews.sort((a, b) => {
      const dateA = new Date(a.time || a.createdAt || 0);
      const dateB = new Date(b.time || b.createdAt || 0);
      return dateB - dateA;
    });

    setFilteredReviews(reviews);
    setShowReviewsDrawer(true);
  };

  const handleCloseDrawer = () => {
    Animated.timing(slideAnim, {
      toValue: 500,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      setShowReviewsDrawer(false);
      setSelectedScaleForReviews(null);
      setFilteredReviews([]);
    });
  };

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

  const getResponseLabel = (questionIndex, responseValue) => {
    const value = parseInt(responseValue, 10);

    if (questionIndex === 0) {
      const labels = { 5: 'Very satisfied', 4: 'Satisfied', 3: 'Neutral', 2: 'Dissatisfied', 1: 'Very dissatisfied' };
      return labels[value] || responseValue;
    } else if (questionIndex === 1) {
      const labels = { 5: 'Very quick', 4: 'Quick', 3: 'Neutral', 2: 'Slow', 1: 'Very slow' };
      return labels[value] || responseValue;
    } else if (questionIndex === 2) {
      const labels = { 5: 'Very easy', 4: 'Easy', 3: 'Neutral', 2: 'Difficult', 1: 'Very difficult' };
      return labels[value] || responseValue;
    } else if (questionIndex === 3) {
      const labels = { 5: 'Very satisfied', 4: 'Satisfied', 3: 'Neutral', 2: 'Dissatisfied', 1: 'Very dissatisfied' };
      return labels[value] || responseValue;
    }
    return responseValue;
  };

  const getReviewCountForScale = (scaleId) => {
    return allReviews.filter((r) => {
      const reviewScaleId = typeof r.reportingScaleId === 'object'
        ? r.reportingScaleId._id
        : r.reportingScaleId;
      return reviewScaleId === scaleId;
    }).length;
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.headerButton}>
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Logo size="small" />
        <View style={styles.headerPlaceholder} />
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Scales & Reviews</Text>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading scales...</Text>
          </View>
        ) : hasError ? (
          <View style={styles.zeroStateContainer}>
            <Ionicons name="cloud-offline-outline" size={48} color={colors.textTertiary} />
            <Text style={styles.zeroStateText}>Unable to load scales</Text>
            <Text style={styles.zeroStateSubtext}>Check your connection and try again</Text>
            <TouchableOpacity style={styles.retryButton} onPress={loadData}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : scales.length === 0 ? (
          <View style={styles.zeroStateContainer}>
            <Ionicons name="options-outline" size={48} color={colors.textTertiary} />
            <Text style={styles.zeroStateText}>No scales found</Text>
            <Text style={styles.zeroStateSubtext}>
              This participant has not created any scales yet
            </Text>
          </View>
        ) : (
          <View style={styles.scalesContainer}>
            {scales.map((scale) => {
              const reviewCount = getReviewCountForScale(scale._id);
              return (
                <View key={scale._id}>
                  <ScaleCard
                    min={scale.min}
                    max={scale.max}
                    steps={scale.interval}
                    isActive={scale.isActive || scale.status === 'ACTIVE'}
                    selected={false}
                    onPress={() => handleScaleMenu(scale)}
                    onMenuPress={() => handleScaleMenu(scale)}
                  />
                  <View style={styles.reviewBadgeRow}>
                    {(scale.isActive || scale.status === 'ACTIVE') && (
                      <View style={styles.activeBadge}>
                        <Text style={styles.activeBadgeText}>Active</Text>
                      </View>
                    )}
                    <TouchableOpacity
                      style={styles.reviewCountBadge}
                      onPress={() => handleScaleMenu(scale)}
                    >
                      <Ionicons name="document-text-outline" size={14} color={colors.primary} />
                      <Text style={styles.reviewCountText}>
                        {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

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
            <View style={styles.drawerHandle} />

            <View style={styles.drawerHeader}>
              <Text style={styles.drawerTitle}>Scale Reviews</Text>
              <TouchableOpacity
                onPress={handleCloseDrawer}
                style={styles.drawerCloseButton}
              >
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {selectedScaleForReviews && (
              <View style={styles.drawerScaleInfo}>
                <Text style={styles.drawerScaleInfoText}>
                  Scale: {selectedScaleForReviews.min} – {selectedScaleForReviews.max} (steps: {selectedScaleForReviews.interval})
                </Text>
              </View>
            )}

            <ScrollView
              style={styles.drawerScrollView}
              contentContainerStyle={styles.drawerContent}
              showsVerticalScrollIndicator={false}
            >
              {filteredReviews.length === 0 ? (
                <View style={styles.drawerZeroState}>
                  <Ionicons name="document-text-outline" size={48} color={colors.textTertiary} />
                  <Text style={styles.drawerZeroStateTitle}>No reviews yet</Text>
                  <Text style={styles.zeroStateSubtext}>
                    No scale reviews have been submitted for this scale
                  </Text>
                </View>
              ) : (
                filteredReviews.map((review, reviewIndex) => (
                  <View key={review._id} style={styles.reviewCard}>
                    <View style={styles.reviewHeader}>
                      <Text style={styles.reviewNumber}>Review #{filteredReviews.length - reviewIndex}</Text>
                      <Text style={styles.reviewDate}>
                        {new Date(review.time || review.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })}
                      </Text>
                    </View>
                    {review.questions && review.questions.length > 0 ? (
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
                    ) : (
                      <View style={styles.noQuestionsContainer}>
                        <Text style={styles.noQuestionsText}>No questions in this review</Text>
                      </View>
                    )}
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
    paddingBottom: 24,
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
  loadingText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 12,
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
    marginTop: 16,
    marginBottom: 8,
  },
  zeroStateSubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  reviewBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: -6,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  activeBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  activeBadgeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  reviewCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.6)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  reviewCountText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  // Drawer styles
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
    paddingBottom: 12,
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
  drawerScaleInfo: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: colors.background,
  },
  drawerScaleInfoText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  drawerScrollView: {
    flexGrow: 1,
  },
  drawerContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  drawerZeroState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  drawerZeroStateTitle: {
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
  noQuestionsContainer: {
    padding: 20,
    alignItems: 'center',
  },
  noQuestionsText: {
    fontSize: 14,
    color: colors.textTertiary,
    fontStyle: 'italic',
  },
});
