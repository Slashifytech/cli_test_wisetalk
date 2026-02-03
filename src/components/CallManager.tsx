import webrtcService from '../services/webrtcService';
import socketServiceInstance from '../socketService/socketService';
import logger from '../utils/logger';
// Removed useNavigation - CallManagerProvider is outside NavigationContainer
// Using navigationRef instead
import { navigate } from '../navigation/navigationRef';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { CallManagerContextType, CallState } from '../interfaces/callManager.interface';
import { WebRTCConfig } from '../interfaces/webrtc.interface';
import FloatingCallPopup from './ui/FloatingCallPopup';
import callNotificationService from '../services/callNotificationService';

const CallManagerContext = createContext<CallManagerContextType | undefined>(undefined);

export const useCallManager = () => {
  const context = useContext(CallManagerContext);
  if (!context) {
    throw new Error('useCallManager must be used within CallManagerProvider');
  }
  return context;
};

interface CallManagerProviderProps {
  children: React.ReactNode;
}

export const CallManagerProvider: React.FC<CallManagerProviderProps> = ({ children }) => {
  const [callState, setCallState] = useState<CallState>({
    isActive: false,
    callDuration: 0,
    session: null,
    localUserName: '',
    remoteUserName: '',
  });

  // Use refs for streams to avoid re-renders (keeping for backward compatibility)
  const localStreamRef = useRef<any>(null);
  const remoteStreamRef = useRef<any>(null);
  const peerConnectionRef = useRef<any>(null);

  // State to trigger re-renders when streams change
  const [streamState, setStreamState] = useState({
    hasLocalStream: false,
    hasRemoteStream: false,
    hasPeerConnection: false
  });

  // Media state tracking
  const [mediaState, setMediaState] = useState({
    isMicEnabled: true,
    isCameraEnabled: true
  });

  // Peer media state tracking
  const [peerMediaState, setPeerMediaState] = useState({
    isMicEnabled: true,
    isCameraEnabled: true
  });

  // Peer user ID for socket communication
  const [peerUserId, setPeerUserId] = useState<string | null>(null);

  // Store callback refs for user actions
  const onUserEndedCallRef = useRef<(() => void) | null>(null);
  const onPeerEndedCallRef = useRef<(() => void) | null>(null);

  // Event system for stream updates
  const streamUpdateCallbacks = useRef<Set<(streams: { local: any, remote: any }) => void>>(new Set());

  const [isFloatingPopupVisible, setIsFloatingPopupVisible] = useState(false);
  // Use navigationRef instead of useNavigation (since we're outside NavigationContainer)
  const durationInterval = useRef<NodeJS.Timeout | null>(null);

  // Stream getters that don't trigger re-renders
  const getLocalStream = () => localStreamRef.current;
  const getRemoteStream = () => remoteStreamRef.current;
  const getPeerConnection = () => peerConnectionRef.current;

  // Update callbacks without re-initializing WebRTC (useful when expanding call from floating popup)
  const updateCallbacks = (config: { onPeerEndedCall?: () => void; onUserEndedCall?: () => void; onConnectionIssue?: (message: string, type: 'info' | 'success' | 'warning') => void; onOtherParticipantConnectionIssue?: () => void; onConnectionRestored?: (message: string) => void }): void => {
    try {
      // Update callback references
      if (config.onUserEndedCall !== undefined) {
        onUserEndedCallRef.current = config.onUserEndedCall || null;
      }
      if (config.onPeerEndedCall !== undefined) {
        onPeerEndedCallRef.current = config.onPeerEndedCall || null;
      }

      // Update webrtcService config callbacks
      if (webrtcService.isCallActive()) {
        // Create a new onPeerCallEnd callback that uses the updated ref
        const onPeerCallEnd = config.onPeerEndedCall !== undefined 
          ? async (message: string) => {
              logger.log('Peer ended the call - showing CallEndedModal', {
                component: 'components.CallManager',
                action: 'onPeerCallEnd',
                message
              });
              let callCutFromPeer = message.includes("call ended from rtc-call-ended event, called from webrtcService");
              
              // Show CallEndedModal but don't actually end the call
              if (onPeerEndedCallRef.current) {
                logger.debug('Triggering CallEndedModal callback', {
                  component: 'components.CallManager',
                  action: 'onPeerCallEnd',
                  callCutFromPeer
                });
                onPeerEndedCallRef.current();
              }
            }
          : undefined;

        webrtcService.updateConfig({
          onConnectionIssue: config.onConnectionIssue,
          onOtherParticipantConnectionIssue: config.onOtherParticipantConnectionIssue,
          onConnectionRestored: config.onConnectionRestored,
          onPeerCallEnd: onPeerCallEnd,
        });
      }

      logger.log('Callbacks updated without re-initializing WebRTC', {
        component: 'components.CallManager',
        action: 'updateCallbacks',
        hasOnUserEndedCall: !!config.onUserEndedCall,
        hasOnPeerEndedCall: !!config.onPeerEndedCall,
        hasOnConnectionIssue: !!config.onConnectionIssue,
        hasOnOtherParticipantConnectionIssue: !!config.onOtherParticipantConnectionIssue,
        hasOnConnectionRestored: !!config.onConnectionRestored
      });
    } catch (error) {
      logger.error('Failed to update callbacks', {
        component: 'components.CallManager',
        action: 'updateCallbacks',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  // WebRTC initialization
  const initializeWebRTC = async (config: WebRTCConfig & { onPeerEndedCall?: () => void; onUserEndedCall?: () => void }): Promise<void> => {
    try {
      // Store peer user ID for socket communication
      setPeerUserId(config.otherUserId);

      // Store callback references
      onUserEndedCallRef.current = config.onUserEndedCall || null;
      onPeerEndedCallRef.current = config.onPeerEndedCall || null;

      await webrtcService.initialize({
        ...config,
        sessionData: config.sessionData, // Pass sessionData to webrtcService
        onLocalStream: (stream) => {
          localStreamRef.current = stream;
          setStreamState(prev => ({ ...prev, hasLocalStream: true }));
          notifyStreamUpdate();
        },
        onRemoteStream: (stream) => {
          remoteStreamRef.current = stream;
          setStreamState(prev => ({ ...prev, hasRemoteStream: true }));
          notifyStreamUpdate();
        },
        onConnectionStateChange: (state) => {
          logger.debug('Connection state changed', {
            component: 'components.CallManager',
            action: 'onConnectionStateChange',
            userId: config.userId,
            state
          });
        },
        onIceConnectionStateChange: (state) => {
          logger.debug('ICE connection state changed', {
            component: 'components.CallManager',
            action: 'onIceConnectionStateChange',
            userId: config.userId,
            state
          });
        },
        onCallStarted: () => {
          logger.log('Call started via WebRTC service', {
            component: 'components.CallManager',
            action: 'onCallStarted',
            userId: config.userId
          });
        },
        onPeerCallEnd: async (message: string) => {
          logger.log('Peer ended the call - showing CallEndedModal', {
            component: 'components.CallManager',
            action: 'onPeerCallEnd',
            message,
            userId: config.userId
          });
          let callCutFromPeer = message.includes("call ended from rtc-call-ended event, called from webrtcService");
          
          // Show CallEndedModal but don't actually end the call
          if (onPeerEndedCallRef.current) {
            logger.debug('Triggering CallEndedModal callback', {
              component: 'components.CallManager',
              action: 'onPeerCallEnd',
              callCutFromPeer
            });
            onPeerEndedCallRef.current();
          }
          // Note: We intentionally don't call endCall() here to keep the call active
        },
        onError: (error) => {
          logger.error('WebRTC error', {
            component: 'components.CallManager',
            action: 'onError',
            userId: config.userId,
            error: error instanceof Error ? error.message : String(error),
            errorStack: error instanceof Error ? error.stack : undefined
          });
        },
        onPeerMicStateChange: (enabled) => {
          logger.debug('Peer mic state changed', {
            component: 'components.CallManager',
            action: 'onPeerMicStateChange',
            userId: config.userId,
            enabled
          });
          setPeerMediaState(prev => ({ ...prev, isMicEnabled: enabled }));
        },
        onPeerCameraStateChange: (enabled) => {
          logger.debug('Peer camera state changed', {
            component: 'components.CallManager',
            action: 'onPeerCameraStateChange',
            userId: config.userId,
            enabled
          });
          setPeerMediaState(prev => ({ ...prev, isCameraEnabled: enabled }));
        },
        onPeerEndedCall: config.onPeerEndedCall,
      });

      // Get the peer connection from the service after initialization
      peerConnectionRef.current = webrtcService.getPeerConnection();
      setStreamState(prev => ({ ...prev, hasPeerConnection: true }));
    } catch (error) {
      logger.error('Failed to initialize WebRTC', {
        component: 'components.CallManager',
        action: 'initializeWebRTC',
        userId: config.userId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  };

  // Media control methods
  const toggleLocalAudio = (enabled: boolean): void => {
    webrtcService.toggleLocalAudio(enabled);
    setMediaState(prev => ({ ...prev, isMicEnabled: enabled }));

    // Emit to peer via socket
    if (peerUserId) {
      const socket = socketServiceInstance.getSocket();
      if (socket) {
        logger.debug('Emitting toggle-mic to peer', {
          component: 'components.CallManager',
          action: 'toggleLocalAudio',
          peerUserId,
          micState: enabled
        });
        socket.emit("toggle-mic", {
          toUserData: {
            userId: peerUserId,
          },
          micState: enabled
        });
      }
    }
  };

  const toggleLocalVideo = async (enabled: boolean): Promise<void> => {
    await webrtcService.toggleLocalVideo(enabled);
    setMediaState(prev => ({ ...prev, isCameraEnabled: enabled }));

    // Emit to peer via socket
    if (peerUserId) {
      const socket = socketServiceInstance.getSocket();
      if (socket) {
        logger.debug('Emitting toggle-camera to peer', {
          component: 'components.CallManager',
          action: 'toggleLocalVideo',
          peerUserId,
          cameraState: enabled
        });
        socket.emit("toggle-camera", {
          toUserData: {
            userId: peerUserId,
          },
          cameraState: enabled
        });
      }
    }
  };

  const flipCamera = async (): Promise<void> => {
    logger.debug('Flipping camera', {
      component: 'components.CallManager',
      action: 'flipCamera'
    });
    try {
      await webrtcService.flipCamera();
      logger.log('Camera flip completed successfully', {
        component: 'components.CallManager',
        action: 'flipCamera'
      });
    } catch (error) {
      logger.error('Error flipping camera', {
        component: 'components.CallManager',
        action: 'flipCamera',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  };

  const getCurrentCameraType = (): 'front' | 'environment' => {
    return webrtcService.getCurrentCameraType();
  };

  // Event-based stream access
  const onStreamUpdate = (callback: (streams: { local: any, remote: any }) => void) => {
    streamUpdateCallbacks.current.add(callback);

    // Return unsubscribe function
    return () => {
      streamUpdateCallbacks.current.delete(callback);
    };
  };

  // Notify all subscribers of stream updates
  const notifyStreamUpdate = () => {
    const streams = {
      local: localStreamRef.current,
      remote: remoteStreamRef.current,
    };

    streamUpdateCallbacks.current.forEach(callback => {
      try {
        callback(streams);
      } catch (error) {
        logger.error('Error in stream update callback', {
          component: 'components.CallManager',
          action: 'notifyStreamUpdate',
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
      }
    });
  };

  // Start call duration timer
  const startDurationTimer = () => {
    if (durationInterval.current) {
      clearInterval(durationInterval.current);
    }

    durationInterval.current = setInterval(() => {
      setCallState(prev => ({
        ...prev,
        callDuration: prev.callDuration + 1,
      }));
    }, 1000);
  };

  // Stop call duration timer
  const stopDurationTimer = () => {
    if (durationInterval.current) {
      clearInterval(durationInterval.current);
      durationInterval.current = null;
    }
  };

  const startCall = async (session: any, localUserName: string, remoteUserName: string) => {
    setCallState({
      isActive: true,
      callDuration: 0,
      session,
      localUserName,
      remoteUserName,
    });
    startDurationTimer();

    // Start the WebRTC call
    try {
      await webrtcService.startCall();

      // Start aggressive audio monitoring for continuous background audio
      webrtcService.startAggressiveAudioMonitoring();

      logger.log('Started call with aggressive audio monitoring', {
        component: 'components.CallManager',
        action: 'startCall'
      });
    } catch (error) {
      logger.error('Failed to start WebRTC call', {
        component: 'components.CallManager',
        action: 'startCall',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  const endCallFromCallManager = async (shouldTriggerFeedback: boolean = false, callCutFromPeer: boolean = false, sessionCompleted: boolean = false) => {

    try {
      // Trigger user ended call callback if requested
      logger.debug('Ending call from CallManager: Checking feedback trigger', {
        component: 'components.CallManager',
        action: 'end-Call',
        shouldTriggerFeedback,
        callCutFromPeer,
        hasCallback: !!onUserEndedCallRef.current
      });
      if (shouldTriggerFeedback && onUserEndedCallRef.current) {
        logger.debug('Triggering user ended call callback for feedback popup', {
          component: 'components.CallManager',
          action: 'end-Call'
        });
        onUserEndedCallRef.current();
      }
      // Stop duration timer
      stopDurationTimer();

      // Stop aggressive audio monitoring
      webrtcService.stopAggressiveAudioMonitoring();

      // End WebRTC call
      if (!callCutFromPeer) {
        //false for rtc-call-ended event not session ended event
        await webrtcService.endCall(sessionCompleted);
      } else {
        // Peer ended the call - trigger the CallEndedModal via callback
        if (onPeerEndedCallRef.current) {
          logger.debug('Peer ended the call - triggering callback for CallEndedModal', {
            component: 'components.CallManager',
            action: 'end-Call',
            callCutFromPeer: true
          });
          onPeerEndedCallRef.current();
        }
      }
      localStreamRef.current = null;
      remoteStreamRef.current = null;
      peerConnectionRef.current = null;
      setStreamState({
        hasLocalStream: false,
        hasRemoteStream: false,
        hasPeerConnection: false
      });
      setMediaState({
        isMicEnabled: true,
        isCameraEnabled: true
      });
      setPeerMediaState({
        isMicEnabled: true,
        isCameraEnabled: true
      });
      setPeerUserId(null);

      // Reset call state
      setCallState({
        isActive: false,
        callDuration: 0,
        session: null,
        localUserName: '',
        remoteUserName: '',
      });

      // Reset Redux call state to ensure proper cleanup
      try {
        // Import and dispatch to reset Redux state
        import('../store/slices/reconnectionSlice').then((reconnectionSlice) => {
          const { setCallState: setReduxCallState } = reconnectionSlice;
          // We need to get the store instance to dispatch
          import('../store/store').then((storeModule) => {
            const store = storeModule.default;
            store.dispatch(setReduxCallState(false));
            logger.debug("Redux call state reset to false", {
              component: 'components.CallManager',
              action: 'end-Call'
            });
          }).catch((error) => {
            logger.warn("Could not reset Redux call state", {
              component: 'components.CallManager',
              action: 'end-Call',
              error: error instanceof Error ? error.message : String(error)
            });
          });
        }).catch((error) => {
          logger.warn("Could not import reconnection slice", {
            component: 'components.CallManager',
            action: 'end-Call',
            error: error instanceof Error ? error.message : String(error)
          });
        });
      } catch (error) {
        logger.warn("Could not reset Redux call state", {
          component: 'components.CallManager',
          action: 'end-Call',
          error: error instanceof Error ? error.message : String(error)
        });
      }

      // Hide floating popup
      setIsFloatingPopupVisible(false);

      // Cancel ongoing call notification when call ends
      callNotificationService.cancelOngoingCallNotification().catch((error) => {
        logger.warn('Failed to cancel ongoing call notification', {
          component: 'components.CallManager',
          action: 'endCallFromCallManager',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      });

      // Clear hang up callback
      callNotificationService.setHangUpCallback(null);

      logger.log("Call cleanup completed successfully", {
        component: 'components.CallManager',
        action: 'end-Call'
      });
    } catch (error) {
      logger.error("Error while stopping call", {
        component: 'components.CallManager',
        action: 'end-Call',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  const showFloatingPopup = () => {
    if (callState.isActive) {
      setIsFloatingPopupVisible(true);
    }
  };

  const hideFloatingPopup = () => {
    setIsFloatingPopupVisible(false);
  };

  const expandCall = () => {
    if (callState.isActive && callState.session) {
      setIsFloatingPopupVisible(false);
      navigate('Call', { 
        session: JSON.stringify(callState.session), 
        endCall: "true" 
      });
    }
  };

  // Manage ongoing call notification based on call state (persists across navigation)
  useEffect(() => {
    let notificationCheckInterval: NodeJS.Timeout | null = null;
    let appStateSubscription: any = null;

    const ensureOngoingNotification = async () => {
      if (callState.isActive && callState.session?.sessionId && callState.session?.name) {
        try {
          await callNotificationService.showOngoingCallNotification(
            callState.session.sessionId,
            callState.session.name,
            callState.session
          );
          logger.debug('Ongoing call notification ensured from CallManager', {
            component: 'components.CallManager',
            action: 'ensureOngoingNotification',
            sessionId: callState.session.sessionId
          });
        } catch (error) {
          logger.warn('Failed to show ongoing call notification', {
            component: 'components.CallManager',
            action: 'ensureOngoingNotification',
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }
    };

    if (callState.isActive && callState.session?.sessionId && callState.session?.name) {
      // Show notification immediately
      ensureOngoingNotification();

      // Set up periodic check to ensure notification stays visible (every 5 seconds)
      notificationCheckInterval = setInterval(() => {
        if (callState.isActive && callState.session?.sessionId && callState.session?.name) {
          ensureOngoingNotification();
        } else {
          // Clear interval if call is no longer active
          if (notificationCheckInterval) {
            clearInterval(notificationCheckInterval);
            notificationCheckInterval = null;
          }
        }
      }, 5000);

      // Also ensure notification when app state changes (background/foreground)
      const handleAppStateChange = (nextAppState: string) => {
        if (nextAppState === 'background' || nextAppState === 'active') {
          // Re-ensure notification when app goes to background or comes back to foreground
          if (callState.isActive && callState.session?.sessionId && callState.session?.name) {
            ensureOngoingNotification();
          }
        }
      };

      appStateSubscription = AppState.addEventListener('change', handleAppStateChange);
    } else if (!callState.isActive) {
      // Cancel ongoing call notification when call ends
      callNotificationService.cancelOngoingCallNotification().catch((error) => {
        logger.warn('Failed to cancel ongoing call notification', {
          component: 'components.CallManager',
          action: 'cancelOngoingNotification',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      });

      // Clear hang up callback
      callNotificationService.setHangUpCallback(null);
    }

    // Cleanup
    return () => {
      if (notificationCheckInterval) {
        clearInterval(notificationCheckInterval);
      }
      if (appStateSubscription) {
        appStateSubscription.remove();
      }
      // Don't cancel notification on unmount - only cancel when call ends
    };
  }, [callState.isActive, callState.session?.sessionId, callState.session?.name]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      try {
        logger.log("Starting cleanup on unmount", {
          component: 'components.CallManager',
          action: 'cleanup'
        });
        stopDurationTimer();
        streamUpdateCallbacks.current.clear();
        // Don't cancel notification here - it's managed by callState.isActive
        logger.log("Cleanup completed successfully", {
          component: 'components.CallManager',
          action: 'cleanup'
        });
      } catch (error) {
        logger.error("Error during cleanup", {
          component: 'components.CallManager',
          action: 'cleanup',
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
      }
    };
  }, []);

  const contextValue: CallManagerContextType = {
    callState,
    localStream: localStreamRef.current,
    remoteStream: remoteStreamRef.current,
    peerConnection: peerConnectionRef.current,
    streamState,
    mediaState,
    peerMediaState,
    getLocalStream,
    getRemoteStream,
    getPeerConnection,
    initializeWebRTC,
    updateCallbacks,
    startCall,
    endCallFromCallManager,
    showFloatingPopup,
    hideFloatingPopup,
    expandCall,
    toggleLocalAudio,
    toggleLocalVideo,
    flipCamera,
    getCurrentCameraType,
    onStreamUpdate,
  };

  return (
    <CallManagerContext.Provider value={contextValue}>
      {children}

      {/* Floating Call Popup */}
      <FloatingCallPopup
        visible={isFloatingPopupVisible && callState.isActive}
        localStream={getLocalStream()}
        remoteStream={getRemoteStream()}
        callDuration={callState.callDuration}
        onExpand={expandCall}
        onEndCall={async () => await endCallFromCallManager(true, false, false)}
        localUserName={callState.localUserName}
        remoteUserName={callState.remoteUserName}
      />
    </CallManagerContext.Provider>
  );
}; 