import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import LocalMediaViewer from './LocalMediaViewer';
import ScaleVisualizer from './ScaleVisualizer';
import colors from '../constants/colors';

const formatScore = (value) => {
  if (typeof value !== 'number') {
    const numericValue = Number(value);
    if (Number.isFinite(numericValue)) {
      return Number.isInteger(numericValue)
        ? String(numericValue)
        : Number(numericValue.toFixed(1)).toString();
    }

    return String(value ?? '--');
  }

  if (Number.isInteger(value)) {
    return String(value);
  }

  return Number(value.toFixed(1)).toString();
};

export const getDescriptionText = (record) => {
  if (typeof record?.description !== 'string') {
    return '';
  }

  return record.description.trim();
};

export const getTags = (record) => (
  Array.isArray(record?.tags)
    ? record.tags
      .filter((tag) => typeof tag === 'string' && tag.trim())
      .map((tag) => tag.trim())
    : []
);

export const getMediaLinks = (record) => (
  Array.isArray(record?.mediaLinks)
    ? record.mediaLinks.filter((media) => media?.mediaLink && media?.mediaType)
    : []
);

export const getAttachmentMedia = (record) => getMediaLinks(record).filter((media) => media.mediaType !== 'DRAWING');
export const getSketchMedia = (record) => getMediaLinks(record).filter((media) => media.mediaType === 'DRAWING');

export const hasAnnotationContent = (record) => (
  !!getDescriptionText(record) ||
  getTags(record).length > 0 ||
  getAttachmentMedia(record).length > 0 ||
  getSketchMedia(record).length > 0
);

const MEDIA_TYPE_CONFIG = {
  IMAGE: { label: 'Image' },
  VIDEO: { label: 'Video' },
  AUDIO: { label: 'Audio' },
  DRAWING: { label: 'Drawing' },
};

const getMediaTypeLabel = (mediaType) => (
  MEDIA_TYPE_CONFIG[mediaType]?.label || 'Media'
);

const getScaleForRecord = (record, fallbackScale = null) => {
  if (record?.reportingScaleId && typeof record.reportingScaleId === 'object') {
    return record.reportingScaleId;
  }

  if (fallbackScale && typeof fallbackScale === 'object') {
    return fallbackScale;
  }

  return null;
};

export default function JournalScoreCard({
  record,
  dateLabel,
  fallbackScale = null,
  onPress,
  footerText = null,
  style,
  annotationNumberOfLines = 4,
}) {
  const descriptionText = getDescriptionText(record);
  const tags = getTags(record);
  const visibleTags = tags.slice(0, 3);
  const remainingTagCount = Math.max(tags.length - visibleTags.length, 0);
  const mediaItems = getAttachmentMedia(record).map((media, index) => ({
    key: `${record?._id || dateLabel || 'entry'}-media-${media?._id || index}`,
    mediaLink: media.mediaLink,
    mediaType: media.mediaType,
    label: getMediaTypeLabel(media.mediaType),
  }));
  const sketchItems = getSketchMedia(record).map((media, index) => ({
    key: `${record?._id || dateLabel || 'entry'}-sketch-${media?._id || index}`,
    mediaLink: media.mediaLink,
    mediaType: media.mediaType,
    label: getMediaTypeLabel(media.mediaType),
  }));
  const previewItems = [...mediaItems, ...sketchItems];
  const scale = getScaleForRecord(record, fallbackScale);

  const Wrapper = onPress ? TouchableOpacity : View;

  return (
    <Wrapper
      style={[styles.card, style]}
      {...(onPress ? { onPress, activeOpacity: 0.88 } : {})}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.dateText}>{dateLabel}</Text>
        <View style={styles.scoreBadge}>
          <Text style={styles.scoreBadgeText}>Score {formatScore(record?.reportedValue)}</Text>
        </View>
      </View>

      {scale ? (
        <View style={styles.scaleSection}>
          <ScaleVisualizer
            min={scale.min ?? 1}
            max={scale.max}
            steps={scale.interval}
            trackColor={colors.indigo100}
            dotColor={colors.indigo500}
            compact
            value={record?.reportedValue}
          />
        </View>
      ) : null}

      <View style={styles.annotationSection}>
        <Text style={styles.annotationLabel}>Annotation</Text>

        {descriptionText ? (
          <Text
            style={styles.annotationText}
            numberOfLines={annotationNumberOfLines}
            ellipsizeMode="tail"
          >
            {descriptionText}
          </Text>
        ) : null}

        {visibleTags.length > 0 ? (
          <View style={styles.tagsContainer}>
            {visibleTags.map((tag, tagIndex) => (
              <View key={`${record?._id || dateLabel || 'entry'}-tag-${tagIndex}`} style={styles.tagChip}>
                <Text style={styles.tagText} numberOfLines={1}>{tag}</Text>
              </View>
            ))}
            {remainingTagCount > 0 ? (
              <View style={styles.tagChip}>
                <Text style={styles.tagText}>+{remainingTagCount}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {previewItems.length > 0 ? (
          <View style={styles.annotationMediaSection}>
            <Text style={styles.annotationSubLabel}>Media</Text>
            <View style={styles.mediaGrid}>
              {previewItems.map((mediaItem) => (
                <View key={mediaItem.key} style={styles.mediaTile}>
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

        {!hasAnnotationContent(record) ? (
          <Text style={[styles.annotationText, styles.placeholderText]}>
            No annotation added for this score.
          </Text>
        ) : null}
      </View>

      {footerText ? (
        <View style={styles.cardFooter}>
          <Text style={styles.cardFooterText}>{footerText}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
        </View>
      ) : null}
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.gray200,
    padding: 16,
    shadowColor: colors.black,
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    flex: 1,
    marginRight: 12,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textTertiary,
  },
  scoreBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.primaryLight,
  },
  scoreBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  scaleSection: {
    marginTop: 14,
  },
  annotationSection: {
    marginTop: 14,
  },
  annotationLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  annotationText: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  placeholderText: {
    color: colors.textTertiary,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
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
  annotationMediaSection: {
    marginTop: 12,
  },
  annotationSubLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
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
  cardFooter: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardFooterText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
