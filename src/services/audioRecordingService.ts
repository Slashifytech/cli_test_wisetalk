import { Platform } from 'react-native';
import AudioRecord from 'react-native-audio-record';
import { check, request, openSettings, PERMISSIONS, RESULTS } from 'react-native-permissions';
import RNFS from 'react-native-fs';
import logger from '../utils/logger';

export interface RecordingResult {
  name: string;
  path: string;
  file: File;
  duration: number;
}

export interface AudioRecordingOptions {
  sampleRate?: number;
  channels?: number;
  bitsPerSample?: number;
  audioSource?: number;
}

class AudioRecordingService {
  private isRecording = false;
  private recordingStartTime = 0;
  private audioPath = '';
  
  private defaultOptions: AudioRecordingOptions = {
    sampleRate: 16000,
    channels: 1,
    bitsPerSample: 16,
    audioSource: 6, // VOICE_COMMUNICATION
  };

  /**
   * Check and request microphone permission
   */
  async checkPermission(): Promise<boolean> {
    try {
      const permission = Platform.OS === 'ios' 
        ? PERMISSIONS.IOS.MICROPHONE 
        : PERMISSIONS.ANDROID.RECORD_AUDIO;
      
      let status = await check(permission);
      
      if (status === RESULTS.DENIED || status === RESULTS.UNAVAILABLE) {
        status = await request(permission);
      }
      
      if (status === RESULTS.BLOCKED) {
        return false;
      }
      
      return status === RESULTS.GRANTED;
    } catch (error) {
      logger.error('Error checking audio permission', {
        component: 'AudioRecordingService',
        action: 'checkPermission',
        error: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }

  /**
   * Open settings to allow user to enable permissions
   */
  async openPermissionSettings(): Promise<void> {
    try {
      await openSettings();
    } catch (error) {
      logger.error('Error opening settings', {
        component: 'AudioRecordingService',
        action: 'openPermissionSettings',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Initialize audio recorder
   */
  private initializeRecorder(options?: AudioRecordingOptions): void {
    const fileName = `voice_${Date.now()}.wav`;
    const mergedOptions = { ...this.defaultOptions, ...options, wavFile: fileName };
    
    AudioRecord.init(mergedOptions);
    
    // Store the path where the file will be saved
    this.audioPath = Platform.OS === 'ios'
      ? `${RNFS.DocumentDirectoryPath}/${fileName}`
      : `${RNFS.CachesDirectoryPath}/${fileName}`;
    
    logger.debug('Audio recorder initialized', {
      component: 'AudioRecordingService',
      action: 'initializeRecorder',
      options: mergedOptions,
      audioPath: this.audioPath,
    });
  }

  /**
   * Start recording audio
   */
  async startRecording(options?: AudioRecordingOptions): Promise<boolean> {
    try {
      if (this.isRecording) {
        logger.warn('Recording already in progress', {
          component: 'AudioRecordingService',
          action: 'startRecording',
        });
        return false;
      }

      const hasPermission = await this.checkPermission();
      if (!hasPermission) {
        logger.warn('Microphone permission not granted', {
          component: 'AudioRecordingService',
          action: 'startRecording',
        });
        return false;
      }

      this.initializeRecorder(options);
      AudioRecord.start();
      this.isRecording = true;
      this.recordingStartTime = Date.now();

      logger.debug('Recording started', {
        component: 'AudioRecordingService',
        action: 'startRecording',
        startTime: this.recordingStartTime,
      });

      return true;
    } catch (error) {
      logger.error('Error starting recording', {
        component: 'AudioRecordingService',
        action: 'startRecording',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
      });
      this.isRecording = false;
      return false;
    }
  }

  /**
   * Stop recording and return the recorded audio file
   */
  async stopRecording(): Promise<RecordingResult | null> {
    try {
      if (!this.isRecording) {
        logger.warn('No recording in progress', {
          component: 'AudioRecordingService',
          action: 'stopRecording',
        });
        return null;
      }

      const stopStartTime = Date.now();
      logger.log('⏹️ Calling AudioRecord.stop()...', {
        component: 'AudioRecordingService',
        action: 'stopRecording',
        stopStartTime
      });

      const result = await AudioRecord.stop();
      const stopCallDuration = Date.now() - stopStartTime;
      
      this.isRecording = false;
      
      const duration = Math.floor((Date.now() - this.recordingStartTime) / 1000);
      
      logger.log('⏹️ ✅ Recording stopped', {
        component: 'AudioRecordingService',
        action: 'stopRecording',
        rawResult: result,
        calculatedDuration: duration,
        durationInMilliseconds: Date.now() - this.recordingStartTime,
        stopCallDuration,
        stopCallDurationSeconds: (stopCallDuration / 1000).toFixed(2) + 's'
      });

      if (!result) {
        logger.error('❌ No recording result from AudioRecord.stop()', {
          component: 'AudioRecordingService',
          action: 'stopRecording',
        });
        return null;
      }

      // Normalize the path
      const filePath = result.startsWith('file://') ? result : `file://${result}`;
      
      // Check if file exists
      const fileExists = await RNFS.exists(result);
      logger.log(`📂 File exists check: ${fileExists}`, {
        component: 'AudioRecordingService',
        action: 'stopRecording',
        path: result,
        exists: fileExists
      });

      if (!fileExists) {
        logger.error('❌ Recorded file does not exist!', {
          component: 'AudioRecordingService',
          action: 'stopRecording',
          path: result
        });
        return null;
      }

      // Get file info
      const fileInfo = await RNFS.stat(result);
      logger.log('📊 Recorded file info:', {
        component: 'AudioRecordingService',
        action: 'stopRecording',
        fileSize: fileInfo.size,
        fileSizeKB: (fileInfo.size / 1024).toFixed(2) + ' KB',
        fileSizeMB: (fileInfo.size / 1024 / 1024).toFixed(2) + ' MB',
        filePath: fileInfo.path,
        isFile: fileInfo.isFile(),
        expectedMinSize: duration * 16000 * 2, // 16kHz * 2 bytes per sample
        expectedMinSizeKB: ((duration * 16000 * 2) / 1024).toFixed(2) + ' KB'
      });

      // Check if file size is reasonable (at least 10KB per second of recording)
      const minExpectedSize = duration * 10 * 1024; // 10KB per second
      if (fileInfo.size < minExpectedSize) {
        logger.error('❌ Recorded file size is too small!', {
          component: 'AudioRecordingService',
          action: 'stopRecording',
          fileSize: fileInfo.size,
          minExpectedSize,
          duration,
          warning: 'Audio may not have been recorded properly - iOS Simulator has limited audio recording. Test on real device!'
        });
        // Don't return null - still try to use the file
      }

      // Read the file and create File object
      const fileName = `voice_${Date.now()}.wav`;
      const response = await fetch(filePath);
      const blob = await response.blob();
      const file = new File([blob], fileName, { type: 'audio/wav' });

      const totalProcessingTime = Date.now() - stopStartTime;

      logger.log('🎵 ✅ Voice recording completed successfully!', {
        component: 'AudioRecordingService',
        action: 'stopRecording',
        fileName: fileName,
        fileSize: file.size,
        fileSizeKB: (file.size / 1024).toFixed(2) + ' KB',
        fileSizeMB: (file.size / 1024 / 1024).toFixed(2) + ' MB',
        path: result,
        duration: duration,
        durationFormatted: `${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, '0')}`,
        blobType: blob.type,
        blobSize: blob.size,
        totalProcessingTime,
        totalProcessingTimeSeconds: (totalProcessingTime / 1000).toFixed(2) + 's'
      });

      return {
        name: fileName,
        path: result,
        file,
        duration,
      };
    } catch (error) {
      logger.error('Error stopping recording', {
        component: 'AudioRecordingService',
        action: 'stopRecording',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
      });
      this.isRecording = false;
      return null;
    }
  }

  /**
   * Cancel recording without saving
   */
  async cancelRecording(): Promise<void> {
    try {
      if (this.isRecording) {
        await AudioRecord.stop();
        this.isRecording = false;
        
        logger.debug('Recording cancelled', {
          component: 'AudioRecordingService',
          action: 'cancelRecording',
        });

        // Clean up the file if it exists
        if (this.audioPath) {
          const fileExists = await RNFS.exists(this.audioPath);
          if (fileExists) {
            await RNFS.unlink(this.audioPath);
            logger.debug('Cancelled recording file deleted', {
              component: 'AudioRecordingService',
              action: 'cancelRecording',
              path: this.audioPath,
            });
          }
        }
      }
    } catch (error) {
      logger.error('Error cancelling recording', {
        component: 'AudioRecordingService',
        action: 'cancelRecording',
        error: error instanceof Error ? error.message : String(error),
      });
      this.isRecording = false;
    }
  }

  /**
   * Check if currently recording
   */
  getIsRecording(): boolean {
    return this.isRecording;
  }

  /**
   * Get current recording duration in seconds
   */
  getCurrentDuration(): number {
    if (!this.isRecording) return 0;
    return Math.floor((Date.now() - this.recordingStartTime) / 1000);
  }
}

export default new AudioRecordingService();

