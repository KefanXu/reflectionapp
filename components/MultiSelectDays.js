import React from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';
import SelectableOption from './SelectableOption';

const DAYS = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

export default function MultiSelectDays({
  selectedDays = [],
  onSelect,
  containerStyle,
}) {
  const toggleDay = (dayValue) => {
    if (selectedDays.includes(dayValue)) {
      // Remove day
      onSelect(selectedDays.filter(d => d !== dayValue));
    } else {
      // Add day
      onSelect([...selectedDays, dayValue].sort());
    }
  };

  return (
    <View style={[styles.container, containerStyle]}>
      {DAYS.map(day => (
        <SelectableOption
          key={day.value}
          label={day.label}
          value={day.value}
          isSelected={selectedDays.includes(day.value)}
          onSelect={toggleDay}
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
