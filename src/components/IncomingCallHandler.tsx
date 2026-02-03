// Removed useNavigation - IncomingCallHandler is outside NavigationContainer
// Using navigationRef instead
import { navigate } from '../navigation/navigationRef';
import React, { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useToken } from '../hooks/useToken';
import { SessionMetaData } from '../interfaces/sessions.interface';
import { getProfileService } from '../services';
import callNotificationService from '../services/callNotificationService';
import socketServiceInstance from '../socketService/socketService';
import { setCurrentSession } from '../store/slices/sessionSlice';
import { RootState } from '../store/store';
import logger from '../utils/logger';

export const IncomingCallHandler: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Removed useNavigation() - IncomingCallHandler is outside NavigationContainer
  // Using navigate from navigationRef instead
  const dispatch = useDispatch();
  const { accessToken } = useToken();
  const profileService = getProfileService();

  // Latest user id and current session from redux (kept in refs to avoid re-registering handlers)
  const userId = useSelector((state: RootState) => state.user.userId);
  const currentSession = useSelector((state: RootState) => state.session.currentSession);
  
  const accessTokenRef = useRef<string | null>(accessToken);

  const userIdRef = useRef<string | undefined>(userId);
  const currentSessionIdRef = useRef<string | undefined>(currentSession?.sessionId);
  const currentSessionRef = useRef<SessionMetaData | undefined>(currentSession);

  // Track if handler is already registered to prevent duplicate registrations
  const isHandlerRegisteredRef = useRef<boolean>(false);
  // Track processed session IDs to prevent duplicate handling of the same call
  const processedSessionsRef = useRef<Set<string>>(new Set());
  // Track if we're currently navigating to prevent multiple navigations
  const isNavigatingRef = useRef<boolean>(false);

  // Update refs whenever redux values change (no re-registration of handlers)
  useEffect(() => { userIdRef.current = userId; }, [userId]);
  useEffect(() => { 
    currentSessionIdRef.current = currentSession?.sessionId;
    currentSessionRef.current = currentSession;
  }, [currentSession]);
  useEffect(() => { accessTokenRef.current = accessToken; }, [accessToken]);

  // Keep a stable socket ref and stable handlers so we can remove them reliably
  const socketRef = useRef<any>(null);
  const connectHandlerRef = useRef<(() => void) | null>(null);
  const incomingHandlerRef = useRef<((data: any) => void) | null>(null);
  const socketCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Create stable incoming handler if not already created
    if (!incomingHandlerRef.current) {
      incomingHandlerRef.current = async (data: {
        fromUserId?: string;
        sessionId?: string;
        sessionData?: SessionMetaData;
        routeTo?: string;
      }) => {
        try {
          console.log('IncomingCallHandler: RAW socket event data', data);
          logger.log('IncomingCallHandler: Received incoming-call socket event', {
            component: 'IncomingCallHandler',
            action: 'incoming-call.event',
            fromUserId: data.fromUserId,
            sessionId: data.sessionId,
            hasSessionData: !!data.sessionData,
            sessionDataName: data.sessionData?.name,
            sessionDataAvatar: data.sessionData?.avatar ? 'present' : 'missing',
            sessionDataExpertId: data.sessionData?.expertId,
            sessionDataClientId: data.sessionData?.clientId,
            sessionDataOtherUserId: data.sessionData?.otherUserId,
            routeTo: data.routeTo,
            fullData: JSON.stringify(data)
          });
          
          const callerUserId = data.fromUserId?.toString();
          const sessionId = data.sessionId?.toString();

          // missing caller id -> ignore
          if (!callerUserId) {
            logger.warn('Incoming call received with no caller id, ignoring', { data });
            return;
          }

          // ignore calls from self
          if (callerUserId === String(userIdRef.current ?? '')) {
            logger.debug('Ignoring incoming call from self', { callerUserId });
            return;
          }

          // Prevent duplicate handling of the same session
          if (sessionId) {
            // Check if we're already processing this session
            if (processedSessionsRef.current.has(sessionId)) {
              logger.debug('Incoming call for session already being processed - ignoring duplicate', { sessionId });
              return;
            }

            // Check if this is the current active session
            if (currentSessionIdRef.current === sessionId) {
              logger.debug('Incoming call for same session already active - ignoring duplicate', { sessionId });
              return;
            }

            // Mark as processed
            processedSessionsRef.current.add(sessionId);

            // Clear from processed set after 5 seconds to allow re-handling if needed
            const sessionIdToClear = sessionId; // Capture for setTimeout
            setTimeout(() => {
              processedSessionsRef.current.delete(sessionIdToClear);
            }, 5000);
          }

          // Prevent multiple simultaneous navigations
          if (isNavigatingRef.current) {
            logger.debug('Already navigating to incoming call screen - ignoring duplicate', { sessionId });
            return;
          }

          logger.log('IncomingCallHandler: processing incoming-call event', { 
            callerUserId, 
            sessionId,
            hasSessionData: !!data.sessionData 
          });


          // If sessionData present, fetch caller's profile and update sessionData before dispatching
          if (data.sessionData && callerUserId && accessTokenRef.current) {
            const callerUserIdNum = parseInt(callerUserId, 10);
            
            logger.log('IncomingCallHandler: Fetching caller profile to update sessionData', {
              component: 'IncomingCallHandler',
              action: 'fetchCallerProfile',
              callerUserId: callerUserIdNum,
              sessionDataName: data.sessionData.name,
              sessionDataExpertId: data.sessionData.expertId,
              sessionDataClientId: data.sessionData.clientId
            });
            
            try {
              // Fetch caller's profile to get correct name and avatar
              const callerProfile = await profileService.getUserDetails(callerUserIdNum, accessTokenRef.current);
              
              if (callerProfile?.getUserDetails) {
                const details = callerProfile.getUserDetails;
                const callerName = `${details.firstName || ''} ${details.lastName || ''}`.trim();
                const callerAvatar = details.profilePicture?.url || null;
                
                logger.log('IncomingCallHandler: Fetched caller profile, updating sessionData', {
                  component: 'IncomingCallHandler',
                  action: 'updateSessionDataWithCallerProfile',
                  callerUserId: callerUserIdNum,
                  callerName,
                  hasCallerAvatar: !!callerAvatar,
                  previousName: data.sessionData.name
                });
                
                // Create session payload with caller's info
                const sessionPayload = {
                  ...data.sessionData,
                  sessionId: String(data.sessionData.sessionId ?? sessionId ?? ''),
                  name: callerName, // Use caller's name
                  avatar: callerAvatar, // Use caller's avatar
                  otherUserId: callerUserIdNum, // Ensure otherUserId is set to caller
                } as SessionMetaData;
                
                // Only dispatch if the session is actually different
                const currentSessionId = currentSessionRef.current?.sessionId;
                const newSessionId = sessionPayload.sessionId;
                
                if (currentSessionId !== newSessionId) {
                  logger.log('IncomingCallHandler: Dispatching session with caller profile to Redux', { 
                    component: 'IncomingCallHandler',
                    action: 'dispatchSession',
                    currentSessionId, 
                    newSessionId,
                    callerName: sessionPayload.name,
                    callerAvatar: sessionPayload.avatar ? 'present' : 'missing',
                    callerUserId: callerUserIdNum
                  });
                  dispatch(setCurrentSession(sessionPayload));
                } else {
                  logger.debug('IncomingCallHandler: Session already in Redux, skipping dispatch', { 
                    component: 'IncomingCallHandler',
                    action: 'skipDispatch',
                    sessionId: newSessionId 
                  });
                }
              } else {
                logger.warn('IncomingCallHandler: Failed to get caller profile, using original sessionData', {
                  component: 'IncomingCallHandler',
                  action: 'fallbackToOriginalSessionData',
                  callerUserId: callerUserIdNum
                });
                // Fallback to original sessionData
                const sessionPayload = {
                  ...data.sessionData,
                  sessionId: String(data.sessionData.sessionId ?? sessionId ?? ''),
                } as SessionMetaData;
                
                const currentSessionId = currentSessionRef.current?.sessionId;
                const newSessionId = sessionPayload.sessionId;
                if (currentSessionId !== newSessionId) {
                  dispatch(setCurrentSession(sessionPayload));
                }
              }
            } catch (error) {
              logger.error('IncomingCallHandler: Error fetching caller profile', {
                component: 'IncomingCallHandler',
                action: 'fetchCallerProfileError',
                callerUserId: callerUserIdNum,
                error: error instanceof Error ? error.message : String(error)
              });
              // Fallback to original sessionData on error
              const sessionPayload = {
                ...data.sessionData,
                sessionId: String(data.sessionData.sessionId ?? sessionId ?? ''),
              } as SessionMetaData;
              
              const currentSessionId = currentSessionRef.current?.sessionId;
              const newSessionId = sessionPayload.sessionId;
              if (currentSessionId !== newSessionId) {
                dispatch(setCurrentSession(sessionPayload));
              }
            }
          } else if (data.sessionData) {
            // Fallback: use sessionData as-is if we can't fetch caller profile
            logger.warn('IncomingCallHandler: Cannot fetch caller profile (missing callerUserId or accessToken), using original sessionData', {
              component: 'IncomingCallHandler',
              action: 'fallbackNoFetch',
              hasCallerUserId: !!callerUserId,
              hasAccessToken: !!accessTokenRef.current
            });
            const sessionPayload = {
              ...data.sessionData,
              sessionId: String(data.sessionData.sessionId ?? sessionId ?? ''),
            } as SessionMetaData;
            
            const currentSessionId = currentSessionRef.current?.sessionId;
            const newSessionId = sessionPayload.sessionId;
            if (currentSessionId !== newSessionId) {
              dispatch(setCurrentSession(sessionPayload));
            }
          } else {
            logger.warn('IncomingCallHandler: No sessionData in socket event', {
              component: 'IncomingCallHandler',
              action: 'missingSessionData',
              fromUserId: callerUserId,
              sessionId
            });
          }

          // Show local notification with "Join Session" action (works when app is running)
          try {
            const safeSessionId = (sessionId ?? '').toString();
            if (safeSessionId) {
              const callerName =
                (typeof data.sessionData?.name === 'string' ? data.sessionData?.name.trim() : '') ||
                'Someone';

              await callNotificationService.showCallNotification(
                safeSessionId,
                callerName,
                data.sessionData
              );

              logger.log('Call notification displayed', {
                component: 'IncomingCallHandler',
                action: 'showCallNotification',
                sessionId: safeSessionId,
                callerName,
              });
            } else {
              logger.warn('Skipping call notification (missing sessionId)', {
                component: 'IncomingCallHandler',
                action: 'showCallNotification.skip',
                fromUserId: callerUserId,
              });
            }
          } catch (error) {
            logger.warn('Failed to show call notification', {
              component: 'IncomingCallHandler',
              action: 'showCallNotification.error',
              error: error instanceof Error ? error.message : 'Unknown error',
            });
          }

          // Set navigating flag
          isNavigatingRef.current = true;

          // Use routeTo from data if provided, otherwise construct route
          const route = data.routeTo 
            ? (sessionId ? `${data.routeTo}/${sessionId}` : data.routeTo)
            : (sessionId ? `/incoming-call/${sessionId}` : '/incoming-call');

          logger.log('Navigating to incoming call screen', { route, sessionId });

          // Use navigate from navigationRef (works outside NavigationContainer)
          // Map route to React Navigation screen name
          if (route.startsWith('/incoming-call/')) {
            const sessionIdFromRoute = route.replace('/incoming-call/', '');
            navigate('IncomingCall', { id: sessionIdFromRoute, sessionId: sessionIdFromRoute });
          } else if (route === '/incoming-call' || route.startsWith('/incoming-call')) {
            // Handle case where route is exactly '/incoming-call' or malformed
            if (sessionId) {
              navigate('IncomingCall', { id: sessionId, sessionId: sessionId });
            } else {
              logger.warn('Cannot navigate to incoming call without sessionId', {
                component: 'components.IncomingCallHandler',
                action: 'handleIncomingCall',
                route
              });
            }
          } else {
            // Fallback: use sessionId if available
            if (sessionId) {
              navigate('IncomingCall', { id: sessionId, sessionId: sessionId });
            } else {
              logger.warn('Cannot navigate to incoming call without sessionId', {
                component: 'components.IncomingCallHandler',
                action: 'handleIncomingCall',
                route
              });
            }
          }
          
          // Reset navigating flag after a short delay
          setTimeout(() => {
            isNavigatingRef.current = false;
          }, 1000);
        } catch (err) {
          logger.error('Error handling incoming-call', { error: err });
          isNavigatingRef.current = false;
        }
      };
    }

    const setupListener = () => {
      const socket = socketServiceInstance.getSocket();
      socketRef.current = socket;

      if (!socket) {
        logger.debug('Socket not available for incoming call handler, will wait for connect', {
          component: 'IncomingCallHandler',
          action: 'setupListener'
        });
        return;
      }

      // Only register if not already registered
      if (isHandlerRegisteredRef.current) {
        logger.debug('Incoming call handler already registered, skipping', {
          component: 'IncomingCallHandler',
          action: 'setupListener',
          socketId: socket.id
        });
        return;
      }

      logger.log('Registering incoming call listener', {
        component: 'IncomingCallHandler',
        action: 'setupListener',
        socketId: socket.id,
        isConnected: socket.connected
      });

      // Register the handler (we know it exists because we create it above)
      const handler = incomingHandlerRef.current;
      if (handler) {
        socket.off('incoming-call', handler); // safe: removes if exists
        socket.on('incoming-call', handler);
        isHandlerRegisteredRef.current = true;
      } else {
        logger.error('Incoming handler not initialized', {
          component: 'IncomingCallHandler',
          action: 'setupListener'
        });
      }
    };

    // Connect handler: when socket connects later, try setup again
    if (!connectHandlerRef.current) {
      connectHandlerRef.current = () => {
        logger.log('Socket connected/reconnected, ensuring incoming-call listener is set', {
          component: 'IncomingCallHandler',
          action: 'socket.connect',
          socketId: socketServiceInstance.getSocket()?.id
        });
        // Reset registration flag on reconnect to allow re-registration
        isHandlerRegisteredRef.current = false;
        setupListener();
      };
    }

    // Initial attempt to attach immediately
    logger.log('IncomingCallHandler: Initializing on app start', {
      component: 'IncomingCallHandler',
      action: 'initialize'
    });
    setupListener();

    // Also attach connect handler if socket exists or when socket becomes available
    const socket = socketServiceInstance.getSocket();
    if (socket) {
      if (connectHandlerRef.current) {
        socket.off('connect', connectHandlerRef.current); // remove dupes
        socket.on('connect', connectHandlerRef.current);
      }
      // If socket is already connected, ensure listener is set
      if (socket.connected && !isHandlerRegisteredRef.current) {
        logger.log('Socket already connected, setting up listener immediately', {
          component: 'IncomingCallHandler',
          action: 'initialize',
          socketId: socket.id
        });
        setupListener();
      }
    } else {
      logger.debug('Socket not available yet, will set up when socket connects', {
        component: 'IncomingCallHandler',
        action: 'initialize'
      });
    }

    // Poll for socket availability (in case socket initializes after component mount)
    // This ensures we catch the socket as soon as it's available
    socketCheckIntervalRef.current = setInterval(() => {
      const currentSocket = socketServiceInstance.getSocket();
      if (currentSocket && currentSocket.connected && !isHandlerRegisteredRef.current) {
        logger.log('Socket became available, setting up listener', {
          component: 'IncomingCallHandler',
          action: 'socketCheckInterval',
          socketId: currentSocket.id
        });
        socketRef.current = currentSocket;
        if (connectHandlerRef.current) {
          currentSocket.off('connect', connectHandlerRef.current);
          currentSocket.on('connect', connectHandlerRef.current);
        }
        setupListener();
        if (socketCheckIntervalRef.current) {
          clearInterval(socketCheckIntervalRef.current);
          socketCheckIntervalRef.current = null;
        }
      }
    }, 1000); // Check every second

    // Clear interval after 30 seconds (socket should be connected by then)
    setTimeout(() => {
      if (socketCheckIntervalRef.current) {
        clearInterval(socketCheckIntervalRef.current);
        socketCheckIntervalRef.current = null;
      }
    }, 30000);

    // Cleanup on unmount
    return () => {
      try {
        // Clear polling interval
        if (socketCheckIntervalRef.current) {
          clearInterval(socketCheckIntervalRef.current);
          socketCheckIntervalRef.current = null;
        }
        
        const s = socketRef.current ?? socketServiceInstance.getSocket();
        const incomingHandler = incomingHandlerRef.current;
        const connectHandler = connectHandlerRef.current;
        const processedSessions = processedSessionsRef.current;
        
        if (s) {
          if (incomingHandler) {
            s.off('incoming-call', incomingHandler);
          }
          if (connectHandler) {
            s.off('connect', connectHandler);
          }
        }
        isHandlerRegisteredRef.current = false;
        processedSessions.clear();
        isNavigatingRef.current = false;
        logger.debug('Removed global incoming call listener', {
          component: 'IncomingCallHandler',
          action: 'useEffect.cleanup'
        });
      } catch (err) {
        logger.error('Error cleaning up incoming call listeners', { error: err });
      }
    };
    // NOTE: intentionally empty dependency array — we register handlers once
    // state updates are read through refs (userIdRef / currentSessionIdRef)
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <>{children}</>;
};
