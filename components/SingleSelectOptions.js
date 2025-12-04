import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function SingleSelectOptions({
  options,
  selectedValue,
  onSelect,
  containerStyle,
  optionStyle,
  selectedOptionStyle,
  textStyle,
  selectedTextStyle,
  checkmarkColor = '#1E40AF',
  checkmarkSize = 20,
}) {
  const renderOption = (option) => {
    const isSelected = selectedValue === option.value;
    
    return (
      <TouchableOpacity
        key={option.value}
        style={[
          styles.option,
          optionStyle,
          isSelected && styles.selectedOption,
          isSelected && selectedOptionStyle,
        ]}
        onPress={() => onSelect(option.value)}
      >
        {isSelected && (
          <Ionicons 
            name="checkmark" 
            size={checkmarkSize} 
            color={checkmarkColor} 
            style={styles.checkmark}
          />
        )}
        <Text style={[
          styles.optionText,
          textStyle,
          isSelected && styles.selectedOptionText,
          isSelected && selectedTextStyle,
        ]}>
          {option.label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, containerStyle]}>
      {options.map(renderOption)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    backgroundColor: 'white',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1E40AF',
    minHeight: 56,
  },
  selectedOption: {
    backgroundColor: '#DBEAFE',
    borderColor: '#1E40AF',
  },
  checkmark: {
    marginRight: 12,
  },
  optionText: {
    fontSize: 16,
    color: '#1E40AF',
    fontWeight: '500',
  },
  selectedOptionText: {
    fontWeight: '600',
  },
}); 