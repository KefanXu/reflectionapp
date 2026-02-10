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
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Logo from './components/Logo';
import colors from './constants/colors';
import { fetchUserScaleReviews } from './utils/api';

export default function ParticipantScaleReviewsScreen({ userId, onBack }) {
  const [scaleReviews, setScaleReviews] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    loadScaleReviews();
  }, [userId]);

  const loadScaleReviews = async () => {
    try {
      setIsLoading(true);
      setHasError(false);

      const reviews = await fetchUserScaleReviews(userId);
      console.log('Loaded scale reviews for user:', userId, reviews);

      // Sort reviews by submission date (newest first)
      const sortedReviews = reviews.sort((a, b) => {
        const dateA = new Date(a.time || a.createdAt || 0);
        const dateB = new Date(b.time || b.createdAt || 0);
        return dateB - dateA;
      });

      setScaleReviews(sortedReviews);
    } catch (error) {
      console.error('Error loading scale reviews:', error);
      setHasError(true);
      setScaleReviews([]);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Unknown date';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const getQuestionLabel = (index) => {
    const labels = [
      'Question 1',
      'Question 2',
      'Question 3',
      'Question 4',
    ];
    return labels[index] || `Question ${index + 1}`;
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Fixed Header */}
        <View style={styles.headerContainer}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onBack} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <MaterialCommunityIcons name="text-box-check" size={24} color={colors.primary} style={{ marginRight: 8 }} />
              <Text style={styles.headerTitle}>Scale Reviews</Text>
            </View>
            <View style={{ width: 24 }} />
          </View>
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>

        {/* Scale Reviews List */}
        <View style={styles.section}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading scale reviews...</Text>
            </View>
          ) : hasError ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="cloud-offline-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>Unable to load scale reviews</Text>
              <Text style={styles.zeroStateText}>Check your connection and try again</Text>
              <TouchableOpacity style={styles.retryButton} onPress={loadScaleReviews}>
                <Text style={styles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : scaleReviews.length === 0 ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="document-text-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>No scale reviews found</Text>
              <Text style={styles.zeroStateText}>
                This participant has not submitted any scale reviews yet
              </Text>
            </View>
          ) : (
            scaleReviews.map((review, index) => (
              <View key={review._id || index} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <View style={styles.reviewHeaderLeft}>
                    <MaterialCommunityIcons name="file-document" size={24} color={colors.primary} />
                    <Text style={styles.reviewTitle}>Review #{scaleReviews.length - index}</Text>
                  </View>
                  <Text style={styles.reviewDate}>{formatDate(review.time || review.createdAt)}</Text>
                </View>

                {/* Display questions and responses */}
                {review.questions && review.questions.length > 0 ? (
                  <View style={styles.questionsContainer}>
                    {review.questions.map((question, qIndex) => (
                      <View key={qIndex} style={styles.questionItem}>
                        <Text style={styles.questionLabel}>{getQuestionLabel(qIndex)}</Text>
                        <View style={styles.responseContainer}>
                          <Text style={styles.responseQuestion}>{question.question}</Text>
                          <Text style={styles.responseValue}>{question.response}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <View style={styles.noQuestionsContainer}>
                    <Text style={styles.noQuestionsText}>No questions in this review</Text>
                  </View>
                )}

                {/* Scale reference if available */}
                {review.reportingScaleId && (
                  <View style={styles.scaleReferenceContainer}>
                    <Text style={styles.scaleReferenceLabel}>Scale ID:</Text>
                    <Text style={styles.scaleReferenceValue}>
                      {typeof review.reportingScaleId === 'object'
                        ? review.reportingScaleId._id
                        : review.reportingScaleId}
                    </Text>
                  </View>
                )}
              </View>
            ))
          )}
        </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.white,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerContainer: {
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  section: {
    backgroundColor: colors.backgroundCard,
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 12,
    padding: 20,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.textTertiary,
  },
  zeroStateContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zeroStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: 16,
    marginBottom: 8,
  },
  zeroStateText: {
    fontSize: 14,
    color: colors.textTertiary,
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
  reviewCard: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  reviewHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginLeft: 8,
  },
  reviewDate: {
    fontSize: 14,
    color: colors.textTertiary,
  },
  questionsContainer: {
    marginBottom: 12,
  },
  questionItem: {
    marginBottom: 16,
  },
  questionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  responseContainer: {
    backgroundColor: colors.background,
    borderRadius: 8,
    padding: 12,
  },
  responseQuestion: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
    marginBottom: 8,
  },
  responseValue: {
    fontSize: 16,
    color: colors.textPrimary,
    lineHeight: 22,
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
  scaleReferenceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
  },
  scaleReferenceLabel: {
    fontSize: 14,
    color: colors.textTertiary,
    marginRight: 8,
  },
  scaleReferenceValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
