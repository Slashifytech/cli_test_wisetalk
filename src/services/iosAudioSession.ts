import { Platform } from 'react-native';
import Sound from 'react-native-sound';

class IOSAudioSession {
  private initialized = false;

  /**
   * Initialize iOS audio session for background playback
   */
  async initialize() {
    if (Platform.OS === 'ios' && !this.initialized) {
      try {
        // Enable playback in silent mode and background
        Sound.setCategory('Playback', true); // mixWithOthers = true
        this.initialized = true;
        console.log('iOS Audio Session initialized for background playback');
      } catch (error) {
        console.error('Failed to initialize iOS audio session:', error);
      }
    }
  }

  /**
   * Set audio category for calls/communication
   */
  async setCallMode() {
    if (Platform.OS === 'ios') {
      try {
        // PlayAndRecord allows both playback and recording (for calls)
        Sound.setCategory('PlayAndRecord', false);
        console.log('iOS Audio Session set to call mode');
      } catch (error) {
        console.error('Failed to set call mode:', error);
      }
    }
  }

  /**
   * Set audio category for media playback
   */
  async setPlaybackMode() {
    if (Platform.OS === 'ios') {
      try {
        Sound.setCategory('Playback', true);
        console.log('iOS Audio Session set to playback mode');
      } catch (error) {
        console.error('Failed to set playback mode:', error);
      }
    }
  }

  /**
   * Set audio category for ambient sound
   */
  async setAmbientMode() {
    if (Platform.OS === 'ios') {
      try {
        Sound.setCategory('Ambient', true);
        console.log('iOS Audio Session set to ambient mode');
      } catch (error) {
        console.error('Failed to set ambient mode:', error);
      }
    }
  }
}

export default new IOSAudioSession();

