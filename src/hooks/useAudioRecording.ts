import { useState, useRef, useCallback, useEffect } from 'react';
import { Alert } from 'react-native';
import audioRecordingService, { RecordingResult } from '../services/audioRecordingService';
import logger from '../utils/logger';

interface UseAudioRecordingReturn {
  isRecording: boolean;
  duration: number;
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<RecordingResult | null>;
  cancelRecording: () => Promise<void>;
  requestPermission: () => Promise<boolean>;
}

export const useAudioRecording = (): UseAudioRecordingReturn => {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  // Request microphone permission
  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const hasPermission = await audioRecordingService.checkPermission();
      
      if (!hasPermission) {
        Alert.alert(
          'Microphone Permission Required',
          'Please grant microphone permission to record voice messages.',
          [
            {
              text: 'Open Settings',
              onPress: () => audioRecordingService.openPermissionSettings(),
            },
            {
              text: 'Cancel',
              style: 'cancel',
            },
          ]
        );
        return false;
      }
      
      return true;
    } catch (error) {
      logger.error('Error requesting permission', {
        component: 'useAudioRecording',
        action: 'requestPermission',
        error: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }, []);

  // Start recording
  const startRecording = useCallback(async (): Promise<void> => {
    try {
      if (isRecording) {
        logger.warn('Recording already in progress', {
          component: 'useAudioRecording',
          action: 'startRecording',
        });
        return;
      }

      const hasPermission = await requestPermission();
      if (!hasPermission) {
        return;
      }

      const started = await audioRecordingService.startRecording();
      
      if (started) {
        setIsRecording(true);
        setDuration(0);
        
        // Start timer
        timerRef.current = setInterval(() => {
          setDuration(prev => prev + 1);
        }, 1000);

        logger.debug('Recording started via hook', {
          component: 'useAudioRecording',
          action: 'startRecording',
        });
      } else {
        Alert.alert('Error', 'Failed to start recording. Please try again.');
      }
    } catch (error) {
      logger.error('Error starting recording', {
        component: 'useAudioRecording',
        action: 'startRecording',
        error: error instanceof Error ? error.message : String(error),
      });
      Alert.alert('Error', 'Failed to start recording. Please try again.');
    }
  }, [isRecording, requestPermission]);

  // Stop recording and return the result
  const stopRecording = useCallback(async (): Promise<RecordingResult | null> => {
    try {
      if (!isRecording) {
        logger.warn('No recording in progress', {
          component: 'useAudioRecording',
          action: 'stopRecording',
        });
        return null;
      }

      // Stop timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      const result = await audioRecordingService.stopRecording();
      
      setIsRecording(false);
      setDuration(0);

      logger.debug('Recording stopped via hook', {
        component: 'useAudioRecording',
        action: 'stopRecording',
        success: !!result,
      });

      return result;
    } catch (error) {
      logger.error('Error stopping recording', {
        component: 'useAudioRecording',
        action: 'stopRecording',
        error: error instanceof Error ? error.message : String(error),
      });
      
      setIsRecording(false);
      setDuration(0);
      
      return null;
    }
  }, [isRecording]);

  // Cancel recording without saving
  const cancelRecording = useCallback(async (): Promise<void> => {
    try {
      if (!isRecording) {
        return;
      }

      // Stop timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      await audioRecordingService.cancelRecording();
      
      setIsRecording(false);
      setDuration(0);

      logger.debug('Recording cancelled via hook', {
        component: 'useAudioRecording',
        action: 'cancelRecording',
      });
    } catch (error) {
      logger.error('Error cancelling recording', {
        component: 'useAudioRecording',
        action: 'cancelRecording',
        error: error instanceof Error ? error.message : String(error),
      });
      
      setIsRecording(false);
      setDuration(0);
    }
  }, [isRecording]);

  return {
    isRecording,
    duration,
    startRecording,
    stopRecording,
    cancelRecording,
    requestPermission,
  };
};




