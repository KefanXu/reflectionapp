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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Logo from './components/Logo';
import ScaleCard from './components/ScaleCard';
import Button from './components/Button';
import colors from './constants/colors';
import { fetchScaleRecords, updateActiveScale } from './utils/api';
import { useAuth } from './AuthContext';

export default function ChangeReflectionScaleScreen({
  onUseSelected,
  onCreateNew,
  onClose,
}) {
  const { user } = useAuth();
  const [scales, setScales] = useState([]);
  const [selectedScaleId, setSelectedScaleId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    console.log('User ID:', user?.id);
    loadScales();
  }, []);

  const loadScales = async () => {
    try {
      setIsLoading(true);
      const data = await fetchScaleRecords();
      console.log('Scales from API:', data);
      setScales(data);

      // Find and select the active scale
      const activeScale = data.find((scale) => scale.isActive || scale.status === 'ACTIVE');
      console.log('Active scale found:', activeScale);
      if (activeScale) {
        console.log('Setting selected scale ID to:', activeScale._id);
        setSelectedScaleId(activeScale._id);
      }
    } catch (error) {
      console.error('Error loading scales:', error);
      alert('Failed to load scales. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUseSelected = async () => {
    if (!selectedScaleId) return;

    const startTime = Date.now();
    try {
      setIsSubmitting(true);
      console.log('[ChangeScale] Starting update at:', startTime);
      console.log('[ChangeScale] Updating active scale to:', selectedScaleId);

      await updateActiveScale(selectedScaleId);

      const afterUpdateTime = Date.now();
      console.log('[ChangeScale] Scale updated successfully in', afterUpdateTime - startTime, 'ms');
      console.log('[ChangeScale] Calling onUseSelected callback');

      onUseSelected();

      const endTime = Date.now();
      console.log('[ChangeScale] Total time including callback:', endTime - startTime, 'ms');
    } catch (error) {
      console.error('[ChangeScale] Error updating active scale:', error);

      // Don't show alert if it's an auth error (auto-logout will handle it)
      if (error.isUnauthorized) {
        console.log('[ChangeScale] Auth error detected, auto-logout will handle it');
        // Auto-logout will handle this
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
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Sticky Footer with buttons */}
      <View style={styles.footer}>
        <Button variant="secondary" title="Create a new scale" onPress={onCreateNew} />
        <Button
          variant="primary"
          title={isSubmitting ? "Updating..." : "Use selected"}
          onPress={handleUseSelected}
          disabled={!selectedScaleId || isSubmitting || isLoading}
        />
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
});
