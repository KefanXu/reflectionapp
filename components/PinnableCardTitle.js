import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../constants/colors';

/**
 * Shared card title row with an optional pin-to-top control.
 */
export default function PinnableCardTitle({
  title,
  isPinned = false,
  onTogglePin,
  rightAccessory = null,
  titleStyle,
}) {
  return (
    <View style={styles.row}>
      <Text style={[styles.title, titleStyle, styles.titleFlex]} numberOfLines={2}>
        {title}
      </Text>
      <View style={styles.actions}>
        {rightAccessory}
        {typeof onTogglePin === 'function' ? (
          <TouchableOpacity
            style={[styles.pinButton, isPinned && styles.pinButtonActive]}
            onPress={onTogglePin}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={isPinned ? 'Unpin card' : 'Pin card to top'}
          >
            <Ionicons
              name={isPinned ? 'pin' : 'pin-outline'}
              size={16}
              color={isPinned ? colors.white : colors.primary}
            />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  titleFlex: {
    flex: 1,
    marginBottom: 0,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  pinButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
});
