export interface WebRTCConfig {
    userId: string;
    otherUserId: string;
    sessionId: string;
    userName: string;
    avatar: string;
    // Session data
    sessionData?: any;
    // Local and remote stream callbacks
    onLocalStream?: (stream: any) => void;
    onRemoteStream?: (stream: any) => void;
    // Connection state change callbacks (just for debugging)
    onConnectionStateChange?: (state: string) => void;
    onIceConnectionStateChange?: (state: string) => void;
    // Call started/ended callbacks
    onCallStarted?: () => void;
    onPeerCallEnd?: (message: string) => void;
    onPeerEndedCall?: () => void;
    // Error callbacks
    onError?: (error: any) => void;
    // Peer media state change callbacks
    onPeerMicStateChange?: (enabled: boolean) => void;
    onPeerCameraStateChange?: (enabled: boolean) => void;
    // Connection issue callbacks
    onConnectionIssue?: (message: string, type: 'info' | 'success' | 'warning') => void;
    // Callback to start wait timer when other participant has connection issues
    onOtherParticipantConnectionIssue?: () => void;
    // Callback to clear wait timer when connection is restored
    onConnectionRestored?: (message: string) => void;
    // Incoming call callback
    onIncomingCall?: (data: { callerUserId: string; sessionId?: string; callType?: 'video' | 'chat' }) => void;
}