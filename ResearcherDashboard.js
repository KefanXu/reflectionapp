import React, { useState, useCallback } from 'react';
import { StyleSheet } from 'react-native';
import ParticipantListScreen from './ParticipantListScreen';
import ParticipantDetailsScreen from './ParticipantDetailsScreen';
import ParticipantJournalsScreen from './ParticipantJournalsScreen';
import ParticipantScalesScreen from './ParticipantScalesScreen';

export default function ResearcherDashboard() {
  const [currentScreen, setCurrentScreen] = useState('list'); // list, details, journals, scales
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [excludedUserIds, setExcludedUserIds] = useState([]);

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

  const handleExcludeUsers = useCallback((userIds) => {
    const ids = (Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean);
    if (ids.length === 0) return;

    setExcludedUserIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(String(id)));
      return [...next];
    });
  }, []);

  const handleIncludeUsers = useCallback((userIds) => {
    const ids = new Set(
      (Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean).map(String)
    );
    if (ids.size === 0) return;

    setExcludedUserIds((prev) => prev.filter((id) => !ids.has(String(id))));
  }, []);

  const handleClearExclusions = useCallback(() => {
    setExcludedUserIds([]);
  }, []);

  // Render current screen
  if (currentScreen === 'list') {
    return (
      <ParticipantListScreen
        onSelectParticipant={handleSelectParticipant}
        excludedUserIds={excludedUserIds}
        onExcludeUsers={handleExcludeUsers}
        onIncludeUsers={handleIncludeUsers}
        onClearExclusions={handleClearExclusions}
      />
    );
  }

  if (currentScreen === 'details' && selectedUserId) {
    return (
      <ParticipantDetailsScreen
        userId={selectedUserId}
        onBack={handleBackToList}
        onViewJournals={handleViewJournals}
        onViewScales={handleViewScales}
        isExcluded={excludedUserIds.includes(String(selectedUserId))}
        onExclude={() => handleExcludeUsers(selectedUserId)}
        onInclude={() => handleIncludeUsers(selectedUserId)}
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

  // Default to list if something goes wrong
  return (
    <ParticipantListScreen
      onSelectParticipant={handleSelectParticipant}
      excludedUserIds={excludedUserIds}
      onExcludeUsers={handleExcludeUsers}
      onIncludeUsers={handleIncludeUsers}
      onClearExclusions={handleClearExclusions}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
