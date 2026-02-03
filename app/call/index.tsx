import { useCallManager } from '../../src/components/CallManager';
import CallEndedModal from '../../src/components/ui/modal/CallEndedModal';
import { EndCallConfirmationModal, SessionEndingSoonModal, StillWaitingModal } from '../../src/components/ui/modal/CallSessionModals';
import SessionCompletedModal from '../../src/components/ui/modal/SessionCompletedModal';
import { setSelectedChat } from '../../src/store/slices/chatSlice';
import { clearCurrentSession } from '../../src/store/slices/sessionSlice';
import { RootState } from '../../src/store/store';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
// Lazy import all native modules to prevent accessing them before bridge is ready
let AudioModule: any;
let useCameraPermissions: any;
let MediaLibrary: any;
let ScreenOrientation: any;
let SystemUI: any;
let RTCView: any;

import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, AppState, Dimensions, Easing, Image, PanResponder, PermissionsAndroid, Platform, SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { CallEndImage, CameraImage, FilledChat, FilledVideo, SpeakerImage } from '../../src/assets/icons';
import { COLORS } from '../../src/constants/Colors';
import { getProfileService } from '../../src/services';
// Lazy import webrtcService to prevent native module access at import time
let webrtcService: any;
import logger from '../../src/utils/logger';
import { parseSessionTime } from '../../src/utils/sessionTimeParser';
import audioManager from '../../src/services/audioManager';
import callNotificationService from '../../src/services/callNotificationService';

// Helper function to render user avatar with fallback
const renderUserAvatar = (userImage: string | null | undefined, size: number = 200) => {
  if (userImage) {
    return (
      <Image
        source={{ uri: userImage }}
        style={[styles.circularAvatar, { width: size, height: size, borderRadius: size / 2 }]}
        resizeMode="cover"
      />
    );
  } else {
    return (
      <View style={[styles.circularAvatar, {
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: COLORS.buttonBackground,
        alignItems: 'center',
        justifyContent: 'center'
      }]}>
        <Icon name="person" size={size * 0.4} color={COLORS.textWhite} />
      </View>
    );
  }
};

// Helper component to render user name with optional loading animation
const renderUserNameWithLoading = (firstName: string, lastName: string, isLoading: boolean, additionalText: string = '', uniqueKey: string = '') => {
  return (
    <View key={`name-loading-${uniqueKey}`} style={{ flexDirection: 'row', alignItems: 'center' }}>
      {isLoading && (
        <View key={`spinner-${uniqueKey}`} style={styles.loadingSpinner}>
          <ActivityIndicator size="small" color="#fff" />
        </View>
      )}
      <Text key={`text-${uniqueKey}`} style={styles.badgeName}>{firstName} {lastName}{additionalText}</Text>
    </View>
  );
};

// Common Timer Chip Component with green dot (no ripple effects)
const TimerChip = ({ 
  duration, 
  isActive, 
  rippleAnim1, 
  rippleAnim2, 
  rippleAnim3,
  onPress,
  style 
}: { 
  duration: string; 
  isActive: boolean; 
  rippleAnim1: Animated.Value;
  rippleAnim2: Animated.Value;
  rippleAnim3: Animated.Value;
  onPress?: () => void;
  style?: any;
}) => {
  const chipContent = (
    <View style={[{
      backgroundColor: COLORS.buttonBackground,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 6,
      flexDirection: 'row',
      alignItems: 'center',
      position: 'relative',
    }, style]} pointerEvents="none">
      {/* Green dot - only one dot, no ripples */}
      <View style={{
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: isActive ? '#4CAF50' : '#fff',
        marginRight: 8,
      }} />
      <Text style={{
        color: COLORS.buttonTextWhite,
        fontWeight: 'bold',
        fontSize: 14,
      }}>
        Video Call - {duration}
      </Text>
    </View>
  );

  if (onPress) {
    return (
      <View pointerEvents="box-none">
        <TouchableOpacity activeOpacity={1} onPress={onPress}>
          {chipContent}
        </TouchableOpacity>
      </View>
    );
  }

  return chipContent;
};

// Reusable Toast component
const Toast = ({ visible, message, type }: { visible: boolean; message: string; type: 'info' | 'success' | 'warning' }) => {
  if (!visible) return null;

  const borderColor = type === 'success' ? '#5EFFA1' : type === 'warning' ? '#FFC46B' : '#7B61FF';
  const shadowColor = type === 'success' ? '#5EFFA1' : type === 'warning' ? '#FFC46B' : '#7B61FF';

  return (
    <Animated.View
      style={[
        styles.toast,
        {
          borderColor,
          shadowColor,
        },
      ]}
    >
      <Text style={styles.toastText}>{message}</Text>
    </Animated.View>
  );
};

export const screenOptions = {
  headerShown: false,
};

export default function CallScreen() {
  // Lazy load all native modules to prevent accessing them before bridge is ready
  React.useEffect(() => {
    const loadNativeModules = async () => {
      try {
        // Wait for native bridge to be ready
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // Load all native modules - using React Native alternatives
        const [cameraModule, orientationModule, webrtcModule, webrtcServiceModule] = await Promise.all([
          import('react-native-vision-camera'),
          import('react-native-orientation-locker'),
          import('react-native-webrtc'),
          import('../../src/services/webrtcService')
        ]);
        
        // React Native Vision Camera
        useCameraPermissions = cameraModule.useCameraPermissions;
        // Orientation locker - create wrapper for compatibility
        const Orientation = orientationModule.default || orientationModule;
        ScreenOrientation = {
          lockToPortrait: () => Orientation.lockToPortrait(),
          unlockAllOrientations: () => Orientation.unlockAllOrientations(),
          getOrientation: () => Orientation.getOrientation(),
        };
        // WebRTC
        RTCView = webrtcModule.RTCView;
        webrtcService = webrtcServiceModule.default;
        // Audio, MediaLibrary, SystemUI not needed - using WebRTC audio and React Native StatusBar
      } catch (error) {
        console.warn('Error loading native modules:', error);
      }
    };
    loadNativeModules();
  }, []);

  const [step, setStep] = useState(1);
  const [modalVisible, setModalVisible] = useState(false);
  const [endCallModalVisible, setEndCallModalVisible] = useState(false);
  const [callEndedModalVisible, setCallEndedModalVisible] = useState(false);
  const [isUserEndedCall, setIsUserEndedCall] = useState(false);

  // Toast state for ICE restart notifications
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'info' | 'success' | 'warning'>('info');

  // Camera loading state
  const [isCameraLoading, setIsCameraLoading] = useState(false);

  // Session timer modals state
  const [stillWaitingModalVisible, setStillWaitingModalVisible] = useState(false);
  const [sessionEndingSoonModalVisible, setSessionEndingSoonModalVisible] = useState(false);
  const [waitingMinutes, setWaitingMinutes] = useState(0);
  const [remainingMinutes, setRemainingMinutes] = useState(0);
  const sessionStartTimeRef = useRef<Date | null>(null);
  const sessionEndTimeRef = useRef<Date | null>(null);
  const waitingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const endingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const sessionEndTimerRef = useRef<NodeJS.Timeout | null>(null);
  const sessionStartTimerRef = useRef<NodeJS.Timeout | null>(null);
  const callEndedWaitTimerRef = useRef<NodeJS.Timeout | null>(null);
  const callEndedWaitStartTimeRef = useRef<Date | null>(null);
  const callEndedWaitTimerIdRef = useRef<number>(0);
  const sessionEndingSoonModalShownRef = useRef<boolean>(false);

  // Safe state setters that check unmounting flag
  const safeSetStep = (value: number) => {
    if (!isUnmounting.current) {
      setStep(value);
    }
  };

  const safeSetEndCallModalVisible = (value: boolean) => {
    if (!isUnmounting.current) {
      setEndCallModalVisible(value);
    }
  };

  const safeSetCallEndedModalVisible = (value: boolean) => {
    if (!isUnmounting.current) {
      setCallEndedModalVisible(value);
    }
  };

  const safeSetIsUserEndedCall = (value: boolean) => {
    if (!isUnmounting.current) {
      setIsUserEndedCall(value);
    }
  };

  const safeSetToastVisible = (value: boolean) => {
    if (!isUnmounting.current) {
      setToastVisible(value);
    }
  };

  const safeSetToastMessage = (value: string) => {
    if (!isUnmounting.current) {
      setToastMessage(value);
    }
  };

  const safeSetToastType = (value: 'info' | 'success' | 'warning') => {
    if (!isUnmounting.current) {
      setToastType(value);
    }
  };

  const safeSetIsCameraLoading = (value: boolean) => {
    if (!isUnmounting.current) {
      setIsCameraLoading(value);
    }
  };



  const showToast = (message: string, type: 'info' | 'success' | 'warning' = 'info') => {
    logger.debug('Showing toast', {
      component: 'Call.index',
      action: 'showToast',
      message: message,
      type: type
    });
    safeSetToastMessage(message);
    safeSetToastType(type);
    safeSetToastVisible(true);

    // Auto-hide after 4 seconds only for 'info' type toasts
    if (type === 'info' || type === 'success') {
      setTimeout(() => {
        logger.debug('Hiding toast', {
          component: 'Call.index',
          action: 'showToast',
          message: message
        });
        safeSetToastVisible(false);
      }, 4000);
    }
  };

  const navigation = useNavigation();
  const dispatch = useDispatch();
  const userState = useSelector((state: RootState) => state.user);
  const currentSession = useSelector((state: RootState) => state.session.currentSession);
  const { accessToken } = useSelector((state: RootState) => state.auth);
  const profileService = getProfileService();
  const {
    callState,
    localStream,
    remoteStream,
    streamState,
    mediaState,
    peerMediaState,
    initializeWebRTC,
    updateCallbacks,
    startCall,
    endCallFromCallManager,
    showFloatingPopup,
    hideFloatingPopup,
    toggleLocalAudio,
    toggleLocalVideo,
    flipCamera,
    getCurrentCameraType,
    onStreamUpdate
  } = useCallManager();

  // Determine if user is expert or attendee based on current session
  const isExpert = currentSession && userState.userId?.toString() === currentSession.expertId?.toString();
  const isAttendee = currentSession && userState.userId?.toString() === currentSession.clientId?.toString();
  const otherUserId = isExpert ? currentSession?.clientId : currentSession?.expertId;
  
  // State to store other participant's name and avatar
  // If we're attendee, this stores expert's name/avatar
  // If we're expert, this stores attendee's name/avatar
  const [otherParticipantName, setOtherParticipantName] = useState<string>('');
  const [otherParticipantAvatar, setOtherParticipantAvatar] = useState<string | null>(null);
  
  // Clear name variable: always shows the other participant's name (expert if we're attendee, attendee if we're expert)
  const remoteParticipantName = otherParticipantName || 'Unknown';
  // console.log("🔄 CallManager streamState", streamState);

  // Camera and Audio states
  // Camera permissions - will be loaded lazily
  const [cameraPermission, setCameraPermission] = useState<any>(null);
  const requestCameraPermissionRef = useRef<(() => Promise<any>) | null>(null);
  
  React.useEffect(() => {
    const loadCameraPermissions = async () => {
      if (useCameraPermissions) {
        try {
          const [permission, request] = useCameraPermissions();
          setCameraPermission(permission);
          requestCameraPermissionRef.current = request;
        } catch (error) {
          console.warn('Error loading camera permissions:', error);
        }
      }
    };
    loadCameraPermissions();
  }, []);
  
  const requestCameraPermission = async () => {
    if (requestCameraPermissionRef.current) {
      return await requestCameraPermissionRef.current();
    }
    return null;
  };
  const [audioPermission, setAudioPermission] = useState<boolean>(false);
  const [mediaLibraryPermission, setMediaLibraryPermission] = useState<boolean>(false);
  // Use media states from CallManager
  const isCameraEnabled = mediaState.isCameraEnabled;
  const isMicEnabled = mediaState.isMicEnabled;
  const [isSpeakerEnabled, setIsSpeakerEnabled] = useState(false);
  
  // Orientation state
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [screenData, setScreenData] = useState(Dimensions.get('window'));
  
  // Camera type for mirroring
  const [currentCameraType, setCurrentCameraType] = useState<'front' | 'environment'>('front');
  
  // System UI state for landscape mode
  const [systemUIVisible, setSystemUIVisible] = useState(false);
  const systemUITimeoutRef = useRef<NodeJS.Timeout | null>(null);

  logger.debug('CallManager mediaState', {
    component: 'Call.index',
    action: 'render',
    isCameraEnabled: isCameraEnabled,
    isMicEnabled: isMicEnabled
  });

  const shouldShowPopupOnBlur = React.useRef(true);
  const isUnmounting = React.useRef(false);
  const lastSessionId = React.useRef<string | null>(null);
  const isInitializing = React.useRef(false);
  const sessionForModalRef = React.useRef<any>(null); // Store session data for modal

  const pulseAnim = React.useRef(new Animated.Value(1)).current;
  
  // Ripple animation for timer circle
  const timerRippleAnim1 = React.useRef(new Animated.Value(0)).current;
  const timerRippleAnim2 = React.useRef(new Animated.Value(0)).current;
  const timerRippleAnim3 = React.useRef(new Animated.Value(0)).current;
  
  // Control bar visibility state - start hidden like Google Meet
  const [controlsVisible, setControlsVisible] = useState(false);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Animated value for smooth control bar animation
  const controlsOpacity = React.useRef(new Animated.Value(0)).current;
  const controlsTranslateY = React.useRef(new Animated.Value(20)).current;
  
  // Session not started state - show all controls but disabled
  const [sessionNotStarted, setSessionNotStarted] = useState(false);
  
  // Fetch other participant's name when session changes
  // Check audio and camera permissions on mount
  useEffect(() => {
    const checkPermissions = async () => {
      // Check audio permission
      if (Platform.OS === 'android') {
        try {
          const audioGranted = await PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
          );
          setAudioPermission(audioGranted);
          logger.debug('Audio permission checked on mount', {
            component: 'Call.index',
            action: 'checkPermissions',
            audioGranted
          });

          // Check camera permission
          const cameraGranted = await PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.CAMERA
          );
          if (cameraGranted) {
            setCameraPermission({ granted: true });
          }
          logger.debug('Camera permission checked on mount', {
            component: 'Call.index',
            action: 'checkPermissions',
            cameraGranted
          });
        } catch (error) {
          logger.error('Error checking permissions', {
            component: 'Call.index',
            action: 'checkPermissions',
            error: error instanceof Error ? error.message : 'Unknown error'
          });
          setAudioPermission(false);
        }
      } else {
        // On iOS, assume permission is granted (will be requested when accessing mic/camera)
        setAudioPermission(true);
      }
    };

    checkPermissions();
  }, []);

  useEffect(() => {
    const fetchOtherParticipantName = async () => {
      if (!currentSession || !otherUserId || !accessToken) {
        // Fallback to session name if we can't fetch
        setOtherParticipantName(currentSession?.name || 'Unknown');
        setOtherParticipantAvatar(currentSession?.avatar || null);
        return;
      }

      try {
        const userIdNumber = typeof otherUserId === 'string' ? parseInt(otherUserId, 10) : otherUserId;
        if (isNaN(userIdNumber)) {
          setOtherParticipantName(currentSession?.name || 'Unknown');
          setOtherParticipantAvatar(currentSession?.avatar || null);
          return;
        }

        const userDetails = await profileService.getUserDetails(userIdNumber, accessToken);
        if (userDetails?.getUserDetails) {
          const details = userDetails.getUserDetails;
          const fullName = `${details.firstName || ''} ${details.lastName || ''}`.trim();
          setOtherParticipantName(fullName || 'Unknown');
          setOtherParticipantAvatar(details.profilePicture?.url || currentSession?.avatar || null);
          
          logger.log('Fetched other participant details', {
            component: 'Call.index',
            action: 'fetchOtherParticipantName',
            otherUserId: userIdNumber,
            name: fullName,
            isExpert,
            isAttendee
          });
        } else {
          setOtherParticipantName(currentSession?.name || 'Unknown');
          setOtherParticipantAvatar(currentSession?.avatar || null);
        }
      } catch (error) {
        logger.error('Error fetching other participant name', {
          component: 'Call.index',
          action: 'fetchOtherParticipantName',
          otherUserId,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        // Fallback to session name on error
        setOtherParticipantName(currentSession?.name || 'Unknown');
        setOtherParticipantAvatar(currentSession?.avatar || null);
      }
    };

    fetchOtherParticipantName();
  }, [currentSession?.sessionId, otherUserId, accessToken, isExpert, isAttendee]);

  // PanResponder for drag gesture to show system UI (defined early for all steps)
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Only respond to vertical drags from top
        return Math.abs(gestureState.dy) > 10 && gestureState.moveY < 100;
      },
      onPanResponderGrant: async () => {
        // Show system UI when dragging from top
        if (orientation === 'landscape' && !systemUIVisible) {
          setSystemUIVisible(true);
          
          // Auto-hide after 3 seconds
          if (systemUITimeoutRef.current) {
            clearTimeout(systemUITimeoutRef.current);
          }
          systemUITimeoutRef.current = setTimeout(() => {
            setSystemUIVisible(false);
          }, 3000);
        }
      },
    })
  ).current;

  // Handle back navigation - show floating popup when user navigates away
  useFocusEffect(
    React.useCallback(() => {
      hideFloatingPopup();

      return () => {
        if (streamState.hasLocalStream && streamState.hasPeerConnection && callState.isActive) {
          if (shouldShowPopupOnBlur.current) {
            showFloatingPopup();
          }
        }
      };
    }, [streamState.hasLocalStream, streamState.hasPeerConnection, callState.isActive])
  );

  // Register hang up callback for notification button (when call screen is mounted)
  // NOTE: Notification display is managed in CallManager to persist across navigation
  useEffect(() => {
    if (callState.isActive && currentSession?.sessionId) {
      // Register hang up callback for notification button
      // This directly ends the call (same as confirming end call in the app)
      callNotificationService.setHangUpCallback(async () => {
        try {
          logger.log('Hang up triggered from notification, ending call directly', {
            component: 'Call.index',
            action: 'hangUpFromNotification',
            step: step,
            sessionId: currentSession?.sessionId,
            isSeeker: isAttendee
          });

          // End the call - trigger feedback only if connected (step 3) and user is seeker
          const shouldTriggerFeedback = step === 3 && isAttendee; // Only seeker can give feedback
          await endCallFromCallManager(shouldTriggerFeedback, false, false);
          
          // If seeker ended the call, show the call ended modal first
          // The onUserEndedCall callback will handle showing the modal
          if (shouldTriggerFeedback) {
            setModalVisible(true);
            // The modal will be shown via onUserEndedCall callback
            // Don't clear session or navigate yet - wait for modal interaction
          } else {
            // For expert or if not connected, just end and navigate
            dispatch(clearCurrentSession());
            navigation.navigate('MainTabs');
          }
        } catch (error) {
          logger.error('Error ending call from notification', {
            component: 'Call.index',
            action: 'hangUpFromNotification',
            error: error instanceof Error ? error.message : 'Unknown error',
            errorStack: error instanceof Error ? error.stack : undefined
          });
        }
      });
    }

    // Cleanup: clear callback on unmount only if call is not active
    return () => {
      if (!callState.isActive) {
        callNotificationService.setHangUpCallback(null);
      }
      // Don't cancel notification here - it's managed by CallManager based on callState.isActive
    };
  }, [callState.isActive, currentSession?.sessionId, step, isAttendee, endCallFromCallManager, dispatch, navigation]);

  // Initialize session timers when call starts
  useEffect(() => {
    if (!currentSession?.sessionId || !streamState.hasLocalStream) {
      return;
    }

    // Initialize session start time (when local stream is ready)
    if (!sessionStartTimeRef.current) {
      sessionStartTimeRef.current = new Date();
      
      // Calculate end time from durationInMins (default 30 minutes)
      const durationMinutes = currentSession.durationInMins || 30;
      sessionEndTimeRef.current = new Date(
        sessionStartTimeRef.current.getTime() + durationMinutes * 60 * 1000
      );

      logger.log('Session timers initialized', {
        component: 'Call.index',
        action: 'initializeSessionTimers',
        startTime: sessionStartTimeRef.current.toISOString(),
        endTime: sessionEndTimeRef.current.toISOString(),
        durationMinutes: durationMinutes
      });
    }

    // Cleanup timers on unmount
    return () => {
      if (waitingTimerRef.current) {
        clearTimeout(waitingTimerRef.current);
        waitingTimerRef.current = null;
      }
      if (endingTimerRef.current) {
        clearTimeout(endingTimerRef.current);
        endingTimerRef.current = null;
      }
      if (sessionStartTimerRef.current) {
        clearTimeout(sessionStartTimerRef.current);
        sessionStartTimerRef.current = null;
      }
      if (sessionEndTimerRef.current) {
        clearTimeout(sessionEndTimerRef.current);
        sessionEndTimerRef.current = null;
      }
      if (callEndedWaitTimerRef.current) {
        clearTimeout(callEndedWaitTimerRef.current);
        callEndedWaitTimerRef.current = null;
      }
    };
  }, [currentSession?.sessionId, streamState.hasLocalStream, currentSession?.durationInMins]);




  // Initialize WebRTC when session changes
  useEffect(() => {
    if (Platform.OS === 'web') {
      Alert.alert(
        'Web Platform Notice',
        'WebRTC functionality is currently disabled for web platform. This feature is only available on mobile devices.',
        [{ text: 'OK' }]
      );
      return;
    }

    if (!currentSession?.sessionId) {
      logger.debug('No session data, skipping WebRTC init', {
        component: 'Call.index',
        action: 'useEffect',
        userId: userState?.userId || 'unknown'
      });
      return;
    }

    // Prevent re-initialization for the same session
    if (lastSessionId.current === currentSession.sessionId) {
      logger.debug('Session already initialized, skipping', {
        component: 'Call.index',
        action: 'useEffect',
        userId: userState?.userId || 'unknown',
        sessionId: currentSession.sessionId
      });
      return;
    }

    // Prevent re-initialization if WebRTC is already active (e.g., when expanding call from floating popup)
    // Instead, update callbacks to ensure they work properly
    if (streamState.hasLocalStream || streamState.hasPeerConnection) {
      logger.log('WebRTC already initialized with active streams, updating callbacks instead of re-initializing', {
        component: 'Call.index',
        action: 'useEffect',
        userId: userState?.userId || 'unknown',
        sessionId: currentSession.sessionId,
        hasLocalStream: streamState.hasLocalStream,
        hasPeerConnection: streamState.hasPeerConnection
      });
      
      // Update callbacks without re-initializing WebRTC
      updateCallbacks({
        onPeerEndedCall: () => {
          logger.log('Peer ended the call - showing call ended modal', {
            component: 'Call.index',
            action: 'onPeerEndedCall',
            sessionId: currentSession.sessionId
          });
          // Show "The Other Person Left the Call" modal
          safeSetIsUserEndedCall(false);
          safeSetCallEndedModalVisible(true);
        },
        onUserEndedCall: () => {
          logger.log('User ended the call - showing call ended modal', {
            component: 'Call.index',
            action: 'onUserEndedCall',
            sessionId: currentSession.sessionId
          });
          // Show "You Left the Call" modal
          safeSetIsUserEndedCall(true);
          setModalVisible(true);
        },
        onConnectionIssue: (message: string, type: 'info' | 'success' | 'warning') => {
          showToast(message, type);
        },
        onOtherParticipantConnectionIssue: () => {
          // Start the timer to show "still waiting" popup after 1 minute
          startCallEndedWaitTimer(1, 'onOtherParticipantConnectionIssue');
        },
        onConnectionRestored: (message: string) => {
          // Clear the wait timer since connection is restored
          console.log('Connection restored in updateCallbacks ', message);
          clearCallEndedWaitTimer();
        },
      });
      
      // Update lastSessionId to prevent future re-initialization attempts
      lastSessionId.current = currentSession.sessionId;
      return;
    }

    // Prevent multiple simultaneous initializations
    if (isInitializing.current) {
      logger.debug('Initialization already in progress, skipping', {
        component: 'Call.index',
        action: 'useEffect',
        userId: userState?.userId || 'unknown',
        sessionId: currentSession.sessionId
      });
      return;
    }

    logger.log('Initializing WebRTC for session', {
      component: 'Call.index',
      action: 'useEffect',
      userId: userState?.userId || 'unknown',
      sessionId: currentSession.sessionId
    });

    const initializeCall = async () => {
      // Check if session has started
      const parsedTime = parseSessionTime(currentSession.time, currentSession.date);
      let startDate = parsedTime ? parsedTime.startDate.getTime() : Date.now();
      if(parsedTime && parsedTime.endDate.getTime() < Date.now()){
        showToast('Session has already ended. REDIRECTING TO HOME IN 5 SECONDS', 'warning');
        setTimeout(() => {
          dispatch(clearCurrentSession());
          navigation.navigate('MainTabs');
        }, 5000);
        return;
      } else if (parsedTime && Date.now() < startDate) {
        showToast('Session has not started yet. Please wait for the session to start.', 'warning');
        
        // Set session not started state to hide controls except End Call
        setSessionNotStarted(true);
        
        // Calculate time until session starts
        const now = Date.now();
        // const startTime = parsedTime.startDate.getTime();
        const startTime = startDate
        // const startTime = parsedTime.startDate.getTime();
        const timeUntilStart = startTime - now;
        console.log('timeUntilStart', timeUntilStart);
        console.log('startTime', startTime);
        console.log('now', now);
        
        if (timeUntilStart > 0) {
          // Clear any existing start timer
          if (sessionStartTimerRef.current) {
            clearTimeout(sessionStartTimerRef.current);
          }
          
          // Set timeout to continue initialization when session starts
          sessionStartTimerRef.current = setTimeout(() => {
            if (!isUnmounting.current) {
              // Clear session not started state when session starts
              setSessionNotStarted(false);
              // Show controls when session starts
              setControlsVisible(true);
              // console.log('Session start time reached, continuing initialization', {
              //   component: 'Call.index',
              //   action: 'sessionStartTimeout',
              //   sessionId: currentSession?.sessionId
              // });
              // Recursively call initializeCall to continue initialization
              initializeCall();
            }
          }, timeUntilStart);
          
          return;
        }
      } else {
        // Clear session not started state if session has started
        setSessionNotStarted(false);
        // Show controls when session starts
        setControlsVisible(true);
      }
      
      isInitializing.current = true;
      try {
        // Request permissions first
        await requestPermissions();

        // Connect to socket
        const socketServiceInstance = await import('../../src/socketService/socketService');
        await socketServiceInstance.default.connectToSocket("https://qa-socket.wisetalk.io");

        // Initialize WebRTC
        await initializeWebRTC({
          userId: userState.userId?.toString() || "unknown",
          otherUserId: otherUserId?.toString() || "unknown",
          sessionId: currentSession.sessionId,
          userName : userState?.firstName || "" + userState?.lastName || "",
          avatar : userState.profilePicture?.url || "",
          sessionData: currentSession, // Pass the full session data
          onPeerEndedCall: () => {
            logger.log('Peer ended the call - showing call ended modal', {
              component: 'Call.index',
              action: 'onPeerEndedCall',
              sessionId: currentSession.sessionId
            });
            // Show "The Other Person Left the Call" modal
            safeSetIsUserEndedCall(false);
            safeSetCallEndedModalVisible(true);
          },
          onUserEndedCall: () => {
            logger.log('User ended the call - showing call ended modal', {
              component: 'Call.index',
              action: 'onUserEndedCall',
              sessionId: currentSession.sessionId
            });
            // Show "You Left the Call" modal
            safeSetIsUserEndedCall(true);
            // safeSetCallEndedModalVisible(true);
            setModalVisible(true);
          },
          onConnectionIssue: (message: string, type: 'info' | 'success' | 'warning') => {
            showToast(message, type);
          },
          onOtherParticipantConnectionIssue: () => {
            // Start the timer to show "still waiting" popup after 1 minute
            startCallEndedWaitTimer(1, 'onOtherParticipantConnectionIssue');
          },
          onConnectionRestored: (message: string) => {
            console.log('Connection restored', message);
            // Clear the wait timer since connection is restored
            clearCallEndedWaitTimer();
          },
        });

        // Check microphone access for Android devices before starting call
        if (Platform.OS === 'android') {
          try {
            const microphoneAccess = await audioManager.checkMicrophoneAccess();
            logger.log('Microphone access check result', {
              component: 'Call.index',
              action: 'microphoneAccessCheck',
              microphoneAccess
            });

            if (!microphoneAccess.hasMicrophonePermission) {
              safeSetToastMessage('Microphone permission required for calls');
              safeSetToastType('warning');
              safeSetToastVisible(true);
              // Don't prevent call start, but warn user
            } else if (!microphoneAccess.isIgnoringBatteryOptimizations) {
              // Show a more prominent warning for battery optimization
              Alert.alert(
                'Battery Optimization Detected',
                'Your device has battery optimization enabled, which may prevent microphone access in background calls. Would you like to disable it?',
                [
                  { text: 'Later', style: 'cancel' },
                  {
                    text: 'Fix Now',
                    onPress: async () => {
                      await audioManager.requestBatteryOptimizationExemption();
                    }
                  }
                ]
              );
            }
          } catch (error) {
            logger.warn('Failed to check microphone access', {
              component: 'Call.index',
              action: 'microphoneAccessCheck',
              error: error instanceof Error ? error.message : 'Unknown error'
            });
          }
        }

        // Cancel any existing call notifications (incoming call notifications)
        await callNotificationService.cancelCallNotification();

        startCallEndedWaitTimer(1, 'onCallStarted');
        // Start the call
        await startCall(
          currentSession,
          `${userState.firstName} ${userState.lastName}`,
          currentSession?.name || "Unknown"
        );

        // Show ongoing call notification after call starts
        // This will be shown when call becomes active (in useEffect below)

        // Calculate session end time and set up timeout for session ending soon modal
        if (currentSession?.time && currentSession?.date) {
          const parsedTime = parseSessionTime(currentSession.time, currentSession.date);
          
          if (parsedTime) {
            sessionEndTimeRef.current = parsedTime.endDate;
            
            
            // Reset the modal shown flag for new session
            sessionEndingSoonModalShownRef.current = false;
            
            // Calculate when to show the modal (5 minutes before end time)
            const now = Date.now();
            const endTime = parsedTime.endDate.getTime();
            const timeUntil5MinutesBefore = endTime - now - (5 * 60 * 1000);
            
            if (timeUntil5MinutesBefore > 0) {
              // Set timeout to show modal 5 minutes before end time
              endingTimerRef.current = setTimeout(() => {
                if (!isUnmounting.current && !sessionEndingSoonModalShownRef.current) {
                  const currentRemainingMs = sessionEndTimeRef.current ? sessionEndTimeRef.current.getTime() - Date.now() : 0;
                  const currentRemainingMinutes = Math.floor(currentRemainingMs / (60 * 1000));
                  setRemainingMinutes(Math.max(0, currentRemainingMinutes));
                  setSessionEndingSoonModalVisible(true);
                  sessionEndingSoonModalShownRef.current = true;
                }
              }, timeUntil5MinutesBefore);
              
            } else {
              // We're already within 5 minutes, show modal immediately
              const remainingMs = endTime - now;
              const remainingMinutes = Math.floor(remainingMs / (60 * 1000));
              if (remainingMinutes > 0 && !isUnmounting.current) {
                setRemainingMinutes(remainingMinutes);
                setSessionEndingSoonModalVisible(true);
                sessionEndingSoonModalShownRef.current = true;
              }
            }
            // Set up timeout to end session when end time is reached
            const timeUntilEnd = endTime - now;
            if (timeUntilEnd > 0) {
              sessionEndTimerRef.current = setTimeout(() => {
                if (!isUnmounting.current) {
                  endCallFromCallManager(false, false, true);
                  if (isExpert) {
                    dispatch(clearCurrentSession());
                    navigation.navigate('MainTabs');
                  } else {
                    setModalVisible(true);
                  }
                }
              }, timeUntilEnd);
            } else {
              // Session end time has already passed, handle immediately
              if (!isUnmounting.current && callState.isActive) {
                endCallFromCallManager(false, false, true);
                if (isExpert) {
                  dispatch(clearCurrentSession());
                  navigation.navigate('MainTabs');
                } else {
                  setModalVisible(true);
                }
              }
            }
          } else {
            logger.warn('Failed to parse session time/date', {
              component: 'Call.index',
              action: 'startCall',
              time: currentSession.time,
              date: currentSession.date,
              sessionId: currentSession.sessionId
            });
          }
        }

        lastSessionId.current = currentSession.sessionId;
        logger.log('WebRTC initialized successfully for session', {
          component: 'Call.index',
          action: 'initializeCall',
          userId: userState?.userId || 'unknown',
          sessionId: currentSession.sessionId
        });
      } catch (error) {
        logger.error('Failed to initialize WebRTC', {
          component: 'Call.index',
          action: 'initializeCall',
          userId: userState?.userId || 'unknown',
          sessionId: currentSession.sessionId,
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
        Alert.alert('Call Error', 'Failed to initialize call. Please try again.');
        // Reset lastSessionId on error so it can retry
        lastSessionId.current = null;
      } finally {
        isInitializing.current = false;
      }
    };

    initializeCall();

    // Cleanup function to reset initialization flag when session changes
    return () => {
      if (lastSessionId.current !== currentSession?.sessionId) {
        isInitializing.current = false;
      }
      // Clear session ending soon timeout on cleanup
      if (endingTimerRef.current) {
        clearTimeout(endingTimerRef.current);
        endingTimerRef.current = null;
      }
      // Clear session end timeout on cleanup
      if (sessionEndTimerRef.current) {
        clearTimeout(sessionEndTimerRef.current);
        sessionEndTimerRef.current = null;
      }
      // Clear session start timeout on cleanup
      if (sessionStartTimerRef.current) {
        clearTimeout(sessionStartTimerRef.current);
        sessionStartTimerRef.current = null;
      }
    };
     
    // Only re-run when session changes - other dependencies (functions, state) are stable or checked conditionally
  }, [currentSession?.sessionId]);

  // Setup stream update listener
  useEffect(() => {
    const unsubscribe = onStreamUpdate((streams) => {
      logger.debug('Streams updated', {
        component: 'Call.index',
        action: 'onStreamUpdate',
        hasLocalStream: !!streams.local,
        hasRemoteStream: !!streams.remote
      });
      // Update camera type when streams update
      setCurrentCameraType(getCurrentCameraType());
    });

    return unsubscribe;
  }, []);

  // Orientation detection and unlock
  useEffect(() => {
    let subscription: any = null;
    let dimensionsSubscription: any = null;

    const updateOrientation = async () => {
      try {
        // Get current orientation from Dimensions
        const { width, height } = Dimensions.get('window');
        const isLandscape = width > height;
        const newOrientation = isLandscape ? 'landscape' : 'portrait';
        
        logger.debug('Orientation updated', {
          component: 'Call.index',
          action: 'updateOrientation',
          width,
          height,
          orientation: newOrientation
        });
        
        setOrientation(newOrientation);
        setScreenData(Dimensions.get('window'));
        
        // Hide system UI in landscape mode (Android only)
        if (isLandscape && Platform.OS === 'android') {
          try {
            // SystemUI removed - using React Native StatusBar instead
            // StatusBar is already handled in App.tsx
            // Note: expo-system-ui doesn't have setNavigationBarVisibilityAsync
            // We'll use StatusBar hidden prop instead
            setSystemUIVisible(false);
          } catch (uiError) {
            logger.warn('Error hiding system UI', {
              component: 'Call.index',
              action: 'updateOrientation',
              error: uiError instanceof Error ? uiError.message : 'Unknown error'
            });
          }
        } else {
          setSystemUIVisible(true);
        }
      } catch (error) {
        logger.error('Error updating orientation', {
          component: 'Call.index',
          action: 'updateOrientation',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        // Fallback to Dimensions API
        const window = Dimensions.get('window');
        const isLandscape = window.width > window.height;
        setOrientation(isLandscape ? 'landscape' : 'portrait');
        setScreenData(window);
      }
    };

    const initializeOrientation = async () => {
      try {
        // Unlock orientation to allow rotation
        // Orientation handled by react-native-orientation-locker
        if (ScreenOrientation && ScreenOrientation.unlockAllOrientations) {
          ScreenOrientation.unlockAllOrientations();
        }
        logger.debug('Screen orientation unlocked', {
          component: 'Call.index',
          action: 'initializeOrientation'
        });

        // Set initial orientation
        await updateOrientation();

        // Listen for orientation changes using Dimensions listener
        dimensionsSubscription = Dimensions.addEventListener('change', (event) => {
          const { width, height } = event.window;
          const isLandscape = width > height;
          const orientation = isLandscape ? 'landscape' : 'portrait';
          logger.debug('Screen orientation changed', {
            component: 'Call.index',
            action: 'orientationChangeListener',
            width,
            height,
            orientation
          });
          updateOrientation();
        });
      } catch (error) {
        logger.error('Error initializing orientation', {
          component: 'Call.index',
          action: 'initializeOrientation',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        // Fallback to Dimensions API only
        const window = Dimensions.get('window');
        const isLandscape = window.width > window.height;
        setOrientation(isLandscape ? 'landscape' : 'portrait');
        setScreenData(window);
        
        dimensionsSubscription = Dimensions.addEventListener('change', ({ window }) => {
          const isLandscape = window.width > window.height;
          setOrientation(isLandscape ? 'landscape' : 'portrait');
          setScreenData(window);
        });
      }
    };

    initializeOrientation();

    return () => {
      try {
        // Lock back to portrait when component unmounts
        // Lock to portrait using react-native-orientation-locker
        if (ScreenOrientation && ScreenOrientation.lockToPortrait) {
          try {
            const lockResult = ScreenOrientation.lockToPortrait();
            // Only call .catch() if it returns a Promise
            if (lockResult && typeof lockResult.catch === 'function') {
              lockResult.catch((error: any) => {
                logger.warn('Error locking orientation back to portrait', {
                  component: 'Call.index',
                  action: 'cleanup',
                  error: error instanceof Error ? error.message : 'Unknown error'
                });
              });
            }
          } catch (error) {
            logger.warn('Error calling lockToPortrait', {
              component: 'Call.index',
              action: 'cleanup',
              error: error instanceof Error ? error.message : 'Unknown error'
            });
          }
        }
        
        // Restore system UI
        if (Platform.OS === 'android') {
          setSystemUIVisible(true);
        }
        
        if (subscription) {
          // Remove orientation listener
          if (dimensionsSubscription) {
            dimensionsSubscription.remove();
          }
        }
        if (dimensionsSubscription) {
          dimensionsSubscription.remove();
        }
        if (systemUITimeoutRef.current) {
          clearTimeout(systemUITimeoutRef.current);
        }
      } catch (error) {
        logger.error('Error cleaning up orientation listeners', {
          component: 'Call.index',
          action: 'cleanup',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    };
  }, []);

  // Update camera type when streams update or component mounts
  useEffect(() => {
    setCurrentCameraType(getCurrentCameraType());
  }, [streamState.hasLocalStream, getCurrentCameraType]);

  // Register audio session for background playback when call is active
  useEffect(() => {
    const callSessionId = currentSession?._id || 'call-session';
    
    if (callState.isActive || streamState.hasLocalStream) {
      // Start audio session for call
      audioManager.startAudioSession(callSessionId, 'call');
      logger.log('Audio session started for call', {
        component: 'Call.index',
        action: 'audioSessionEffect',
        sessionId: callSessionId
      });
    }
    
    return () => {
      // Stop audio session when call ends
      audioManager.stopAudioSession(callSessionId);
      logger.log('Audio session stopped for call', {
        component: 'Call.index',
        action: 'audioSessionEffect',
        sessionId: callSessionId
      });
    };
  }, [callState.isActive, streamState.hasLocalStream, currentSession?._id]);

  // Background app state handling - keep WebRTC streams active when app goes to background
  useEffect(() => {
    let backgroundInterval: NodeJS.Timeout | null = null;

    const handleAppStateChange = async (nextAppState: any) => {
      logger.log('App state changed', {
        component: 'Call.index',
        action: 'appStateChange',
        nextAppState,
        callActive: callState.isActive,
        hasLocalStream: streamState.hasLocalStream
      });

      // Only handle background transitions when call is active
      if (callState.isActive || streamState.hasLocalStream) {
        if (nextAppState === 'background' || nextAppState === 'inactive') {
          // Only attempt PiP if call is actually active
          if (callState.isActive || streamState.hasLocalStream) {
            // App moved to background - try to enter Picture-in-Picture mode as backup
            // Note: onUserLeaveHint() should handle this, but this is a fallback
            logger.log('App moved to background during active call - attempting Picture-in-Picture mode', {
              component: 'Call.index',
              action: 'backgroundTransition',
              callActive: callState.isActive,
              hasLocalStream: streamState.hasLocalStream
            });

            // Try entering PiP directly as a backup (onUserLeaveHint should have already tried)
            try {
              const { pictureInPictureService } = await import('../../src/services/pictureInPicture.service');
              
              // Double-check call is still active before entering PiP
              if (!callState.isActive && !streamState.hasLocalStream) {
                logger.log('Call no longer active, skipping Picture-in-Picture entry', {
                  component: 'Call.index',
                  action: 'enterPictureInPicture'
                });
                return;
              }
              
              // Check if already in PiP
              const isInPip = await pictureInPictureService.isInPictureInPictureMode();
              if (isInPip) {
                logger.log('Already in Picture-in-Picture mode', {
                  component: 'Call.index',
                  action: 'backgroundTransition'
                });
              } else {
                // Small delay to let onUserLeaveHint complete first
                await new Promise(resolve => setTimeout(resolve, 300));
                
                // Final check - ensure call is still active
                if (!callState.isActive && !streamState.hasLocalStream) {
                  logger.log('Call ended while waiting, skipping Picture-in-Picture entry', {
                    component: 'Call.index',
                    action: 'enterPictureInPicture'
                  });
                  return;
                }
                
                // Try entering PiP even if checkSupport() returned false
                // Some devices support PiP even if the system feature check fails
                logger.log('Attempting to enter Picture-in-Picture mode (bypassing support check)', {
                  component: 'Call.index',
                  action: 'enterPictureInPicture'
                });
                
                const enteredPip = await pictureInPictureService.enterPictureInPictureMode(16, 9);
                logger.log('Picture-in-Picture mode result (from AppState)', {
                  component: 'Call.index',
                  action: 'enterPictureInPicture',
                  success: enteredPip
                });
                
                if (!enteredPip) {
                  logger.warn('Failed to enter Picture-in-Picture mode - may not be supported or enabled on this device', {
                    component: 'Call.index',
                    action: 'enterPictureInPicture',
                    note: 'Check device settings: Settings > Apps > WiseTalk > Picture-in-picture'
                  });
                }
              }
            } catch (error) {
              logger.error('Failed to enter Picture-in-Picture mode from AppState', {
                component: 'Call.index',
                action: 'enterPictureInPicture',
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
              });
            }
          } else {
            logger.log('App moved to background but no active call - skipping Picture-in-Picture', {
              component: 'Call.index',
              action: 'backgroundTransition',
              callActive: callState.isActive,
              hasLocalStream: streamState.hasLocalStream
            });
          }

          // App moved to background - keep WebRTC streams active
          logger.log('App moved to background during active call - keeping streams active', {
            component: 'Call.index',
            action: 'backgroundTransition'
          });

          // Call keepStreamsActive immediately
          if (webrtcService) {
            webrtcService.keepStreamsActive();
            webrtcService.ensureAudioActive();
          }

          // Force audio focus and background audio maintenance immediately when going to background
          audioManager.forceAudioFocusForCall?.().then((success) => {
            logger.log('Forced audio focus on background transition', {
              component: 'Call.index',
              action: 'backgroundTransition',
              success
            });
          });

          audioManager.maintainAudioForBackground?.().then((success) => {
            logger.log('Background audio maintenance activated', {
              component: 'Call.index',
              action: 'backgroundTransition',
              success
            });
          });

          // Set up backup audio monitoring - less aggressive since WebRTC handles its own monitoring
          backgroundInterval = setInterval(() => {
            if (webrtcService && (callState.isActive || streamState.hasLocalStream)) {
              // Backup audio maintenance - WebRTC service handles aggressive monitoring
              if (Date.now() % 30000 < 2000) { // Every ~30 seconds as backup
                logger.log('Backup background audio maintenance', {
                  component: 'Call.index',
                  action: 'backupBackgroundMaintenance'
                });
                webrtcService.ensureAudioActive();
                // Force audio focus refresh as backup
                audioManager.forceAudioFocusForCall?.().catch((error) => {
                  logger.warn('Backup audio focus failed', {
                    component: 'Call.index',
                    action: 'backupBackgroundMaintenance',
                    error: error instanceof Error ? error.message : 'Unknown error'
                  });
                });
              }
            } else {
              // Clear interval if call is no longer active
              if (backgroundInterval) {
                clearInterval(backgroundInterval);
                backgroundInterval = null;
              }
            }
          }, 10000); // Every 10 seconds - backup monitoring only

        } else if (nextAppState === 'active') {
          // App moved back to foreground
          logger.log('App moved back to foreground during active call', {
            component: 'Call.index',
            action: 'foregroundTransition'
          });

          // Clear background interval
          if (backgroundInterval) {
            clearInterval(backgroundInterval);
            backgroundInterval = null;
          }

          // Quick audio refresh on foreground - WebRTC service handles ongoing monitoring
          if (webrtcService) {
            webrtcService.ensureAudioActive();
            logger.debug('Audio refreshed on foreground transition', {
              component: 'Call.index',
              action: 'foregroundTransition'
            });
          }
        }
      } else {
        // Clear background interval if call is not active
        if (backgroundInterval) {
          clearInterval(backgroundInterval);
          backgroundInterval = null;
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription?.remove();
      if (backgroundInterval) {
        clearInterval(backgroundInterval);
      }
    };
  }, [callState.isActive, streamState.hasLocalStream]);

  // Enable/disable auto-enter Picture-in-Picture based on call state
  useEffect(() => {
    const setupAutoPip = async () => {
      try {
        const { pictureInPictureService } = await import('../../src/services/pictureInPicture.service');
        
        if (callState.isActive || streamState.hasLocalStream) {
          // Enable auto-enter PiP when call is active
          await pictureInPictureService.setAutoEnterPictureInPicture(true);
          logger.log('Auto-enter Picture-in-Picture enabled', {
            component: 'Call.index',
            action: 'setupAutoPip',
            callActive: callState.isActive,
            hasLocalStream: streamState.hasLocalStream
          });
        } else {
          // Disable auto-enter PiP when call is not active
          await pictureInPictureService.setAutoEnterPictureInPicture(false);
          
          // Check if we're currently in PiP mode and exit if so
          const isInPip = await pictureInPictureService.isInPictureInPictureMode();
          if (isInPip) {
            logger.log('Call ended while in PiP mode - PiP will exit when user interacts', {
              component: 'Call.index',
              action: 'setupAutoPip'
            });
            // Note: We can't programmatically exit PiP, but the flag is now disabled
            // so PiP won't be re-entered if user leaves app again
          }
          
          logger.log('Auto-enter Picture-in-Picture disabled', {
            component: 'Call.index',
            action: 'setupAutoPip'
          });
        }
      } catch (error) {
        logger.error('Failed to setup auto-enter Picture-in-Picture', {
          component: 'Call.index',
          action: 'setupAutoPip',
          error: error instanceof Error ? error.message : String(error)
        });
      }
    };

    setupAutoPip();
  }, [callState.isActive, streamState.hasLocalStream]);

  // Listen for Picture-in-Picture mode changes
  useEffect(() => {
    if (!callState.isActive) return;

    let pipListener: any = null;

    const setupPipListener = async () => {
      try {
        const { pictureInPictureService } = await import('../../src/services/pictureInPicture.service');
        pipListener = pictureInPictureService.addListener((isInPip: boolean) => {
          logger.log('Picture-in-Picture mode changed', {
            component: 'Call.index',
            action: 'pictureInPictureModeChanged',
            isInPip
          });

          // Handle PiP mode changes
          if (isInPip) {
            logger.log('Entered Picture-in-Picture mode', {
              component: 'Call.index',
              action: 'pictureInPictureModeChanged'
            });
          } else {
            logger.log('Exited Picture-in-Picture mode', {
              component: 'Call.index',
              action: 'pictureInPictureModeChanged'
            });
          }
        });
      } catch (error) {
        logger.error('Failed to setup Picture-in-Picture listener', {
          component: 'Call.index',
          action: 'setupPipListener',
          error: error instanceof Error ? error.message : String(error)
        });
      }
    };

    setupPipListener();

    return () => {
      if (pipListener) {
        pipListener.remove();
      }
    };
  }, [callState.isActive]);

  // Audio device routing - automatically route to Bluetooth when available
  useEffect(() => {
    // Run audio routing when:
    // 1. Call is active, OR
    // 2. We have a local stream (Step 1 - waiting), OR
    // 3. We're in any call step (step >= 1)
    const shouldRunAudioRouting = callState.isActive || streamState.hasLocalStream || step >= 1;
    
    if (!shouldRunAudioRouting || Platform.OS === 'web') {
      logger.debug('Audio routing skipped', {
        component: 'Call.index',
        action: 'audioRouting',
        callStateIsActive: callState.isActive,
        hasLocalStream: streamState.hasLocalStream,
        step: step,
        platform: Platform.OS
      });
      return;
    }

    logger.log('🎧 Starting audio device routing setup', {
      component: 'Call.index',
      action: 'audioRouting',
      callStateIsActive: callState.isActive,
      hasLocalStream: streamState.hasLocalStream,
      step: step,
      platform: Platform.OS
    });

    const setupAudioRouting = async (respectSpeakerState: boolean = true) => {
      try {
        // Try to access RTCAudioDevice from react-native-webrtc
        const webrtc = require('react-native-webrtc');
        const RTCAudioDevice = webrtc.RTCAudioDevice || webrtc.default?.RTCAudioDevice;
        
        if (!RTCAudioDevice || typeof RTCAudioDevice.getDevices !== 'function') {
          logger.warn('RTCAudioDevice API not available, using AudioModule fallback', {
            component: 'Call.index',
            action: 'setupAudioRouting'
          });
          
          // Use AudioModule for audio routing
          if (Platform.OS === 'android') {
            try {
              await AudioModule.setAudioModeAsync({
                allowsRecording: true,
                playsInSilentMode: true,
                interruptionMode: 'doNotMix',
                interruptionModeAndroid: 'doNotMix',
                shouldRouteThroughEarpiece: respectSpeakerState ? !isSpeakerEnabled : false,
              });
              logger.log('🎧 Audio mode configured (using AudioModule fallback)', {
                component: 'Call.index',
                action: 'setupAudioRouting',
                platform: Platform.OS,
                speakerEnabled: isSpeakerEnabled
              });
            } catch (audioError) {
              logger.warn('Could not configure audio mode', {
                component: 'Call.index',
                action: 'setupAudioRouting',
                error: audioError instanceof Error ? audioError.message : 'Unknown error'
              });
            }
          }
          return;
        }

        // Get available audio devices
        const devices = await RTCAudioDevice.getDevices();
        logger.log('🎤 Available audio devices:', {
          component: 'Call.index',
          action: 'setupAudioRouting',
          devicesCount: devices?.length || 0,
          devices: devices?.map((d: any) => ({ 
            type: d.type, 
            name: d.name,
            deviceId: d.deviceId || d.id 
          })) || [],
          speakerEnabled: isSpeakerEnabled
        });

        if (!devices || devices.length === 0) {
          logger.warn('⚠️ No audio devices found', {
            component: 'Call.index',
            action: 'setupAudioRouting'
          });
          return;
        }

        // Find Bluetooth/headset device
        const bluetoothDevice = devices.find((device: any) => {
          const deviceType = device.type;
          const deviceName = (device.name || '').toLowerCase();
          return (
            deviceType === 'BLUETOOTH' ||
            deviceType === 'BLUETOOTH_A2DP' ||
            deviceType === 2 ||
            deviceType === 3 ||
            deviceName.includes('bluetooth') ||
            deviceName.includes('headset') ||
            deviceName.includes('headphone')
          );
        });

        // Route audio based on speaker state and available devices
        if (typeof RTCAudioDevice.setDevice === 'function') {
          if (bluetoothDevice) {
            // Headset available - route based on speaker state
            if (respectSpeakerState && isSpeakerEnabled) {
              // Speaker ON - use speaker device instead of headset
              const speakerDevice = devices.find((device: any) => {
                const deviceType = device.type;
                return (
                  deviceType === 'SPEAKER' ||
                  deviceType === 1
                );
              });
              if (speakerDevice) {
                await RTCAudioDevice.setDevice(speakerDevice.deviceId || speakerDevice.id);
                logger.log('✅ Audio routed to SPEAKER (headset available but speaker ON)', {
                  component: 'Call.index',
                  action: 'setupAudioRouting',
                  deviceName: speakerDevice.name
                });
              }
            } else {
              // Speaker OFF - route to headset
              await RTCAudioDevice.setDevice(bluetoothDevice.deviceId || bluetoothDevice.id);
              logger.log('✅ Audio routed to HEADSET (speaker OFF)', {
                component: 'Call.index',
                action: 'setupAudioRouting',
                deviceName: bluetoothDevice.name
              });
            }
          } else {
            // No headset - route based on speaker state
            if (respectSpeakerState && isSpeakerEnabled) {
              // Speaker ON - route to speaker
              const speakerDevice = devices.find((device: any) => {
                const deviceType = device.type;
                return (
                  deviceType === 'SPEAKER' ||
                  deviceType === 1
                );
              });
              if (speakerDevice) {
                await RTCAudioDevice.setDevice(speakerDevice.deviceId || speakerDevice.id);
                logger.log('✅ Audio routed to SPEAKER (no headset, speaker ON)', {
                  component: 'Call.index',
                  action: 'setupAudioRouting',
                  deviceName: speakerDevice.name
                });
              }
            } else {
              // Speaker OFF - route to earpiece
              const earpieceDevice = devices.find((device: any) => {
                const deviceType = device.type;
                const deviceName = (device.name || '').toLowerCase();
                return (
                  deviceType === 'EARPIECE' ||
                  deviceType === 0 ||
                  deviceName.includes('earpiece')
                );
              });
              if (earpieceDevice) {
                await RTCAudioDevice.setDevice(earpieceDevice.deviceId || earpieceDevice.id);
                logger.log('✅ Audio routed to EARPIECE (no headset, speaker OFF)', {
                  component: 'Call.index',
                  action: 'setupAudioRouting',
                  deviceName: earpieceDevice.name
                });
              } else {
                logger.warn('⚠️ Earpiece device not found, using default', {
                  component: 'Call.index',
                  action: 'setupAudioRouting'
                });
              }
            }
          }

          // Set AudioModule for recording settings only (don't set shouldRouteThroughEarpiece when using RTCAudioDevice)
          await AudioModule.setAudioModeAsync({
            allowsRecording: true,
            playsInSilentMode: true,
            interruptionMode: 'doNotMix',
            interruptionModeAndroid: 'doNotMix',
            // Don't set shouldRouteThroughEarpiece when using RTCAudioDevice - let RTCAudioDevice control routing
          });
        }
      } catch (error) {
        logger.error('❌ Error setting up audio routing', {
          component: 'Call.index',
          action: 'setupAudioRouting',
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
      }
    };

    // Set up audio routing when call becomes active (respect current speaker state)
    setupAudioRouting(true);

    // Poll for device changes periodically - but respect speaker state
    const deviceCheckInterval = setInterval(async () => {
      try {
        const webrtc = require('react-native-webrtc');
        const RTCAudioDevice = webrtc.RTCAudioDevice || webrtc.default?.RTCAudioDevice;
        
        if (!RTCAudioDevice || typeof RTCAudioDevice.getDevices !== 'function') {
          return;
        }

        const devices = await RTCAudioDevice.getDevices();
        if (!devices || devices.length === 0) return;

        // Get current device
        let currentDevice = null;
        if (typeof RTCAudioDevice.getCurrentDevice === 'function') {
          currentDevice = await RTCAudioDevice.getCurrentDevice();
        }

        const bluetoothDevice = devices.find((device: any) => {
          const deviceType = device.type;
          const deviceName = (device.name || '').toLowerCase();
          return (
            deviceType === 'BLUETOOTH' ||
            deviceType === 'BLUETOOTH_A2DP' ||
            deviceType === 2 ||
            deviceType === 3 ||
            deviceName.includes('bluetooth') ||
            deviceName.includes('headset') ||
            deviceName.includes('headphone')
          );
        });

        if (!isSpeakerEnabled && typeof RTCAudioDevice.setDevice === 'function') {
          // Speaker is OFF - route to headset if available, otherwise earpiece
          if (bluetoothDevice) {
            // Headset available - route to headset
            const currentDeviceId = currentDevice?.deviceId || currentDevice?.id;
            const bluetoothDeviceId = bluetoothDevice.deviceId || bluetoothDevice.id;
            
            if (currentDeviceId !== bluetoothDeviceId) {
              await RTCAudioDevice.setDevice(bluetoothDeviceId);
              logger.log('🔄 Audio auto-switched to headset (speaker OFF, headset connected)', {
                component: 'Call.index',
                action: 'deviceCheckInterval',
                deviceName: bluetoothDevice.name
              });
            }
          } else {
            // No headset - route to earpiece
            const earpieceDevice = devices.find((device: any) => {
              const deviceType = device.type;
              const deviceName = (device.name || '').toLowerCase();
              return (
                deviceType === 'EARPIECE' ||
                deviceType === 0 ||
                deviceName.includes('earpiece')
              );
            });
            
            if (earpieceDevice) {
              const currentDeviceId = currentDevice?.deviceId || currentDevice?.id;
              const earpieceDeviceId = earpieceDevice.deviceId || earpieceDevice.id;
              
              if (currentDeviceId !== earpieceDeviceId) {
                await RTCAudioDevice.setDevice(earpieceDeviceId);
                logger.log('🔄 Audio auto-switched to earpiece (speaker OFF, no headset)', {
                  component: 'Call.index',
                  action: 'deviceCheckInterval',
                  deviceName: earpieceDevice.name
                });
              }
            }
          }
        }
      } catch (error) {
        // Ignore errors in polling to avoid spam
      }
    }, 2000); // Check every 2 seconds

    return () => {
      clearInterval(deviceCheckInterval);
    };
  }, [callState.isActive, streamState.hasLocalStream, step, isSpeakerEnabled]);

  // Step progression based on stream state
  useEffect(() => {
    if (isUnmounting.current) return;

    logger.debug('Step progression check', {
      component: 'Call.index',
      action: 'useEffect',
      step: step,
      hasLocalStream: streamState.hasLocalStream,
      hasRemoteStream: streamState.hasRemoteStream
    });

    if (step === 1 && streamState.hasLocalStream && !isUnmounting.current) {
      logger.debug('Local stream ready, moving to step 2', {
        component: 'Call.index',
        action: 'useEffect'
      });
      safeSetStep(2);
    } else if (step === 2 && streamState.hasRemoteStream && !isUnmounting.current) {
      logger.debug('Remote stream received, moving to step 3', {
        component: 'Call.index',
        action: 'useEffect'
      });
      safeSetStep(3);
    }
  }, [step, streamState.hasLocalStream, streamState.hasRemoteStream]);

  // console.log("🔄 CallManager REMOTE STREAM", remoteStream);

  // Handle call ended modal actions
  const handleActualEndCallInWaitingModal = async () => {
    logger.log('User clicked End Call on call ended modal', {
      component: 'Call.index',
      action: 'handleActualEndCallInWaitingModal',
      isSeeker: isAttendee,
      sessionId: currentSession?.sessionId,
      hasCurrentSession: !!currentSession
    });
    
    safeSetCallEndedModalVisible(false);
    
    // Only show rating modal to seeker
    if (isAttendee && currentSession) {
      // Store session data in ref BEFORE any async operations
      // This ensures modal can access session data even if Redux state changes
      sessionForModalRef.current = currentSession;
      
      logger.log('Setting modal visible for seeker', {
        component: 'Call.index',
        action: 'handleActualEndCallInWaitingModal',
        currentSessionExists: !!currentSession,
        sessionId: currentSession?.sessionId,
        isUnmounting: isUnmounting.current
      });
      
      // Use React's state batching - set both states together
      if (!isUnmounting.current) {
        setModalVisible(true);
      } else {
        logger.warn('Cannot set modal visible - component is unmounting', {
          component: 'Call.index',
          action: 'handleActualEndCallInWaitingModal'
        });
      }
      
      // End the call asynchronously after modal state is set
      // Don't await - let it run in background so modal can render first
      endCallFromCallManager(false, false, false).catch((error) => {
        logger.error('Error ending call', {
          component: 'Call.index',
          action: 'handleActualEndCallInWaitingModal',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      });
    } else {
      // Expert or no session - just navigate away
      await endCallFromCallManager(false);
      dispatch(clearCurrentSession());
      navigation.navigate('MainTabs');
    }
  };

  // Reusable function to clear the call-ended wait timer
  const clearCallEndedWaitTimer = () => {
    console.log('Clearing call ended wait timer', {
      component: 'Call.index',
      action: 'clearCallEndedWaitTimer',
      sessionId: currentSession?.sessionId,
      userId: userState?.userId || 'unknown',
      userName: `${userState?.firstName} ${userState?.lastName}` || 'Unknown'
    });
    
    // Clear the timer if it exists
    if (callEndedWaitTimerRef.current) {
      clearTimeout(callEndedWaitTimerRef.current);
      callEndedWaitTimerRef.current = null;
    }

    // Clear the start time ref and invalidate timer ID (this prevents timer callback from showing modal)
    callEndedWaitStartTimeRef.current = null;
    callEndedWaitTimerIdRef.current += 1; // Invalidate current timer ID
    
    // Force hide the modal immediately
    if (!isUnmounting.current) {
      setStillWaitingModalVisible(false);
    }
  };

  // Reusable function to start the call-ended wait timer
  // This will show the "still waiting" modal after the specified delay if the call screen is still active
  const startCallEndedWaitTimer = (delayMinutes: number = 1, actionContext: string = 'unknown') => {
    console.log('Starting call ended wait timer', {
      component: 'Call.index',
      action: 'startCallEndedWaitTimer',
      delayMinutes,
      actionContext,
      sessionId: currentSession?.sessionId
    });
    
    // Track when timer was started
    callEndedWaitStartTimeRef.current = new Date();
    
    // Clear any existing timer
    if (callEndedWaitTimerRef.current) {
      clearTimeout(callEndedWaitTimerRef.current);
    }

    // Generate unique timer ID to prevent stale callbacks
    callEndedWaitTimerIdRef.current += 1;
    const currentTimerId = callEndedWaitTimerIdRef.current;

    // Set timer to show "still waiting" popup after specified delay if call screen is still there
    callEndedWaitTimerRef.current = setTimeout(() => {
      console.log("🔄 CallManager CALL ENDED WAIT TIMER", callEndedWaitTimerRef.current, {
        component: 'Call.index',
        action: 'startCallEndedWaitTimer',
        actionContext,
        delayMinutes,
        sessionId: currentSession?.sessionId,
        userId: userState?.userId || 'unknown',
        userName: `${userState?.firstName} ${userState?.lastName}` || 'Unknown'
      });
      // Check if component is still mounted, call screen is still active, timer wasn't cleared, and this is still the current timer
      if (!isUnmounting.current && callEndedWaitStartTimeRef.current && callEndedWaitTimerRef.current && callEndedWaitTimerIdRef.current === currentTimerId) {
        // Check if call and callee are connected before showing the modal
        const peerConnection = webrtcService?.getPeerConnection();
        const iceConnectionState = peerConnection?.iceConnectionState;
        const isConnected = streamState.hasPeerConnection && 
                           streamState.hasRemoteStream && 
                           (iceConnectionState === 'connected' || iceConnectionState === 'completed');
        
        console.log('Connection status check', {
          hasPeerConnection: streamState.hasPeerConnection,
          hasRemoteStream: streamState.hasRemoteStream,
          iceConnectionState,
          isConnected
        });
        
        // Only show modal if call and callee are NOT connected
        if (!isConnected) {
          // Calculate waiting minutes
          const elapsedMs = Date.now() - callEndedWaitStartTimeRef.current.getTime();
          const elapsedMinutes = Math.floor(elapsedMs / (60 * 1000));

          console.log("🔄 CallManager ELAPSED MINUTES", elapsedMinutes);
          console.log("🔄 CallManager CALL ENDED WAIT START TIME", callEndedWaitStartTimeRef.current);
          
          logger.log('Showing still waiting modal after call ended wait - connection not established', {
            component: 'Call.index',
            action: 'startCallEndedWaitTimer',
            actionContext,
            elapsedMinutes,
            sessionId: currentSession?.sessionId,
            iceConnectionState,
            hasPeerConnection: streamState.hasPeerConnection,
            hasRemoteStream: streamState.hasRemoteStream
          });
          
          // Show the still waiting modal
          setStillWaitingModalVisible(true);
          setWaitingMinutes(elapsedMinutes);
        } else {
          logger.log('Skipping still waiting modal - call and callee are connected', {
            component: 'Call.index',
            action: 'startCallEndedWaitTimer',
            actionContext,
            sessionId: currentSession?.sessionId,
            iceConnectionState,
            hasPeerConnection: streamState.hasPeerConnection,
            hasRemoteStream: streamState.hasRemoteStream
          });
        }
      } else {
        console.log('Timer callback skipped - timer was cleared or component unmounted', {
          isUnmounting: isUnmounting.current,
          hasStartTime: !!callEndedWaitStartTimeRef.current,
          hasTimerRef: !!callEndedWaitTimerRef.current
        });
      }
    }, delayMinutes * 60 * 1000); // Convert minutes to milliseconds
  };

  const handleCallEndedWait = () => {
    logger.log('User clicked Wait on call ended modal', {
      component: 'Call.index',
      action: 'handleCallEndedWait',
      sessionId: currentSession?.sessionId
    });
    
    // Close the modal (call has not ended properly yet)
    safeSetCallEndedModalVisible(false);
    
    // Start the timer to show "still waiting" popup after 1 minute
    startCallEndedWaitTimer(1, 'handleCallEndedWait');
  };
  



  // Duration updates disabled - notification stays static

  // Cleanup effect for component unmount
  useEffect(() => {
    return () => {
      try {
        logger.debug('Component unmounting - cleaning up', {
          component: 'Call.index',
          action: 'useEffect',
          userId: userState?.userId || 'unknown',
          sessionId: currentSession?.sessionId
        });
        isUnmounting.current = true;
        
        logger.debug('Component cleanup completed', {
          component: 'Call.index',
          action: 'useEffect',
          userId: userState?.userId || 'unknown'
        });
      } catch (error) {
        logger.error('Error during component cleanup', {
          component: 'Call.index',
          action: 'useEffect',
          userId: userState?.userId || 'unknown',
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
        // Still set unmounting flag even if cleanup failed
        isUnmounting.current = true;
      }
    };
  }, []);


  const requestPermissions = async () => {
    try {
      // Request camera permission using PermissionsAndroid on Android
      if (Platform.OS === 'android') {
        if (!cameraPermission?.granted) {
          const cameraGranted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.CAMERA,
            {
              title: 'Camera Permission',
              message: 'This app needs access to your camera for video calls.',
              buttonNeutral: 'Ask Me Later',
              buttonNegative: 'Cancel',
              buttonPositive: 'OK',
            }
          );
          const isCameraGranted = cameraGranted === PermissionsAndroid.RESULTS.GRANTED;
          setCameraPermission({ granted: isCameraGranted });
          logger.debug('Camera permission requested (Android)', {
            component: 'Call.index',
            action: 'requestPermissions',
            granted: isCameraGranted
          });
        }

        // Request audio permission
        const audioGranted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'Microphone Permission',
            message: 'This app needs access to your microphone for voice calls.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        const isAudioGranted = audioGranted === PermissionsAndroid.RESULTS.GRANTED;
        setAudioPermission(isAudioGranted);
        logger.debug('Audio permission requested (Android)', {
          component: 'Call.index',
          action: 'requestPermissions',
          granted: isAudioGranted
        });
      } else {
        // On iOS, use vision-camera hook for camera permission if available
        if (!cameraPermission?.granted && requestCameraPermissionRef.current) {
          const cameraResult = await requestCameraPermissionRef.current();
          logger.debug('Camera permission requested (iOS)', {
            component: 'Call.index',
            action: 'requestPermissions',
            granted: cameraResult?.granted || false
          });
        }
        
        // On iOS, assume audio permission is granted (iOS will show system dialog when accessing mic)
        setAudioPermission(true);
        logger.debug('Audio permission set to true (iOS)', {
          component: 'Call.index',
          action: 'requestPermissions',
          platform: 'ios'
        });
      }

      // Media library permission - set to true as it's not needed for current functionality
      setMediaLibraryPermission(true);
      logger.debug('Media library permission set to true', {
        component: 'Call.index',
        action: 'requestPermissions'
      });

      // Audio mode is now handled by WebRTC, no need to set it manually
      // Initialize speaker state to enabled by default
      setIsSpeakerEnabled(true);

      logger.debug('All permissions configured', {
        component: 'Call.index',
        action: 'requestPermissions',
        cameraGranted: cameraPermission?.granted || false,
        audioGranted: audioPermission,
        mediaGranted: true
      });
    } catch (error) {
      logger.error('Error requesting permissions', {
        component: 'Call.index',
        action: 'requestPermissions',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  const toggleCamera = async () => {
    try {
      if (isUnmounting.current) return;

      const isEnabling = !isCameraEnabled;

      // Only check permission when trying to ENABLE camera, not when disabling
      if (isEnabling && !cameraPermission?.granted) {
        Alert.alert('Permission required', 'Camera permission is required to enable camera');
        return;
      }

      // Show loading animation when turning camera ON
      if (isEnabling) {
        safeSetIsCameraLoading(true);
      }

      await toggleLocalVideo(isEnabling);

      // Hide loading after a delay to show the process completion
      if (isEnabling) {
        setTimeout(() => {
          safeSetIsCameraLoading(false);
        }, 2000); // Keep loading for 2 seconds to show ICE restart process
      }
    } catch (error) {
      logger.error('Error toggling camera', {
        component: 'Call.index',
        action: 'toggleCamera',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      safeSetIsCameraLoading(false); // Hide loading on error
    }
  };

  const toggleMic = async () => {
    try {
      if (isUnmounting.current) return;

      const isEnabling = !isMicEnabled;

      // Only check permission when trying to ENABLE/unmute microphone, not when muting
      if (isEnabling && !audioPermission) {
        Alert.alert('Permission required', 'Microphone permission is required to enable microphone');
        return;
      }

      toggleLocalAudio(isEnabling);

      // Ensure audio is properly active after toggling
      if (isEnabling && webrtcService) {
        setTimeout(() => {
          webrtcService.ensureAudioActive();
        }, 100);
      }
    } catch (error) {
      logger.error('Error toggling microphone', {
        component: 'Call.index',
        action: 'toggleMic',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  const toggleSpeaker = async () => {
    if (isUnmounting.current) return;
    
    try {
      const newSpeakerState = !isSpeakerEnabled;
      setIsSpeakerEnabled(newSpeakerState);
      
      // Use audio manager for speaker control
      if (newSpeakerState) {
        await audioManager.enableSpeaker();
      } else {
        await audioManager.disableSpeaker();
      }
      
      // Try to use RTCAudioDevice for proper routing (Android)
      if (Platform.OS === 'android') {
        try {
          const webrtc = require('react-native-webrtc');
          const RTCAudioDevice = webrtc.RTCAudioDevice || webrtc.default?.RTCAudioDevice;
          
          if (RTCAudioDevice && typeof RTCAudioDevice.getDevices === 'function' && typeof RTCAudioDevice.setDevice === 'function') {
            const devices = await RTCAudioDevice.getDevices();
            
            if (devices && devices.length > 0) {
              // Check if there's a headset/Bluetooth device connected
              const bluetoothDevice = devices.find((device: any) => {
                const deviceType = device.type;
                const deviceName = (device.name || '').toLowerCase();
                return (
                  deviceType === 'BLUETOOTH' ||
                  deviceType === 'BLUETOOTH_A2DP' ||
                  deviceType === 2 ||
                  deviceType === 3 ||
                  deviceName.includes('bluetooth') ||
                  deviceName.includes('headset') ||
                  deviceName.includes('headphone')
                );
              });
              
              // Find speaker and earpiece devices
              const speakerDevice = devices.find((device: any) => {
                const deviceType = device.type;
                return (
                  deviceType === 'SPEAKER' ||
                  deviceType === 1
                );
              });
              
              const earpieceDevice = devices.find((device: any) => {
                const deviceType = device.type;
                const deviceName = (device.name || '').toLowerCase();
                return (
                  deviceType === 'EARPIECE' ||
                  deviceType === 0 ||
                  deviceName.includes('earpiece')
                );
              });
              
              if (bluetoothDevice) {
                // Headset is connected
                if (newSpeakerState) {
                  // Speaker ON - route to speaker device (NOT headset)
                  if (speakerDevice) {
                    await RTCAudioDevice.setDevice(speakerDevice.deviceId || speakerDevice.id);
                    logger.log('Speaker toggled - routed to SPEAKER (headset connected but speaker ON)', {
                      component: 'Call.index',
                      action: 'toggleSpeaker',
                      deviceName: speakerDevice.name
                    });
                  }
                } else {
                  // Speaker OFF - route to headset ONLY
                  await RTCAudioDevice.setDevice(bluetoothDevice.deviceId || bluetoothDevice.id);
                  logger.log('Speaker toggled - routed to HEADSET (speaker OFF)', {
                    component: 'Call.index',
                    action: 'toggleSpeaker',
                    deviceName: bluetoothDevice.name
                  });
                }
              } else {
                // No headset - route between speaker and earpiece
                if (newSpeakerState) {
                  // Speaker ON - route to speaker
                  if (speakerDevice) {
                    await RTCAudioDevice.setDevice(speakerDevice.deviceId || speakerDevice.id);
                    logger.log('Speaker toggled - routed to SPEAKER (no headset)', {
                      component: 'Call.index',
                      action: 'toggleSpeaker',
                      deviceName: speakerDevice.name
                    });
                  }
                } else {
                  // Speaker OFF - route to earpiece
                  if (earpieceDevice) {
                    await RTCAudioDevice.setDevice(earpieceDevice.deviceId || earpieceDevice.id);
                    logger.log('Speaker toggled - routed to EARPIECE (no headset, speaker OFF)', {
                      component: 'Call.index',
                      action: 'toggleSpeaker',
                      deviceName: earpieceDevice.name
                    });
                  } else {
                    logger.warn('Earpiece device not found for speaker toggle', {
                      component: 'Call.index',
                      action: 'toggleSpeaker'
                    });
                  }
                }
              }
              
              // Set AudioModule for recording settings only (don't set shouldRouteThroughEarpiece when using RTCAudioDevice)
              await AudioModule.setAudioModeAsync({
                allowsRecording: true,
                playsInSilentMode: true,
                interruptionMode: 'doNotMix',
                interruptionModeAndroid: 'doNotMix',
                // Don't set shouldRouteThroughEarpiece when using RTCAudioDevice - let RTCAudioDevice control routing
              });
              
              return; // Successfully used RTCAudioDevice, exit early
            }
          }
        } catch (rtcError) {
          logger.warn('RTCAudioDevice not available for speaker toggle, using AudioModule fallback', {
            component: 'Call.index',
            action: 'toggleSpeaker',
            error: rtcError instanceof Error ? rtcError.message : 'Unknown error'
          });
          // Fall through to AudioModule approach
        }
      }
      
      // Fallback: Use AudioModule for audio routing (iOS or if RTCAudioDevice fails)
      await AudioModule.setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
        interruptionMode: 'doNotMix',
        interruptionModeAndroid: 'doNotMix',
        shouldRouteThroughEarpiece: !newSpeakerState, // false = speaker, true = earpiece
      });
      
      logger.debug('Speaker toggled (using AudioModule fallback)', {
        component: 'Call.index',
        action: 'toggleSpeaker',
        newState: newSpeakerState ? 'ON (Speaker)' : 'OFF (Earpiece)'
      });
    } catch (error) {
      logger.error('Error toggling speaker', {
        component: 'Call.index',
        action: 'toggleSpeaker',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      // Revert state on error
      setIsSpeakerEnabled(!isSpeakerEnabled);
    }
  };

  const handleFlipCamera = async () => {
    if (isUnmounting.current) return;
    
    try {
      logger.debug('Flip camera button pressed', {
        component: 'Call.index',
        action: 'handleFlipCamera'
      });
      await flipCamera();
      // Update camera type after flip
      setTimeout(() => {
        setCurrentCameraType(getCurrentCameraType());
      }, 100);
      logger.debug('Camera flip completed successfully', {
        component: 'Call.index',
        action: 'handleFlipCamera'
      });
    } catch (error) {
      logger.error('Error flipping camera', {
        component: 'Call.index',
        action: 'handleFlipCamera',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      Alert.alert('Camera Error', 'Failed to flip camera. Please try again.');
    }
  };

  const stopCall = async () => {
    try {
      logger.log('User pressed end call button', {
        component: 'Call.index',
        action: 'stopCall',
        step: step,
        sessionId: currentSession?.sessionId
      });

      // Show confirmation modal for all steps
      safeSetEndCallModalVisible(true);
    } catch (error) {
      logger.error('Error showing end call modal', {
        component: 'Call.index',
        action: 'stopCall',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  // Handle end call confirmation whether to cut call or not
  const handleEndCallConfirmationInput = async () => {
    try {
      logger.log('User confirmed end call', {
        component: 'Call.index',
        action: 'handleEndCallConfirmationInput',
        step: step,
        sessionId: currentSession?.sessionId,
        isSeeker: isAttendee
      });

      safeSetEndCallModalVisible(false);

      // End the call - trigger feedback only if connected (step 3) and user is seeker
      const shouldTriggerFeedback = step === 3 && isAttendee; // Only seeker can give feedback
      await endCallFromCallManager(shouldTriggerFeedback, false, false);
      
      // If seeker ended the call, show the call ended modal first
      // The onUserEndedCall callback will handle showing the modal
      if (shouldTriggerFeedback) {
        setModalVisible(true);
        // The modal will be shown via onUserEndedCall callback
        // Don't clear session or navigate yet - wait for modal interaction
      } else {
        // For expert or if not connected, just end and navigate
        dispatch(clearCurrentSession());
        navigation.navigate('MainTabs');
      }
      
    } catch (error) {
      logger.error('Error ending call', {
        component: 'Call.index',
        action: 'handleEndCallConfirmationInput',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  // Handle end call cancellation
  const handleEndCallCancel = async() => {
    safeSetEndCallModalVisible(false);
    logger.debug('User cancelled end call', {
      component: 'Call.index',
      action: 'handleEndCallCancel'
    });
  };

  React.useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.5,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  // Timer ripple animation effect - only when call is active (step >= 2)
  useEffect(() => {
    if (step >= 2 && callState.isActive) {
      // Start ripple animations
      const startRipple = (animValue: Animated.Value, delay: number) => {
        return Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.parallel([
              Animated.timing(animValue, {
                toValue: 1,
                duration: 2000,
                useNativeDriver: true,
              }),
              Animated.timing(animValue, {
                toValue: 0,
                duration: 0,
                useNativeDriver: true,
              }),
            ]),
          ])
        );
      };

      const ripple1 = startRipple(timerRippleAnim1, 0);
      const ripple2 = startRipple(timerRippleAnim2, 666);
      const ripple3 = startRipple(timerRippleAnim3, 1332);

      ripple1.start();
      ripple2.start();
      ripple3.start();

      return () => {
        ripple1.stop();
        ripple2.stop();
        ripple3.stop();
        timerRippleAnim1.setValue(0);
        timerRippleAnim2.setValue(0);
        timerRippleAnim3.setValue(0);
      };
    } else {
      // Reset animations when call is not active
      timerRippleAnim1.setValue(0);
      timerRippleAnim2.setValue(0);
      timerRippleAnim3.setValue(0);
    }
  }, [step, callState.isActive]);

  // Removed auto-hide - controls only toggle on click now

  // Sync animated values when controlsVisible or sessionNotStarted changes
  useEffect(() => {
    const shouldShow = controlsVisible || sessionNotStarted;
    Animated.parallel([
      Animated.timing(controlsOpacity, {
        toValue: shouldShow ? 1 : 0,
        duration: 250,
        easing: Easing.bezier(0.4, 0.0, 0.2, 1), // Smooth easing curve
        useNativeDriver: true,
      }),
      Animated.timing(controlsTranslateY, {
        toValue: shouldShow ? 0 : 20,
        duration: 250,
        easing: Easing.bezier(0.4, 0.0, 0.2, 1), // Smooth easing curve
        useNativeDriver: true,
      }),
    ]).start();
  }, [controlsVisible, sessionNotStarted]);

  // Handle screen tap to toggle controls
  const handleScreenTap = () => {
    // Always allow toggling controls on tap
    setControlsVisible(!controlsVisible);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Calculate call duration from session start date instead of callState.callDuration
  const [callDurationFromStart, setCallDurationFromStart] = useState(0);
  
  useEffect(() => {
    if (!currentSession?.time || !currentSession?.date) {
      setCallDurationFromStart(callState.callDuration);
      return;
    }
    
    const parsedTime = parseSessionTime(currentSession.time, currentSession.date);
    if (!parsedTime) {
      setCallDurationFromStart(callState.callDuration);
      return;
    }
    
    const updateDuration = () => {
      const now = Date.now();
      const startTime = parsedTime.startDate.getTime();
      const durationSeconds = Math.floor((now - startTime) / 1000);
      
      // Only use calculated duration if it's positive (session has started)
      if (durationSeconds > 0) {
        setCallDurationFromStart(durationSeconds);
      } else {
        setCallDurationFromStart(callState.callDuration);
      }
    };
    
    // Update immediately
    updateDuration();
    
    // Update every second to show real-time duration
    const interval = setInterval(updateDuration, 1000);
    
    return () => clearInterval(interval);
  }, [currentSession?.time, currentSession?.date, callState.callDuration]);

  // Handle Leave Session from modals (same as end call)
  const handleLeaveSession = async () => {
    try {
      logger.log('User chose to leave session from modal', {
        component: 'Call.index',
        action: 'handleLeaveSession',
        step: step,
        sessionId: currentSession?.sessionId
      });

      // Close modals
      setStillWaitingModalVisible(false);
      setSessionEndingSoonModalVisible(false);
      sessionEndingSoonModalShownRef.current = false;
      // Clear call-ended wait ref when user leaves
      callEndedWaitStartTimeRef.current = null;

      // End the call and clear session
      await endCallFromCallManager(false, false, false); // Don't trigger feedback for modal leave
      dispatch(clearCurrentSession());
      navigation.navigate('MainTabs');
    } catch (error) {
      logger.error('Error leaving session', {
        component: 'Call.index',
        action: 'handleLeaveSession',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  // Handle Continue Waiting
  const handleContinueWaiting = () => {
    setStillWaitingModalVisible(false);
    // Clear call-ended wait ref when user continues waiting
    callEndedWaitStartTimeRef.current = null;
    logger.debug('User chose to continue waiting', {
      component: 'Call.index',
      action: 'handleContinueWaiting'
    });
    // Start the timer to show "still waiting" popup after 1 minute
    startCallEndedWaitTimer(1, 'handleContinueWaiting');
  };

  // Handle Continue from Session Ending Soon modal
  const handleContinueSession = () => {
    setSessionEndingSoonModalVisible(false);
    logger.debug('User chose to continue session', {
      component: 'Call.index',
      action: 'handleContinueSession'
    });
  };

  // Generalized modal component that works across all steps - memoized to prevent blinking
  // Only re-create when modal visibility states or essential props change
  const callModalsJSX = React.useMemo(() => (
    <>
      {/* Call Ended Modal - shown when user or peer ends the call */}
      <CallEndedModal
        visible={callEndedModalVisible}
        onEndCall={handleActualEndCallInWaitingModal}
        onWait={handleCallEndedWait}
        userName={currentSession?.name || ""}
        isUserEnded={isUserEndedCall}
        isExpert={isExpert || false}
      />

      {/* Session Completed Modal - shown to seeker after call ended modal */}
      <SessionCompletedModal
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          dispatch(clearCurrentSession());
          navigation.navigate('MainTabs');
        }}
      />

      {/* End Call Confirmation Modal */}
      <EndCallConfirmationModal
        visible={endCallModalVisible}
        onConfirm={handleEndCallConfirmationInput}
        onCancel={handleEndCallCancel}
        isConnected={step >= 3}
      />

      {/* Session Timer Modals */}
      <StillWaitingModal
        visible={stillWaitingModalVisible}
        onLeaveSession={handleLeaveSession}
        onContinueWaiting={handleContinueWaiting}
        waitingMinutes={waitingMinutes}
      />
      <SessionEndingSoonModal
        visible={sessionEndingSoonModalVisible}
        onLeaveSession={handleLeaveSession}
        onContinue={handleContinueSession}
        remainingMinutes={remainingMinutes}
      />
    </>
  ), [
    // Only include values that affect modal visibility/display
    callEndedModalVisible,
    modalVisible,
    endCallModalVisible,
    stillWaitingModalVisible,
    sessionEndingSoonModalVisible,
    currentSession?.name,
    isUserEndedCall,
    step,
    waitingMinutes,
    remainingMinutes
  ]);

  // Guard against missing session data
  if (!currentSession && !modalVisible) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
        <StatusBar backgroundColor={COLORS.background} barStyle="light-content" />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: COLORS.titleWhite, fontSize: 18, textAlign: 'center' }}>
            Loading session data...
          </Text>
          <Text style={{ color: COLORS.supportText, fontSize: 14, textAlign: 'center', marginTop: 10 }}>
            Please wait while we prepare your call.
          </Text>
        </View>
        {/* Generalized Modals - available across all steps */}
        {callModalsJSX}
      </SafeAreaView>
    );
  }

  // Step 1: Waiting UI
  if (step === 1) {
    // Debug log for orientation
    logger.debug('Step 1 render', {
      component: 'Call.index',
      action: 'render',
      step: 1,
      orientation,
      screenWidth: screenData.width,
      screenHeight: screenData.height
    });
    
    // Landscape layout for Step 1
    if (orientation === 'landscape') {
      return (
        <>
        <TouchableOpacity 
          activeOpacity={1}
          onPress={handleScreenTap}
          style={{ flex: 1, backgroundColor: COLORS.background }} 
          {...panResponder.panHandlers}
        >
          {/* Global Toast */}
          <Toast visible={toastVisible} message={toastMessage} type={toastType} />
          <StatusBar hidden={!systemUIVisible} backgroundColor={COLORS.background} barStyle="light-content" translucent />
          
          {/* Top Banner */}
          <View style={[styles.landscapeTopBanner, { top: systemUIVisible ? 40 : 8 }]}>
            <View style={{
              backgroundColor: COLORS.buttonBackground,
              borderRadius: 20,
              paddingHorizontal: 12,
              paddingVertical: 6,
            }}>
              <Text style={styles.landscapeTopBannerText}>
                Waiting for {remoteParticipantName}...
              </Text>
            </View>
          </View>

          {/* Split Screen */}
          <View style={styles.landscapeContainer}>
            {/* Left Video Feed - Local */}
            <View style={styles.landscapeVideoLeft}>
              {isCameraEnabled && cameraPermission?.granted && streamState.hasLocalStream ? (
                <>
                  <RTCView
                    streamURL={localStream?.toURL()}
                    style={{ width: '100%', height: '100%', backgroundColor: 'black' }}
                    objectFit="cover"
                    mirror={currentCameraType === 'front'}
                  />
                  <TouchableOpacity 
                    style={styles.landscapeFlipCameraButton}
                    onPress={handleFlipCamera}
                  >
                    <Image 
                      source={CameraImage} 
                      style={styles.flipCameraIcon} 
                      resizeMode="contain" 
                    />
                  </TouchableOpacity>
                </>
              ) : (
                <View style={[styles.avatarContainer, { flex: 1 }]}>
                  {renderUserAvatar(userState.profilePicture?.url)}
                  <TouchableOpacity 
                    style={styles.landscapeFlipCameraButton}
                    onPress={handleFlipCamera}
                  >
                    <Image 
                      source={CameraImage} 
                      style={styles.flipCameraIcon} 
                      resizeMode="contain" 
                    />
                  </TouchableOpacity>
                </View>
              )}
              <View style={styles.landscapeBadge}>
                {renderUserNameWithLoading(userState.firstName || '', userState.lastName || '', isCameraLoading, ' (Local)', 'step1-landscape-local')}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' }}>
                  <Text style={styles.badgeRole}>
                    {isExpert ? "( Expert )" : "(Attendee)"}
                  </Text>
                  {isMicEnabled ? (
                    <Icon name="mic" size={18} color="#fff" style={{ marginLeft: 4 }} />
                  ) : (
                    <Icon name="mic-off" size={18} color="#ff4444" style={{ marginLeft: 4 }} />
                  )}
                </View>
              </View>
            </View>

            {/* Right Video Feed - Waiting/Remote */}
            <View style={styles.landscapeVideoRight}>
              {streamState.hasRemoteStream && peerMediaState.isCameraEnabled ? (
                <>
                  <RTCView
                    streamURL={remoteStream.toURL()}
                    style={{ width: '100%', height: '100%', backgroundColor: 'black' }}
                    objectFit="cover"
                    mirror={true}
                  />
                  <View style={styles.landscapeBadge}>
                    <Text style={styles.badgeName}>{remoteParticipantName}</Text>
                    <Text style={styles.badgeRole}>{isAttendee ? "( Expert )" : "(Attendee)"}</Text>
                  </View>
                </>
              ) : (
                <>
                  <View style={[styles.avatarContainer, { justifyContent: 'center', alignItems: 'center', flex: 1 }]}>
                    <Animated.View
                      style={{
                        position: 'absolute',
                        width: 120,
                        height: 120,
                        borderRadius: 60,
                        backgroundColor: '#6c4fff33',
                        transform: [{ scale: pulseAnim }],
                        opacity: pulseAnim.interpolate({
                          inputRange: [1, 1.5],
                          outputRange: [0.7, 0],
                        }),
                      }}
                    />
                    <View
                      style={{
                        width: 70,
                        height: 70,
                        borderRadius: 50,
                        borderWidth: 3,
                        borderColor: '#6c4fff',
                        justifyContent: 'center',
                        alignItems: 'center',
                        backgroundColor: '#231d43',
                      }}
                    >
                      {renderUserAvatar(otherParticipantAvatar || currentSession?.avatar, 60)}
                    </View>
                  </View>
                  {/* Waiting text overlay */}
                  <View style={{
                    position: 'absolute',
                    top: '30%',
                    alignSelf: 'center',
                    backgroundColor: 'rgba(26, 21, 54, 0.9)',
                    borderRadius: 12,
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    zIndex: 40,
                  }}>
                    <Text style={{
                      color: COLORS.titleWhite,
                      fontSize: 14,
                      fontWeight: '500',
                      textAlign: 'center',
                    }}>
                      Waiting for {remoteParticipantName}...
                    </Text>
                  </View>
                  <View style={styles.landscapeBadge}>
                    <Text style={styles.badgeName}>{remoteParticipantName}</Text>
                    <Text style={styles.badgeRole}>{isAttendee ? "( Expert )" : "(Attendee)"}</Text>
                  </View>
                </>
              )}
            </View>
          </View>

          {/* Bottom Control Bar */}
          <Animated.View style={[styles.landscapeControls, {
            opacity: controlsOpacity,
            transform: [{ translateY: controlsTranslateY }],
            pointerEvents: (controlsVisible || sessionNotStarted) ? 'auto' : 'none',
            justifyContent: 'space-around',
          }]}>
            <ControlButton
              icon={
                <Icon 
                  name={isMicEnabled ? "mic" : "mic-off"} 
                  size={24} 
                  color={isMicEnabled ? '#fff' : '#ff4444'} 
                />
              }
              label={isMicEnabled ? "Mute" : "Unmute"}
              onPress={toggleMic}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={SpeakerImage} style={{ width: 24, height: 24, tintColor: isSpeakerEnabled ? '#4CAF50' : '#fff' }} resizeMode="contain" />}
              label="Speaker"
              onPress={toggleSpeaker}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={FilledChat} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
              label="Chat"
              onPress={async () => {
                if (currentSession?.sessionId && accessToken) {
                  try {
                    logger.log('Chat button pressed from video call', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '1-landscape',
                      sessionId: currentSession.sessionId
                    });
                    
                    const chatItem = {
                      id: currentSession.sessionId.toString(),
                      name: currentSession.name || 'Unknown',
                      avatar: currentSession.avatar || '',
                      lastMessage: '',
                      timestamp: '',
                      unreadCount: 0,
                      isOnline: false,
                      isVerified: false,
                      isRead: true,
                      roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                      sessionId: Number(currentSession.sessionId),
                      messageType: 'text' as const,
                    };
                    
                    logger.debug('Generated chat item for navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '1-landscape',
                      roomCode: chatItem.roomCode,
                      sessionId: currentSession.sessionId
                    });
                    
                    // Import and ensure socket connection before joining
                    const { chatSocketService } = await import('../../src/socketService');
                    
                    // Check if socket is connected, if not, connect it
                    if (!chatSocketService.isConnected()) {
                      logger.log('Socket not connected, connecting before chat navigation', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '1-landscape',
                        sessionId: currentSession.sessionId
                      });
                      await chatSocketService.connectToChatSocket(accessToken);
                      logger.log('Socket connected successfully', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '1-landscape',
                        sessionId: currentSession.sessionId
                      });
                    } else {
                      logger.debug('Socket already connected', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '1-landscape',
                        sessionId: currentSession.sessionId
                      });
                    }
                    
                    // Join chat session before setting selectedChat and navigating
                    logger.debug('Joining chat session before navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '1-landscape',
                      sessionId: currentSession.sessionId
                    });
                    await chatSocketService.joinChatSession(Number(currentSession.sessionId));
                    logger.log('Successfully joined chat session', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '1-landscape',
                      sessionId: currentSession.sessionId
                    });
                    
                    // Set selectedChat AFTER socket is ready
                    dispatch(setSelectedChat(chatItem));
                    
                    // Navigate to chat page
                    navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                  } catch (error) {
                    logger.error('Failed to setup chat session before navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '1-landscape',
                      sessionId: currentSession.sessionId,
                      error: error instanceof Error ? error.message : 'Unknown error',
                      errorStack: error instanceof Error ? error.stack : undefined
                    });
                    // Still navigate even if socket setup fails - chat screen will retry
                    const chatItem = {
                      id: currentSession.sessionId.toString(),
                      name: currentSession.name || 'Unknown',
                      avatar: currentSession.avatar || '',
                      lastMessage: '',
                      timestamp: '',
                      unreadCount: 0,
                      isOnline: false,
                      isVerified: false,
                      isRead: true,
                      roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                      sessionId: Number(currentSession.sessionId),
                      messageType: 'text' as const,
                    };
                    dispatch(setSelectedChat(chatItem));
                    navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                  }
                }
              }}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={FilledVideo} style={{ width: 24, height: 24, tintColor: isCameraEnabled ? '#fff' : '#ff4444' }} resizeMode="contain" />}
              label={isCameraEnabled ? "Camera" : "Off"}
              onPress={toggleCamera}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={CallEndImage} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
              label="End"
              color="#5539CC"
              onPress={stopCall}
            />
          </Animated.View>
          </TouchableOpacity>
          {callModalsJSX}
          </>
      );
    }

    // Portrait layout for Step 1
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
        {/* Global Toast - visible in all steps */}
        <Toast visible={toastVisible} message={toastMessage} type={toastType} />
        <StatusBar backgroundColor={COLORS.background} barStyle="light-content" />
        <TouchableOpacity 
          activeOpacity={1}
          onPress={handleScreenTap}
          style={{ flex: 1 }}
        >
        <View style={[styles.mainImage, { overflow: 'hidden', position: 'relative' }]}>
          <View style={styles.avatarContainer}>
            {renderUserAvatar(userState.profilePicture?.url)}
          </View>

          {/* Flip Camera Button - Top Right Corner */}
          <TouchableOpacity 
            style={styles.flipCameraButton}
            onPress={handleFlipCamera}
          >
            <Image 
              source={CameraImage} 
              style={styles.flipCameraIcon} 
              resizeMode="contain" 
            />
          </TouchableOpacity>

          {streamState.hasLocalStream && (
            <View style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: [{ translateX: -75 }, { translateY: -25 }],
              backgroundColor: 'rgba(76, 175, 80, 0.9)',
              paddingHorizontal: 20,
              paddingVertical: 10,
              borderRadius: 25,
              borderWidth: 2,
              borderColor: '#4CAF50',
            }}>
              <Text style={{ color: '#fff', fontSize: 14, fontWeight: 'bold', textAlign: 'center' }}>
                🎥 LIVE WebRTC
              </Text>
            </View>
          )}
          <View style={[styles.badge, { left: 14, bottom: 12 }]}>
            {renderUserNameWithLoading(userState.firstName || '', userState.lastName || '', isCameraLoading, ' (Local)', 'step1-local')}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' }}>
              <Text style={styles.badgeRole}>{isExpert ? "( Expert )" : "(Attendee)"}</Text>
              {isMicEnabled ? (
                <Icon name="mic" size={18} color="#fff" style={{ marginLeft: 4 }} />
              ) : (
                <Icon name="mic-off" size={18} color="#ff4444" style={{ marginLeft: 4 }} />
              )}
            </View>
          </View>

          <View style={{
            position: 'absolute',
            top: 16,
            right: 16,
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: 'rgba(0,0,0,0.7)',
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 20,
          }}>
            <View style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: streamState.hasLocalStream ? '#4CAF50' : '#ff4444',
              marginRight: 6,
            }} />
            <Text style={{
              color: '#fff',
              fontSize: 12,
              fontWeight: '500',
            }}>
              {streamState.hasLocalStream ? 'WebRTC Active' : 'WebRTC Inactive'}
            </Text>
          </View>
        </View>
        <View style={[styles.waitingBox, { overflow: 'hidden', position: 'relative' }]}>
          <Text style={styles.waitingText}>Waiting for {remoteParticipantName}...</Text>
          <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View
              style={{
                position: 'absolute',
                width: 120,
                height: 120,
                borderRadius: 60,
                backgroundColor: '#6c4fff33',
                transform: [{ scale: pulseAnim }],
                opacity: pulseAnim.interpolate({
                  inputRange: [1, 1.5],
                  outputRange: [0.7, 0],
                }),
              }}
            />
            <View
              style={{
                width: 70,
                height: 70,
                borderRadius: 50,
                borderWidth: 3,
                borderColor: '#6c4fff',
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: '#231d43',
                shadowOpacity: 0.5,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 0 },
                elevation: 2,
              }}
            >
              {(streamState.hasRemoteStream && peerMediaState.isCameraEnabled) && (
                <View style={[{ overflow: 'hidden', position: 'relative' }]}>
                  <RTCView
                    streamURL={remoteStream.toURL()}
                    style={{ width: '100%', height: '100%', backgroundColor: 'black' }}
                    objectFit="cover"
                    mirror={true}
                  />

                  <View style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: [{ translateX: -75 }, { translateY: -25 }],
                    backgroundColor: 'rgba(33, 150, 243, 0.9)',
                    paddingHorizontal: 20,
                    paddingVertical: 10,
                    borderRadius: 25,
                    borderWidth: 2,
                    borderColor: '#2196F3',
                  }}>
                    <Text style={{ color: '#fff', fontSize: 14, fontWeight: 'bold', textAlign: 'center' }}>
                      🎬 REMOTE WebRTC
                    </Text>
                  </View>

                  <View style={[styles.badge, { left: 14, bottom: 12 }]}>
                    <Text style={styles.badgeName}>{remoteParticipantName}</Text>
                    <Text style={styles.badgeRole}>{isAttendee ? "( Expert )" : "(Attendee)"}
                    </Text>
                  </View>

                  <View style={{
                    position: 'absolute',
                    top: 16,
                    right: 16,
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: 'rgba(0,0,0,0.7)',
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 20,
                  }}>
                    <View style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: streamState.hasRemoteStream ? '#4CAF50' : '#ff4444',
                      marginRight: 6,
                    }} />
                    <Text style={{
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: '500',
                    }}>
                      {streamState.hasRemoteStream ? 'WebRTC Remote Active' : 'Remote Inactive'}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </View>
          <View style={[styles.badge, { left: 14, bottom: 52 }]}>
            <Text style={styles.badgeName}>{remoteParticipantName}</Text>
            <Text style={styles.badgeRole}>{isAttendee ? "( Expert )" : "(Attendee)"}
            </Text>
          </View>
        </View>
        <Animated.View style={[{
          flexDirection: 'row',
          backgroundColor: '#100A2C',
          borderRadius: 16,
          padding: 8,
          marginHorizontal: 10,
          marginBottom: 24,
          marginTop: -60,
          shadowColor: '#D8CFFF80',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.5,
          shadowRadius: 2,
          elevation: 2,
          justifyContent: 'space-between',
        }, {
          opacity: controlsOpacity,
          transform: [{ translateY: controlsTranslateY }],
          pointerEvents: (controlsVisible || sessionNotStarted) ? 'auto' : 'none',
        }]}>
              <ControlButton
                icon={
                  <Icon 
                    name={isMicEnabled ? "mic" : "mic-off"} 
                    size={24} 
                    color={isMicEnabled ? '#fff' : '#ff4444'} 
                  />
                }
                label={isMicEnabled ? "Mute" : "Unmute"}
                onPress={toggleMic}
                color={isMicEnabled ? undefined : undefined}
                disabled={sessionNotStarted}
              />
          <ControlButton
            icon={<Image source={SpeakerImage} style={{ width: 24, height: 24, tintColor: isSpeakerEnabled ? '#4CAF50' : '#fff' }} resizeMode="contain" />}
            label="Speaker"
            onPress={toggleSpeaker}
            color={isSpeakerEnabled ? undefined : undefined}
            disabled={sessionNotStarted}
          />
          <ControlButton
            icon={<Image source={FilledChat} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
            label="Chat"
            onPress={async () => {
              if (currentSession?.sessionId && accessToken) {
                try {
                  logger.log('Chat button pressed from video call', {
                    component: 'Call.index',
                    action: 'handleChatPress',
                    step: '1-portrait',
                    sessionId: currentSession.sessionId
                  });
                  
                  // Create chat item object for Redux
                  const chatItem = {
                    id: currentSession.sessionId.toString(),
                    name: currentSession.name || 'Unknown',
                    avatar: currentSession.avatar || '',
                    lastMessage: '',
                    timestamp: '',
                    unreadCount: 0,
                    isOnline: false,
                    isVerified: false,
                    isRead: true,
                    roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                    sessionId: Number(currentSession.sessionId),
                    messageType: 'text' as const,
                  };
                  
                  logger.debug('Generated room code', {
                    component: 'Call.index',
                    action: 'handleChatPress',
                    step: '1-portrait',
                    roomCode: chatItem.roomCode,
                    sessionId: currentSession.sessionId
                  });
                  logger.debug('Session details', {
                    component: 'Call.index',
                    action: 'handleChatPress',
                    step: '1-portrait',
                    sessionId: currentSession.sessionId,
                    clientId: currentSession.clientId,
                    expertId: currentSession.expertId,
                    currentUserId: userState.userId
                  });
                  
                  // Import and ensure socket connection before joining
                    const { chatSocketService } = await import('../../src/socketService');
                  
                  // Check if socket is connected, if not, connect it
                  if (!chatSocketService.isConnected()) {
                    logger.log('Socket not connected, connecting before chat navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '1-portrait',
                      sessionId: currentSession.sessionId
                    });
                    await chatSocketService.connectToChatSocket(accessToken);
                    logger.log('Socket connected successfully', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '1-portrait',
                      sessionId: currentSession.sessionId
                    });
                  } else {
                    logger.debug('Socket already connected', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '1-portrait',
                      sessionId: currentSession.sessionId
                    });
                  }
                  
                  // Join chat session before setting selectedChat and navigating
                  logger.debug('Joining chat session before navigation', {
                    component: 'Call.index',
                    action: 'handleChatPress',
                    step: '1-portrait',
                    sessionId: currentSession.sessionId
                  });
                  await chatSocketService.joinChatSession(Number(currentSession.sessionId));
                  logger.log('Successfully joined chat session', {
                    component: 'Call.index',
                    action: 'handleChatPress',
                    step: '1-portrait',
                    sessionId: currentSession.sessionId
                  });
                  
                  // Set selected chat in Redux AFTER socket is ready
                  dispatch(setSelectedChat(chatItem));
                  
                  // Navigate to chat page
                  navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                } catch (error) {
                  logger.error('Failed to setup chat session before navigation', {
                    component: 'Call.index',
                    action: 'handleChatPress',
                    step: '1-portrait',
                    sessionId: currentSession.sessionId,
                    error: error instanceof Error ? error.message : 'Unknown error',
                    errorStack: error instanceof Error ? error.stack : undefined
                  });
                  // Still navigate even if socket setup fails - chat screen will retry
                  const chatItem = {
                    id: currentSession.sessionId.toString(),
                    name: currentSession.name || 'Unknown',
                    avatar: currentSession.avatar || '',
                    lastMessage: '',
                    timestamp: '',
                    unreadCount: 0,
                    isOnline: false,
                    isVerified: false,
                    isRead: true,
                    roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                    sessionId: Number(currentSession.sessionId),
                    messageType: 'text' as const,
                  };
                  dispatch(setSelectedChat(chatItem));
                  navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                }
              }
            }}
            disabled={sessionNotStarted}
          />
          <ControlButton
            icon={<Image source={FilledVideo} style={{ width: 24, height: 24, tintColor: isCameraEnabled ? '#fff' : '#ff4444' }} resizeMode="contain" />}
            label={isCameraEnabled ? "Camera" : "Off"}
            onPress={toggleCamera}
            color={isCameraEnabled ? undefined : undefined}
            disabled={sessionNotStarted}
          />
          <ControlButton
            icon={<Image source={CallEndImage} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
            label="End"
            color="#5539CC"
            onPress={stopCall}
          />
        </Animated.View>
        </TouchableOpacity>
        {/* Generalized Modals - available across all steps */}
        {callModalsJSX}
      </SafeAreaView>
    );
  }

  // Step 2: In Call UI
  if (step === 2) {
    // Debug log for orientation
    logger.debug('Step 2 render', {
      component: 'Call.index',
      action: 'render',
      step: 2,
      orientation,
      screenWidth: screenData.width,
      screenHeight: screenData.height
    });
    
    // Landscape layout for Step 2
    if (orientation === 'landscape') {
      return (
        <TouchableOpacity 
          activeOpacity={1}
          onPress={handleScreenTap}
          style={{ flex: 1, backgroundColor: COLORS.background }} 
          {...panResponder.panHandlers}
        >
          {/* Global Toast */}
          <Toast visible={toastVisible} message={toastMessage} type={toastType} />
          <StatusBar hidden={!systemUIVisible} backgroundColor={COLORS.background} barStyle="light-content" translucent />
          
          {/* Top Banner */}
          <View 
            style={[styles.landscapeTopBanner, { top: systemUIVisible ? 40 : 8 }]}
            pointerEvents="none"
          >
            <TimerChip
              duration={formatTime(callDurationFromStart)}
              isActive={step >= 2 && callState.isActive}
              rippleAnim1={timerRippleAnim1}
              rippleAnim2={timerRippleAnim2}
              rippleAnim3={timerRippleAnim3}
            />
          </View>

          {/* Split Screen */}
          <View style={styles.landscapeContainer} pointerEvents="box-none">
            {/* Left Video Feed - Local */}
            <View style={styles.landscapeVideoLeft} pointerEvents="box-none">
              {isCameraEnabled && cameraPermission?.granted && streamState.hasLocalStream ? (
                <>
                  <RTCView
                    streamURL={localStream?.toURL()}
                    style={{ width: '100%', height: '100%', backgroundColor: 'black' }}
                    objectFit="cover"
                    mirror={currentCameraType === 'front'}
                    pointerEvents="none"
                  />
                  <TouchableOpacity 
                    style={styles.landscapeFlipCameraButton}
                    onPress={handleFlipCamera}
                  >
                    <Image 
                      source={CameraImage} 
                      style={styles.flipCameraIcon} 
                      resizeMode="contain" 
                    />
                  </TouchableOpacity>
                </>
              ) : (
                <View style={[styles.avatarContainer, { flex: 1 }]} pointerEvents="box-none">
                  {renderUserAvatar(userState.profilePicture?.url)}
                  <TouchableOpacity 
                    style={styles.landscapeFlipCameraButton}
                    onPress={handleFlipCamera}
                  >
                    <Image 
                      source={CameraImage} 
                      style={styles.flipCameraIcon} 
                      resizeMode="contain" 
                    />
                  </TouchableOpacity>
                </View>
              )}
              <View style={styles.landscapeBadge}>
                {renderUserNameWithLoading(userState.firstName || '', userState.lastName || '', isCameraLoading, '', 'step2-landscape-local')}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' }}>
                  <Text style={styles.badgeRole}>
                    {isExpert ? "( Expert )" : "(Attendee)"}
                  </Text>
                  {isMicEnabled ? (
                    <Icon name="mic" size={18} color="#fff" style={{ marginLeft: 4 }} />
                  ) : (
                    <Icon name="mic-off" size={18} color="#ff4444" style={{ marginLeft: 4 }} />
                  )}
                </View>
              </View>
            </View>

            {/* Right Video Feed - Waiting/Remote */}
            <View style={styles.landscapeVideoRight} pointerEvents="box-none">
              {streamState.hasRemoteStream && peerMediaState.isCameraEnabled ? (
                <>
                  <RTCView
                    streamURL={remoteStream.toURL()}
                    style={{ width: '100%', height: '100%', backgroundColor: 'black' }}
                    objectFit="cover"
                    mirror={true}
                    pointerEvents="none"
                  />
                  <View style={styles.landscapeBadge}>
                    <Text style={styles.badgeName}>{remoteParticipantName}</Text>
                    <Text style={styles.badgeRole}>{isAttendee ? "( Expert )" : "(Attendee)"}</Text>
                  </View>
                </>
              ) : (
                <>
                  <View style={[styles.avatarContainer, { justifyContent: 'center', alignItems: 'center', flex: 1 }]}>
                    <Animated.View
                      style={{
                        position: 'absolute',
                        width: 120,
                        height: 120,
                        borderRadius: 60,
                        backgroundColor: '#6c4fff33',
                        transform: [{ scale: pulseAnim }],
                        opacity: pulseAnim.interpolate({
                          inputRange: [1, 1.5],
                          outputRange: [0.7, 0],
                        }),
                      }}
                    />
                    <View
                      style={{
                        width: 70,
                        height: 70,
                        borderRadius: 50,
                        borderWidth: 3,
                        borderColor: '#6c4fff',
                        justifyContent: 'center',
                        alignItems: 'center',
                        backgroundColor: '#231d43',
                      }}
                    >
                      {renderUserAvatar(otherParticipantAvatar || currentSession?.avatar, 60)}
                    </View>
                  </View>
                  {/* Waiting text overlay */}
                  <View style={{
                    position: 'absolute',
                    top: '30%',
                    alignSelf: 'center',
                    backgroundColor: 'rgba(26, 21, 54, 0.9)',
                    borderRadius: 12,
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    zIndex: 40,
                  }}>
                    <Text style={{
                      color: COLORS.titleWhite,
                      fontSize: 14,
                      fontWeight: '500',
                      textAlign: 'center',
                    }}>
                      Waiting for {remoteParticipantName}...
                    </Text>
                  </View>
                  <View style={styles.landscapeBadge}>
                    <Text style={styles.badgeName}>{remoteParticipantName}</Text>
                    <Text style={styles.badgeRole}>{isAttendee ? "( Expert )" : "(Attendee)"}</Text>
                  </View>
                </>
              )}
            </View>
          </View>

          {/* Bottom Control Bar */}
          <Animated.View style={[styles.landscapeControls, {
            opacity: controlsOpacity,
            transform: [{ translateY: controlsTranslateY }],
            pointerEvents: (controlsVisible || sessionNotStarted) ? 'auto' : 'none',
            justifyContent: 'space-around',
          }]}>
            <ControlButton
              icon={
                <Icon 
                  name={isMicEnabled ? "mic" : "mic-off"} 
                  size={24} 
                  color={isMicEnabled ? '#fff' : '#ff4444'} 
                />
              }
              label={isMicEnabled ? "Mute" : "Unmute"}
              onPress={toggleMic}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={SpeakerImage} style={{ width: 24, height: 24, tintColor: isSpeakerEnabled ? '#4CAF50' : '#fff' }} resizeMode="contain" />}
              label="Speaker"
              onPress={toggleSpeaker}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={FilledChat} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
              label="Chat"
              onPress={async () => {
                if (currentSession?.sessionId && accessToken) {
                  try {
                    logger.log('Chat button pressed from video call', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '2-landscape',
                      sessionId: currentSession.sessionId
                    });
                    
                    const chatItem = {
                      id: currentSession.sessionId.toString(),
                      name: currentSession.name || 'Unknown',
                      avatar: currentSession.avatar || '',
                      lastMessage: '',
                      timestamp: '',
                      unreadCount: 0,
                      isOnline: false,
                      isVerified: false,
                      isRead: true,
                      roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                      sessionId: Number(currentSession.sessionId),
                      messageType: 'text' as const,
                    };
                    
                    logger.debug('Generated chat item for navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '2-landscape',
                      roomCode: chatItem.roomCode,
                      sessionId: currentSession.sessionId
                    });
                    
                    // Import and ensure socket connection before joining
                    const { chatSocketService } = await import('../../src/socketService');
                    
                    // Check if socket is connected, if not, connect it
                    if (!chatSocketService.isConnected()) {
                      logger.log('Socket not connected, connecting before chat navigation', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '2-landscape',
                        sessionId: currentSession.sessionId
                      });
                      await chatSocketService.connectToChatSocket(accessToken);
                      logger.log('Socket connected successfully', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '2-landscape',
                        sessionId: currentSession.sessionId
                      });
                    } else {
                      logger.debug('Socket already connected', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '2-landscape',
                        sessionId: currentSession.sessionId
                      });
                    }
                    
                    // Join chat session before setting selectedChat and navigating
                    logger.debug('Joining chat session before navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '2-landscape',
                      sessionId: currentSession.sessionId
                    });
                    await chatSocketService.joinChatSession(Number(currentSession.sessionId));
                    logger.log('Successfully joined chat session', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '2-landscape',
                      sessionId: currentSession.sessionId
                    });
                    
                    // Set selectedChat AFTER socket is ready
                    dispatch(setSelectedChat(chatItem));
                    
                    // Navigate to chat page
                    navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                  } catch (error) {
                    logger.error('Failed to setup chat session before navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '2-landscape',
                      sessionId: currentSession.sessionId,
                      error: error instanceof Error ? error.message : 'Unknown error',
                      errorStack: error instanceof Error ? error.stack : undefined
                    });
                    // Still navigate even if socket setup fails - chat screen will retry
                    const chatItem = {
                      id: currentSession.sessionId.toString(),
                      name: currentSession.name || 'Unknown',
                      avatar: currentSession.avatar || '',
                      lastMessage: '',
                      timestamp: '',
                      unreadCount: 0,
                      isOnline: false,
                      isVerified: false,
                      isRead: true,
                      roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                      sessionId: Number(currentSession.sessionId),
                      messageType: 'text' as const,
                    };
                    dispatch(setSelectedChat(chatItem));
                    navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                  }
                }
              }}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={FilledVideo} style={{ width: 24, height: 24, tintColor: isCameraEnabled ? '#fff' : '#ff4444' }} resizeMode="contain" />}
              label={isCameraEnabled ? "Camera" : "Off"}
              onPress={toggleCamera}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={CallEndImage} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
              label="End"
              color="#5539CC"
              onPress={stopCall}
            />
          </Animated.View>
          {/* Generalized Modals - available across all steps */}
          {callModalsJSX}
        </TouchableOpacity>
      );
    }

    // Portrait layout for Step 2
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
        {/* Global Toast - visible in all steps */}
        <Toast visible={toastVisible} message={toastMessage} type={toastType} />
        <StatusBar backgroundColor={COLORS.background} barStyle="light-content" />
        <TouchableOpacity 
          activeOpacity={1}
          onPress={handleScreenTap}
          style={{ flex: 1 }}
        >
        <View style={{
          position: 'absolute',
          top: 40,
          alignSelf: 'center',
          zIndex: 1000,
        }}>
          <TimerChip
            duration={formatTime(callDurationFromStart)}
            isActive={step >= 2 && callState.isActive}
            rippleAnim1={timerRippleAnim1}
            rippleAnim2={timerRippleAnim2}
            rippleAnim3={timerRippleAnim3}
            onPress={handleScreenTap}
          />
        </View>
        <View style={[styles.mainImage, { overflow: 'hidden', position: 'relative' }]}>
          {isCameraEnabled && cameraPermission?.granted && streamState.hasLocalStream ? (
            <>
              <RTCView
                streamURL={localStream?.toURL()}
                style={{ width: '100%', height: '100%', backgroundColor: 'black' }}
                objectFit="cover"
                mirror={currentCameraType === 'front'}
              />
            </>
          ) : (
            <View style={styles.avatarContainer}>
              {renderUserAvatar(userState.profilePicture?.url)}
            </View>
          )}

          {/* Flip Camera Button - Top Right Corner */}
          <TouchableOpacity 
            style={styles.flipCameraButton}
            onPress={handleFlipCamera}
          >
            <Image 
              source={CameraImage} 
              style={styles.flipCameraIcon} 
              resizeMode="contain" 
            />
          </TouchableOpacity>
          <View style={[styles.badge, { left: 14, bottom: 12 }]}>
            {renderUserNameWithLoading(userState.firstName || '', userState.lastName || '', isCameraLoading, '', 'step2-local')}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' }}>
              <Text style={styles.badgeRole}>{isExpert ? "( Expert )" : "(Attendee)"}</Text>
              {isMicEnabled ? (
                <Icon name="mic" size={18} color="#fff" style={{ marginLeft: 4 }} />
              ) : (
                <Icon name="mic-off" size={18} color="#ff4444" style={{ marginLeft: 4 }} />
              )}
            </View>
          </View>
        </View>
        <View style={[styles.waitingBox, { overflow: 'hidden', position: 'relative' }]}>
          <Text style={styles.waitingText}>Waiting for {remoteParticipantName}...</Text>
          <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View
              style={{
                position: 'absolute',
                width: 120,
                height: 120,
                borderRadius: 60,
                backgroundColor: '#6c4fff33',
                transform: [{ scale: pulseAnim }],
                opacity: pulseAnim.interpolate({
                  inputRange: [1, 1.5],
                  outputRange: [0.7, 0],
                }),
              }}
            />
            <View
              style={{
                width: 70,
                height: 70,
                borderRadius: 50,
                borderWidth: 3,
                borderColor: '#6c4fff',
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: '#231d43',
                shadowOpacity: 0.5,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 0 },
                elevation: 2,
              }}
            >
              {(streamState.hasRemoteStream && peerMediaState.isCameraEnabled) && (
                <View style={[{ overflow: 'hidden', position: 'relative' }]}>
                  <RTCView
                    streamURL={remoteStream.toURL()}
                    style={{ width: '100%', height: '100%', backgroundColor: 'black' }}
                    objectFit="cover"
                    mirror={true}
                  />

                  <View style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: [{ translateX: -75 }, { translateY: -25 }],
                    backgroundColor: 'rgba(33, 150, 243, 0.9)',
                    paddingHorizontal: 20,
                    paddingVertical: 10,
                    borderRadius: 25,
                    borderWidth: 2,
                    borderColor: '#2196F3',
                  }}>
                    <Text style={{ color: '#fff', fontSize: 14, fontWeight: 'bold', textAlign: 'center' }}>
                      🎬 REMOTE WebRTC
                    </Text>
                  </View>

                  <View style={[styles.badge, { left: 14, bottom: 12 }]}>
                    <Text style={styles.badgeName}>{remoteParticipantName}</Text>
                    <Text style={styles.badgeRole}>{isAttendee ? "( Expert )" : "(Attendee)"}
                    </Text>
                  </View>

                  <View style={{
                    position: 'absolute',
                    top: 16,
                    right: 16,
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: 'rgba(0,0,0,0.7)',
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 20,
                  }}>
                    <View style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: streamState.hasRemoteStream ? '#4CAF50' : '#ff4444',
                      marginRight: 6,
                    }} />
                    <Text style={{
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: '500',
                    }}>
                      {streamState.hasRemoteStream ? 'WebRTC Remote Active' : 'Remote Inactive'}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </View>
          <View style={[styles.badge, { left: 14, bottom: 52 }]}>
            <Text style={styles.badgeName}>{remoteParticipantName}</Text>
            <Text style={styles.badgeRole}>{isAttendee ? "( Expert )" : "(Attendee)"}
            </Text>
          </View>
        </View>

        <Animated.View style={[{
          flexDirection: 'row',
          backgroundColor: '#100A2C',
          borderRadius: 16,
          padding: 8,
          marginHorizontal: 10,
          marginBottom: 24,
          marginTop: -60,
          shadowColor: '#D8CFFF80',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.5,
          shadowRadius: 2,
          elevation: 2,
          justifyContent: sessionNotStarted ? 'center' : 'space-between',
        }, {
          opacity: controlsOpacity,
          transform: [{ translateY: controlsTranslateY }],
          pointerEvents: (controlsVisible || sessionNotStarted) ? 'auto' : 'none',
        }]}>
          {!sessionNotStarted && (
            <>
              <ControlButton
                icon={
                  <Icon 
                    name={isMicEnabled ? "mic" : "mic-off"} 
                    size={24} 
                    color={isMicEnabled ? '#fff' : '#ff4444'} 
                  />
                }
                label={isMicEnabled ? "Mute" : "Unmute"}
                onPress={toggleMic}
                color={isMicEnabled ? undefined : undefined}
              />
              <ControlButton
                icon={<Image source={SpeakerImage} style={{ width: 24, height: 24, tintColor: isSpeakerEnabled ? '#4CAF50' : '#fff' }} resizeMode="contain" />}
                label="Speaker"
                onPress={toggleSpeaker}
                color={isSpeakerEnabled ? undefined : undefined}
              />
              <ControlButton
                icon={<Image source={FilledChat} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
                label="Chat"
                onPress={async () => {
                  if (currentSession?.sessionId && accessToken) {
                    try {
                      logger.log('Chat button pressed from video call', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '2-portrait',
                        sessionId: currentSession.sessionId
                      });
                      
                      // Create chat item object for Redux
                      const chatItem = {
                        id: currentSession.sessionId.toString(),
                        name: currentSession.name || 'Unknown',
                        avatar: currentSession.avatar || '',
                        lastMessage: '',
                        timestamp: '',
                        unreadCount: 0,
                        isOnline: false,
                        isVerified: false,
                        isRead: true,
                        roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                        sessionId: Number(currentSession.sessionId),
                        messageType: 'text' as const,
                      };
                      
                      logger.debug('Generated room code', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '2-portrait',
                        roomCode: chatItem.roomCode,
                        sessionId: currentSession.sessionId
                      });
                      logger.debug('Session details', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '2-portrait',
                        sessionId: currentSession.sessionId,
                        clientId: currentSession.clientId,
                        expertId: currentSession.expertId,
                        currentUserId: userState.userId
                      });
                      
                      // Import and ensure socket connection before joining
                      const { chatSocketService } = await import('../../src/socketService');
                      
                      // Check if socket is connected, if not, connect it
                      if (!chatSocketService.isConnected()) {
                        logger.log('Socket not connected, connecting before chat navigation', {
                          component: 'Call.index',
                          action: 'handleChatPress',
                          step: '2-portrait',
                          sessionId: currentSession.sessionId
                        });
                        await chatSocketService.connectToChatSocket(accessToken);
                        logger.log('Socket connected successfully', {
                          component: 'Call.index',
                          action: 'handleChatPress',
                          step: '2-portrait',
                          sessionId: currentSession.sessionId
                        });
                      } else {
                        logger.debug('Socket already connected', {
                          component: 'Call.index',
                          action: 'handleChatPress',
                          step: '2-portrait',
                          sessionId: currentSession.sessionId
                        });
                      }
                      
                      // Join chat session before setting selectedChat and navigating
                      logger.debug('Joining chat session before navigation', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '2-portrait',
                        sessionId: currentSession.sessionId
                      });
                      await chatSocketService.joinChatSession(Number(currentSession.sessionId));
                      logger.log('Successfully joined chat session', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '2-portrait',
                        sessionId: currentSession.sessionId
                      });
                      
                      // Set selected chat in Redux AFTER socket is ready
                      dispatch(setSelectedChat(chatItem));
                      
                      // Navigate to chat page
                      navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                    } catch (error) {
                      logger.error('Failed to setup chat session before navigation', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '2-portrait',
                        sessionId: currentSession.sessionId,
                        error: error instanceof Error ? error.message : 'Unknown error',
                        errorStack: error instanceof Error ? error.stack : undefined
                      });
                      // Still navigate even if socket setup fails - chat screen will retry
                      const chatItem = {
                        id: currentSession.sessionId.toString(),
                        name: currentSession.name || 'Unknown',
                        avatar: currentSession.avatar || '',
                        lastMessage: '',
                        timestamp: '',
                        unreadCount: 0,
                        isOnline: false,
                        isVerified: false,
                        isRead: true,
                        roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                        sessionId: Number(currentSession.sessionId),
                        messageType: 'text' as const,
                      };
                      dispatch(setSelectedChat(chatItem));
                      navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                    }
                  }
                }}
              />
              <ControlButton
                icon={<Image source={FilledVideo} style={{ width: 24, height: 24, tintColor: isCameraEnabled ? '#fff' : '#ff4444' }} resizeMode="contain" />}
                label={isCameraEnabled ? "Camera" : "Off"}
                onPress={toggleCamera}
                color={isCameraEnabled ? undefined : undefined}
              />
            </>
          )}
          <ControlButton
            icon={<Image source={CallEndImage} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
            label="End"
            color="#5539CC"
            onPress={stopCall}
          />
        </Animated.View>
        </TouchableOpacity>
        {/* Generalized Modals - available across all steps */}
        {callModalsJSX}
      </SafeAreaView>
    );
  }

  // Step 3: Full Call UI
  // Debug log for orientation
  logger.debug('Step 3 render', {
    component: 'Call.index',
    action: 'render',
    step: 3,
    orientation,
    screenWidth: screenData.width,
    screenHeight: screenData.height
  });
  
  // Render landscape layout if in landscape mode
  if (step === 3 && orientation === 'landscape') {
    return (
      <TouchableOpacity 
        activeOpacity={1}
        onPress={handleScreenTap}
        style={{ flex: 1, backgroundColor: COLORS.background }} 
        {...panResponder.panHandlers}
      >
        {/* Global Toast */}
        <Toast visible={toastVisible} message={toastMessage} type={toastType} />
        <StatusBar hidden={!systemUIVisible} backgroundColor={COLORS.background} barStyle="light-content" translucent />
        
          {/* Top Banner */}
          <View 
            style={[styles.landscapeTopBanner, { top: systemUIVisible ? 40 : 8 }]}
            pointerEvents="none"
          >
            <TimerChip
              duration={formatTime(callDurationFromStart)}
              isActive={step >= 2 && callState.isActive}
              rippleAnim1={timerRippleAnim1}
              rippleAnim2={timerRippleAnim2}
              rippleAnim3={timerRippleAnim3}
            />
          </View>

        {/* Split Screen Video Feeds */}
        <View style={styles.landscapeContainer} pointerEvents="box-none">
          {/* Left Video Feed - Local */}
          <View style={styles.landscapeVideoLeft} pointerEvents="box-none">
            {isCameraEnabled && cameraPermission?.granted && localStream ? (
              <>
                <RTCView
                  streamURL={localStream?.toURL()}
                  style={{ width: '100%', height: '100%', backgroundColor: 'black' }}
                  objectFit="cover"
                  mirror={currentCameraType === 'front'}
                  pointerEvents="none"
                />
                {/* Flip Camera Button - Left Side */}
                <TouchableOpacity 
                  style={styles.landscapeFlipCameraButton}
                  onPress={handleFlipCamera}
                >
                  <Image 
                    source={CameraImage} 
                    style={styles.flipCameraIcon} 
                    resizeMode="contain" 
                  />
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.avatarContainer}>
                {renderUserAvatar(userState.profilePicture?.url)}
              </View>
            )}
            <View style={styles.landscapeBadge}>
              {renderUserNameWithLoading(userState.firstName || '', userState.lastName || '', isCameraLoading, '', 'landscape-local')}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' }}>
                <Text style={styles.badgeRole}>
                  {isExpert ? "( Expert )" : "(Attendee)"}
                </Text>
                {isMicEnabled ? (
                  <Icon name="mic" size={18} color="#fff" style={{ marginLeft: 4 }} />
                ) : (
                  <Icon name="mic-off" size={18} color="#ff4444" style={{ marginLeft: 4 }} />
                )}
              </View>
            </View>
          </View>

          {/* Right Video Feed - Remote */}
          <View style={styles.landscapeVideoRight} pointerEvents="box-none">
            {streamState.hasRemoteStream && peerMediaState.isCameraEnabled ? (
              <>
                <RTCView
                  streamURL={remoteStream?.toURL()}
                  style={{ width: '100%', height: '100%', backgroundColor: 'black' }}
                  objectFit="cover"
                  mirror={true}
                  pointerEvents="none"
                />
              </>
            ) : (
              <View style={styles.avatarContainer} pointerEvents="box-none">
                {renderUserAvatar(otherParticipantAvatar || currentSession?.avatar)}
              </View>
            )}
            <View style={styles.landscapeBadge}>
              <Text style={styles.badgeName}>{remoteParticipantName}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' }}>
                <Text style={styles.badgeRole}>
                  {isAttendee ? "( Expert )" : "(Attendee)"}
                </Text>
                {peerMediaState.isMicEnabled ? (
                  <Icon name="mic" size={18} color="#fff" style={{ marginLeft: 4 }} />
                ) : (
                  <Icon name="mic-off" size={18} color="#ff4444" style={{ marginLeft: 4 }} />
                )}
              </View>
            </View>
          </View>
        </View>

          {/* Bottom Control Bar */}
          <Animated.View style={[styles.landscapeControls, {
            opacity: controlsOpacity,
            transform: [{ translateY: controlsTranslateY }],
            pointerEvents: (controlsVisible || sessionNotStarted) ? 'auto' : 'none',
            justifyContent: 'space-around',
          }]}>
            <ControlButton
              icon={
                <Icon 
                  name={isMicEnabled ? "mic" : "mic-off"} 
                  size={24} 
                  color={isMicEnabled ? '#fff' : '#ff4444'} 
                />
              }
              label={isMicEnabled ? "Mute" : "Unmute"}
              onPress={toggleMic}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={SpeakerImage} style={{ width: 24, height: 24, tintColor: isSpeakerEnabled ? '#4CAF50' : '#fff' }} resizeMode="contain" />}
              label="Speaker"
              onPress={toggleSpeaker}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={FilledChat} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
              label="Chat"
              onPress={async () => {
                if (currentSession?.sessionId && accessToken) {
                  try {
                    logger.log('Chat button pressed from video call', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '3-landscape',
                      sessionId: currentSession.sessionId
                    });
                    
                    const chatItem = {
                      id: currentSession.sessionId.toString(),
                      name: currentSession.name || 'Unknown',
                      avatar: currentSession.avatar || '',
                      lastMessage: '',
                      timestamp: '',
                      unreadCount: 0,
                      isOnline: false,
                      isVerified: false,
                      isRead: true,
                      roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                      sessionId: Number(currentSession.sessionId),
                      messageType: 'text' as const,
                    };
                    
                    logger.debug('Generated chat item for navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '3-landscape',
                      roomCode: chatItem.roomCode,
                      sessionId: currentSession.sessionId
                    });
                    
                    // Import and ensure socket connection before joining
                    const { chatSocketService } = await import('../../src/socketService');
                    
                    // Check if socket is connected, if not, connect it
                    if (!chatSocketService.isConnected()) {
                      logger.log('Socket not connected, connecting before chat navigation', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '3-landscape',
                        sessionId: currentSession.sessionId
                      });
                      await chatSocketService.connectToChatSocket(accessToken);
                      logger.log('Socket connected successfully', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '3-landscape',
                        sessionId: currentSession.sessionId
                      });
                    } else {
                      logger.debug('Socket already connected', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '3-landscape',
                        sessionId: currentSession.sessionId
                      });
                    }
                    
                    // Join chat session before setting selectedChat and navigating
                    logger.debug('Joining chat session before navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '3-landscape',
                      sessionId: currentSession.sessionId
                    });
                    await chatSocketService.joinChatSession(Number(currentSession.sessionId));
                    logger.log('Successfully joined chat session', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '3-landscape',
                      sessionId: currentSession.sessionId
                    });
                    
                    // Set selectedChat AFTER socket is ready
                    dispatch(setSelectedChat(chatItem));
                    
                    // Navigate to chat page
                    navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                  } catch (error) {
                    logger.error('Failed to setup chat session before navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '3-landscape',
                      sessionId: currentSession.sessionId,
                      error: error instanceof Error ? error.message : 'Unknown error',
                      errorStack: error instanceof Error ? error.stack : undefined
                    });
                    // Still navigate even if socket setup fails - chat screen will retry
                    const chatItem = {
                      id: currentSession.sessionId.toString(),
                      name: currentSession.name || 'Unknown',
                      avatar: currentSession.avatar || '',
                      lastMessage: '',
                      timestamp: '',
                      unreadCount: 0,
                      isOnline: false,
                      isVerified: false,
                      isRead: true,
                      roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                      sessionId: Number(currentSession.sessionId),
                      messageType: 'text' as const,
                    };
                    dispatch(setSelectedChat(chatItem));
                    navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                  }
                }
              }}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={FilledVideo} style={{ width: 24, height: 24, tintColor: isCameraEnabled ? '#fff' : '#ff4444' }} resizeMode="contain" />}
              label={isCameraEnabled ? "Camera" : "Off"}
              onPress={toggleCamera}
              disabled={sessionNotStarted}
            />
            <ControlButton
              icon={<Image source={CallEndImage} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
              label="End"
              color="#5539CC"
              onPress={stopCall}
            />
          </Animated.View>

        {/* Generalized Modals - available across all steps */}
        {callModalsJSX}
      </TouchableOpacity>
    );
  }

  // Step 3: Full Call UI (Portrait)
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
      {/* Global Toast - visible in all steps */}
      <Toast visible={toastVisible} message={toastMessage} type={toastType} />
      <StatusBar backgroundColor={COLORS.background} barStyle="light-content" />
      <TouchableOpacity 
        activeOpacity={1}
        onPress={handleScreenTap}
        style={{ flex: 1 }}
      >
        <View style={{
          position: 'absolute',
          top: 40,
          alignSelf: 'center',
          zIndex: 1000,
        }} pointerEvents="none">
          <TimerChip
            duration={formatTime(callDurationFromStart)}
            isActive={step >= 2 && callState.isActive}
            rippleAnim1={timerRippleAnim1}
            rippleAnim2={timerRippleAnim2}
            rippleAnim3={timerRippleAnim3}
          />
        </View>
        <View style={[styles.mainImage, { overflow: 'hidden', position: 'relative' }]} pointerEvents="box-none">
                 {isCameraEnabled && cameraPermission?.granted && localStream ? (
           <>
             <RTCView
               streamURL={localStream?.toURL()}
               style={{ width: '100%', height: '100%', backgroundColor: 'black' }}
               objectFit="cover"
               mirror={currentCameraType === 'front'}
               pointerEvents="none"
             />
           </>
         ) : (
          <View style={styles.avatarContainer} pointerEvents="box-none">
            {renderUserAvatar(userState.profilePicture?.url)}
          </View>
        )}

        {/* Flip Camera Button - Top Right Corner */}
        <TouchableOpacity 
          style={styles.flipCameraButton}
          onPress={handleFlipCamera}
        >
          <Image 
            source={CameraImage} 
            style={styles.flipCameraIcon} 
            resizeMode="contain" 
          />
        </TouchableOpacity>
        <View style={[styles.badge, { left: 14, bottom: 12 }]}>
          {renderUserNameWithLoading(userState.firstName || '', userState.lastName || '', isCameraLoading, '', 'step3-local')}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' }}>
            <Text style={styles.badgeRole}>{isExpert ? "( Expert )" : "(Attendee)"}</Text>
            {isMicEnabled ? (
              <Icon name="mic" size={18} color="#fff" style={{ marginLeft: 4 }} />
            ) : (
              <Icon name="mic-off" size={18} color="#ff4444" style={{ marginLeft: 4 }} />
            )}
          </View>
        </View>
      </View>
      <View style={[styles.bottomImage, { overflow: 'hidden', position: 'relative' }]} pointerEvents="box-none">
        {streamState.hasRemoteStream && peerMediaState.isCameraEnabled ? (
          <>
            <RTCView
              streamURL={remoteStream?.toURL()}
              style={{ width: '100%', height: '100%', backgroundColor: 'black' }}
              objectFit="cover"
              mirror={true}
              zOrder={0}
              pointerEvents="none"
            />
          </>
        ) : (
          <View style={styles.avatarContainer} pointerEvents="box-none">
            {renderUserAvatar(otherParticipantAvatar || currentSession?.avatar)}
          </View>
        )}

        <View style={[styles.badge, { left: 14, bottom: 52 }]}>
          <Text style={styles.badgeName}>{remoteParticipantName}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' }}>
            <Text style={styles.badgeRole}>{isAttendee ? "( Expert )" : "(Attendee)"}</Text>
            {peerMediaState.isMicEnabled ? (
              <Icon name="mic" size={18} color="#fff" style={{ marginLeft: 4 }} />
            ) : (
              <Icon name="mic-off" size={18} color="#ff4444" style={{ marginLeft: 4 }} />
            )}
          </View>
        </View>
      </View>

      <Animated.View style={[{
        flexDirection: 'row',
        backgroundColor: '#100A2C',
        borderRadius: 16,
        padding: 8,
        marginHorizontal: 10,
        marginBottom: 24,
        marginTop: -60,
        shadowColor: '#D8CFFF80',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.5,
        shadowRadius: 2,
        elevation: 2,
        justifyContent: sessionNotStarted ? 'center' : 'space-between',
      }, {
        opacity: controlsOpacity,
        transform: [{ translateY: controlsTranslateY }],
        pointerEvents: (controlsVisible || sessionNotStarted) ? 'auto' : 'none',
      }]}>
        {!sessionNotStarted && (
          <>
            <ControlButton
              icon={
                <Icon 
                  name={isMicEnabled ? "mic" : "mic-off"} 
                  size={24} 
                  color={isMicEnabled ? '#fff' : '#ff4444'} 
                />
              }
              label={isMicEnabled ? "Mute" : "Unmute"}
              onPress={toggleMic}
              color={isMicEnabled ? undefined : undefined}
            />
            <ControlButton
              icon={<Image source={SpeakerImage} style={{ width: 24, height: 24, tintColor: isSpeakerEnabled ? '#4CAF50' : '#fff' }} resizeMode="contain" />}
              label="Speaker"
              onPress={toggleSpeaker}
              color={isSpeakerEnabled ? undefined : undefined}
            />
            <ControlButton
              icon={<Image source={FilledChat} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
              label="Chat"
              onPress={async () => {
                if (currentSession?.sessionId && accessToken) {
                  try {
                    logger.log('Chat button pressed from video call', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '3-portrait',
                      sessionId: currentSession.sessionId
                    });
                    
                    // Create chat item object for Redux
                    const chatItem = {
                      id: currentSession.sessionId.toString(),
                      name: currentSession.name || 'Unknown',
                      avatar: currentSession.avatar || '',
                      lastMessage: '',
                      timestamp: '',
                      unreadCount: 0,
                      isOnline: false,
                      isVerified: false,
                      isRead: true,
                      roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                      sessionId: Number(currentSession.sessionId),
                      messageType: 'text' as const,
                    };
                    
                    logger.debug('Generated room code', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '3-portrait',
                      roomCode: chatItem.roomCode,
                      sessionId: currentSession.sessionId
                    });
                    logger.debug('Session details', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '3-portrait',
                      sessionId: currentSession.sessionId,
                      clientId: currentSession.clientId,
                      expertId: currentSession.expertId,
                      currentUserId: userState.userId
                    });
                    
                    // Import and ensure socket connection before joining
                    const { chatSocketService } = await import('../../src/socketService');
                    
                    // Check if socket is connected, if not, connect it
                    if (!chatSocketService.isConnected()) {
                      logger.log('Socket not connected, connecting before chat navigation', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '3-portrait',
                        sessionId: currentSession.sessionId
                      });
                      await chatSocketService.connectToChatSocket(accessToken);
                      logger.log('Socket connected successfully', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '3-portrait',
                        sessionId: currentSession.sessionId
                      });
                    } else {
                      logger.debug('Socket already connected', {
                        component: 'Call.index',
                        action: 'handleChatPress',
                        step: '3-portrait',
                        sessionId: currentSession.sessionId
                      });
                    }
                    
                    // Join chat session before setting selectedChat and navigating
                    logger.debug('Joining chat session before navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '3-portrait',
                      sessionId: currentSession.sessionId
                    });
                    await chatSocketService.joinChatSession(Number(currentSession.sessionId));
                    logger.log('Successfully joined chat session', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '3-portrait',
                      sessionId: currentSession.sessionId
                    });
                    
                    // Set selected chat in Redux AFTER socket is ready
                    dispatch(setSelectedChat(chatItem));
                    
                    // Navigate to chat page
                    navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                  } catch (error) {
                    logger.error('Failed to setup chat session before navigation', {
                      component: 'Call.index',
                      action: 'handleChatPress',
                      step: '3-portrait',
                      sessionId: currentSession.sessionId,
                      error: error instanceof Error ? error.message : 'Unknown error',
                      errorStack: error instanceof Error ? error.stack : undefined
                    });
                    // Still navigate even if socket setup fails - chat screen will retry
                    const chatItem = {
                      id: currentSession.sessionId.toString(),
                      name: currentSession.name || 'Unknown',
                      avatar: currentSession.avatar || '',
                      lastMessage: '',
                      timestamp: '',
                      unreadCount: 0,
                      isOnline: false,
                      isVerified: false,
                      isRead: true,
                      roomCode: `chat:${currentSession.clientId}-${currentSession.expertId}`,
                      sessionId: Number(currentSession.sessionId),
                      messageType: 'text' as const,
                    };
                    dispatch(setSelectedChat(chatItem));
                    navigation.navigate('ChatDetail', { id: currentSession.sessionId });
                  }
                }
              }}
            />
            <ControlButton
              icon={<Image source={FilledVideo} style={{ width: 24, height: 24, tintColor: isCameraEnabled ? '#fff' : '#ff4444' }} resizeMode="contain" />}
              label={isCameraEnabled ? "Camera" : "Off"}
              onPress={toggleCamera}
              color={isCameraEnabled ? undefined : undefined}
            />
          </>
        )}
        <ControlButton
          icon={<Image source={CallEndImage} style={{ width: 24, height: 24, tintColor: '#fff' }} resizeMode="contain" />}
          label="End"
          color="#5539CC"
          onPress={stopCall}
        />
      </Animated.View>
      </TouchableOpacity>
      {/* Generalized Modals - available across all steps */}
      {callModalsJSX}
    </SafeAreaView>
  );
}

function ControlButton({ icon, label, color, onPress, onLongPress, showHarp = false, isSpeaking = false, disabled = false }: {
  icon: React.ReactNode,
  label: string,
  color?: string,
  onPress?: () => void,
  onLongPress?: () => void,
  showHarp?: boolean,
  isSpeaking?: boolean,
  disabled?: boolean
}) {
  const disabledColor = '#1a1526';
  const disabledTextColor = '#666';
  
  return (
    <TouchableOpacity 
      style={{ alignItems: 'center', flex: 1, opacity: disabled ? 0.5 : 1 }} 
      onPress={disabled ? undefined : onPress} 
      onLongPress={disabled ? undefined : onLongPress}
      disabled={disabled}
    >
      <View style={{
        backgroundColor: disabled ? disabledColor : (color || '#2d2550'),
        borderRadius: 50,
        padding: 16,
        marginBottom: 6,
        position: 'relative',
      }}>
        {icon}
        {showHarp && isSpeaking && (
          <View style={[styles.harpIndicator, { right: -4, top: -4 }]}>
            <Animated.View style={[styles.harpDot, { opacity: new Animated.Value(1) }]} />
          </View>
        )}
      </View>
      <Text style={{ color: disabled ? disabledTextColor : COLORS.titleWhite, fontSize: 14 }}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1a1536', padding: 20 },
  time: { color: '#fff', alignSelf: 'flex-start', marginBottom: 10 },
  mainImage: {
    width: '95%',
    height: '40%',
    marginTop: 90,
    marginBottom: 10,
    marginHorizontal: 10,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  bottomImage: {
    width: '95%',
    height: '40%',
    marginBottom: 20,
    marginLeft: 10,
    marginRight: 10,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  waitingBox: {
    backgroundColor: '#231C3F',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    alignItems: 'center',
    justifyContent: 'flex-start',
    padding: 24,
    height: '40%',
    marginLeft: 10,
    marginRight: 10,
    marginBottom: 20,
  },
  waitingText: { color: COLORS.titleWhite, marginBottom: 40, marginTop: 40 },
  avatar: { width: 94, height: 94, borderRadius: 50 },
  name: { color: COLORS.titleWhite, fontWeight: 'bold', fontSize: 16 },
  role: { color: COLORS.titleWhite, fontSize: 12, marginBottom: 8 },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 'auto',
    marginBottom: 16,
  },
  controlButton: {
    backgroundColor: '#2d2550',
    borderRadius: 32,
    padding: 16,
    marginHorizontal: 8,
    minWidth: 60,
    alignItems: 'center',
  },
  inCallTop: {},
  callTimer: {
    position: 'absolute',
    top: 12,
    left: '50%',
    marginLeft: -60,
    backgroundColor: '#3d2e8c',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  callTimerText: { color: '#fff', fontWeight: 'bold' },
  inCallBottom: {
    backgroundColor: '#231d43',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    alignItems: 'center',
    padding: 24,
    marginLeft: 10,
    marginRight: 10,
    marginBottom: 24,
    marginTop: 1,
  },
  inCallAvatar: { width: "100%", height: "100%" },
  badge: {
    position: 'absolute',
    left: 16,
    bottom: 16,
    backgroundColor: '#1A152C80',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  badgeName: { color: COLORS.titleWhite, fontWeight: 'bold', fontSize: 14, textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  badgeRole: { color: COLORS.titleWhite, fontSize: 12, textShadowColor: 'rgba(0, 0, 0, 0.8)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    backgroundColor: '#100A2C',
    borderRadius: 32,
    borderWidth: 2,
    borderColor: '#6c4fff',
    padding: 8,
    flexDirection: 'row',
    justifyContent: 'space-around',
    shadowColor: '#D8CFFF',
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 2,
  },
  avatarContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#231C3F',
  },
  circularAvatar: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 4,
    borderColor: '#6c4fff',
  },
  harpIndicator: {
    position: 'absolute',
    right: -8,
    top: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  harpDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#fff',
  },
  toast: {
    position: 'absolute',
    top: 70,
    left: 20,
    right: 20,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    elevation: 25,
  
    // Premium dark glass look
    backgroundColor: 'rgba(36, 24, 70, 0.92)',
  
    // Soft neon border
    borderWidth: 1.5,
    borderColor: 'rgba(140, 100, 255, 0.8)',
  
    // Deep shadow for floating effect
    shadowColor: '#7B61FF',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
  },
  
  toastText: {
    color: '#EDE9FF',
    fontSize: 14.5,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  loadingSpinner: {
    marginRight: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  flipCameraButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 20,
    padding: 8,
    zIndex: 10,
  },
  flipCameraIcon: {
    width: 20,
    height: 20,
    tintColor: '#fff',
  },
  landscapeContainer: {
    flex: 1,
    flexDirection: 'row',
    marginTop: 0,
    marginBottom: 0,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
  },
  landscapeVideoLeft: {
    flex: 0.48,
    height: '85%',
    backgroundColor: '#000',
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 12,
  },
  landscapeVideoRight: {
    flex: 0.48,
    height: '85%',
    backgroundColor: '#000',
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 12,
  },
  landscapeTopBanner: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 100,
    elevation: 10,
  },
  landscapeTopBannerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
    marginRight: 8,
  },
  landscapeTopBannerText: {
    color: COLORS.buttonTextWhite,
    fontWeight: 'bold',
    fontSize: 14,
  },
  landscapeControls: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    backgroundColor: '#100A2C',
    borderRadius: 16,
    padding: 8,
    width: '60%',
    maxWidth: 600,
    shadowColor: '#D8CFFF80',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 10,
    zIndex: 100,
  },
  landscapeBadge: {
    position: 'absolute',
    left: 12,
    bottom: 80,
    backgroundColor: 'rgba(26, 21, 54, 0.95)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    zIndex: 50,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 5,
    minWidth: 120,
  },
  landscapeFlipCameraButton: {
    position: 'absolute',
    top: 16,
    left: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 20,
    padding: 8,
    zIndex: 50,
  },
});
