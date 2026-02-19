import React, { useState, useEffect } from 'react';
import { View, Image, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SvgUri } from 'react-native-svg';
import { checkFileExists } from '../utils/mediaStorage';
import colors from '../constants/colors';

/**
 * Renders a locally stored media item referenced by a file URI.
 * Supports IMAGE, VIDEO, and DRAWING media types.
 *
 * If the file cannot be found at the local path, an error placeholder is shown
 * instead of crashing or showing a blank space.
 *
 * @param {object} props
 * @param {string}  props.mediaLink  - Local file URI (file:// scheme)
 * @param {string}  props.mediaType  - 'IMAGE' | 'VIDEO' | 'DRAWING' | 'AUDIO'
 * @param {object}  [props.style]    - Additional style for the outer container
 * @param {object}  [props.imageStyle] - Additional style applied to the <Image>
 */
export default function LocalMediaViewer({ mediaLink, mediaType, style, imageStyle, compact = false, resizeMode = 'cover' }) {
  const [status, setStatus] = useState('loading'); // 'loading' | 'ok' | 'error'

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');

    if (!mediaLink) {
      setStatus('error');
      return;
    }

    checkFileExists(mediaLink).then((exists) => {
      if (!cancelled) {
        setStatus(exists ? 'ok' : 'error');
      }
    });

    return () => { cancelled = true; };
  }, [mediaLink]);

  if (status === 'loading') {
    return (
      <View style={[styles.container, style, styles.center]}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  if (status === 'error') {
    if (compact) {
      return (
        <View style={[styles.container, style, styles.center, styles.errorContainerCompact]}>
          <Ionicons name="alert-circle-outline" size={18} color={colors.error} />
        </View>
      );
    }
    return (
      <View style={[styles.container, style, styles.errorContainer]}>
        <Ionicons name="alert-circle-outline" size={28} color={colors.error} />
        <Text style={styles.errorText}>Media unavailable</Text>
        <Text style={styles.errorSubtext}>The file could not be found on this device</Text>
      </View>
    );
  }

  // VIDEO type – show a play-button overlay on a thumbnail
  if (mediaType === 'VIDEO') {
    return (
      <View style={[styles.container, style]}>
        <Image
          source={{ uri: mediaLink }}
          style={[styles.image, imageStyle]}
          resizeMode={resizeMode}
          onError={() => setStatus('error')}
        />
        <View style={styles.playOverlay}>
          <Ionicons name="play-circle" size={48} color="rgba(255,255,255,0.9)" />
        </View>
      </View>
    );
  }

  // AUDIO type – simple waveform placeholder
  if (mediaType === 'AUDIO') {
    return (
      <View style={[styles.container, style, styles.audioContainer]}>
        <Ionicons name="musical-notes-outline" size={32} color={colors.primary} />
        <Text style={styles.audioText}>Audio attached</Text>
      </View>
    );
  }

  // DRAWING type – SVG file rendered via SvgUri
  if (mediaType === 'DRAWING') {
    return (
      <View style={[styles.container, style]}>
        <SvgUri
          uri={mediaLink}
          width="100%"
          height="100%"
          onError={() => setStatus('error')}
        />
        <View style={styles.drawingBadge}>
          <Ionicons name="brush" size={12} color={colors.white} />
          <Text style={styles.drawingBadgeText}>Drawing</Text>
        </View>
      </View>
    );
  }

  // IMAGE type
  return (
    <View style={[styles.container, style]}>
      <Image
        source={{ uri: mediaLink }}
        style={[styles.image, imageStyle]}
        resizeMode={resizeMode}
        onError={() => setStatus('error')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderRadius: 8,
    backgroundColor: colors.gray100 ?? '#F3F4F6',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 80,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  errorContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 80,
    padding: 12,
  },
  errorContainerCompact: {
    minHeight: 0,
    padding: 0,
  },
  errorText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.error ?? '#EF4444',
    marginTop: 6,
  },
  errorSubtext: {
    fontSize: 12,
    color: colors.textTertiary ?? '#6B7280',
    marginTop: 2,
    textAlign: 'center',
  },
  playOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  audioContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 60,
    gap: 8,
  },
  audioText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '500',
  },
  drawingBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    gap: 3,
  },
  drawingBadgeText: {
    fontSize: 10,
    color: colors.white ?? '#FFFFFF',
    fontWeight: '600',
  },
});
