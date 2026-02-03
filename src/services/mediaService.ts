import { mediaDevices, MediaStream   } from 'react-native-webrtc';
import { Alert } from 'react-native';
import logger from '../utils/logger';

export const getLocalMediaStream = async (cameraType: 'front' | 'environment') => {
  try {
    logger.log('Requesting local media stream', {
      component: 'services.mediaService',
      action: 'getLocalMediaStream',
      cameraType
    });

    const stream : MediaStream = await mediaDevices.getUserMedia({
      audio: true,
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
        facingMode: cameraType === 'front' ? 'user' : 'environment',
      },
    });

    logStreamDetails(stream);

    return stream;
  } catch (error) {
    logger.error('Failed to get local media stream', {
      component: 'services.mediaService',
      action: 'getLocalMediaStream',
      cameraType,
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    Alert.alert('Media Error', 'Cannot access camera/microphone. Please check permissions.');
    throw error;
  }
};

export const stopMediaStream = (stream: MediaStream) => {
  stream.getTracks().forEach((track) => track.stop());
  logger.log('Media stream stopped', {
    component: 'services.mediaService',
    action: 'stopMediaStream',
    streamId: stream.id
  });
};

const logStreamDetails = (stream: MediaStream) => {
  logger.debug('Local stream obtained', {
    component: 'services.mediaService',
    action: 'logStreamDetails',
    streamId: stream.id,
    active: stream.active,
    videoTracks: stream.getVideoTracks().length,
    audioTracks: stream.getAudioTracks().length
  });

  stream.getVideoTracks().forEach((track, index) => {
    logger.debug('Video track details', {
      component: 'services.mediaService',
      action: 'logStreamDetails',
      index,
      trackId: track.id,
      kind: track.kind,
      label: track.label,
      enabled: track.enabled,
      readyState: track.readyState
    });
  });

  stream.getAudioTracks().forEach((track, index) => {
    logger.debug('Audio track details', {
      component: 'services.mediaService',
      action: 'logStreamDetails',
      index,
      trackId: track.id,
      kind: track.kind,
      label: track.label,
      enabled: track.enabled,
      readyState: track.readyState
    });
  });
};
