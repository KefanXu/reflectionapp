import * as FileSystem from 'expo-file-system/legacy';

// Directory paths are scoped per user so different accounts on the same device
// cannot access each other's media files.
const getMediaDir   = (userId) => `${FileSystem.documentDirectory}journals/${userId}/media/`;
const getDrawingDir = (userId) => `${FileSystem.documentDirectory}journals/${userId}/drawings/`;

/**
 * Ensure the persistent media/drawing directories exist for a given user.
 * Safe to call multiple times.
 * @param {string} userId
 */
export const ensureMediaDirectories = async (userId) => {
  const mediaDir   = getMediaDir(userId);
  const drawingDir = getDrawingDir(userId);

  const mediaDirInfo = await FileSystem.getInfoAsync(mediaDir);
  if (!mediaDirInfo.exists) {
    await FileSystem.makeDirectoryAsync(mediaDir, { intermediates: true });
  }

  const drawingDirInfo = await FileSystem.getInfoAsync(drawingDir);
  if (!drawingDirInfo.exists) {
    await FileSystem.makeDirectoryAsync(drawingDir, { intermediates: true });
  }
};

/**
 * Determine the media type string from a URI or MIME type.
 * @param {string} uri
 * @param {string} [mimeType]
 * @returns {'IMAGE' | 'VIDEO' | 'AUDIO'}
 */
export const resolveMediaType = (uri, mimeType) => {
  if (mimeType) {
    if (mimeType.startsWith('video/')) return 'VIDEO';
    if (mimeType.startsWith('audio/')) return 'AUDIO';
    return 'IMAGE';
  }

  const ext = uri.split('?')[0].split('.').pop().toLowerCase();
  if (['mp4', 'mov', 'avi', 'mkv', 'webm', 'm4v'].includes(ext)) return 'VIDEO';
  if (['mp3', 'm4a', 'wav', 'aac', 'ogg'].includes(ext)) return 'AUDIO';
  return 'IMAGE';
};

/**
 * Copy a media asset from a (possibly temporary) source URI into the user's
 * permanent Documents directory. Returns the persistent local URI.
 *
 * @param {string} sourceUri   - URI returned by ImagePicker (may be ephemeral)
 * @param {'IMAGE' | 'VIDEO' | 'AUDIO'} mediaType
 * @param {string} userId
 * @returns {Promise<{ localUri: string, mediaType: string }>}
 */
export const copyMediaToDocuments = async (sourceUri, mediaType, userId) => {
  await ensureMediaDirectories(userId);

  const ext = sourceUri.split('?')[0].split('.').pop().toLowerCase() || (
    mediaType === 'VIDEO' ? 'mp4' :
    mediaType === 'AUDIO' ? 'm4a' : 'jpg'
  );
  const filename = `media_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
  const destUri = `${getMediaDir(userId)}${filename}`;

  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  console.log('[mediaStorage] Copied media to:', destUri);
  return { localUri: destUri, mediaType };
};

/**
 * Persist a recorded audio clip into the user's journal media directory.
 *
 * @param {string} sourceUri
 * @param {string} userId
 * @returns {Promise<{ localUri: string, mediaType: 'AUDIO' }>}
 */
export const saveRecordedAudio = async (sourceUri, userId) => (
  copyMediaToDocuments(sourceUri, 'AUDIO', userId)
);

/**
 * Serialise drawn paths as an SVG file and save it to the user's permanent
 * drawings directory. No screenshot capture needed – the SVG is generated from
 * path data.
 *
 * @param {string} svgXml  - Full SVG XML string
 * @param {string} userId
 * @returns {Promise<{ localUri: string, mediaType: 'DRAWING' }>}
 */
export const saveDrawingSvg = async (svgXml, userId) => {
  await ensureMediaDirectories(userId);

  const filename = `drawing_${Date.now()}_${Math.random().toString(36).slice(2)}.svg`;
  const destUri = `${getDrawingDir(userId)}${filename}`;

  await FileSystem.writeAsStringAsync(destUri, svgXml, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  console.log('[mediaStorage] Saved drawing SVG to:', destUri);
  return { localUri: destUri, mediaType: 'DRAWING' };
};

/**
 * Check whether a local file URI still exists on disk.
 * @param {string} uri - Local file URI (file:// scheme)
 * @returns {Promise<boolean>}
 */
export const checkFileExists = async (uri) => {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists;
  } catch {
    return false;
  }
};

/**
 * List all locally stored journal media (images, videos, drawings) for a user.
 * Returns items sorted newest-first.
 * @param {string} userId
 * @returns {Promise<Array<{ uri, filename, mediaType, size, modifiedAt }>>}
 */
export const listAllLocalMedia = async (userId) => {
  await ensureMediaDirectories(userId);

  const results = [];

  const readDir = async (dir, defaultType) => {
    try {
      const filenames = await FileSystem.readDirectoryAsync(dir);
      for (const filename of filenames) {
        const uri = `${dir}${filename}`;
        const info = await FileSystem.getInfoAsync(uri, { size: true });
        if (info.exists) {
          results.push({
            uri,
            filename,
            mediaType: defaultType ?? resolveMediaType(uri),
            size: info.size ?? 0,
            modifiedAt: info.modificationTime
              ? new Date(info.modificationTime * 1000)
              : null,
          });
        }
      }
    } catch {
      // Directory may be empty or not yet created – ignore
    }
  };

  await readDir(getMediaDir(userId),   null);       // auto-detect IMAGE / VIDEO / AUDIO
  await readDir(getDrawingDir(userId), 'DRAWING');

  results.sort((a, b) => {
    if (!a.modifiedAt) return 1;
    if (!b.modifiedAt) return -1;
    return b.modifiedAt - a.modifiedAt;
  });

  return results;
};

/**
 * Permanently delete a single local media file.
 * @param {string} uri - Local file URI to delete
 */
export const deleteLocalMedia = async (uri) => {
  await FileSystem.deleteAsync(uri, { idempotent: true });
};

/**
 * Format a byte count into a human-readable string.
 * @param {number} bytes
 * @returns {string}
 */
export const formatFileSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
