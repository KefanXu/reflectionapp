import React, { useState, useEffect, useMemo } from 'react';
import { View, Image, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { SvgXml } from 'react-native-svg';
import { checkFileExists } from '../utils/mediaStorage';
import colors from '../constants/colors';

const getSvgDimension = (svgTag, dimension) => {
  const match = svgTag.match(new RegExp(`${dimension}="([0-9.]+)(?:px)?"`, 'i'));
  return match ? Number(match[1]) : null;
};

const normalizeDrawingSvg = (svgXml) => {
  if (typeof svgXml !== 'string' || !svgXml.trim()) {
    return null;
  }

  const svgTagMatch = svgXml.match(/<svg\b[^>]*>/i);
  if (!svgTagMatch) {
    return svgXml;
  }

  const svgTag = svgTagMatch[0];
  let updatedSvgTag = svgTag;

  if (!/viewBox=/i.test(updatedSvgTag)) {
    const width = getSvgDimension(updatedSvgTag, 'width');
    const height = getSvgDimension(updatedSvgTag, 'height');

    if (width && height) {
      updatedSvgTag = updatedSvgTag.replace(
        '<svg',
        `<svg viewBox="0 0 ${width} ${height}"`
      );
    }
  }

  if (!/preserveAspectRatio=/i.test(updatedSvgTag)) {
    updatedSvgTag = updatedSvgTag.replace(
      '<svg',
      '<svg preserveAspectRatio="xMidYMid meet"'
    );
  }

  return svgXml.replace(svgTag, updatedSvgTag);
};

const formatAudioDuration = (milliseconds = 0) => {
  const safeMilliseconds = Number.isFinite(milliseconds) ? milliseconds : 0;
  const totalSeconds = Math.max(0, Math.round(safeMilliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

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
  const [drawingSvgXml, setDrawingSvgXml] = useState(null);
  const isAudio = mediaType === 'AUDIO';
  const audioPlayer = useAudioPlayer(isAudio ? mediaLink : null, { updateInterval: compact ? 1000 : 500 });
  const audioStatus = useAudioPlayerStatus(audioPlayer);

  const audioProgress = useMemo(() => {
    if (!audioStatus.duration || audioStatus.duration <= 0) {
      return 0;
    }

    const safeCurrentTime = Number.isFinite(audioStatus.currentTime) ? audioStatus.currentTime : 0;

    return Math.min(Math.max(safeCurrentTime / audioStatus.duration, 0), 1);
  }, [audioStatus.currentTime, audioStatus.duration]);

  const handleAudioPress = () => {
    if (!isAudio) {
      return;
    }

    if (audioStatus.playing) {
      audioPlayer.pause();
      return;
    }

    if (audioStatus.duration && audioStatus.currentTime >= audioStatus.duration - 0.25) {
      audioPlayer.seekTo(0);
    }

    audioPlayer.play();
  };

  useEffect(() => {
    let cancelled = false;
    const loadMedia = async () => {
      setStatus('loading');
      setDrawingSvgXml(null);

      if (!mediaLink) {
        setStatus('error');
        return;
      }

      try {
        const exists = await checkFileExists(mediaLink);
        if (cancelled) return;

        if (!exists) {
          setStatus('error');
          return;
        }

        if (mediaType === 'DRAWING') {
          const svgXml = await FileSystem.readAsStringAsync(mediaLink, {
            encoding: FileSystem.EncodingType.UTF8,
          });
          if (cancelled) return;

          const normalizedSvgXml = normalizeDrawingSvg(svgXml);
          if (!normalizedSvgXml) {
            setStatus('error');
            return;
          }

          setDrawingSvgXml(normalizedSvgXml);
        }

        setStatus('ok');
      } catch {
        if (!cancelled) {
          setStatus('error');
        }
      }
    };

    loadMedia();

    return () => { cancelled = true; };
  }, [mediaLink, mediaType]);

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
    if (compact) {
      return (
        <View style={[styles.container, style, styles.audioCompactContainer]}>
          <Ionicons
            name={audioStatus.playing ? 'pause-circle' : 'musical-notes-outline'}
            size={20}
            color={colors.primary}
          />
        </View>
      );
    }

    return (
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={handleAudioPress}
        style={[styles.container, style, styles.audioContainer]}
      >
        <View style={styles.audioHeader}>
          <View style={styles.audioIconCircle}>
            <Ionicons
              name={audioStatus.playing ? 'pause' : 'play'}
              size={20}
              color={colors.primaryDark}
            />
          </View>
          <View style={styles.audioMeta}>
            <Text style={styles.audioTitle}>Voice note</Text>
            <Text style={styles.audioText}>
              {formatAudioDuration(audioStatus.currentTime * 1000)} / {formatAudioDuration(audioStatus.duration * 1000)}
            </Text>
          </View>
        </View>
        <View style={styles.audioProgressTrack}>
          <View style={[styles.audioProgressFill, { width: `${audioProgress * 100}%` }]} />
        </View>
      </TouchableOpacity>
    );
  }

  // DRAWING type – SVG file rendered via SvgUri
  if (mediaType === 'DRAWING') {
    return (
      <View style={[styles.container, style]}>
        <SvgXml
          xml={drawingSvgXml}
          width="100%"
          height="100%"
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
    justifyContent: 'center',
    minHeight: 96,
    paddingHorizontal: 14,
    paddingVertical: 16,
  },
  audioCompactContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 0,
  },
  audioHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  audioIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  audioMeta: {
    flex: 1,
  },
  audioTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  audioText: {
    fontSize: 13,
    color: colors.textTertiary,
    fontWeight: '500',
    marginTop: 2,
  },
  audioProgressTrack: {
    width: '100%',
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.gray200,
    marginTop: 14,
    overflow: 'hidden',
  },
  audioProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.primary,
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
