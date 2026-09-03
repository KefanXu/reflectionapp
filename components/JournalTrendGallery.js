import React, { useMemo } from 'react';
import { StyleSheet, View, ScrollView, Text } from 'react-native';
import colors from '../constants/colors';
import LocalMediaViewer from './LocalMediaViewer';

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

  return date.toLocaleDateString('en-US', isCurrentYear
    ? { month: 'short', day: 'numeric' }
    : { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatScore = (value) => {
  if (typeof value !== 'number') {
    return String(value ?? '--');
  }

  if (Number.isInteger(value)) {
    return String(value);
  }

  return Number(value.toFixed(1)).toString();
};

const getScaleRangeLabel = (scale) => {
  if (!scale || typeof scale !== 'object') {
    return null;
  }

  if (typeof scale.min !== 'number' || typeof scale.max !== 'number') {
    return null;
  }

  return `Scale ${scale.min} - ${scale.max}`;
};

const getMediaTypeLabel = (mediaType) => {
  switch (mediaType) {
    case 'DRAWING':
      return 'Drawing';
    case 'VIDEO':
      return 'Video';
    case 'AUDIO':
      return 'Audio';
    case 'IMAGE':
      return 'Image';
    default:
      return 'Media';
  }
};

const JournalTrendGallery = ({ data }) => {
  const galleryEntries = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) {
      return [];
    }

    return data
      .map((record, index) => {
        const description = typeof record?.description === 'string'
          ? record.description.trim()
          : '';
        const tags = Array.isArray(record?.tags)
          ? record.tags
            .filter((tag) => typeof tag === 'string' && tag.trim())
            .map((tag) => tag.trim())
          : [];
        const allMediaItems = Array.isArray(record?.mediaLinks)
          ? record.mediaLinks
            .filter((media) => media?.mediaLink && media?.mediaType)
            .map((media, mediaIndex) => ({
              id: `${record?._id || index}-media-${mediaIndex}`,
              mediaLink: media.mediaLink,
              mediaType: media.mediaType,
              label: getMediaTypeLabel(media.mediaType),
            }))
          : [];
        const mediaItems = allMediaItems.filter((media) => media.mediaType !== 'DRAWING');
        const sketchItems = allMediaItems.filter((media) => media.mediaType === 'DRAWING');

        return {
          id: record?._id || `${getRecordDateValue(record) || 'entry'}-${index}`,
          dateValue: getRecordDateValue(record),
          description,
          tags,
          mediaItems,
          sketchItems,
          reportedValue: formatScore(record.reportedValue),
          scaleRange: getScaleRangeLabel(record.reportingScaleId),
        };
      })
      .sort((a, b) => getDateTimestamp(b.dateValue) - getDateTimestamp(a.dateValue));
  }, [data]);

  return (
    <View style={styles.container}>
      <View style={styles.visualizationWrapper}>
        <View style={styles.header}>
          <Text style={styles.title}>Annotations</Text>
          <Text style={styles.subtitle}>Every journal score with its description, tags, media, and sketch annotations</Text>
        </View>

        {galleryEntries.length === 0 ? (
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
            {galleryEntries.map((entry, index) => (
              <View
                key={entry.id}
                style={[styles.card, index === 0 ? styles.firstCard : null]}
              >
                <View style={styles.cardHeader}>
                  <Text style={styles.dateLabel}>{formatCardDate(entry.dateValue)}</Text>

                  <View style={styles.scoreBadge}>
                    <Text style={styles.scoreBadgeText}>Score {entry.reportedValue}</Text>
                  </View>
                </View>

                {entry.scaleRange ? (
                  <Text style={styles.scaleRangeText}>{entry.scaleRange}</Text>
                ) : null}

                {entry.description ? (
                  <View style={styles.annotationSection}>
                    <Text style={styles.annotationLabel}>Description</Text>
                    <Text
                      style={styles.annotationText}
                      numberOfLines={entry.mediaItems.length > 0 || entry.sketchItems.length > 0 || entry.tags.length > 0 ? 2 : 4}
                      ellipsizeMode="tail"
                    >
                      {entry.description}
                    </Text>
                  </View>
                ) : null}

                {entry.tags.length > 0 ? (
                  <View style={styles.annotationSection}>
                    <Text style={styles.annotationLabel}>Tags</Text>
                    <View style={styles.tagsContainer}>
                      {entry.tags.map((tag, tagIndex) => (
                        <View key={`${entry.id}-tag-${tagIndex}`} style={styles.tagChip}>
                          <Text style={styles.tagText} numberOfLines={1}>{tag}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {entry.mediaItems.length > 0 ? (
                  <View style={styles.annotationSection}>
                    <Text style={styles.annotationLabel}>Media</Text>
                    <View style={styles.mediaGrid}>
                      {entry.mediaItems.map((mediaItem) => (
                        <View key={mediaItem.id} style={styles.mediaTile}>
                          <LocalMediaViewer
                            mediaLink={mediaItem.mediaLink}
                            mediaType={mediaItem.mediaType}
                            style={styles.mediaPreview}
                            imageStyle={styles.mediaPreviewImage}
                            compact
                          />
                          <Text style={styles.mediaTypeLabel} numberOfLines={1}>
                            {mediaItem.label}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {entry.sketchItems.length > 0 ? (
                  <View style={styles.annotationSection}>
                    <Text style={styles.annotationLabel}>Sketch</Text>
                    {entry.sketchItems.map((sketchItem) => (
                      <View key={sketchItem.id} style={styles.sketchContainer}>
                        <LocalMediaViewer
                          mediaLink={sketchItem.mediaLink}
                          mediaType={sketchItem.mediaType}
                          style={styles.sketchPreview}
                        />
                      </View>
                    ))}
                  </View>
                ) : null}

                {!entry.description && entry.tags.length === 0 && entry.mediaItems.length === 0 && entry.sketchItems.length === 0 ? (
                  <View style={styles.annotationSection}>
                    <Text style={styles.annotationLabel}>Annotation</Text>
                    <Text style={styles.placeholderText}>No annotation added for this score.</Text>
                  </View>
                ) : null}
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  visualizationWrapper: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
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
    width: 244,
    minHeight: 220,
    marginLeft: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.gray200,
    backgroundColor: colors.white,
  },
  firstCard: {
    marginLeft: 0,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  dateLabel: {
    flex: 1,
    marginRight: 8,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textTertiary,
  },
  scoreBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.primaryLight,
  },
  scoreBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  scaleRangeText: {
    marginTop: 8,
    fontSize: 12,
    color: colors.textTertiary,
  },
  annotationSection: {
    marginTop: 12,
  },
  annotationLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  annotationText: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },
  tagChip: {
    marginRight: 8,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.gray100,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  placeholderText: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textTertiary,
  },
  mediaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },
  mediaTile: {
    width: 100,
    marginRight: 8,
    marginBottom: 10,
  },
  mediaPreview: {
    height: 72,
    borderRadius: 10,
    backgroundColor: colors.gray100,
  },
  mediaPreviewImage: {
    width: '100%',
    height: '100%',
  },
  mediaTypeLabel: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: '600',
    color: colors.textTertiary,
  },
  sketchContainer: {
    marginTop: 8,
    width: '100%',
    aspectRatio: 1,
  },
  sketchPreview: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    backgroundColor: colors.white,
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

export default JournalTrendGallery;
