import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  Modal,
  TextInput,
  ScrollView,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Button from './components/Button';
import ScreenHeader from './components/ScreenHeader';
import colors from './constants/colors';

export default function TagSelectionScreen({ onSave, onBack, onClose, initialTags = [] }) {
  const [selectedTags, setSelectedTags] = useState(initialTags);
  const [showCustomTagModal, setShowCustomTagModal] = useState(false);
  const [customTagText, setCustomTagText] = useState('');

  const predefinedTags = [
    'Work', 'Family', 'Friends', 'Health', 'Hobbies', 
    'Activities', 'Travel', 'Tasks', 'Relationships', 
    'World events', 'Finance'
  ];

  const handleTagToggle = (tag) => {
    setSelectedTags(prev => {
      if (prev.includes(tag)) {
        return prev.filter(t => t !== tag);
      } else {
        return [...prev, tag];
      }
    });
  };

  const handleAddCustomTag = () => {
    if (customTagText.trim()) {
      const newTag = customTagText.trim();
      if (!selectedTags.includes(newTag) && !predefinedTags.includes(newTag)) {
        setSelectedTags(prev => [...prev, newTag]);
        setCustomTagText('');
        setShowCustomTagModal(false);
      } else {
        Alert.alert('Tag Exists', 'This tag already exists.');
      }
    }
  };

  const handleSave = () => {
    onSave({ tags: selectedTags });
  };

  const handleClose = () => {
    if (selectedTags.length > 0) {
      Alert.alert(
        'Discard Tags',
        'Are you sure you want to discard the selected tags?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: onClose },
        ]
      );
    } else {
      onClose();
    }
  };

  const renderTag = (tag) => {
    const isSelected = selectedTags.includes(tag);
    return (
      <TouchableOpacity
        key={tag}
        style={[
          styles.tagButton,
          isSelected && styles.tagButtonSelected
        ]}
        onPress={() => handleTagToggle(tag)}
        activeOpacity={0.7}
      >
        <Text style={[
          styles.tagButtonText,
          isSelected && styles.tagButtonTextSelected
        ]}>
          {tag}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <ScreenHeader onBack={onBack} onClose={handleClose} />

      {/* Main Content */}
      <View style={styles.content}>
        <Text style={styles.title}>
          Select tags that best describes your mood
        </Text>
        
        {/* Tags Grid */}
        <ScrollView style={styles.tagsContainer} showsVerticalScrollIndicator={false}>
          <View style={styles.tagsGrid}>
            {predefinedTags.map(renderTag)}
            {selectedTags.filter(tag => !predefinedTags.includes(tag)).map(renderTag)}
          </View>
        </ScrollView>

        {/* Add Custom Tag Button */}
        <View style={styles.addCustomTagButtonContainer}>
          <Button
            variant="secondary"
            title="Add a custom tag"
            onPress={() => setShowCustomTagModal(true)}
            style={styles.addCustomTagButton}
            icon={<Ionicons name="add-circle" size={20} color={colors.primary} />}
          />
        </View>
      </View>

      {/* Save Button */}
      <View style={styles.footer}>
        <Button variant="primary" title="Save" onPress={handleSave} />
      </View>

      {/* Custom Tag Modal */}
      <Modal
        visible={showCustomTagModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCustomTagModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Custom Tag</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Enter tag name"
              value={customTagText}
              onChangeText={setCustomTagText}
              autoFocus={true}
              maxLength={20}
            />

            <View style={styles.modalButtons}>
              <Button
                variant="secondary"
                title="Cancel"
                onPress={() => {
                  setCustomTagText('');
                  setShowCustomTagModal(false);
                }}
                style={{ flex: 1 }}
              />

              <Button
                variant="primary"
                title="Add"
                onPress={handleAddCustomTag}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 32,
    textAlign: 'center',
  },
  tagsContainer: {
    flex: 1,
    marginBottom: 24,
  },
  tagsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tagButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: colors.white,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tagButtonSelected: {
    backgroundColor: colors.primaryDark,
    borderColor: colors.primaryDark,
  },
  tagButtonText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  tagButtonTextSelected: {
    color: colors.white,
    fontWeight: '600',
  },
  addCustomTagButtonContainer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  addCustomTagButton: {
    alignSelf: 'center',
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.modalOverlayDark,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 24,
    width: '80%',
    maxWidth: 300,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.primaryDark,
    marginBottom: 16,
    textAlign: 'center',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
}); 