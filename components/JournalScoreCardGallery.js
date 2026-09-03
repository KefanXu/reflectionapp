import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import JournalScoreCard from './JournalScoreCard';
import colors from '../constants/colors';

const getRecordDateValue = (record) => record?.journalDate || record?.created || record?.createdAt || null;

const getDateTimestamp = (dateValue) => {
  const timestamp = new Date(dateValue).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
};

const formatCardDate = (dateValue) => {
  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return 'Journal entry';
  }

  const isCurrentYear = date.getFullYear() === new Date().getFullYear();

  return date.toLocaleDateString(
    'en-US',
    isCurrentYear
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' }
  );
};

export default function JournalScoreCardGallery({ data, onCardPress, footerText = null }) {
  const sortedRecords = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) {
      return [];
    }

    return [...data].sort(
      (a, b) => getDateTimestamp(getRecordDateValue(b)) - getDateTimestamp(getRecordDateValue(a))
    );
  }, [data]);

  return (
    <View style={styles.container}>
      <View style={styles.visualizationWrapper}>
        <View style={styles.header}>
          <Text style={styles.title}>Annotations</Text>
          <Text style={styles.subtitle}>
            Every journal score with its notes, tags, and attachments in the new score-card view
          </Text>
        </View>

        {sortedRecords.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateTitle}>No journal entries yet</Text>
            <Text style={styles.emptyStateText}>
              Start journaling to build this score and annotation gallery.
            </Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {sortedRecords.map((record, index) => (
              <JournalScoreCard
                key={record?._id || `${getRecordDateValue(record) || 'entry'}-${index}`}
                record={record}
                dateLabel={formatCardDate(getRecordDateValue(record))}
                annotationNumberOfLines={4}
                onPress={onCardPress ? () => onCardPress(record) : undefined}
                footerText={footerText}
                style={[styles.card, index === 0 ? styles.firstCard : null]}
              />
            ))}
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  visualizationWrapper: {
    backgroundColor: colors.gray100,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.gray200,
  },
  header: {
    marginBottom: 12,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 12,
    color: colors.textTertiary,
  },
  scrollContent: {
    paddingRight: 4,
  },
  card: {
    width: 272,
    marginLeft: 12,
  },
  firstCard: {
    marginLeft: 0,
  },
  emptyState: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.gray200,
    backgroundColor: colors.white,
  },
  emptyStateTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  emptyStateText: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textTertiary,
  },
});
