import { WebRTCConfig } from "./webrtc.interface";

export interface CallState {
    isActive: boolean;
    callDuration: number;
    session: any;
    localUserName: string;
    remoteUserName: string;
}

export interface CallManagerContextType {
    callState: CallState;
    // WebRTC state
    localStream: any;
    remoteStream: any;
    peerConnection: any;
    streamState: {
        hasLocalStream: boolean;
        hasRemoteStream: boolean;
        hasPeerConnection: boolean;
    };
    // Media state
    mediaState: {
        isMicEnabled: boolean;
        isCameraEnabled: boolean;
    };
    // Peer media state
    peerMediaState: {
        isMicEnabled: boolean;
        isCameraEnabled: boolean;
    };
    // Stream getters that don't trigger re-renders
    getLocalStream: () => any;
    getRemoteStream: () => any;
    getPeerConnection: () => any;
    // WebRTC management methods
    initializeWebRTC: (config: WebRTCConfig & { onPeerEndedCall?: () => void; onUserEndedCall?: () => void }) => Promise<void>;
    updateCallbacks: (config: { onPeerEndedCall?: () => void; onUserEndedCall?: () => void; onConnectionIssue?: (message: string, type: 'info' | 'success' | 'warning') => void; onOtherParticipantConnectionIssue?: () => void; onConnectionRestored?: (message: string) => void }) => void;
    startCall: (session: any, localUserName: string, remoteUserName: string) => void;
    endCallFromCallManager: (shouldTriggerFeedback?: boolean, callCutFromPeer?: boolean, sessionCompleted?: boolean) => Promise<void>;
    showFloatingPopup: () => void;
    hideFloatingPopup: () => void;
    expandCall: () => void;
    // Media control methods
    toggleLocalAudio: (enabled: boolean) => void;
    toggleLocalVideo: (enabled: boolean) => Promise<void>;
    flipCamera: () => Promise<void>;
    getCurrentCameraType: () => 'front' | 'environment';
    // Event-based stream access (for components that need real-time updates)
    onStreamUpdate: (callback: (streams: { local: any, remote: any }) => void) => () => void;
}


export interface IncomingCallData {
    callerUserId: string;
    sessionId?: string;
    callType?: 'video' | 'chat';
}