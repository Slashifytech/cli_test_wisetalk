import { IncomingCallData } from '../../src/interfaces/callManager.interface';
import Icon from 'react-native-vector-icons/Ionicons';
// Lazy import expo-av to prevent native module access at import time
let Audio: any;
import { useRoute, useNavigation } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, Pressable, SafeAreaView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { COLORS } from '../../src/constants/Colors';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';
import callNotificationService from '../../src/services/callNotificationService';

export default function IncomingCallScreen() {
  // Audio handled by WebRTC, no need for expo-av

  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();

  // read sessionId from route param
  const routeParams = route.params as any;
  const incomingSessionId = routeParams?.sessionId || routeParams?.id;

  const currentSession = useSelector((state: RootState) => state.session.currentSession);

  // local state for rendering
  const [isLoading, setIsLoading] = useState(true);
  const [callData, setCallData] = useState<IncomingCallData | null>(null);
  const [callerInfo, setCallerInfo] = useState<{ firstName: string; lastName: string; avatar: string | null } | null>(null);
  
  // Track the last processed sessionId to prevent duplicate processing
  const lastProcessedSessionIdRef = useRef<string | undefined>(undefined);
  
  // Ripple animations for accept button only
  const acceptRippleAnim1 = useRef(new Animated.Value(0)).current;
  const acceptRippleAnim2 = useRef(new Animated.Value(0)).current;
  const acceptRippleAnim3 = useRef(new Animated.Value(0)).current;
  
  // Incoming call sound
  const ringtoneSound = useRef<Audio.Sound | null>(null);

  // Use session data from Redux (set by IncomingCallHandler from socket event)
  useEffect(() => {
    const currentSessionId = currentSession?.sessionId;
    
    logger.log('IncomingCallScreen: useEffect triggered', {
      component: 'IncomingCall',
      action: 'useEffect',
      hasCurrentSession: !!currentSession,
      sessionId: currentSessionId,
      sessionName: currentSession?.name,
      sessionAvatar: currentSession?.avatar ? 'present' : 'missing',
      expertId: currentSession?.expertId,
      clientId: currentSession?.clientId,
      otherUserId: currentSession?.otherUserId
    });
    
    // Only process if sessionId actually changed
    if (currentSessionId === lastProcessedSessionIdRef.current) {
      logger.debug('IncomingCallScreen: sessionId unchanged, skipping', {
        component: 'IncomingCall',
        action: 'useEffect',
        sessionId: currentSessionId
      });
      return;
    }

    if (!currentSession) {
      logger.warn('IncomingCallScreen: No currentSession in Redux', {
        component: 'IncomingCall',
        action: 'useEffect',
        incomingSessionId
      });
      setIsLoading(false);
      lastProcessedSessionIdRef.current = undefined;
      return;
    }

    // Extract caller info directly from sessionData (sent from socket event)
    // The socket event should have already set the correct caller's info in currentSession
    const sessionName = currentSession.name || 'Unknown';
    const nameParts = sessionName.split(' ');
    const firstName = nameParts[0] || 'Unknown';
    const lastName = nameParts.slice(1).join(' ') || 'User';
    
    logger.log('IncomingCallScreen: Setting caller info from sessionData', {
      component: 'IncomingCall',
      action: 'useEffect',
      sessionId: currentSessionId,
      callerName: sessionName,
      firstName,
      lastName,
      hasAvatar: !!currentSession.avatar,
      avatar: currentSession.avatar || 'none'
    });

    // Set caller info from session data (this comes from socket event)
    setCallerInfo({
      firstName,
      lastName,
      avatar: currentSession.avatar || null
    });

    // Set call data
    const callerUserId = currentSession.otherUserId ?? currentSession.expertId ?? currentSession.clientId;
    setCallData({
      callerUserId: String(callerUserId ?? ''),
      sessionId: String(currentSession.sessionId ?? currentSession.id ?? incomingSessionId ?? ''),
      callType: (currentSession.type?.toLowerCase?.() === 'chat' ? 'chat' : 'video') as 'video' | 'chat'
    });

    setIsLoading(false);
    lastProcessedSessionIdRef.current = currentSessionId;
  }, [incomingSessionId, currentSession]);

  // Start ripple animations for accept button only
  useEffect(() => {
    const startRipple = (animValue: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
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
        ])
      );
    };

    // Start accept button ripples only
    const acceptRipple1 = startRipple(acceptRippleAnim1, 0);
    const acceptRipple2 = startRipple(acceptRippleAnim2, 666);
    const acceptRipple3 = startRipple(acceptRippleAnim3, 1332);

    acceptRipple1.start();
    acceptRipple2.start();
    acceptRipple3.start();

    return () => {
      acceptRipple1.stop();
      acceptRipple2.stop();
      acceptRipple3.stop();
      acceptRippleAnim1.setValue(0);
      acceptRippleAnim2.setValue(0);
      acceptRippleAnim3.setValue(0);
    };
  }, []);

  // Play incoming call ringtone
  useEffect(() => {
    let soundInstance: any = null;

    const playRingtone = async () => {
      try {
        // Audio handled by WebRTC - removed expo-av
        // Ringtone can be handled by system notifications or WebRTC

        // Audio removed - WebRTC handles call audio
        logger.log('Incoming call - audio handled by WebRTC', {
          component: 'IncomingCall',
          action: 'playRingtone'
        });
      } catch (error) {
        logger.error('Error setting up incoming call audio', {
          component: 'IncomingCall',
          action: 'playRingtone',
          error: error instanceof Error ? error.message : String(error)
        });
      }
    };

    // Only play if we have call data and not loading
    if (callData && !isLoading) {
      playRingtone();
    }

    return () => {
      // Stop and unload sound when component unmounts or call data changes
      const stopRingtone = async () => {
        try {
          // Audio removed - WebRTC handles call audio
          ringtoneSound.current = null;
          logger.log('Incoming call ringtone stopped', {
            component: 'IncomingCall',
            action: 'stopRingtone'
          });
        } catch (error) {
          logger.error('Error stopping ringtone', {
            component: 'IncomingCall',
            action: 'stopRingtone',
            error: error instanceof Error ? error.message : String(error)
          });
        }
      };
      stopRingtone();
    };
  }, [callData, isLoading]);

  const handleAcceptCall = async () => {
    if (!callData) return;

    try {
      // Cancel call notification
      await callNotificationService.cancelCallNotification();

      // Stop ringtone before accepting
      // Audio removed - WebRTC handles call audio
      ringtoneSound.current = null;

      logger.log('Accepting incoming call', { component: 'IncomingCall', action: 'handleAcceptCall', callerUserId: callData.callerUserId, sessionId: callData.sessionId });

      // Prefer session data from store if exists, otherwise create a simple session object
      let sessionPayload = currentSession ?? {
        id: callData.sessionId || callData.callerUserId,
        sessionId: callData.sessionId || callData.callerUserId,
        name: callerInfo ? `${callerInfo.firstName} ${callerInfo.lastName}` : 'Unknown',
        avatar: callerInfo?.avatar ?? null,
        type: callData.callType === 'video' ? 'Video Call' : 'Chat',
        status: 'active'
      };

      // dispatch to redux so call screen can read current session
      // dispatch(setCurrentSession(sessionPayload));

      // navigate to call screen
      navigation.replace('Call');
    } catch (error) {
      logger.error('Error accepting call', { component: 'IncomingCall', action: 'handleAcceptCall', error: error instanceof Error ? error.message : String(error) });
    }
  };

  const handleDeclineCall = async () => {
    // Cancel call notification
    await callNotificationService.cancelCallNotification();

    // Stop ringtone before declining
    if (ringtoneSound.current) {
      try {
        await ringtoneSound.current.stopAsync();
        await ringtoneSound.current.unloadAsync();
        ringtoneSound.current = null;
      } catch (error) {
        logger.error('Error stopping ringtone on decline', {
          component: 'IncomingCall',
          action: 'handleDeclineCall',
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }

    logger.log('Declining incoming call', { component: 'IncomingCall', action: 'handleDeclineCall', callerUserId: callData?.callerUserId });
    navigation.goBack();
  };

  const renderAvatar = () => {
    if (callerInfo?.avatar) {
      return <Image source={{ uri: callerInfo.avatar }} style={styles.avatar} resizeMode="cover" />;
    }
    return (
      <View style={[styles.avatar, styles.avatarPlaceholder]}>
        <Icon name="person" size={80} color={COLORS.textWhite} />
      </View>
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={styles.content}>

        <View style={styles.callerInfoContainer}>
          <View style={styles.avatarContainer}>{renderAvatar()}</View>
          <Text style={styles.callerName}>
            {callerInfo ? `${callerInfo.firstName} ${callerInfo.lastName}` : 'Unknown User'}
          </Text>
          <Text style={styles.callType}>Incoming {callData?.callType === 'chat' ? 'Chat' : 'Video'} Call</Text>
        </View>

        <View style={styles.actionButtons}>
          <Pressable
            style={({ pressed }) => [
              styles.actionButton,
              styles.declineButton,
              pressed && Platform.OS === 'ios' && styles.buttonPressed
            ]}
            onPress={handleDeclineCall}
          >
            <View style={{ position: 'relative', width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderRadius: 42.5 }}>
              <Icon name="call" size={24} color={COLORS.textWhite} style={{ transform: [{ rotate: '135deg' }], zIndex: 1 }} />
            </View>
          </Pressable>

          <View style={{ position: 'relative', width: 85, height: 85, justifyContent: 'center', alignItems: 'center' }}>
            {/* Ripple effects for accept button - outside the button */}
            <Animated.View
              style={{
                position: 'absolute',
                width: 85,
                height: 85,
                borderRadius: 42.5,
                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                transform: [
                  { scale: acceptRippleAnim1.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 2.5],
                  }) },
                ],
                opacity: acceptRippleAnim1.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0.6, 0.3, 0],
                }),
              }}
            />
            <Animated.View
              style={{
                position: 'absolute',
                width: 85,
                height: 85,
                borderRadius: 42.5,
                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                transform: [
                  { scale: acceptRippleAnim2.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 2.5],
                  }) },
                ],
                opacity: acceptRippleAnim2.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0.6, 0.3, 0],
                }),
              }}
            />
            <Animated.View
              style={{
                position: 'absolute',
                width: 85,
                height: 85,
                borderRadius: 42.5,
                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                transform: [
                  { scale: acceptRippleAnim3.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 2.5],
                  }) },
                ],
                opacity: acceptRippleAnim3.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0.6, 0.3, 0],
                }),
              }}
            />
            <Pressable
              style={({ pressed }) => [
                styles.actionButton,
                styles.acceptButton,
                pressed && Platform.OS === 'ios' && styles.buttonPressed,
              ]}
              onPress={handleAcceptCall}
            >
              <View style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
                <Icon name="call" size={24} color={COLORS.textWhite} />
              </View>
            </Pressable>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.textWhite,
    fontSize: 16,
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  time: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  statusIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIcon: {
    marginLeft: 8,
  },
  callerInfoContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  avatarContainer: {
    marginBottom: 30,
  },
  avatar: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 4,
    borderColor: COLORS.buttonBackground,
  },
  avatarPlaceholder: {
    backgroundColor: COLORS.buttonBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },
  callerName: {
    color: COLORS.textWhite,
    fontSize: 28,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  callType: {
    color: COLORS.textWhite,
    fontSize: 16,
    opacity: 0.8,
    textAlign: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 40,
    paddingBottom: 40,
  },
  actionButton: {
    width: 85,
    height: 85,
    borderRadius: 42.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonPressed: {
    opacity: 0.7,
  },
  declineButton: {
    backgroundColor: '#FF6B35', // Orange color
  },
  acceptButton: {
    backgroundColor: COLORS.buttonBackground, // Purple color
  },
});

