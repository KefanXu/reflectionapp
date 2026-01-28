import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../constants/colors';

/**
 * A reusable selectable option component with checkmark indicator
 * Used in onboarding and other selection screens
 */
export default function SelectableOption({
  label,
  value,
  isSelected,
  onSelect,
  containerStyle,
}) {
  return (
    <TouchableOpacity
      style={[
        styles.option,
        isSelected && styles.optionSelected,
        containerStyle,
      ]}
      onPress={() => onSelect(value)}
    >
      <Text style={[
        styles.optionText,
        isSelected && styles.optionTextSelected,
      ]}>
        {label}
      </Text>
      {isSelected && (
        <View style={styles.checkCircle}>
          <Ionicons
            name="checkmark"
            size={20}
            color={colors.white}
          />
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 20,
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 56,
  },
  optionSelected: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  optionText: {
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: '500',
    flex: 1,
  },
  optionTextSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
