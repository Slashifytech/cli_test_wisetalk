import { NativeModules, Platform, AppState, AppStateStatus } from 'react-native';

const { AudioBackgroundModule } = NativeModules;

export type AudioMode = 'call' | 'speaker' | 'normal' | 'media';

class AudioBackgroundService {
  private isServiceRunning = false;
  private appStateListener: any = null;
  private activeAudioSessions = new Set<string>();

  /**
   * Initialize the background audio service
   */
  async initialize() {
    if (Platform.OS === 'android') {
      this.setupAppStateListener();
    }
  }

  /**
   * Register an active audio session
   */
  async registerAudioSession(sessionId: string) {
    this.activeAudioSessions.add(sessionId);
    
    if (!this.isServiceRunning) {
      await this.startBackgroundService();
      await this.requestAudioFocus();
    }
  }

  /**
   * Unregister an audio session
   */
  async unregisterAudioSession(sessionId: string) {
    this.activeAudioSessions.delete(sessionId);
    
    // Stop service if no active sessions
    if (this.activeAudioSessions.size === 0 && this.isServiceRunning) {
      await this.stopBackgroundService();
      await this.abandonAudioFocus();
    }
  }

  /**
   * Start the background service
   */
  private async startBackgroundService() {
    if (Platform.OS === 'android' && AudioBackgroundModule) {
      try {
        await AudioBackgroundModule.startBackgroundService();
        this.isServiceRunning = true;
        console.log('Background audio service started');
      } catch (error) {
        console.error('Failed to start background service:', error);
      }
    }
  }

  /**
   * Stop the background service
   */
  private async stopBackgroundService() {
    if (Platform.OS === 'android' && AudioBackgroundModule) {
      try {
        await AudioBackgroundModule.stopBackgroundService();
        this.isServiceRunning = false;
        console.log('Background audio service stopped');
      } catch (error) {
        console.error('Failed to stop background service:', error);
      }
    }
  }

  /**
   * Set audio mode
   */
  async setAudioMode(mode: AudioMode) {
    if (Platform.OS === 'android' && AudioBackgroundModule) {
      try {
        await AudioBackgroundModule.setAudioMode(mode);
        console.log(`Audio mode set to: ${mode}`);
      } catch (error) {
        console.error('Failed to set audio mode:', error);
      }
    }
  }

  /**
   * Set video call mode (enhanced audio settings for video calls)
   */
  async setVideoCallMode() {
    if (Platform.OS === 'android' && AudioBackgroundModule) {
      try {
        await AudioBackgroundModule.setVideoCallMode();
        // Ensure audio focus is maintained
        await this.requestAudioFocus();
        console.log('Video call mode activated');
      } catch (error) {
        console.error('Failed to set video call mode:', error);
      }
    }
  }

  /**
   * Ensure audio focus and mode are maintained for active calls
   */
  async maintainAudioForCall() {
    if (this.activeAudioSessions.size > 0) {
      if (Platform.OS === 'android' && AudioBackgroundModule) {
        try {
          // Force re-request audio focus
          const granted = await this.requestAudioFocus();
          if (!granted) {
            // If focus not granted, try again immediately
            setTimeout(() => this.requestAudioFocus(), 500);
          }

          // Ensure video call mode is active
          await AudioBackgroundModule.setVideoCallMode();
          console.log('Audio focus and mode maintained for active call', { focusGranted: granted });
        } catch (error) {
          console.error('Failed to maintain audio for call:', error);
        }
      }
    }
  }

  /**
   * Force immediate audio focus for critical call situations
   */
  async forceAudioFocusForCall() {
    if (Platform.OS === 'android' && AudioBackgroundModule) {
      try {
        // Multiple attempts to get audio focus
        for (let i = 0; i < 3; i++) {
          const granted = await AudioBackgroundModule.requestAudioFocus();
          if (granted) {
            await AudioBackgroundModule.setVideoCallMode();
            console.log(`Audio focus forced on attempt ${i + 1}`);
            return true;
          }
          // Small delay between attempts
          await new Promise(resolve => setTimeout(resolve, 200));
        }
        console.warn('Failed to force audio focus after 3 attempts');
        return false;
      } catch (error) {
        console.error('Failed to force audio focus:', error);
        return false;
      }
    }
    return true;
  }

  /**
   * Maintain audio specifically for background operation
   */
  async maintainAudioForBackground() {
    if (Platform.OS === 'android' && AudioBackgroundModule) {
      try {
        await AudioBackgroundModule.maintainAudioForBackground();
        console.log('Background audio maintenance activated');
        return true;
      } catch (error) {
        console.error('Failed to maintain audio for background:', error);
        return false;
      }
    }
    return true;
  }

  /**
   * Request audio focus
   */
  private async requestAudioFocus() {
    if (Platform.OS === 'android' && AudioBackgroundModule) {
      try {
        const granted = await AudioBackgroundModule.requestAudioFocus();
        console.log('Audio focus granted:', granted);

        // If focus was not granted, retry after a short delay
        if (!granted) {
          console.warn('Audio focus not granted, retrying in 1 second...');
          setTimeout(() => {
            this.requestAudioFocus();
          }, 1000);
        }

        return granted;
      } catch (error) {
        console.error('Failed to request audio focus:', error);
        return false;
      }
    }
    return true;
  }

  /**
   * Abandon audio focus
   */
  private async abandonAudioFocus() {
    if (Platform.OS === 'android' && AudioBackgroundModule) {
      try {
        await AudioBackgroundModule.abandonAudioFocus();
        console.log('Audio focus abandoned');
      } catch (error) {
        console.error('Failed to abandon audio focus:', error);
      }
    }
  }

  /**
   * Setup app state listener to handle background transitions
   */
  private setupAppStateListener() {
    this.appStateListener = AppState.addEventListener('change', this.handleAppStateChange);
  }

  /**
   * Handle app state changes
   */
  private handleAppStateChange = (nextAppState: AppStateStatus) => {
    if (nextAppState === 'background' || nextAppState === 'inactive') {
      // App moved to background - service is already running if there are active sessions
      console.log('App moved to background, audio service active:', this.isServiceRunning);
    } else if (nextAppState === 'active') {
      // App moved to foreground - re-acquire audio focus if we have active sessions
      console.log('App moved to foreground');
      if (this.activeAudioSessions.size > 0) {
        console.log('Re-acquiring audio focus for active sessions');
        this.requestAudioFocus();
      }
    }
  };

  /**
   * Check microphone access and device restrictions
   */
  async checkMicrophoneAccess(): Promise<{
    hasMicrophonePermission: boolean;
    isIgnoringBatteryOptimizations: boolean;
    isInBackground: boolean;
  }> {
    if (Platform.OS === 'android' && AudioBackgroundModule) {
      try {
        const result = await AudioBackgroundModule.checkMicrophoneAccess();
        console.log('Microphone access check result:', result);
        return result;
      } catch (error) {
        console.error('Failed to check microphone access:', error);
        return {
          hasMicrophonePermission: false,
          isIgnoringBatteryOptimizations: false,
          isInBackground: false
        };
      }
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
    if (Platform.OS === 'android' && AudioBackgroundModule) {
      try {
        await AudioBackgroundModule.requestBatteryOptimizationExemption();
        console.log('Battery optimization exemption requested');
        return true;
      } catch (error) {
        console.error('Failed to request battery optimization exemption:', error);
        return false;
      }
    }
    return false;
  }

  /**
   * Cleanup
   */
  cleanup() {
    if (this.appStateListener) {
      this.appStateListener.remove();
      this.appStateListener = null;
    }

    // Stop service if running
    if (this.isServiceRunning) {
      this.stopBackgroundService();
    }
  }
}

export default new AudioBackgroundService();

