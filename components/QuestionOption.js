import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

function CheckIcon() {
  return (
    <Svg width="22" height="22" viewBox="0 0 22 22" fill="none">
      <Path
        d="M18.3333 5.5L8.24996 15.5833L3.66663 11"
        stroke="#6366F1"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function QuestionOption({ text, selected, onPress }) {
  return (
    <TouchableOpacity
      style={[
        styles.option,
        selected && styles.selectedOption,
      ]}
      onPress={onPress}
    >
      {selected && (
        <View style={styles.checkIcon}>
          <CheckIcon />
        </View>
      )}
      <Text style={[
        styles.optionText,
        selected && styles.selectedOptionText,
      ]}>
        {text}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  option: {
    backgroundColor: 'white',
    borderRadius: 8,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedOption: {
    borderColor: '#6366F1',
    backgroundColor: '#EEF2FF',
  },
  checkIcon: {
    marginRight: 8,
  },
  optionText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#6366F1',
    textAlign: 'center',
  },
  selectedOptionText: {
    fontWeight: '600',
  },
});
