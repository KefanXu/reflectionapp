import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Rect } from 'react-native-svg';
import { SvgUri } from 'react-native-svg';
import {
  GestureHandlerRootView,
  PanGestureHandler,
  State,
} from 'react-native-gesture-handler';
import Button from './components/Button';
import ScreenHeader from './components/ScreenHeader';
import colors from './constants/colors';
import { saveDrawingSvg } from './utils/mediaStorage';

// ── Constants ───────────────────────────────────────────────────────────────

const PALETTE = [
  '#000000',
  '#EF4444',
  '#3B82F6',
  '#22C55E',
  '#A855F7',
  '#F97316',
];

const SIZES = [3, 6, 12, 20];
const ERASER_STROKE_SIZE = 24;

// ── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Convert an array of { x, y } points into a smooth SVG path string using
 * quadratic Bézier curves through midpoints.
 */
const pointsToSvgPath = (points) => {
  if (!points || points.length === 0) return '';

  if (points.length === 1) {
    const { x, y } = points[0];
    // Single tap → tiny line so it renders as a dot
    return `M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + 0.1).toFixed(1)} ${y.toFixed(1)}`;
  }

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  if (points.length === 2) {
    d += ` L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
    return d;
  }

  // Smooth curve: quadratic bezier through each control point, landing at the
  // midpoint between consecutive points.
  for (let i = 1; i < points.length - 1; i++) {
    const mx = ((points[i].x + points[i + 1].x) / 2).toFixed(1);
    const my = ((points[i].y + points[i + 1].y) / 2).toFixed(1);
    d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${mx} ${my}`;
  }

  // Close to the last point
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;

  return d;
};

// ── Component ────────────────────────────────────────────────────────────────

export default function DrawingScreen({ userId, onSave, onBack, onClose, initialDrawing = null }) {
  // If a saved drawing exists, start in preview mode so the user sees what
  // they drew before. They can tap "Start over" to discard it and draw again.
  const [isPreviewMode, setIsPreviewMode] = useState(
    !!(initialDrawing?.mediaType === 'DRAWING' && initialDrawing?.mediaLink)
  );

  const [paths, setPaths] = useState([]);
  const [currentPath, setCurrentPath] = useState(null); // stroke being drawn right now
  const [isEraser, setIsEraser] = useState(false);
  const [selectedColor, setSelectedColor] = useState('#000000');
  const [selectedSize, setSelectedSize] = useState(6);
  const [isSaving, setIsSaving] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 1, height: 1 });

  // Refs mirror state so gesture callbacks (outside React render) see fresh values
  const currentPathRef = useRef(null);
  const isEraserRef = useRef(isEraser);
  const selectedColorRef = useRef(selectedColor);
  const selectedSizeRef = useRef(selectedSize);

  useEffect(() => { isEraserRef.current = isEraser; }, [isEraser]);
  useEffect(() => { selectedColorRef.current = selectedColor; }, [selectedColor]);
  useEffect(() => { selectedSizeRef.current = selectedSize; }, [selectedSize]);

  // ── Gesture handling ───────────────────────────────────────────────────────

  const handleGestureEvent = (event) => {
    if (!currentPathRef.current) return;
    const { x, y } = event.nativeEvent;
    const next = [...currentPathRef.current.points, { x, y }];
    const updated = { ...currentPathRef.current, points: next };
    currentPathRef.current = updated;
    setCurrentPath(updated);
  };

  const handleStateChange = (event) => {
    const { state, x, y } = event.nativeEvent;

    if (state === State.BEGAN) {
      const stroke = {
        points: [{ x, y }],
        color: isEraserRef.current ? '#FFFFFF' : selectedColorRef.current,
        size: isEraserRef.current ? ERASER_STROKE_SIZE : selectedSizeRef.current,
        isEraser: isEraserRef.current,
      };
      currentPathRef.current = stroke;
      setCurrentPath(stroke);

    } else if (state === State.END || state === State.CANCELLED || state === State.FAILED) {
      const stroke = currentPathRef.current;
      if (stroke && stroke.points.length > 0) {
        setPaths(prev => [...prev, stroke]);
      }
      currentPathRef.current = null;
      setCurrentPath(null);
    }
  };

  // ── Actions ────────────────────────────────────────────────────────────────

  const handleUndo = () => setPaths(prev => prev.slice(0, -1));

  const handleClear = () => {
    if (paths.length === 0) return;
    Alert.alert(
      'Clear Canvas',
      'Clear everything and start fresh?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => { setPaths([]); setCurrentPath(null); },
        },
      ]
    );
  };

  const handleStartOver = () => {
    setPaths([]);
    setCurrentPath(null);
    setIsPreviewMode(false);
  };

  const handleSave = async () => {
    if (isPreviewMode) {
      // Keep the existing drawing unchanged
      onSave({
        drawing: {
          mediaLink: initialDrawing.mediaLink,
          mediaType: 'DRAWING',
          hasContent: true,
        },
      });
      return;
    }

    if (paths.length === 0) {
      // Nothing drawn – signal no drawing
      onSave({ drawing: null });
      return;
    }

    setIsSaving(true);
    try {
      const { width, height } = canvasSize;

      const pathElements = paths
        .map(path => {
          const d = pointsToSvgPath(path.points);
          return `<path d="${d}" stroke="${path.color}" stroke-width="${path.size}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
        })
        .join('\n  ');

      const svgXml =
        `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">\n` +
        `  <rect width="${width}" height="${height}" fill="white"/>\n` +
        `  ${pathElements}\n` +
        `</svg>`;

      const { localUri } = await saveDrawingSvg(svgXml, userId);
      onSave({ drawing: { mediaLink: localUri, mediaType: 'DRAWING', hasContent: true } });
    } catch (error) {
      console.error('Error saving drawing:', error);
      Alert.alert('Error', 'Failed to save your drawing. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    if (!isPreviewMode && paths.length > 0) {
      Alert.alert(
        'Discard Drawing',
        'Are you sure you want to discard your drawing?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: onClose },
        ]
      );
    } else {
      onClose();
    }
  };

  // ── Render helpers ─────────────────────────────────────────────────────────

  const renderPreviewMode = () => (
    <View style={styles.previewWrapper}>
      <SvgUri
        uri={initialDrawing.mediaLink}
        width="100%"
        height="100%"
        onError={handleStartOver}
      />
      <TouchableOpacity style={styles.startOverButton} onPress={handleStartOver}>
        <Ionicons name="refresh-outline" size={14} color={colors.textPrimary} />
        <Text style={styles.startOverText}>Start over</Text>
      </TouchableOpacity>
    </View>
  );

  const renderDrawingCanvas = () => (
    <PanGestureHandler
      onGestureEvent={handleGestureEvent}
      onHandlerStateChange={handleStateChange}
    >
      <View
        style={styles.canvasInner}
        onLayout={e => {
          const { width, height } = e.nativeEvent.layout;
          setCanvasSize({ width, height });
        }}
      >
        <Svg style={StyleSheet.absoluteFill} width={canvasSize.width} height={canvasSize.height}>
          <Rect width={canvasSize.width} height={canvasSize.height} fill="white" />

          {paths.map((path, i) => (
            <Path
              key={i}
              d={pointsToSvgPath(path.points)}
              stroke={path.color}
              strokeWidth={path.size}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {currentPath && (
            <Path
              d={pointsToSvgPath(currentPath.points)}
              stroke={currentPath.color}
              strokeWidth={currentPath.size}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </Svg>
      </View>
    </PanGestureHandler>
  );

  const renderToolbar = () => (
    <View style={styles.toolbar}>
      {/* Row 1: color palette + eraser swatch */}
      <View style={styles.toolRow}>
        {PALETTE.map(c => (
          <TouchableOpacity
            key={c}
            style={[
              styles.colorSwatch,
              { backgroundColor: c },
              selectedColor === c && !isEraser && styles.swatchSelected,
            ]}
            onPress={() => { setSelectedColor(c); setIsEraser(false); }}
          />
        ))}

        {/* Eraser swatch – white circle with border */}
        <TouchableOpacity
          style={[
            styles.colorSwatch,
            styles.eraserSwatch,
            isEraser && styles.swatchSelected,
          ]}
          onPress={() => setIsEraser(true)}
        >
          <Ionicons name="remove-outline" size={14} color={colors.textTertiary} />
        </TouchableOpacity>
      </View>

      {/* Row 2: brush sizes + undo + clear */}
      <View style={styles.toolRow}>
        {SIZES.map(size => (
          <TouchableOpacity
            key={size}
            style={[
              styles.sizeButton,
              !isEraser && selectedSize === size && styles.sizeButtonActive,
            ]}
            onPress={() => { setSelectedSize(size); setIsEraser(false); }}
          >
            <View
              style={[
                styles.sizeDot,
                {
                  width: Math.min(size + 4, 22),
                  height: Math.min(size + 4, 22),
                  backgroundColor: isEraser ? colors.textTertiary : selectedColor,
                },
              ]}
            />
          </TouchableOpacity>
        ))}

        <View style={styles.toolDivider} />

        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleUndo}
          disabled={paths.length === 0}
        >
          <Ionicons
            name="arrow-undo-outline"
            size={22}
            color={paths.length === 0 ? colors.textTertiary : colors.textPrimary}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleClear}
          disabled={paths.length === 0}
        >
          <Ionicons
            name="trash-outline"
            size={22}
            color={paths.length === 0 ? colors.textTertiary : colors.textPrimary}
          />
        </TouchableOpacity>
      </View>
    </View>
  );

  // ── Main render ────────────────────────────────────────────────────────────

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />

        <ScreenHeader onBack={onBack} onClose={handleClose} />

        <View style={styles.content}>
          <Text style={styles.question}>
            Add any abstract drawing or sketch that helps you journal your mood?
          </Text>

          <View style={styles.canvasContainer}>
            {isPreviewMode ? renderPreviewMode() : renderDrawingCanvas()}
          </View>

          {!isPreviewMode && renderToolbar()}
        </View>

        <View style={styles.footer}>
          {isSaving ? (
            <View style={styles.savingContainer}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.savingText}>Saving drawing…</Text>
            </View>
          ) : (
            <Button
              variant="primary"
              title={isPreviewMode ? 'Keep this drawing' : 'Save'}
              onPress={handleSave}
            />
          )}
        </View>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundMoodJournal,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 40,
  },
  question: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginBottom: 24,
    textAlign: 'center',
  },

  // ── Canvas ──────────────────────────────────────────────────────────────────
  canvasContainer: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
    overflow: 'hidden',
  },
  canvasInner: {
    flex: 1,
  },

  // Preview mode
  previewWrapper: {
    flex: 1,
    position: 'relative',
  },
  startOverButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  startOverText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textPrimary,
  },

  // ── Toolbar ─────────────────────────────────────────────────────────────────
  toolbar: {
    marginBottom: 16,
    gap: 10,
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  // Color swatches
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  eraserSwatch: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  swatchSelected: {
    borderWidth: 2.5,
    borderColor: colors.primary,
  },

  // Size buttons
  sizeButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sizeButtonActive: {
    backgroundColor: 'rgba(0,0,0,0.08)',
  },
  sizeDot: {
    borderRadius: 50,
  },

  // Divider between size and action buttons
  toolDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(0,0,0,0.15)',
    marginHorizontal: 4,
  },

  // Undo / clear
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Footer ──────────────────────────────────────────────────────────────────
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  savingContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
  },
  savingText: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '500',
  },
});
