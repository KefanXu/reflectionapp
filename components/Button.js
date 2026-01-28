import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, View } from 'react-native';
import colors from '../constants/colors';

/**
 * Reusable Button component with primary and secondary variants
 * @param {string} variant - 'primary' or 'secondary' (default: 'primary')
 * @param {function} onPress - Function to call when button is pressed
 * @param {string} title - Button text
 * @param {boolean} disabled - Whether button is disabled
 * @param {boolean} loading - Whether to show loading indicator
 * @param {object} style - Additional styles for the button container
 * @param {object} textStyle - Additional styles for the button text
 * @param {React.ReactNode} icon - Optional icon to display on the left side
 */
export default function Button({
  variant = 'primary',
  onPress,
  title,
  disabled = false,
  loading = false,
  style,
  textStyle,
  icon,
  ...props
}) {
  const isPrimary = variant === 'primary';
  const isSecondary = variant === 'secondary';

  const buttonStyles = [
    styles.button,
    isPrimary && styles.primaryButton,
    isSecondary && styles.secondaryButton,
    disabled && styles.disabledButton,
    style,
  ];

  const textStyles = [
    styles.text,
    isPrimary && styles.primaryText,
    isSecondary && styles.secondaryText,
    disabled && styles.disabledText,
    textStyle,
  ];

  return (
    <TouchableOpacity
      style={buttonStyles}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.7}
      {...props}
    >
      {loading ? (
        <ActivityIndicator
          color={isPrimary ? colors.white : colors.primary}
          size="small"
        />
      ) : (
        <View style={styles.content}>
          {icon && <View style={styles.iconContainer}>{icon}</View>}
          <Text style={textStyles}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 8,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.1,
    shadowRadius: 0,
    elevation: 2,
  },
  primaryButton: {
    backgroundColor: colors.primary,
  },
  secondaryButton: {
    backgroundColor: colors.white,
    shadowOpacity: 0.05,
  },
  disabledButton: {
    backgroundColor: colors.gray300,
    borderColor: colors.gray300,
    opacity: 0.6,
  },
  text: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  primaryText: {
    color: colors.white,
  },
  secondaryText: {
    color: colors.primary,
  },
  disabledText: {
    color: colors.gray500,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    marginRight: 8,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
