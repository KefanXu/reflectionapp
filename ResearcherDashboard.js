import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import ParticipantListScreen from './ParticipantListScreen';
import ParticipantDetailsScreen from './ParticipantDetailsScreen';
import ParticipantJournalsScreen from './ParticipantJournalsScreen';
import ParticipantScalesScreen from './ParticipantScalesScreen';
import ParticipantScaleReviewsScreen from './ParticipantScaleReviewsScreen';

export default function ResearcherDashboard() {
  const [currentScreen, setCurrentScreen] = useState('list'); // list, details, journals, scales, scaleReviews
  const [selectedUserId, setSelectedUserId] = useState(null);

  const handleSelectParticipant = (userId) => {
    console.log('Selected participant:', userId);
    setSelectedUserId(userId);
    setCurrentScreen('details');
  };

  const handleBackToList = () => {
    setSelectedUserId(null);
    setCurrentScreen('list');
  };

  const handleBackToDetails = () => {
    setCurrentScreen('details');
  };

  const handleViewJournals = () => {
    setCurrentScreen('journals');
  };

  const handleViewScales = () => {
    setCurrentScreen('scales');
  };

  const handleViewScaleReviews = () => {
    setCurrentScreen('scaleReviews');
  };

  // Render current screen
  if (currentScreen === 'list') {
    return <ParticipantListScreen onSelectParticipant={handleSelectParticipant} />;
  }

  if (currentScreen === 'details' && selectedUserId) {
    return (
      <ParticipantDetailsScreen
        userId={selectedUserId}
        onBack={handleBackToList}
        onViewJournals={handleViewJournals}
        onViewScales={handleViewScales}
        onViewScaleReviews={handleViewScaleReviews}
      />
    );
  }

  if (currentScreen === 'journals' && selectedUserId) {
    return (
      <ParticipantJournalsScreen
        userId={selectedUserId}
        onBack={handleBackToDetails}
      />
    );
  }

  if (currentScreen === 'scales' && selectedUserId) {
    return (
      <ParticipantScalesScreen
        userId={selectedUserId}
        onBack={handleBackToDetails}
      />
    );
  }

  if (currentScreen === 'scaleReviews' && selectedUserId) {
    return (
      <ParticipantScaleReviewsScreen
        userId={selectedUserId}
        onBack={handleBackToDetails}
      />
    );
  }

  // Default to list if something goes wrong
  return <ParticipantListScreen onSelectParticipant={handleSelectParticipant} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
