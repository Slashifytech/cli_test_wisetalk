import socketServiceInstance from '../socketService/socketService';
import { Platform } from 'react-native';
import { WebRTCConfig } from '../interfaces/webrtc.interface';
import logger from '../utils/logger';
import audioManager from './audioManager';

// Conditional WebRTC imports - only for native platforms
// Lazy-loaded to prevent accessing native modules before bridge is ready
let mediaDevices: any;
let MediaStream: any;
let RTCPeerConnection: any;
let RTCIceCandidate: any;
let RTCSessionDescription: any;
let webrtcModuleLoaded = false;

// Lazy load WebRTC module - only when actually needed
const loadWebRTCModule = async () => {
    if (webrtcModuleLoaded) {
        return { mediaDevices, MediaStream, RTCPeerConnection, RTCIceCandidate, RTCSessionDescription };
    }
    
    if (Platform.OS === 'web') {
        logger.warn('WebRTC functionality disabled for web platform', {
            component: 'services.webrtcService',
            action: 'module_import',
            platform: 'web'
        });
        mediaDevices = null;
        MediaStream = null;
        RTCPeerConnection = null;
        RTCIceCandidate = null;
        RTCSessionDescription = null;
        webrtcModuleLoaded = true;
        return { mediaDevices, MediaStream, RTCPeerConnection, RTCIceCandidate, RTCSessionDescription };
    }
    
    try {
        // Wait a bit to ensure native bridge is ready
        await new Promise(resolve => setTimeout(resolve, 100));
        
        const webrtc = require('react-native-webrtc');
        mediaDevices = webrtc.mediaDevices;
        MediaStream = webrtc.MediaStream;
        RTCPeerConnection = webrtc.RTCPeerConnection;
        RTCIceCandidate = webrtc.RTCIceCandidate;
        RTCSessionDescription = webrtc.RTCSessionDescription;
        webrtcModuleLoaded = true;
    } catch (error) {
        logger.warn('react-native-webrtc not available, using fallbacks', {
            component: 'services.webrtcService',
            action: 'module_import',
            error: error instanceof Error ? error.message : String(error)
        });
        mediaDevices = null;
        MediaStream = null;
        RTCPeerConnection = null;
        RTCIceCandidate = null;
        RTCSessionDescription = null;
        webrtcModuleLoaded = true;
    }
    
    return { mediaDevices, MediaStream, RTCPeerConnection, RTCIceCandidate, RTCSessionDescription };
};

class WebRTCService {
    private static instance: WebRTCService | null = null;
    
    private peerConnection: any = null;
    private localStream: any = null;
    private remoteStream: any = null;
    private config: WebRTCConfig | null = null;
    private isInitialized = false;
    private hasStartedCall = false;
    private remoteDescriptionSet = false;
    private pendingCandidates: any[] = [];
    private socket: any = null;
    private isInReconnectionProcess: boolean = false;
    private isTogglingCamera = false; // Track if camera is being toggled intentionally
    private isMicIntentionallyMuted = false; // Track if mic is intentionally muted (don't re-enable in keepStreamsActive)
    private connectionId: string = ''; // Track connection ID to validate SDP belongs to current connection
    private isInitializing = false; // Prevent concurrent initializations
    private currentSessionId: string | null = null; // Track current session ID to prevent re-initialization
    private callEndedByUser = false; // Track if call has ended by user/client
    private webrtc: any = null; // Store loaded WebRTC module
    private audioMonitoringInterval: NodeJS.Timeout | null = null; // Aggressive audio monitoring
    private backgroundAudioInterval: NodeJS.Timeout | null = null; // Background audio maintenance

    private constructor() {
        this.setupSocketListeners = this.setupSocketListeners.bind(this);
        this.handleIceCandidate = this.handleIceCandidate.bind(this);
        this.handleConnectionStateChange = this.handleConnectionStateChange.bind(this);
        this.handleIceConnectionStateChange = this.handleIceConnectionStateChange.bind(this);
        this.handleTrack = this.handleTrack.bind(this);
        this.socketPing = this.socketPing.bind(this);
    }

    // Singleton getInstance method
    public static getInstance(): WebRTCService {
        if (WebRTCService.instance === null) {
            WebRTCService.instance = new WebRTCService();
        }
        return WebRTCService.instance;
    }

    async initialize(config: WebRTCConfig): Promise<void> {
        logger.log('Initializing WebRTC service', {
            component: 'services.webrtcService',
            action: 'initialize',
            userId: config.userId,
            otherUserId: config.otherUserId,
            sessionId: config.sessionId
        });

        if (Platform.OS === 'web') {
            throw new Error('WebRTC not supported on web platform');
        }

        // Lazy load WebRTC module
        this.webrtc = await loadWebRTCModule();
        if (!this.webrtc.RTCPeerConnection) {
            throw new Error('WebRTC not available on this platform');
        }

        this.isInitializing = true;

        try {
            // Cleanup existing resources before initializing new connection
            if (this.isInitialized || this.peerConnection) {
                logger.log('Cleaning up existing WebRTC resources before re-initialization', {
                    component: 'services.webrtcService',
                    action: 'initialize',
                    userId: config.userId
                });
                await this.cleanup();
            }

            this.config = config;
            this.socket = socketServiceInstance.getSocket();

            if (!this.socket) {
                throw new Error('Socket not connected');
            }

            // Setup socket listeners
            this.setupSocketListeners();

            // Get local media stream
            await this.getLocalStream();

            // Create peer connection
            await this.createPeerConnection();

            this.isInitialized = true;
            this.currentSessionId = config.sessionId; // Store current session ID
            this.hasStartedCall = false; // Reset hasStartedCall for new initialization
            this.remoteDescriptionSet = false; // Reset remote description flag
            this.pendingCandidates.length = 0; // Clear pending candidates
            logger.log('WebRTC service initialized successfully', {
                component: 'services.webrtcService',
                action: 'initialize',
                userId: config.userId
            });
        } catch (error) {
            logger.error('Failed to initialize WebRTC service', {
                component: 'services.webrtcService',
                action: 'initialize',
                userId: config.userId,
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
            });
            throw error;
        } finally {
            this.isInitializing = false;
        }
    }

    private currentCameraType: 'front' | 'environment' = 'front';

    public getCurrentCameraType(): 'front' | 'environment' {
        return this.currentCameraType;
    }

    private async getLocalStream(): Promise<void> {
        logger.log('Requesting local media stream', {
            component: 'services.webrtcService',
            action: 'getLocalStream',
            userId: this.config?.userId,
            cameraType: this.currentCameraType
        });

        try {
            this.localStream = await this.webrtc.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    sampleRate: 44100,
                    channelCount: 1,
                    // Ensure microphone is accessible
                    mandatory: {
                        echoCancellation: true,
                        noiseSuppression: true
                    }
                },
                video: {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    frameRate: { ideal: 30 },
                    facingMode: this.currentCameraType === 'front' ? 'user' : 'environment',
                },
            });

            // Ensure audio tracks are properly enabled initially
            const audioTracks = this.localStream.getAudioTracks();
            audioTracks.forEach((track: any) => {
                track.enabled = true;

                // Add ended event listener to detect track issues
                track.addEventListener('ended', () => {
                    logger.warn('Audio track ended unexpectedly', {
                        component: 'services.webrtcService',
                        action: 'trackEnded',
                        trackId: track.id
                    });
                    // Try to restart the track
                    this.ensureAudioActive();
                });

                logger.debug('Audio track initialized', {
                    component: 'services.webrtcService',
                    action: 'getLocalStream',
                    trackId: track.id,
                    readyState: track.readyState,
                    enabled: track.enabled
                });
            });

            logger.debug('Local stream obtained', {
                component: 'services.webrtcService',
                action: 'getLocalStream',
                userId: this.config?.userId,
                tracksCount: this.localStream.getTracks().length
            });

            if (this.config?.onLocalStream) {
                this.config.onLocalStream(this.localStream);
            }
        } catch (error) {
            logger.error('Failed to get local stream', {
                component: 'services.webrtcService',
                action: 'getLocalStream',
                userId: this.config?.userId,
                cameraType: this.currentCameraType,
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
            });
            throw error;
        }
    }

    public async flipCamera(): Promise<void> {
        const newCameraType = this.currentCameraType === 'front' ? 'environment' : 'front';
        logger.log('Flipping camera', {
            component: 'services.webrtcService',
            action: 'flipCamera',
            userId: this.config?.userId,
            fromCameraType: this.currentCameraType,
            toCameraType: newCameraType
        });

        try {
            // Stop current video tracks
            if (this.localStream) {
                const videoTracks = this.localStream.getVideoTracks();
                videoTracks.forEach((track: any) => {
                    logger.debug('Stopping video track', {
                        component: 'services.webrtcService',
                        action: 'flipCamera',
                        userId: this.config?.userId,
                        trackId: track.id
                    });
                    track.stop();
                });
            }

            // Switch camera type
            this.currentCameraType = newCameraType;
            logger.debug('Camera type switched', {
                component: 'services.webrtcService',
                action: 'flipCamera',
                userId: this.config?.userId,
                cameraType: this.currentCameraType
            });

            // Get new stream with different camera
            const newStream = await this.webrtc.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    sampleRate: 44100,
                    channelCount: 1,
                    mandatory: {
                        echoCancellation: true,
                        noiseSuppression: true
                    }
                },
                video: {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    frameRate: { ideal: 30 },
                    facingMode: this.currentCameraType === 'front' ? 'user' : 'environment',
                },
            });

            logger.debug('New stream obtained', {
                component: 'services.webrtcService',
                action: 'flipCamera',
                userId: this.config?.userId,
                tracksCount: newStream.getTracks().length
            });

            // Replace the local stream
            this.localStream = newStream;

            // Replace video track in peer connection
            if (this.peerConnection) {
                const senders = this.peerConnection.getSenders();
                const videoSender = senders.find((sender: any) => sender.track?.kind === 'video');

                if (videoSender) {
                    const newVideoTrack = newStream.getVideoTracks()[0];
                    logger.debug('Replacing video track in peer connection', {
                        component: 'services.webrtcService',
                        action: 'flipCamera',
                        userId: this.config?.userId,
                        trackId: newVideoTrack.id
                    });
                    await videoSender.replaceTrack(newVideoTrack);
                }
            }

            // Notify about the new stream
            if (this.config?.onLocalStream) {
                this.config.onLocalStream(this.localStream);
            }

            logger.log('Camera flip completed successfully', {
                component: 'services.webrtcService',
                action: 'flipCamera',
                userId: this.config?.userId
            });
        } catch (error) {
            logger.error('Error flipping camera', {
                component: 'services.webrtcService',
                action: 'flipCamera',
                userId: this.config?.userId,
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
            });
            throw error;
        }
    }

    private async createPeerConnection(): Promise<void> {
        logger.log('Creating peer connection', {
            component: 'services.webrtcService',
            action: 'createPeerConnection',
            userId: this.config?.userId
        });

        this.peerConnection = new this.webrtc.RTCPeerConnection({
            iceServers: [
                { urls: "stun:stun.l.google.com:19302" },
                { urls: "stun:stun1.l.google.com:19302" },
                { urls: "stun:stun2.l.google.com:19302" },
                {
                    urls: "turn:15.207.221.242:3478",
                    username: "webrtcuser",
                    credential: "webrtcpassword",
                },
            ],
        });

        // Add local stream tracks
        if (this.localStream) {
            this.localStream.getTracks().forEach((track: any) => {
                this.peerConnection.addTrack(track, this.localStream);
            });
            logger.debug('Added tracks to peer connection', {
                component: 'services.webrtcService',
                action: 'createPeerConnection',
                userId: this.config?.userId,
                tracksCount: this.localStream.getTracks().length
            });
        }

        // Setup event handlers
        this.peerConnection.onicecandidate = this.handleIceCandidate;
        this.peerConnection.onconnectionstatechange = this.handleConnectionStateChange;
        this.peerConnection.oniceconnectionstatechange = this.handleIceConnectionStateChange;
        this.peerConnection.ontrack = this.handleTrack;

        logger.log('Peer connection created successfully', {
            component: 'services.webrtcService',
            action: 'createPeerConnection',
            userId: this.config?.userId
        });
    }

    private setupSocketListeners(): void {
        if (!this.socket) return;

        // Handle incoming RTC offer
        this.socket.on("rtc-offer", async ({ sdp, fromUserId, iceRestart }: any) => {
            logger.log('Offer received', {
                component: 'services.webrtcService',
                action: 'rtc-offer',
                userId: this.config?.userId,
                fromUserId,
                iceRestart: !!iceRestart
            });

            try {
                await this.peerConnection.setRemoteDescription(new this.webrtc.RTCSessionDescription(sdp));
                this.remoteDescriptionSet = true;

                // Process queued ICE candidates
                await this.processPendingCandidates();

                const answer = await this.peerConnection.createAnswer();
                await this.peerConnection.setLocalDescription(answer);

                this.socket.emit("rtc-answer", {
                    sdp: answer,
                    toUserData: { userId: fromUserId },
                    iceRestart: iceRestart
                });


                // Emit media state when answer is sent
                logger.debug('Emitting toggle-mic', {
                    component: 'services.webrtcService',
                    action: 'rtc-offer',
                    userId: this.config?.userId,
                    fromUserId,
                    micState: true
                });
                this.socket.emit("toggle-mic", {
                    toUserData: {
                        userId: fromUserId,
                    },
                    micState: true
                });

                logger.debug('Emitting toggle-camera', {
                    component: 'services.webrtcService',
                    action: 'rtc-offer',
                    userId: this.config?.userId,
                    fromUserId,
                    cameraState: true
                });
                this.socket.emit("toggle-camera", {
                    toUserData: {
                        userId: fromUserId,
                    },
                    cameraState: true
                });

                logger.log('Answer sent', {
                    component: 'services.webrtcService',
                    action: 'rtc-offer',
                    userId: this.config?.userId,
                    fromUserId
                });
            } catch (error) {
                logger.error('Error handling offer', {
                    component: 'services.webrtcService',
                    action: 'rtc-offer',
                    userId: this.config?.userId,
                    fromUserId,
                    error: error instanceof Error ? error.message : String(error),
                    errorStack: error instanceof Error ? error.stack : undefined
                });
                this.config?.onError?.(error);
            }
        });

        // Handle incoming RTC answer
        this.socket.on("rtc-answer", async ({ sdp, iceRestart }: any) => {
            logger.log('Answer received', {
                component: 'services.webrtcService',
                action: 'rtc-answer',
                userId: this.config?.userId,
                iceRestart: !!iceRestart
            });

            try {
                await this.peerConnection.setRemoteDescription(new this.webrtc.RTCSessionDescription(sdp));
                this.remoteDescriptionSet = true;

                // Process queued ICE candidates
                await this.processPendingCandidates();


            } catch (error) {
                logger.error('Error handling answer', {
                    component: 'services.webrtcService',
                    action: 'rtc-answer',
                    userId: this.config?.userId,
                    error: error instanceof Error ? error.message : String(error),
                    errorStack: error instanceof Error ? error.stack : undefined
                });
                this.config?.onError?.(error);
            }
        });

        // Handle incoming ICE candidate
        this.socket.on("rtc-ice-candidate", async ({ candidate }: any) => {
            logger.debug('ICE candidate received', {
                component: 'services.webrtcService',
                action: 'rtc-ice-candidate',
                userId: this.config?.userId
            });

            try {
                const newCandidate = new this.webrtc.RTCIceCandidate(candidate);

                if (this.remoteDescriptionSet && this.peerConnection.remoteDescription) {
                    await this.peerConnection.addIceCandidate(newCandidate);
                    logger.debug('ICE candidate added', {
                        component: 'services.webrtcService',
                        action: 'rtc-ice-candidate',
                        userId: this.config?.userId
                    });
                } else {
                    logger.debug('Queuing ICE candidate until remote description is set', {
                        component: 'services.webrtcService',
                        action: 'rtc-ice-candidate',
                        userId: this.config?.userId
                    });
                    this.pendingCandidates.push(newCandidate);
                }
                this.config?.onConnectionRestored?.("Connection restored from rtc-ice-candidate event, called from webrtcService");
            } catch (error) {
                logger.error('Error adding ICE candidate', {
                    component: 'services.webrtcService',
                    action: 'rtc-ice-candidate',
                    userId: this.config?.userId,
                    error: error instanceof Error ? error.message : String(error),
                    errorStack: error instanceof Error ? error.stack : undefined
                });
                this.config?.onError?.(error);
            }
        });

        this.socket.on("toggle-camera", async ({ cameraState }: { cameraState: boolean }) => {
            logger.debug('Peer changed camera state', {
                component: 'services.webrtcService',
                action: 'toggle-camera',
                userId: this.config?.userId || "unknown",
                cameraState
            });

            // Notify CallManager about peer's camera state change
            if (this.config?.onPeerCameraStateChange) {
                this.config.onPeerCameraStateChange(cameraState);
            }
        });

        this.socket.on("toggle-mic", async ({ micState }: { micState: boolean }) => {
            try {
                logger.debug('Peer changed mic state', {
                    component: 'services.webrtcService',
                    action: 'toggle-mic',
                    userId: this.config?.userId || "unknown",
                    micState
                });

                // Notify CallManager about peer's mic state change
                if (this.config?.onPeerMicStateChange) {
                    this.config.onPeerMicStateChange(micState);
                }
            } catch (err) {
                logger.error('Error in toggle-mic handler', {
                    component: 'services.webrtcService',
                    action: 'toggle-mic',
                    userId: this.config?.userId || "unknown",
                    error: err instanceof Error ? err.message : String(err),
                    errorStack: err instanceof Error ? err.stack : undefined
                });
            }
        });

        // Note: incoming-call event is handled globally by IncomingCallHandler component
        // No need to handle it here as it should work even when WebRTC is not initialized

        // Handle call ended
        this.socket.on("rtc-call-ended", () => {
            logger.log('Peer ended the call', {
                component: 'services.webrtcService',
                action: 'rtc-call-ended',
                userId: this.config?.userId
            });
            this.callEndedByUser = true;
            this.config?.onPeerCallEnd?.("call ended from rtc-call-ended event, called from webrtcService");
        });
    }

    private async processPendingCandidates(): Promise<void> {
        for (const candidate of this.pendingCandidates) {
            try {
                await this.peerConnection.addIceCandidate(candidate);
                logger.debug('Queued ICE candidate added', {
                    component: 'services.webrtcService',
                    action: 'processPendingCandidates',
                    userId: this.config?.userId
                });
            } catch (error) {
                logger.error('Error adding queued ICE candidate', {
                    component: 'services.webrtcService',
                    action: 'processPendingCandidates',
                    userId: this.config?.userId,
                    error: error instanceof Error ? error.message : String(error),
                    errorStack: error instanceof Error ? error.stack : undefined
                });
            }
        }
        this.pendingCandidates.length = 0;
    }

    private handleIceCandidate(event: any): void {
        if (event.candidate && this.socket && this.config) {
            logger.debug('Emitting rtc-ice-candidate', {
                component: 'services.webrtcService',
                action: 'handleIceCandidate',
                userId: this.config.userId,
                otherUserId: this.config.otherUserId
            });
            this.socket.emit("rtc-ice-candidate", {
                candidate: event.candidate,
                toUserData: {
                    userId: this.config.otherUserId,
                },
            });
        }
    }

    private async createNewPeerConnection(shouldCall: boolean = false): Promise<void> {
        logger.log('Creating new peer connection with fresh states', {
            component: 'services.webrtcService',
            action: 'createNewPeerConnection',
            userId: this.config?.userId,
            shouldCall
        });

        try {
            // this.config?.onConnectionIssue?.(
            //     `🔄 [${this.config?.userId}] Re-establishing connection...`,
            //     'warning'
            // );
            // Close existing peer connection if it exists
            if (this.peerConnection) {
                logger.log('Cleaning up old peer connection before creating new one', {
                    component: 'services.webrtcService',
                    action: 'createNewPeerConnection',
                    userId: this.config?.userId
                });
                try {
                    // Remove all event handlers first to prevent memory leaks
                    this.peerConnection.onicecandidate = null;
                    this.peerConnection.onconnectionstatechange = null;
                    this.peerConnection.oniceconnectionstatechange = null;
                    this.peerConnection.ontrack = null;

                    // Close the peer connection
                    this.peerConnection.close();
                    logger.log('Old peer connection closed', {
                        component: 'services.webrtcService',
                        action: 'createNewPeerConnection',
                        userId: this.config?.userId
                    });
                } catch (err) {
                    logger.warn('Error closing old peer connection', {
                        component: 'services.webrtcService',
                        action: 'createNewPeerConnection',
                        userId: this.config?.userId,
                        error: err instanceof Error ? err.message : String(err),
                        errorStack: err instanceof Error ? err.stack : undefined
                    });
                }
                this.peerConnection = null;
                logger.debug('Closed existing peer connection', {
                    component: 'services.webrtcService',
                    action: 'createNewPeerConnection',
                    userId: this.config?.userId
                });
            }

            // Reset connection states
            this.remoteDescriptionSet = false;
            this.pendingCandidates = [];
            this.isInReconnectionProcess = true;

            // Create new peer connection
            await this.createPeerConnection();

            // After creating new peer connection, send an offer to re-establish the call
            logger.log('Sending offer after creating new peer connection', {
                component: 'services.webrtcService',
                action: 'createNewPeerConnection',
                userId: this.config?.userId,
                shouldCall
            });
            if (shouldCall) {
                this.config?.onConnectionIssue?.(
                    `✅ [${this.config?.userId}] Sending offer after creating new peer connection... call: ${shouldCall}`,
                    'warning'
                );
                await this.startCall();
            }

            logger.log('New peer connection created and offer sent successfully', {
                component: 'services.webrtcService',
                action: 'createNewPeerConnection',
                userId: this.config?.userId
            });
        } catch (error) {
            logger.error('Failed to create new peer connection', {
                component: 'services.webrtcService',
                action: 'createNewPeerConnection',
                userId: this.config?.userId,
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
            });
            // Fallback to regular restart if new connection creation fails
            // this.restartIceConnection();
            // Inform user of failure
            this.config?.onConnectionIssue?.(
                `❌ [${this.config?.userId}] Failed to re-establish connection. ${error}`,
                'warning'
            );
        }
    }

    private handleConnectionStateChange(): void {
        if (!this.peerConnection || !this.config) return;

        const state = this.peerConnection.connectionState;
        logger.debug('Connection state changed', {
            component: 'services.webrtcService',
            action: 'handleConnectionStateChange',
            userId: this.config.userId,
            state
        });
        this.config.onConnectionStateChange?.(state);
    }

    // Socket ping helper (returns true if server responds, false otherwise)
    private async socketPing(userId?: string): Promise<boolean> {
        try {
            if (!this.socket || !this.socket.connected) {
                logger.debug('Socket not available or not connected', {
                    component: 'services.webrtcService',
                    action: 'socketPing',
                    userId: userId || "unknown"
                });
                return false;
            }

            logger.debug('Sending ping to server', {
                component: 'services.webrtcService',
                action: 'socketPing',
                userId: userId || "unknown"
            });
            return new Promise<boolean>(resolve => {
                let responded = false;
                const startTime = Date.now();

                // Set a 2s timeout so we don't wait forever
                const timer = setTimeout(() => {
                    if (!responded) {
                        logger.debug('Ping timeout after 2s', {
                            component: 'services.webrtcService',
                            action: 'socketPing',
                            userId: userId || "unknown"
                        });
                        resolve(false);
                    }
                }, 2000);

                this.socket.timeout(1500).emit("ping-check-routine", {}, (err: any) => {
                    responded = true;
                    clearTimeout(timer);
                    const responseTime = Date.now() - startTime;

                    if (err) {
                        logger.warn('Ping failed', {
                            component: 'services.webrtcService',
                            action: 'socketPing',
                            userId: userId || "unknown",
                            responseTime,
                            error: err instanceof Error ? err.message : String(err)
                        });
                        resolve(false);
                    } else {
                        logger.debug('Ping successful', {
                            component: 'services.webrtcService',
                            action: 'socketPing',
                            userId: userId || "unknown",
                            responseTime
                        });
                        resolve(true);
                    }
                });
            });
        } catch (error) {
            logger.error('Error during ping', {
                component: 'services.webrtcService',
                action: 'socketPing',
                userId: userId || "unknown",
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
            });
            return false;
        }
    }

    private async handleIceConnectionStateChange(): Promise<void> {
        if (!this.peerConnection || !this.config) return;

        const state = this.peerConnection.iceConnectionState;
        logger.debug('ICE connection state changed', {
            component: 'services.webrtcService',
            action: 'handleIceConnectionStateChange',
            userId: this.config.userId,
            state
        });

        if (state === 'disconnected' || state === 'failed') {
            this.isInReconnectionProcess = true;
            // Skip showing connection messages if camera is being toggled intentionally
            if (this.isTogglingCamera) {
                logger.debug('Skipping connection messages - camera toggle in progress', {
                    component: 'services.webrtcService',
                    action: 'handleIceConnectionStateChange',
                    userId: this.config.userId
                });
            } else {
                // Test connectivity by pinging the server to determine who has the issue
                const currentUserPingSuccess = await this.socketPing(this.config.userId);

                logger.debug('Connection test - current user ping', {
                    component: 'services.webrtcService',
                    action: 'handleIceConnectionStateChange',
                    userId: this.config.userId,
                    pingSuccess: currentUserPingSuccess
                });

                if (currentUserPingSuccess) {
                    if (this.callEndedByUser) {
                        this.config.onConnectionIssue?.('The other participant has ended the call.', 'info');
                    }else{
                        this.config.onConnectionIssue?.('⏳ The other participant is experiencing connection issues. Please wait...', 'warning');
                    }
                    // Other user is the culprit
                    // Start wait timer to show "still waiting" popup after 1 minute
                    this.config.onOtherParticipantConnectionIssue?.();
                    this.createNewPeerConnection();
                } else {
                    this.hasStartedCall = false;
                    // Current user is the culprit
                    this.config.onConnectionIssue?.(
                        '🔄 Your connection is unstable. Please check your internet and reconnect.',
                        'warning'
                    );

                    let count = 0;

                    // Keep pinging until success, then reconnect
                    const tryReconnect = async () => {
                        count += 5;
                        const pingOk = await this.socketPing(this.config?.userId);
                        logger.debug('Ping retry', {
                            component: 'services.webrtcService',
                            action: 'handleIceConnectionStateChange',
                            userId: this.config?.userId,
                            pingOk,
                            retryCount: count
                        });
                        this.config?.onConnectionIssue?.(
                            `🔁[${this.config?.userId}] [PING-RETRY] Current user ping: ${pingOk} ${count}`,
                            'warning'
                        );

                        if (pingOk) {
                            logger.log('Ping successful - recreating peer connection', {
                                component: 'services.webrtcService',
                                action: 'handleIceConnectionStateChange',
                                userId: this.config?.userId
                            });
                            this.createNewPeerConnection(true);
                            // this.config?.onConnectionIssue?.(
                            //     `🔁[${this.config?.userId}] [RE_PEERCONNECTION_START] Current user ping: ${pingOk} ${count}`,
                            //     'warning'
                            // );
                        } else {
                            setTimeout(tryReconnect, 3000); // retry every 2s
                        }
                    };


                    // first retry only after 10s
                    setTimeout(() => tryReconnect(), 10000);

                }
            }

            // Auto-restart ICE when connection fails
            // if (state === 'failed') {
            //     console.log(`🔄 [${this.config.userId}] ICE connection failed, attempting restart...`);
            //     setTimeout(() => {
            //         this.restartIceConnection();
            //     }, 1000);
            // }
        } else if (state === 'connected') {
            // Only show success message if we're not in the middle of a camera toggle
            if (this.isInReconnectionProcess && !this.isTogglingCamera) {
                this.config.onConnectionIssue?.('✅ Connection established and stable!', 'success');
                // Clear the wait timer since connection is restored
                this.config.onConnectionRestored?.("ice state changed to connected");
                this.isInReconnectionProcess = false;
            }
        }
        //  else if (state === 'connected') {
        //     // Only show completion message if we're not in the middle of a camera toggle
        //     if (this.isInReconnectionProcess && !this.isTogglingCamera) {
        //         this.config.onConnectionIssue?.('🎉 Connection established and stable!', 'success');
        //         // Clear the wait timer since connection is restored
        //         this.config.onConnectionRestored?.("");
        //         this.isInReconnectionProcess = false;
        //     }
        // }

        this.config.onIceConnectionStateChange?.(state);
    }

    private handleTrack(event: any): void {
        logger.debug('Remote track received', {
            component: 'services.webrtcService',
            action: 'handleTrack',
            userId: this.config?.userId
        });

        const [stream] = event.streams;
        if (!stream) {
            logger.warn('No stream found in ontrack event', {
                component: 'services.webrtcService',
                action: 'handleTrack',
                userId: this.config?.userId
            });
            return;
        }

        this.remoteStream = stream;
        logger.debug('Remote stream set', {
            component: 'services.webrtcService',
            action: 'handleTrack',
            userId: this.config?.userId,
            tracksCount: stream.getTracks().length
        });

        if (this.config?.onRemoteStream) {
            this.config.onRemoteStream(stream);
        }
    }

    async startCall(): Promise<void> {
        if (!this.isInitialized || !this.peerConnection || this.hasStartedCall) {
            logger.warn('Cannot start call - not ready', {
                component: 'services.webrtcService',
                action: 'startCall',
                userId: this.config?.userId,
                isInitialized: this.isInitialized,
                hasPeerConnection: !!this.peerConnection,
                hasStartedCall: this.hasStartedCall
            });
            this.config?.onConnectionIssue?.(
                `⏸️ [${this.config?.userId}] Cannot start call - not ready (initialized: ${this.isInitialized}, peerConnection: ${!!this.peerConnection}, hasStartedCall: ${this.hasStartedCall})`,
                'warning'
            );
            return;
        }

        logger.log('Starting call', {
            component: 'services.webrtcService',
            action: 'startCall',
            userId: this.config?.userId
        });
        this.config?.onConnectionIssue?.(
            `🚀 [${this.config?.userId}] Starting call...`,
            'info'
        );

        try {
            this.config?.onConnectionIssue?.(
                `📝 [${this.config?.userId}] Creating offer...`,
                'info'
            );
            const offer = await this.peerConnection.createOffer({});

            this.config?.onConnectionIssue?.(
                `📝 [${this.config?.userId}] Setting local description...`,
                'info'
            );
            await this.peerConnection.setLocalDescription(offer);

            if (this.socket && this.config) {
                this.config?.onConnectionIssue?.(
                    `📤 [${this.config?.userId}] Sending offer to ${this.config.otherUserId}...`,
                    'info'
                );
                // console.log(`📤 [${this.config.userId}] WEBRTC SERVICE: Emitting rtc-offer to ${this.config.otherUserId}`);
                this.socket.emit("rtc-offer", {
                    sdp: offer,
                    toUserData: {
                        userId: this.config.otherUserId,
                    },
                    micState: this.config.onPeerMicStateChange?.(true),
                    cameraState: this.config.onPeerCameraStateChange?.(true),
                    sessionId: this.config.sessionData.sessionId,
                });
                //modify the session data for the other user 
                const newSessionData: any = {
                    "avatar": this.config.avatar,
                    "myId": this.config.sessionData?.otherUserId,
                    "name": this.config.userName,
                    "otherUserId": this.config.sessionData?.myId,
                    ...this.config.sessionData
                }
                this.socket.emit("incoming-call", {
                    fromUserId: this.config.userId,
                    toUserData: {
                        userId: this.config.otherUserId,
                    },
                    micState: this.config.onPeerMicStateChange?.(true),
                    cameraState: this.config.onPeerCameraStateChange?.(true),
                    sessionId: this.config.sessionData.sessionId,
                    sessionData: newSessionData,
                    routeTo: "/incoming-call"
                });
                logger.debug('rtc-offer emitted successfully', {
                    component: 'services.webrtcService',
                    action: 'startCall',
                    userId: this.config.userId,
                    otherUserId: this.config.otherUserId
                });
                this.config?.onConnectionIssue?.(
                    `✅ [${this.config?.userId}] Offer sent successfully to ${this.config.otherUserId}`,
                    'success'
                );

                this.hasStartedCall = true;
                // START AGGRESSIVE BACKGROUND AUDIO MONITORING
                this.startBackgroundAudioMonitoring();
                this.config.onCallStarted?.();
                logger.log('Call started successfully with background audio monitoring', {
                    component: 'services.webrtcService',
                    action: 'startCall',
                    userId: this.config.userId
                });
                this.config?.onConnectionIssue?.(
                    `✅ [${this.config?.userId}] Call started successfully`,
                    'success'
                );
            } else {
                this.config?.onConnectionIssue?.(
                    `❌ [${this.config?.userId}] Cannot send offer - socket or config not available`,
                    'warning'
                );
            }
        } catch (error) {
            logger.error('Error starting call', {
                component: 'services.webrtcService',
                action: 'startCall',
                userId: this.config?.userId,
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
            });
            this.config?.onConnectionIssue?.(
                `❌ [${this.config?.userId}] Error starting call: ${error}`,
                'warning'
            );
            this.config?.onError?.(error);
        }
    }

    async endCall(onSessionEnd: boolean = false): Promise<void> {
        logger.log('Ending call', {
            component: 'services.webrtcService',
            action: 'endCall',
            userId: this.config?.userId
        });

        try {
            // Send call end signal to peer
            if (this.socket && this.config) {

                if (onSessionEnd) {
                    this.socket.emit("session-ended", {
                        toUserData: {
                            userId: this.config.otherUserId,
                        },
                    });
                }else {
                    this.socket.emit("rtc-call-ended", {
                        toUserData: {
                            userId: this.config.otherUserId,
                        },
                    });
                }
                logger.debug('Call end signal sent to peer', {
                    component: 'services.webrtcService',
                    action: 'endCall',
                    userId: this.config.userId,
                    otherUserId: this.config.otherUserId
                });
            }

            // Cleanup
            await this.cleanup();
        } catch (error) {
            logger.error('Error ending call', {
                component: 'services.webrtcService',
                action: 'endCall',
                userId: this.config?.userId,
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
            });
            this.config?.onError?.(error);
        }
    }

    private async cleanup(): Promise<void> {
        logger.log('Cleaning up WebRTC resources', {
            component: 'services.webrtcService',
            action: 'cleanup',
            userId: this.config?.userId
        });

        // Reset mute flag
        this.isMicIntentionallyMuted = false;
        this.isTogglingCamera = false;

        // Close peer connection
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
            logger.debug('Peer connection closed', {
                component: 'services.webrtcService',
                action: 'cleanup',
                userId: this.config?.userId
            });
        }

        // Stop local stream tracks
        if (this.localStream) {
            this.localStream.getTracks().forEach((track: any) => {
                track.stop();
                logger.debug('Stopped local track', {
                    component: 'services.webrtcService',
                    action: 'cleanup',
                    userId: this.config?.userId,
                    trackKind: track.kind
                });
            });
            this.localStream = null;
        }

        // Stop remote stream tracks
        if (this.remoteStream) {
            this.remoteStream.getTracks().forEach((track: any) => {
                track.stop();
                logger.debug('Stopped remote track', {
                    component: 'services.webrtcService',
                    action: 'cleanup',
                    userId: this.config?.userId,
                    trackKind: track.kind
                });
            });
            this.remoteStream = null;
        }

        // Remove socket listeners
        if (this.socket) {
            this.socket.off("rtc-offer");
            this.socket.off("rtc-answer");
            this.socket.off("rtc-ice-candidate");
            this.socket.off("rtc-call-ended");
            logger.debug('Socket listeners removed', {
                component: 'services.webrtcService',
                action: 'cleanup',
                userId: this.config?.userId
            });
        }

        // Stop all monitoring intervals
        this.stopBackgroundAudioMonitoring();
        this.stopAggressiveAudioMonitoring();

        // Reset state
        this.isInitialized = false;
        this.hasStartedCall = false;
        this.remoteDescriptionSet = false;
        this.pendingCandidates.length = 0;
        logger.log('WebRTC cleanup completed with monitoring stopped', {
            component: 'services.webrtcService',
            action: 'cleanup',
            userId: this.config?.userId
        });
        this.config = null;
    }

    // Getters for external access
    getLocalStreamTrack(): any {
        return this.localStream;
    }

    getRemoteStream(): any {
        return this.remoteStream;
    }

    getPeerConnection(): any {
        return this.peerConnection;
    }

    isCallActive(): boolean {
        return this.hasStartedCall && this.isInitialized;
    }

    // Create and maintain a persistent audio context to keep audio system alive
    private maintainAudioContext(): void {
        if (this.localStream && Platform.OS === 'android') {
            try {
                // Get the audio context from the first audio track
                const audioTracks = this.localStream.getAudioTracks();
                if (audioTracks.length > 0) {
                    const track = audioTracks[0];
                    // Force the track to stay active by checking its properties
                    const enabled = track.enabled;
                    const readyState = track.readyState;

                    // If track is not live, try to restart it
                    if (readyState !== 'live') {
                        logger.warn('Audio track not live, attempting recovery', {
                            component: 'services.webrtcService',
                            action: 'maintainAudioContext',
                            readyState,
                            enabled
                        });
                        // Force re-enable
                        track.enabled = false;
                        setTimeout(() => {
                            track.enabled = true;
                        }, 100);
                    }

                    // Try to access track properties to keep it active
                    try {
                        const settings = track.getSettings();
                        const capabilities = track.getCapabilities ? track.getCapabilities() : {};
                        // This access might help keep the track alive
                    } catch (e) {
                        // Ignore errors from getSettings/getCapabilities
                    }

                    // Log track status for monitoring
                    logger.debug('Audio context maintained', {
                        component: 'services.webrtcService',
                        action: 'maintainAudioContext',
                        trackId: track.id,
                        enabled,
                        readyState
                    });
                } else {
                    logger.warn('No audio tracks available in local stream', {
                        component: 'services.webrtcService',
                        action: 'maintainAudioContext'
                    });
                }
            } catch (error) {
                logger.error('Failed to maintain audio context', {
                    component: 'services.webrtcService',
                    action: 'maintainAudioContext',
                    error: error instanceof Error ? error.message : String(error)
                });
            }
        }
    }

    // Start aggressive background audio monitoring
    private startBackgroundAudioMonitoring(): void {
        if (this.backgroundAudioInterval) {
            clearInterval(this.backgroundAudioInterval);
        }

        logger.log('Starting aggressive background audio monitoring', {
            component: 'services.webrtcService',
            action: 'startBackgroundAudioMonitoring'
        });

        this.backgroundAudioInterval = setInterval(async () => {
            if (this.localStream && !this.isMicIntentionallyMuted) {
                try {
                    // Keep streams active
                    this.keepStreamsActive();

                    // Maintain audio context for Android
                    this.maintainAudioContext();

                    // INTEGRATION: Use audio manager for comprehensive background audio maintenance
                    if (Platform.OS === 'android') {
                        await audioManager.maintainAudioForCall();
                        await audioManager.maintainAudioForBackground();
                    }

                    logger.debug('Background audio maintenance cycle completed', {
                        component: 'services.webrtcService',
                        action: 'backgroundAudioMonitoring'
                    });
                } catch (error) {
                    logger.warn('Error in background audio maintenance cycle', {
                        component: 'services.webrtcService',
                        action: 'backgroundAudioMonitoring',
                        error: error instanceof Error ? error.message : 'Unknown error'
                    });
                }
            }
        }, 3000); // Every 3 seconds - very aggressive
    }

    // Stop background audio monitoring
    private stopBackgroundAudioMonitoring(): void {
        if (this.backgroundAudioInterval) {
            logger.log('Stopping background audio monitoring', {
                component: 'services.webrtcService',
                action: 'stopBackgroundAudioMonitoring'
            });
            clearInterval(this.backgroundAudioInterval);
            this.backgroundAudioInterval = null;
        }
    }

    // Emergency audio stream restart for critical failures
    private async emergencyAudioRestart(): Promise<void> {
        if (this.localStream && !this.isMicIntentionallyMuted) {
            try {
                logger.warn('Attempting emergency audio stream restart', {
                    component: 'services.webrtcService',
                    action: 'emergencyAudioRestart'
                });

                // Stop all existing audio tracks
                const audioTracks = this.localStream.getAudioTracks();
                audioTracks.forEach((track: any) => {
                    track.stop();
                });

                // Create new audio-only stream
                const newAudioStream = await this.webrtc.mediaDevices.getUserMedia({
                    audio: {
                        echoCancellation: true,
                        noiseSuppression: true,
                        autoGainControl: true,
                        sampleRate: 44100,
                        channelCount: 1,
                        mandatory: {
                            echoCancellation: true,
                            noiseSuppression: true
                        }
                    }
                });

                // Replace audio tracks in peer connection
                const newAudioTracks = newAudioStream.getAudioTracks();
                audioTracks.forEach((oldTrack: any, index: number) => {
                    if (newAudioTracks[index]) {
                        this.peerConnection.getSenders().forEach((sender: any) => {
                            if (sender.track && sender.track.kind === 'audio') {
                                sender.replaceTrack(newAudioTracks[index]);
                            }
                        });
                    }
                });

                // Update local stream reference
                this.localStream = new MediaStream([
                    ...this.localStream.getVideoTracks(),
                    ...newAudioTracks
                ]);

                logger.log('Emergency audio stream restart completed', {
                    component: 'services.webrtcService',
                    action: 'emergencyAudioRestart',
                    newAudioTracks: newAudioTracks.length
                });

            } catch (error) {
                logger.error('Emergency audio restart failed', {
                    component: 'services.webrtcService',
                    action: 'emergencyAudioRestart',
                    error: error instanceof Error ? error.message : String(error)
                });
            }
        }
    }

    // Ensure audio tracks are active and properly configured
    ensureAudioActive(): void {
        if (this.localStream && !this.isMicIntentionallyMuted) {
            const audioTracks = this.localStream.getAudioTracks();
            let reactivatedCount = 0;
            let totalTracks = audioTracks.length;
            let hasDeadTracks = false;

            audioTracks.forEach((track: any, index: number) => {
                const wasEnabled = track.enabled;
                const readyState = track.readyState;

                // Always try to enable audio tracks if mic is not intentionally muted
                // This is more aggressive than the keepStreamsActive method
                if (!track.enabled) {
                    track.enabled = true;
                    if (!wasEnabled) {
                        reactivatedCount++;
                        logger.log('Force reactivated audio track', {
                            component: 'services.webrtcService',
                            action: 'ensureAudioActive',
                            trackIndex: index,
                            trackId: track.id,
                            wasEnabled,
                            nowEnabled: track.enabled,
                            readyState
                        });
                    }
                }

                // Check for dead tracks
                if (readyState === 'ended' || readyState === 'failed') {
                    hasDeadTracks = true;
                    logger.error('Dead audio track detected', {
                        component: 'services.webrtcService',
                        action: 'ensureAudioActive',
                        trackIndex: index,
                        trackId: track.id,
                        readyState,
                        enabled: track.enabled
                    });
                }
            });

            // If we have dead tracks, attempt emergency restart
            if (hasDeadTracks) {
                logger.warn('Dead audio tracks detected, attempting emergency restart', {
                    component: 'services.webrtcService',
                    action: 'ensureAudioActive'
                });
                this.emergencyAudioRestart();
            }

            if (reactivatedCount > 0 || totalTracks > 0) {
                logger.log('Audio tracks status check', {
                    component: 'services.webrtcService',
                    action: 'ensureAudioActive',
                    totalTracks,
                    reactivatedCount,
                    hasDeadTracks,
                    allEnabled: audioTracks.every((track: any) => track.enabled),
                    allLive: audioTracks.every((track: any) => track.readyState === 'live')
                });
            }
        }
    }

    // Keep streams active (useful when app goes to background)
    keepStreamsActive(): void {
        try {
            let localAudioReEnabled = 0;
            let localVideoReEnabled = 0;
            let remoteAudioReEnabled = 0;
            let remoteVideoReEnabled = 0;

            // Keep local stream tracks active
            if (this.localStream) {
                const audioTracks = this.localStream.getAudioTracks();
                const videoTracks = this.localStream.getVideoTracks();

                audioTracks.forEach((track: any) => {
                    const isLive = track.readyState === 'live';
                    const wasEnabled = track.enabled;

                    // Only re-enable if mic is NOT intentionally muted
                    if (isLive && !track.enabled && !this.isMicIntentionallyMuted) {
                        track.enabled = true;
                        localAudioReEnabled++;
                        logger.log('Re-enabled local audio track (WebRTCService)', {
                            component: 'services.webrtcService',
                            action: 'keepStreamsActive',
                            trackId: track.id,
                            wasEnabled,
                            readyState: track.readyState
                        });

                        // INTEGRATION WITH AUDIO MANAGER: Ensure native audio is maintained
                        if (Platform.OS === 'android') {
                            audioManager.maintainAudioForCall().catch((error) => {
                                logger.warn('Failed to maintain audio for call during keepStreamsActive', {
                                    component: 'services.webrtcService',
                                    action: 'keepStreamsActive',
                                    error: error instanceof Error ? error.message : 'Unknown error'
                                });
                            });
                        }
                    } else if (!track.enabled && this.isMicIntentionallyMuted) {
                        logger.debug('Skipping re-enable of intentionally muted audio track', {
                            component: 'services.webrtcService',
                            action: 'keepStreamsActive',
                            trackId: track.id
                        });
                    }
                });

                videoTracks.forEach((track: any) => {
                    const isLive = track.readyState === 'live';
                    const wasEnabled = track.enabled;
                    
                    if (isLive && !track.enabled) {
                        track.enabled = true;
                        localVideoReEnabled++;
                        logger.log('Re-enabled local video track (WebRTCService)', {
                            component: 'services.webrtcService',
                            action: 'keepStreamsActive',
                            trackId: track.id,
                            wasEnabled,
                            readyState: track.readyState
                        });
                    }
                });

                logger.debug('Local stream tracks status (WebRTCService)', {
                    component: 'services.webrtcService',
                    action: 'keepStreamsActive',
                    audioTracksTotal: audioTracks.length,
                    videoTracksTotal: videoTracks.length,
                    audioTracksEnabled: audioTracks.filter((t: any) => t.enabled).length,
                    videoTracksEnabled: videoTracks.filter((t: any) => t.enabled).length,
                    audioTracksReEnabled: localAudioReEnabled,
                    videoTracksReEnabled: localVideoReEnabled
                });
            }

            // Keep remote stream tracks active
            if (this.remoteStream) {
                const remoteAudioTracks = this.remoteStream.getAudioTracks();
                const remoteVideoTracks = this.remoteStream.getVideoTracks();
                
                remoteAudioTracks.forEach((track: any) => {
                    const isLive = track.readyState === 'live';
                    const wasEnabled = track.enabled;
                    
                    if (isLive && !track.enabled) {
                        track.enabled = true;
                        remoteAudioReEnabled++;
                        logger.log('Re-enabled remote audio track (WebRTCService)', {
                            component: 'services.webrtcService',
                            action: 'keepStreamsActive',
                            trackId: track.id,
                            wasEnabled,
                            readyState: track.readyState
                        });
                    }
                });

                remoteVideoTracks.forEach((track: any) => {
                    const isLive = track.readyState === 'live';
                    const wasEnabled = track.enabled;
                    
                    if (isLive && !track.enabled) {
                        track.enabled = true;
                        remoteVideoReEnabled++;
                        logger.log('Re-enabled remote video track (WebRTCService)', {
                            component: 'services.webrtcService',
                            action: 'keepStreamsActive',
                            trackId: track.id,
                            wasEnabled,
                            readyState: track.readyState
                        });
                    }
                });

                logger.debug('Remote stream tracks status (WebRTCService)', {
                    component: 'services.webrtcService',
                    action: 'keepStreamsActive',
                    audioTracksTotal: remoteAudioTracks.length,
                    videoTracksTotal: remoteVideoTracks.length,
                    audioTracksEnabled: remoteAudioTracks.filter((t: any) => t.enabled).length,
                    videoTracksEnabled: remoteVideoTracks.filter((t: any) => t.enabled).length,
                    audioTracksReEnabled: remoteAudioReEnabled,
                    videoTracksReEnabled: remoteVideoReEnabled
                });
            }

            if (localAudioReEnabled > 0 || localVideoReEnabled > 0 || remoteAudioReEnabled > 0 || remoteVideoReEnabled > 0) {
                logger.log('Streams re-enabled (WebRTCService)', {
                    component: 'services.webrtcService',
                    action: 'keepStreamsActive',
                    hasLocalStream: !!this.localStream,
                    hasRemoteStream: !!this.remoteStream,
                    localAudioReEnabled,
                    localVideoReEnabled,
                    remoteAudioReEnabled,
                    remoteVideoReEnabled
                });
            }
        } catch (error) {
            logger.error('Error keeping streams active', {
                component: 'services.webrtcService',
                action: 'keepStreamsActive',
                error: error instanceof Error ? error.message : 'Unknown error',
                errorStack: error instanceof Error ? error.stack : undefined
            });
        }
    }

    // Update config without re-initializing (useful for updating callbacks when expanding call)
    updateConfig(config: Partial<WebRTCConfig>): void {
        if (!this.config) {
            logger.warn('Cannot update config - WebRTC not initialized', {
                component: 'services.webrtcService',
                action: 'updateConfig'
            });
            return;
        }

        logger.log('Updating WebRTC config without re-initializing', {
            component: 'services.webrtcService',
            action: 'updateConfig',
            userId: this.config.userId,
            updatedFields: Object.keys(config)
        });

        // Merge new config with existing config
        this.config = {
            ...this.config,
            ...config
        };
    }

    // ICE restart method for connection recovery
    async restartIceConnection(): Promise<void> {
        if (!this.peerConnection || !this.config || !this.socket) {
            logger.warn('Cannot restart ICE - missing components', {
                component: 'services.webrtcService',
                action: 'restartIceConnection',
                userId: this.config?.userId
            });
            return;
        }

        logger.log('Restarting ICE connection', {
            component: 'services.webrtcService',
            action: 'restartIceConnection',
            userId: this.config.userId
        });

        try {
            // Restart ICE gathering
            this.peerConnection.restartIce();

            // Create fresh offer with ICE restart
            const offer = await this.peerConnection.createOffer({
                iceRestart: true
            });

            await this.peerConnection.setLocalDescription(offer);

            logger.log('Sending ICE restart offer', {
                component: 'services.webrtcService',
                action: 'restartIceConnection',
                userId: this.config.userId,
                otherUserId: this.config.otherUserId
            });
            this.socket.emit("rtc-offer", {
                toUserData: {
                    userId: this.config.otherUserId,
                },
                sdp: offer,
                fromUserId: this.config.userId,
                iceRestart: true
            });

        } catch (error) {
            logger.error('Error restarting ICE connection', {
                component: 'services.webrtcService',
                action: 'restartIceConnection',
                userId: this.config.userId,
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
            });
        }
    }

    // Start aggressive audio monitoring for background calls
    startAggressiveAudioMonitoring(): void {
        if (this.audioMonitoringInterval) {
            clearInterval(this.audioMonitoringInterval);
        }

        this.audioMonitoringInterval = setInterval(() => {
            if (this.localStream && this.hasStartedCall && !this.callEndedByUser) {
                this.ensureAudioActive();
                this.maintainAudioContext(); // Additional audio context maintenance
            }
        }, 2000); // Check every 2 seconds - extremely aggressive

        logger.log('Started aggressive audio monitoring with context maintenance', {
            component: 'services.webrtcService',
            action: 'startAggressiveAudioMonitoring',
            intervalMs: 2000
        });
    }

    // Stop aggressive audio monitoring
    stopAggressiveAudioMonitoring(): void {
        if (this.audioMonitoringInterval) {
            clearInterval(this.audioMonitoringInterval);
            this.audioMonitoringInterval = null;
            logger.log('Stopped aggressive audio monitoring', {
                component: 'services.webrtcService',
                action: 'stopAggressiveAudioMonitoring'
            });
        }
    }

    // Media control methods
    toggleLocalAudio(enabled: boolean): void {
        if (this.localStream) {
            // Track intentional mute state
            this.isMicIntentionallyMuted = !enabled;

            const audioTracks = this.localStream.getAudioTracks();
            logger.debug('Toggling local audio tracks', {
                component: 'services.webrtcService',
                action: 'toggleLocalAudio',
                userId: this.config?.userId,
                enabled,
                isIntentionallyMuted: this.isMicIntentionallyMuted,
                audioTracksCount: audioTracks.length
            });

            audioTracks.forEach((track: any, index: number) => {
                const wasEnabled = track.enabled;
                track.enabled = enabled;
                logger.debug('Audio track toggled', {
                    component: 'services.webrtcService',
                    action: 'toggleLocalAudio',
                    trackIndex: index,
                    trackId: track.id,
                    wasEnabled,
                    nowEnabled: track.enabled,
                    readyState: track.readyState
                });
            });
        } else {
            logger.warn('Cannot toggle local audio - no local stream available', {
                component: 'services.webrtcService',
                action: 'toggleLocalAudio',
                userId: this.config?.userId,
                enabled
            });
        }
    }

    async toggleLocalVideo(enabled: boolean): Promise<void> {
        if (this.localStream) {
            // Set flag to indicate intentional camera toggle
            this.isTogglingCamera = enabled ? true : false;
            logger.debug('Setting camera toggle flag - suppressing connection messages', {
                component: 'services.webrtcService',
                action: 'toggleLocalVideo',
                userId: this.config?.userId,
                enabled
            });

            const videoTracks = this.localStream.getVideoTracks();
            videoTracks.forEach((track: any) => {
                track.enabled = enabled;
            });
            logger.debug('Local video toggled', {
                component: 'services.webrtcService',
                action: 'toggleLocalVideo',
                userId: this.config?.userId,
                enabled
            });

            // When camera is turned ON, restart ICE to ensure proper video negotiation
            if (enabled && this.peerConnection && this.config) {
                logger.log('Camera enabled, restarting ICE for video negotiation', {
                    component: 'services.webrtcService',
                    action: 'toggleLocalVideo',
                    userId: this.config.userId
                });
                setTimeout(() => {
                    this.restartIceConnection();
                }, 500); // Small delay to let the track enable first
            }

            // Clear the camera toggle flag after a reasonable timeout
            // This gives enough time for any ICE state changes related to the camera toggle
            setTimeout(() => {
                this.isTogglingCamera = false;
                logger.debug('Camera toggle complete - re-enabling connection messages', {
                    component: 'services.webrtcService',
                    action: 'toggleLocalVideo',
                    userId: this.config?.userId
                });
            }, 3000); // 3 seconds should be enough for the camera toggle process
        }
    }
}

// Export singleton instance
const webrtcService = WebRTCService.getInstance();
export default webrtcService;
