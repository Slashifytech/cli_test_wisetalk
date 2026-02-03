import { Platform } from 'react-native';
import audioBackgroundService, { AudioMode } from './audioBackgroundService';
import iosAudioSession from './iosAudioSession';

export type AudioSessionType = 'call' | 'media' | 'recording';

class AudioManager {
  private initialized = false;

  /**
   * Initialize audio manager
   */
  async initialize() {
    if (this.initialized) return;

    try {
      if (Platform.OS === 'ios') {
        await iosAudioSession.initialize();
      } else if (Platform.OS === 'android') {
        await audioBackgroundService.initialize();
      }
      
      this.initialized = true;
      console.log('Audio Manager initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Audio Manager:', error);
    }
  }

  /**
   * Start an audio session
   * @param sessionId Unique identifier for the session
   * @param type Type of audio session
   */
  async startAudioSession(sessionId: string, type: AudioSessionType = 'media') {
    await this.initialize();

    try {
      if (Platform.OS === 'ios') {
        switch (type) {
          case 'call':
            await iosAudioSession.setCallMode();
            break;
          case 'recording':
            await iosAudioSession.setCallMode();
            break;
          case 'media':
          default:
            await iosAudioSession.setPlaybackMode();
            break;
        }
      } else if (Platform.OS === 'android') {
        if (type === 'call') {
          // Use enhanced video call mode for calls
          await audioBackgroundService.setVideoCallMode();
        } else {
          // Map session type to audio mode for other types
          const audioMode: AudioMode = type === 'recording' ? 'call' : 'media';
          await audioBackgroundService.setAudioMode(audioMode);
        }
        await audioBackgroundService.registerAudioSession(sessionId);
      }

      console.log(`Audio session started: ${sessionId} (${type})`);
    } catch (error) {
      console.error('Failed to start audio session:', error);
    }
  }

  /**
   * Stop an audio session
   * @param sessionId Unique identifier for the session
   */
  async stopAudioSession(sessionId: string) {
    try {
      if (Platform.OS === 'android') {
        await audioBackgroundService.unregisterAudioSession(sessionId);
      }

      console.log(`Audio session stopped: ${sessionId}`);
    } catch (error) {
      console.error('Failed to stop audio session:', error);
    }
  }

  /**
   * Enable speaker mode (for calls)
   */
  async enableSpeaker() {
    try {
      if (Platform.OS === 'android') {
        await audioBackgroundService.setAudioMode('speaker');
      }
      console.log('Speaker mode enabled');
    } catch (error) {
      console.error('Failed to enable speaker:', error);
    }
  }

  /**
   * Disable speaker mode (for calls)
   */
  async disableSpeaker() {
    try {
      if (Platform.OS === 'android') {
        await audioBackgroundService.setAudioMode('call');
      }
      console.log('Speaker mode disabled');
    } catch (error) {
      console.error('Failed to disable speaker:', error);
    }
  }

  /**
   * Maintain audio focus and mode for active calls
   */
  async maintainAudioForCall() {
    if (Platform.OS === 'android') {
      await audioBackgroundService.maintainAudioForCall();
    }
  }

  /**
   * Force immediate audio focus for critical call situations
   */
  async forceAudioFocusForCall() {
    if (Platform.OS === 'android') {
      return await audioBackgroundService.forceAudioFocusForCall();
    }
    return true;
  }

  /**
   * Maintain audio specifically for background operation
   */
  async maintainAudioForBackground() {
    if (Platform.OS === 'android') {
      return await audioBackgroundService.maintainAudioForBackground();
    }
    return true;
  }

  /**
   * Check microphone access and device restrictions
   */
  async checkMicrophoneAccess() {
    if (Platform.OS === 'android') {
      return await audioBackgroundService.checkMicrophoneAccess();
    }
    return {
      hasMicrophonePermission: true,
      isIgnoringBatteryOptimizations: true,
      isInBackground: false
    };
  }

  /**
   * Request battery optimization exemption
   */
  async requestBatteryOptimizationExemption(): Promise<boolean> {
    if (Platform.OS === 'android') {
      return await audioBackgroundService.requestBatteryOptimizationExemption();
    }
    return false;
  }

  /**
   * Cleanup audio manager
   */
  cleanup() {
    if (Platform.OS === 'android') {
      audioBackgroundService.cleanup();
    }
  }
}

export default new AudioManager();

