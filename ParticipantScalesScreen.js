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
import ScaleVisualizer from './components/ScaleVisualizer';
import colors from './constants/colors';
import { fetchUserScales } from './utils/api';

export default function ParticipantScalesScreen({ userId, onBack }) {
  const [scales, setScales] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    loadScales();
  }, [userId]);

  const loadScales = async () => {
    try {
      setIsLoading(true);
      setHasError(false);

      const userScales = await fetchUserScales(userId);
      console.log('Loaded scales for user:', userId, userScales);

      // Sort scales by creation date (newest first)
      const sortedScales = userScales.sort((a, b) => {
        const dateA = new Date(a.created || a.createdAt || 0);
        const dateB = new Date(b.created || b.createdAt || 0);
        return dateB - dateA;
      });

      setScales(sortedScales);
    } catch (error) {
      console.error('Error loading scales:', error);
      setHasError(true);
      setScales([]);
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
              <MaterialCommunityIcons name="chart-line" size={24} color={colors.primary} style={{ marginRight: 8 }} />
              <Text style={styles.headerTitle}>Scales Used</Text>
            </View>
            <View style={{ width: 24 }} />
          </View>
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>

        {/* Scales List */}
        <View style={styles.section}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading scales...</Text>
            </View>
          ) : hasError ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="cloud-offline-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>Unable to load scales</Text>
              <Text style={styles.zeroStateText}>Check your connection and try again</Text>
              <TouchableOpacity style={styles.retryButton} onPress={loadScales}>
                <Text style={styles.retryButtonText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : scales.length === 0 ? (
            <View style={styles.zeroStateContainer}>
              <Ionicons name="options-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.zeroStateTitle}>No scales found</Text>
              <Text style={styles.zeroStateText}>This participant has not created any scales yet</Text>
            </View>
          ) : (
            scales.map((scale, index) => (
              <View key={scale._id || index} style={styles.scaleCard}>
                <View style={styles.scaleHeader}>
                  <View style={styles.scaleHeaderLeft}>
                    <Text style={styles.scaleTitle}>
                      {scale.scaleReference || `Scale ${index + 1}`}
                    </Text>
                    {scale.isActive && (
                      <View style={styles.activeBadge}>
                        <Text style={styles.activeBadgeText}>Active</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.scaleDate}>{formatDate(scale.created || scale.createdAt)}</Text>
                </View>

                <View style={styles.scaleVisualizerContainer}>
                  <ScaleVisualizer
                    min={scale.min}
                    max={scale.max}
                    steps={scale.interval}
                  />
                </View>

                <View style={styles.scaleInfo}>
                  <View style={styles.scaleInfoItem}>
                    <Text style={styles.scaleInfoLabel}>Range:</Text>
                    <Text style={styles.scaleInfoValue}>
                      {scale.min} - {scale.max}
                    </Text>
                  </View>
                  <View style={styles.scaleInfoItem}>
                    <Text style={styles.scaleInfoLabel}>Interval:</Text>
                    <Text style={styles.scaleInfoValue}>{scale.interval}</Text>
                  </View>
                  <View style={styles.scaleInfoItem}>
                    <Text style={styles.scaleInfoLabel}>Status:</Text>
                    <Text style={styles.scaleInfoValue}>
                      {scale.status || (scale.isActive ? 'Active' : 'Inactive')}
                    </Text>
                  </View>
                </View>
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
  scaleCard: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scaleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  scaleHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  scaleTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    marginRight: 8,
  },
  activeBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  activeBadgeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  scaleDate: {
    fontSize: 14,
    color: colors.textTertiary,
  },
  scaleVisualizerContainer: {
    marginBottom: 16,
  },
  scaleInfo: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: colors.background,
    borderRadius: 8,
    padding: 12,
  },
  scaleInfoItem: {
    alignItems: 'center',
  },
  scaleInfoLabel: {
    fontSize: 12,
    color: colors.textTertiary,
    marginBottom: 4,
  },
  scaleInfoValue: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});
