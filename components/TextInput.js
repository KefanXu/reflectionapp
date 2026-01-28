import React, { useState } from 'react';
import { TextInput as RNTextInput, StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../constants/colors';

/**
 * Reusable TextInput component following the app's design system
 * @param {string} label - Label text for the input
 * @param {string} value - Input value
 * @param {function} onChangeText - Callback when text changes
 * @param {string} placeholder - Placeholder text
 * @param {boolean} secureTextEntry - Whether to hide the text (for passwords)
 * @param {string} autoCapitalize - Auto-capitalization behavior
 * @param {string} keyboardType - Keyboard type
 * @param {string} returnKeyType - Return key type
 * @param {boolean} error - Whether to show error state
 * @param {string} errorMessage - Error message to display
 * @param {object} style - Additional styles for the container
 * @param {object} inputStyle - Additional styles for the input
 */
export default function TextInput({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  autoCapitalize = 'none',
  keyboardType = 'default',
  returnKeyType = 'done',
  error = false,
  errorMessage,
  style,
  inputStyle,
  ...props
}) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const togglePasswordVisibility = () => {
    setIsPasswordVisible(!isPasswordVisible);
  };

  return (
    <View style={[styles.container, style]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.inputWrapper}>
        <RNTextInput
          style={[
            styles.input,
            error && styles.inputError,
            secureTextEntry && styles.inputWithIcon,
            inputStyle,
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.gray400}
          secureTextEntry={secureTextEntry && !isPasswordVisible}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
          returnKeyType={returnKeyType}
          {...props}
        />
        {secureTextEntry && (
          <TouchableOpacity
            style={styles.eyeIcon}
            onPress={togglePasswordVisibility}
          >
            <Ionicons
              name={isPasswordVisible ? "eye-off-outline" : "eye-outline"}
              size={22}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        )}
      </View>
      {error && errorMessage && (
        <Text style={styles.errorText}>{errorMessage}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  inputWrapper: {
    position: 'relative',
  },
  input: {
    fontSize: 16,
    color: colors.textPrimary,
    paddingVertical: 12,
    paddingRight: 0,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  inputWithIcon: {
    paddingRight: 40,
  },
  inputError: {
    borderBottomColor: colors.error,
  },
  eyeIcon: {
    position: 'absolute',
    right: 0,
    top: 12,
    padding: 4,
  },
  errorText: {
    fontSize: 12,
    color: colors.error,
    marginTop: 4,
  },
});
