import React from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { RTCView } from 'react-native-webrtc';
import { COLORS } from '../../constants/Colors';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

interface FloatingCallPopupProps {
  visible: boolean;
  localStream: any;
  remoteStream: any;
  callDuration: number;
  onExpand: () => void;
  onEndCall: () => void;
  localUserName: string;
  remoteUserName: string;
}

const FloatingCallPopup: React.FC<FloatingCallPopupProps> = ({
  visible,
  localStream,
  remoteStream,
  callDuration,
  onExpand,
  onEndCall,
  localUserName,
  remoteUserName,
}) => {
  // Position animations for dragging - absolute position
  const pan = React.useRef(new Animated.ValueXY({
    x: screenWidth - 180, // Default to bottom-right (160 width + 20 margin)
    y: screenHeight - 200, // Default to bottom position (height + some margin)
  })).current;
  
  // Component dimensions
  const POPUP_WIDTH = 160;
  const POPUP_HEIGHT = 150; // Approximate height of the popup
  
  // Scale animation for drag feedback
  const scaleAnim = React.useRef(new Animated.Value(1)).current;
  
  // Track if we're currently dragging to prevent conflicts
  const isDragging = React.useRef(false);
  const slideInComplete = React.useRef(false);

  // Pan responder for drag functionality
  const panResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (evt, gestureState) => {
        // Only start if touch is not on buttons (check touch coordinates)
        const { locationX, locationY } = evt.nativeEvent;
        // Buttons are in the bottom area (y > 120), so only respond to touches outside button area
        // Or if movement is significant, allow dragging even from button area
        return locationY < 120 || Math.abs(gestureState.dx) > 5 || Math.abs(gestureState.dy) > 5;
      },
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Require minimum movement to distinguish from taps
        return Math.abs(gestureState.dx) > 5 || Math.abs(gestureState.dy) > 5;
      },
      onPanResponderGrant: (evt) => {
        isDragging.current = true;
        
        // Set the offset to the current value for smooth dragging
        pan.setOffset({
          x: (pan.x as any)._value,
          y: (pan.y as any)._value,
        });
        
        // Set initial value to zero for smooth dragging
        pan.setValue({ x: 0, y: 0 });
        
        // Scale up slightly when dragging starts
        scaleAnim.setValue(1);
        Animated.spring(scaleAnim, {
          toValue: 1.05,
          useNativeDriver: false,
          tension: 300,
          friction: 10,
        }).start();
      },
      onPanResponderMove: (evt, gestureState) => {
        // Update position during drag - smooth and immediate
        pan.setValue({
          x: gestureState.dx,
          y: gestureState.dy,
        });
      },
      onPanResponderRelease: (evt, gestureState) => {
        isDragging.current = false;
        
        // Flatten the offset
        pan.flattenOffset();
        
        // Get current position
        const currentX = (pan.x as any)._value;
        const currentY = (pan.y as any)._value;
        
        // Calculate constrained position to keep popup within screen bounds
        const constrainedX = Math.max(
          0, // Don't go beyond left edge
          Math.min(screenWidth - POPUP_WIDTH, currentX) // Don't go beyond right edge
        );
        const constrainedY = Math.max(
          50, // Don't go beyond top edge (leave space for status bar)
          Math.min(screenHeight - POPUP_HEIGHT - 50, currentY) // Don't go beyond bottom edge
        );
        
        // Animate to constrained position if needed
        if (constrainedX !== currentX || constrainedY !== currentY) {
          Animated.spring(pan, {
            toValue: { x: constrainedX, y: constrainedY },
            useNativeDriver: false,
            tension: 150,
            friction: 8,
          }).start();
        }
        
        // Scale back to normal when dragging ends
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: false,
          tension: 300,
          friction: 10,
        }).start();
      },
      onPanResponderTerminate: () => {
        // Handle interruption (e.g., by system gestures)
        isDragging.current = false;
        pan.flattenOffset();
        scaleAnim.setValue(1);
      },
    })
  ).current;

  // Initialize position when component becomes visible
  React.useEffect(() => {
    if (visible && !slideInComplete.current) {
      // Set initial position off-screen
      const initialX = screenWidth - 180;
      const initialY = screenHeight - 200;
      
      pan.setValue({ x: initialX + 200, y: initialY }); // Start off-screen to the right
      
      // Animate to final position smoothly
      Animated.spring(pan, {
        toValue: { x: initialX, y: initialY },
        useNativeDriver: false,
        tension: 120,
        friction: 8,
      }).start(() => {
        slideInComplete.current = true;
      });
    } else if (!visible) {
      slideInComplete.current = false;
      // Reset position when hidden
      pan.setValue({ x: screenWidth - 180, y: screenHeight - 200 });
    }
  }, [visible]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [
            { translateX: pan.x },
            { translateY: pan.y },
            { scale: scaleAnim }
          ],
        },
      ]}
      {...panResponder.panHandlers}
    >
      {/* Main popup content */}
      <View style={styles.popupContent}>
        {/* Video preview area */}
        <View style={styles.videoContainer}>
          {remoteStream ? (
            <RTCView
              streamURL={remoteStream?.toURL()}
              style={styles.remoteVideo}
              objectFit="cover"
              mirror={true}
            />
          ) : (
            <View style={styles.placeholderVideo}>
              <Text style={styles.placeholderText}>📹</Text>
            </View>
          )}
          
          {/* Local video overlay */}
          {localStream && (
            <View style={styles.localVideoOverlay}>
              <RTCView
                streamURL={localStream?.toURL()}
                style={styles.localVideo}
                objectFit="cover"
                mirror={true}
              />
            </View>
          )}
        </View>

        {/* Call info */}
        <View style={styles.callInfo}>
          <Text style={styles.userName}>{remoteUserName}</Text>
          <Text style={styles.callDuration}>{formatTime(callDuration)}</Text>
        </View>

        {/* Action buttons */}
        <View style={styles.actions} pointerEvents="box-none">
          <TouchableOpacity 
            style={styles.expandButton} 
            onPress={onExpand}
            activeOpacity={0.7}
          >
            <Text style={styles.expandButtonText}>⛶</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.endCallButton} 
            onPress={onEndCall}
            activeOpacity={0.7}
          >
            <Text style={styles.endCallButtonText}>📞</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 1000,
    elevation: 10,
  },
  popupContent: {
    backgroundColor: COLORS.modalBackground,
    borderRadius: 16,
    padding: 12,
    width: 160,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  videoContainer: {
    width: '100%',
    height: 90,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#1A152C',
    position: 'relative',
  },
  remoteVideo: {
    width: '100%',
    height: '100%',
  },
  placeholderVideo: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#2A1F3C',
  },
  placeholderText: {
    fontSize: 24,
    color: '#666',
  },
  localVideoOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 40,
    height: 30,
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#fff',
  },
  localVideo: {
    width: '100%',
    height: '100%',
  },
  callInfo: {
    marginTop: 8,
    alignItems: 'center',
  },
  userName: {
    color: COLORS.titleWhite,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  callDuration: {
    color: '#888',
    fontSize: 10,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  expandButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 24,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  expandButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 20,
    fontWeight: 'bold',
  },
  endCallButton: {
    backgroundColor: '#ff4444',
    borderRadius: 24,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  endCallButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
});

export default FloatingCallPopup; 