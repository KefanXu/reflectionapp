# Journal View Integration Guide

This guide shows how to integrate the new journal viewing functionality.

## Overview

Three components work together:
1. **ReflectionCalendar** - Shows calendar with journal entries (updated)
2. **JournalViewScreen** - New read-only view for journal details
3. Parent component - Manages navigation between them

## Integration Steps

### 1. Import the new screen

```javascript
import JournalViewScreen from './JournalViewScreen';
```

### 2. Add state for view mode

```javascript
const [viewMode, setViewMode] = useState(null); // null | 'view' | 'edit' | 'create'
const [selectedJournal, setSelectedJournal] = useState(null);
```

### 3. Add the onViewJournal handler to ReflectionCalendar

```javascript
<ReflectionCalendar
  journalRecords={journalRecords}
  allJournalRecords={allJournalRecords}
  scaleReviews={scaleReviews}
  onMonthChange={handleMonthChange}
  onJournalAction={handleJournalAction}
  onViewJournal={(entry) => {
    // User clicked on a journal entry tile to view it
    setSelectedJournal(entry);
    setViewMode('view');
  }}
  onScaleReviewAction={handleScaleReviewAction}
  readOnly={false}
/>
```

### 4. Render the view screen conditionally

```javascript
// Show journal view screen
if (viewMode === 'view' && selectedJournal) {
  return (
    <JournalViewScreen
      journalId={selectedJournal._id}
      initialData={selectedJournal}
      onBack={() => {
        setViewMode(null);
        setSelectedJournal(null);
      }}
      onClose={() => {
        setViewMode(null);
        setSelectedJournal(null);
      }}
    />
  );
}
```

## Full Example

```javascript
import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import ReflectionCalendar from './components/ReflectionCalendar';
import JournalViewScreen from './JournalViewScreen';
import MoodJournalScreen from './MoodJournalScreen';
import MoodDetailsScreen from './MoodDetailsScreen';

export default function HomeScreen() {
  const [viewMode, setViewMode] = useState(null); // null | 'view' | 'edit' | 'create'
  const [selectedJournal, setSelectedJournal] = useState(null);
  const [journalRecords, setJournalRecords] = useState([]);
  const [allJournalRecords, setAllJournalRecords] = useState([]);
  const [scaleReviews, setScaleReviews] = useState([]);

  // ... fetch data logic ...

  const handleViewJournal = (entry) => {
    setSelectedJournal(entry);
    setViewMode('view');
  };

  const handleJournalAction = (date, isEdit, entry) => {
    if (isEdit) {
      setSelectedJournal(entry);
      setViewMode('edit');
    } else {
      setViewMode('create');
    }
  };

  const handleCloseView = () => {
    setViewMode(null);
    setSelectedJournal(null);
  };

  // Show journal view screen (read-only)
  if (viewMode === 'view' && selectedJournal) {
    return (
      <JournalViewScreen
        journalId={selectedJournal._id}
        initialData={selectedJournal}
        onBack={handleCloseView}
        onClose={handleCloseView}
      />
    );
  }

  // Show edit/create screens
  if (viewMode === 'edit' || viewMode === 'create') {
    // ... existing edit/create logic ...
  }

  // Default: show calendar
  return (
    <View style={{ flex: 1 }}>
      <ReflectionCalendar
        journalRecords={journalRecords}
        allJournalRecords={allJournalRecords}
        scaleReviews={scaleReviews}
        onViewJournal={handleViewJournal}
        onJournalAction={handleJournalAction}
        // ... other props ...
      />
    </View>
  );
}
```

## Features of JournalViewScreen

The view screen displays:
- ✅ Date and time of journal entry
- ✅ Mood value with visual scale indicator
- ✅ Scale information (min, max, label)
- ✅ Description (if present)
- ✅ Tags (if present)
- ✅ Media attachments (images, videos)
- ✅ Drawings (if present)
- ✅ Loading state while fetching
- ✅ Error handling
- ✅ Matches existing design system
- ✅ Uses LocalMediaViewer for media display
- ✅ Responsive grid layout for multiple media items

## Props

### JournalViewScreen Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `journalId` | string | Yes* | MongoDB ObjectId of the journal entry |
| `initialData` | object | Yes* | Journal data object (if already available) |
| `onBack` | function | Yes | Called when back button is pressed |
| `onClose` | function | Yes | Called when close button is pressed |

*Either `journalId` or `initialData` must be provided. If `initialData` is provided, the screen won't fetch from API.

### ReflectionCalendar New Prop

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `onViewJournal` | function | No | Called when user clicks a journal entry tile: `(entry) => void` |

## Notes

- The view screen is completely read-only
- It automatically handles loading states when fetching by ID
- Uses the same design tokens and colors as the rest of the app
- Media is displayed using the existing `LocalMediaViewer` component
- The scale visualizer shows the reported value on the scale
