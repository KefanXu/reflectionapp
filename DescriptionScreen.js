import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Button from './components/Button';
import ScreenHeader from './components/ScreenHeader';
import colors from './constants/colors';

export default function DescriptionScreen({ onSave, onBack, onClose, initialDescription = '' }) {
  const [description, setDescription] = useState(initialDescription);
  const [isInputFocused, setIsInputFocused] = useState(false);

  const handleSave = () => {
    Keyboard.dismiss();
    onSave({ description: description.trim() });
  };

  const handleClose = () => {
    if (description.trim()) {
      Alert.alert(
        'Discard Description',
        'Are you sure you want to discard your description?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: onClose },
        ]
      );
    } else {
      onClose();
    }
  };

  const handleDismissKeyboard = () => {
    Keyboard.dismiss();
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <ScreenHeader onBack={onBack} onClose={handleClose} />

      {/* Main Content */}
      <TouchableWithoutFeedback onPress={handleDismissKeyboard}>
        <KeyboardAvoidingView 
          style={styles.content}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Text style={styles.question}>
            Add a description helps you journal your mood?
          </Text>
          
          {/* Text Input Area */}
          <View style={styles.inputContainer}>
            <View style={styles.inputToolbar}>
              <View style={styles.toolbarSpacer} />
              {isInputFocused ? (
                <TouchableOpacity
                  onPress={handleDismissKeyboard}
                  style={styles.dismissKeyboardButton}
                  activeOpacity={0.8}
                >
                  <Ionicons name="checkmark" size={16} color={colors.primaryDark} />
                  <Text style={styles.dismissKeyboardText}>Done</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <TextInput
              style={styles.textInput}
              placeholder="Write a note"
              placeholderTextColor={colors.textLight}
              value={description}
              onChangeText={setDescription}
              onFocus={() => setIsInputFocused(true)}
              onBlur={() => setIsInputFocused(false)}
              multiline={true}
              textAlignVertical="top"
              autoFocus={true}
              maxLength={1000}
              returnKeyType="default"
            />
          </View>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>

      {/* Save Button */}
      <View style={styles.footer}>
        <Button variant="primary" title="Save" onPress={handleSave} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundMoodJournal,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 40,
  },
  question: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 32,
    textAlign: 'center',
  },
  inputContainer: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    shadowColor: colors.black,
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.1,
    shadowRadius: 0,
    elevation: 5,
  },
  inputToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  toolbarSpacer: {
    flex: 1,
  },
  dismissKeyboardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  dismissKeyboardText: {
    marginLeft: 6,
    fontSize: 13,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: colors.textPrimary,
    lineHeight: 24,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
}); 