import React, { useState, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  Image,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  GestureHandlerRootView,
  PanGestureHandler,
  State
} from 'react-native-gesture-handler';
import Button from './components/Button';
import ScreenHeader from './components/ScreenHeader';
import colors from './constants/colors';

export default function DrawingScreen({ onSave, onBack, onClose, initialDrawing = null }) {
  const [drawingMode, setDrawingMode] = useState('brush'); // 'brush' or 'eraser'
  const [brushSize, setBrushSize] = useState(5);
  const [eraserSize, setEraserSize] = useState(10);
  const [uploadedImage, setUploadedImage] = useState(initialDrawing);
  const [paths, setPaths] = useState([]);
  const [currentPath, setCurrentPath] = useState([]);
  const canvasRef = useRef(null);

  const handleGestureEvent = (event) => {
    const { x, y, state } = event.nativeEvent;
    
    if (state === State.BEGAN) {
      // Start new path
      setCurrentPath([{ x, y }]);
    } else if (state === State.ACTIVE) {
      // Continue path
      setCurrentPath(prev => [...prev, { x, y }]);
    } else if (state === State.END) {
      // Complete path
      if (currentPath.length > 0) {
        if (drawingMode === 'eraser') {
          // Remove individual points that intersect with eraser
          setPaths(prev => {
            const newPaths = [];
            for (let path of prev) {
              const newPoints = [];
              for (let pathPoint of path.points) {
                let shouldKeepPoint = true;
                // Check if this point intersects with any eraser point
                for (let eraserPoint of currentPath) {
                  const distance = Math.sqrt(
                    Math.pow(pathPoint.x - eraserPoint.x, 2) + 
                    Math.pow(pathPoint.y - eraserPoint.y, 2)
                  );
                  if (distance < eraserSize / 2) {
                    shouldKeepPoint = false;
                    break;
                  }
                }
                if (shouldKeepPoint) {
                  newPoints.push(pathPoint);
                }
              }
              // Only keep the path if it still has points
              if (newPoints.length > 0) {
                newPaths.push({
                  ...path,
                  points: newPoints
                });
              }
            }
            return newPaths;
          });
        } else {
          // Add new brush path
          setPaths(prev => [...prev, {
            points: [...currentPath],
            mode: drawingMode,
            size: brushSize,
          }]);
        }
        setCurrentPath([]);
      }
    }
  };

  const handleUploadPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Permission Required',
        'Please grant permission to access your media library.',
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        setUploadedImage(result.assets[0]);
        setPaths([]); // Clear any existing drawings
      }
    } catch (error) {
      console.error('Error selecting image:', error);
      Alert.alert('Error', 'Failed to select image. Please try again.');
    }
  };

  const handleRemoveImage = () => {
    setUploadedImage(null);
  };

  const handleClearCanvas = () => {
    setPaths([]);
    setCurrentPath([]);
  };

  const handleSave = () => {
    const drawingData = {
      paths,
      uploadedImage,
      hasContent: paths.length > 0 || uploadedImage !== null,
    };
    onSave({ drawing: drawingData });
  };

  const handleClose = () => {
    if (paths.length > 0 || uploadedImage !== null) {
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

  const renderCanvas = () => {
    if (uploadedImage) {
      return (
        <View style={styles.imageContainer}>
          <Image source={{ uri: uploadedImage.uri }} style={styles.uploadedImage} />
          <TouchableOpacity style={styles.removeImageButton} onPress={handleRemoveImage}>
            <Ionicons name="close-circle" size={24} color={colors.error} />
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <PanGestureHandler onGestureEvent={handleGestureEvent}>
        <View style={styles.canvas}>
          {/* Render existing paths */}
          {paths.map((path, index) => (
            <View key={index} style={styles.pathContainer}>
              {path.points.map((point, pointIndex) => (
                <View
                  key={pointIndex}
                  style={[
                    styles.pathPoint,
                    {
                      left: point.x - path.size / 2,
                      top: point.y - path.size / 2,
                      width: path.size,
                      height: path.size,
                      backgroundColor: colors.black,
                    },
                  ]}
                />
              ))}
            </View>
          ))}
          
          {/* Render current path (only for brush, not eraser) */}
          {drawingMode === 'brush' && currentPath.map((point, index) => (
            <View
              key={`current-${index}`}
              style={[
                styles.pathPoint,
                {
                  left: point.x - brushSize / 2,
                  top: point.y - brushSize / 2,
                  width: brushSize,
                  height: brushSize,
                  backgroundColor: colors.black,
                },
              ]}
            />
          ))}
        </View>
      </PanGestureHandler>
    );
  };

  const renderSizeOptions = () => {
    const sizes = [3, 5, 8, 12];
    const currentSize = drawingMode === 'brush' ? brushSize : eraserSize;
    const setSize = drawingMode === 'brush' ? setBrushSize : setEraserSize;

    return (
      <View style={styles.sizeContainer}>
        <View style={styles.sizeSlider}>
          {sizes.map((size) => (
            <TouchableOpacity
              key={size}
              style={[
                styles.sizeButton,
                currentSize === size && styles.sizeButtonActive
              ]}
              onPress={() => setSize(size)}
            >
              <View
                style={[
                  styles.sizeIndicator,
                  {
                    width: size,
                    height: size,
                    backgroundColor: drawingMode === 'brush' ? colors.black : 'transparent',
                    borderWidth: drawingMode === 'eraser' ? 2 : 0,
                    borderColor: drawingMode === 'eraser' ? colors.black : 'transparent',
                  }
                ]}
              />
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />
        
        {/* Header */}
        <ScreenHeader onBack={onBack} onClose={handleClose} />

        {/* Main Content */}
        <View style={styles.content}>
          <Text style={styles.question}>
            Add any abstract drawing or sketch that helps you journal your mood?
          </Text>
          
          {/* Canvas/Drawing Area */}
          <View style={styles.canvasContainer}>
            {renderCanvas()}
          </View>

          {/* Tools */}
          {!uploadedImage && (
            <View style={styles.toolsContainer}>
              <View style={styles.toolButtons}>
                <TouchableOpacity
                  style={[
                    styles.toolButton,
                    drawingMode === 'brush' && styles.toolButtonActive
                  ]}
                  onPress={() => setDrawingMode('brush')}
                >
                  <Ionicons
                    name="brush"
                    size={20}
                    color={drawingMode === 'brush' ? colors.primary : colors.black}
                  />
                  <Text style={[
                    styles.toolButtonText,
                    drawingMode === 'brush' && styles.toolButtonTextActive
                  ]}>
                    Brush
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.toolButton,
                    drawingMode === 'eraser' && styles.toolButtonActive
                  ]}
                  onPress={() => setDrawingMode('eraser')}
                >
                  <Ionicons
                    name="trash"
                    size={20}
                    color={drawingMode === 'eraser' ? colors.primary : colors.black}
                  />
                  <Text style={[
                    styles.toolButtonText,
                    drawingMode === 'eraser' && styles.toolButtonTextActive
                  ]}>
                    Eraser
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.toolButton}
                  onPress={handleClearCanvas}
                >
                  <Ionicons name="refresh" size={20} color={colors.textTertiary} />
                  <Text style={styles.toolButtonText}>Clear</Text>
                </TouchableOpacity>
              </View>

              {/* Size Options */}
              {renderSizeOptions()}
            </View>
          )}

          {/* Upload Button */}
          <Button
            variant="secondary"
            title="Upload"
            onPress={handleUploadPhoto}
            style={styles.uploadButton}
          />
        </View>

        {/* Save Button */}
        <View style={styles.footer}>
          <Button variant="primary" title="Save" onPress={handleSave} />
        </View>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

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
    marginBottom: 32,
    textAlign: 'center',
  },
  canvasContainer: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: colors.black,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
    overflow: 'hidden',
  },
  canvas: {
    flex: 1,
    backgroundColor: colors.white,
    position: 'relative',
  },
  pathContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  pathPoint: {
    position: 'absolute',
    borderRadius: 50,
  },
  imageContainer: {
    flex: 1,
    position: 'relative',
  },
  uploadedImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  removeImageButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 4,
  },
  toolsContainer: {
    marginBottom: 20,
  },
  toolButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  toolButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toolButtonActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  toolButtonText: {
    fontSize: 14,
    color: colors.black,
    marginLeft: 4,
    fontWeight: '500',
  },
  toolButtonTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  sizeContainer: {
    alignItems: 'center',
  },
  sizeLabel: {
    fontSize: 14,
    color: colors.textTertiary,
    marginBottom: 8,
  },
  sizeSlider: {
    flexDirection: 'row',
    gap: 12,
  },
  sizeButton: {
    padding: 8,
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeButtonActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  sizeIndicator: {
    borderRadius: 50,
  },
  uploadButton: {
    marginBottom: 20,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
}); 