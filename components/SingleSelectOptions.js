import React from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';
import SelectableOption from './SelectableOption';

export default function SingleSelectOptions({
  options,
  selectedValue,
  onSelect,
  containerStyle,
}) {
  return (
    <View style={[styles.container, containerStyle]}>
      {options.map(option => (
        <SelectableOption
          key={option.value}
          label={option.label}
          value={option.value}
          isSelected={selectedValue === option.value}
          onSelect={onSelect}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
}); 