import React, { useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  Alert,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import Button from './components/Button';
import ScreenHeader from './components/ScreenHeader';
import colors from './constants/colors';
import { saveRecordedAudio } from './utils/mediaStorage';

const formatDuration = (milliseconds = 0) => {
  const safeMilliseconds = Number.isFinite(milliseconds) ? milliseconds : 0;
  const totalSeconds = Math.max(0, Math.round(safeMilliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

export default function AudioRecordingScreen({ initialAudio = null, userId, onSave, onBack, onClose }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);
  const [storedAudio, setStoredAudio] = useState(
    initialAudio?.mediaLink ? { mediaLink: initialAudio.mediaLink, mediaType: initialAudio.mediaType || 'AUDIO' } : null
  );
  const [pendingRecordingUri, setPendingRecordingUri] = useState(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isPersisting, setIsPersisting] = useState(false);

  useEffect(() => {
    setStoredAudio(
      initialAudio?.mediaLink ? { mediaLink: initialAudio.mediaLink, mediaType: initialAudio.mediaType || 'AUDIO' } : null
    );
    setPendingRecordingUri(null);
  }, [initialAudio]);

  useEffect(() => (
    () => {
      setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    }
  ), []);

  const audioSource = pendingRecordingUri || storedAudio?.mediaLink || null;
  const player = useAudioPlayer(audioSource, { updateInterval: 500 });
  const playerStatus = useAudioPlayerStatus(player);

  const previewDurationMillis = useMemo(() => {
    if (recorderState.isRecording) {
      return recorderState.durationMillis || 0;
    }

    if (typeof playerStatus.duration === 'number') {
      return playerStatus.duration * 1000;
    }

    return 0;
  }, [playerStatus.duration, recorderState.durationMillis, recorderState.isRecording]);

  const audioProgress = useMemo(() => {
    if (!playerStatus.duration || playerStatus.duration <= 0) {
      return 0;
    }

    const safeCurrentTime = Number.isFinite(playerStatus.currentTime) ? playerStatus.currentTime : 0;

    return Math.min(Math.max(safeCurrentTime / playerStatus.duration, 0), 1);
  }, [playerStatus.currentTime, playerStatus.duration]);

  const stopActivePlayback = () => {
    if (playerStatus.playing) {
      player.pause();
    }
  };

  const resetAudioMode = async () => {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
    });
  };

  const handleStartRecording = async () => {
    try {
      setIsPreparing(true);
      stopActivePlayback();

      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Required', 'Please allow microphone access to record a voice note.');
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      setPendingRecordingUri(null);
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (error) {
      console.error('Error starting audio recording:', error);
      Alert.alert('Error', 'Unable to start recording. Please try again.');
      await resetAudioMode().catch(() => {});
    } finally {
      setIsPreparing(false);
    }
  };

  const handleStopRecording = async () => {
    try {
      await recorder.stop();
      await resetAudioMode();

      if (recorder.uri) {
        setPendingRecordingUri(recorder.uri);
      }
    } catch (error) {
      console.error('Error stopping audio recording:', error);
      Alert.alert('Error', 'Unable to stop recording. Please try again.');
    }
  };

  const handlePlayPause = () => {
    if (!audioSource) {
      return;
    }

    if (playerStatus.playing) {
      player.pause();
      return;
    }

    if (playerStatus.duration && playerStatus.currentTime >= playerStatus.duration - 0.25) {
      player.seekTo(0);
    }

    player.play();
  };

  const handleRemoveAudio = () => {
    stopActivePlayback();
    setPendingRecordingUri(null);
    setStoredAudio(null);
  };

  const discardAndExit = async (callback) => {
    try {
      stopActivePlayback();
      if (recorderState.isRecording) {
        await recorder.stop();
      }
      await resetAudioMode();
    } catch {
      // Best effort cleanup before leaving the screen.
    } finally {
      callback();
    }
  };

  const confirmExit = (callback) => {
    if (!recorderState.isRecording && !pendingRecordingUri && !storedAudio?.mediaLink) {
      callback();
      return;
    }

    Alert.alert(
      'Discard Audio',
      'Are you sure you want to discard this voice note?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => { discardAndExit(callback); } },
      ]
    );
  };

  const handleSave = async () => {
    try {
      setIsPersisting(true);
      stopActivePlayback();

      if (pendingRecordingUri) {
        const persistedAudio = await saveRecordedAudio(pendingRecordingUri, userId);
        const nextAudio = {
          mediaLink: persistedAudio.localUri,
          mediaType: persistedAudio.mediaType,
        };
        setStoredAudio(nextAudio);
        setPendingRecordingUri(null);
        onSave(nextAudio);
        return;
      }

      onSave(storedAudio);
    } catch (error) {
      console.error('Error saving recorded audio:', error);
      Alert.alert('Error', 'Unable to save this voice note. Please try again.');
    } finally {
      setIsPersisting(false);
    }
  };

  const hasAudio = !!audioSource;
  const isPreviewingUnsavedAudio = !!pendingRecordingUri;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />

      <ScreenHeader
        onBack={() => confirmExit(onBack)}
        onClose={() => confirmExit(onClose)}
      />

      <View style={styles.content}>
        <Text style={styles.question}>Record a voice note for this entry.</Text>

        <View style={styles.recorderCard}>
          <View style={styles.iconCircle}>
            <Ionicons
              name={recorderState.isRecording ? 'radio-button-on' : 'mic-outline'}
              size={42}
              color={recorderState.isRecording ? colors.error : colors.primary}
            />
          </View>

          <Text style={styles.recorderTitle}>
            {recorderState.isRecording
              ? 'Recording now'
              : hasAudio
                ? (isPreviewingUnsavedAudio ? 'New voice note ready' : 'Voice note saved')
                : 'Add a voice note'}
          </Text>
          <Text style={styles.recorderSubtitle}>
            {recorderState.isRecording
              ? 'Tap stop when you are done speaking.'
              : hasAudio
                ? 'Play it back, replace it, or remove it before you save.'
                : 'Capture a short audio reflection to keep alongside your other annotations.'}
          </Text>

          <Text style={styles.durationText}>{formatDuration(previewDurationMillis)}</Text>

          {hasAudio && !recorderState.isRecording ? (
            <>
              <TouchableOpacity style={styles.playButton} onPress={handlePlayPause}>
                <Ionicons
                  name={playerStatus.playing ? 'pause-circle' : 'play-circle'}
                  size={22}
                  color={colors.primaryDark}
                />
                <Text style={styles.playButtonText}>
                  {playerStatus.playing ? 'Pause voice note' : 'Play voice note'}
                </Text>
              </TouchableOpacity>

              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${audioProgress * 100}%` }]} />
              </View>
            </>
          ) : null}

          {isPreviewingUnsavedAudio ? (
            <Text style={styles.unsavedText}>This new recording will be saved when you tap Save.</Text>
          ) : null}
        </View>

        <View style={styles.actionsContainer}>
          <Button
            variant={recorderState.isRecording ? 'secondary' : 'primary'}
            title={recorderState.isRecording ? 'Stop recording' : (hasAudio ? 'Record again' : 'Start recording')}
            onPress={recorderState.isRecording ? handleStopRecording : handleStartRecording}
            disabled={isPreparing || isPersisting}
          />

          {hasAudio && !recorderState.isRecording ? (
            <TouchableOpacity style={styles.removeButton} onPress={handleRemoveAudio}>
              <Ionicons name="trash-outline" size={18} color={colors.error} />
              <Text style={styles.removeButtonText}>Remove audio</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <View style={styles.footer}>
        <Button
          variant="primary"
          title={isPersisting ? 'Saving...' : 'Save'}
          onPress={handleSave}
          disabled={isPersisting || isPreparing || recorderState.isRecording}
        />
        {(isPersisting || isPreparing) ? (
          <ActivityIndicator
            size="small"
            color={colors.primaryDark}
            style={styles.loadingIndicator}
          />
        ) : null}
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
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 32,
    textAlign: 'center',
  },
  recorderCard: {
    borderRadius: 20,
    backgroundColor: colors.white,
    paddingHorizontal: 24,
    paddingVertical: 28,
    borderWidth: 1,
    borderColor: colors.gray200,
    alignItems: 'center',
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  recorderTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  recorderSubtitle: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  durationText: {
    marginTop: 18,
    fontSize: 34,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  playButton: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.primaryLight,
  },
  playButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.gray100,
    marginTop: 18,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  unsavedText: {
    marginTop: 14,
    fontSize: 13,
    color: colors.textTertiary,
    textAlign: 'center',
  },
  actionsContainer: {
    marginTop: 24,
    gap: 12,
  },
  removeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  removeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.error,
  },
  footer: {
    backgroundColor: colors.backgroundMoodJournal,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
  },
  loadingIndicator: {
    marginTop: 8,
  },
});
