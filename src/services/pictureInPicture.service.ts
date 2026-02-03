import { NativeModules, NativeEventEmitter, Platform } from 'react-native';
import logger from '../utils/logger';

const { PictureInPictureModule } = NativeModules;

class PictureInPictureService {
  private eventEmitter: NativeEventEmitter | null = null;
  private isSupported: boolean = false;
  private isInitialized: boolean = false;

  constructor() {
    if (Platform.OS === 'android') {
      if (PictureInPictureModule) {
        this.eventEmitter = new NativeEventEmitter(PictureInPictureModule);
        this.initialize();
      } else {
        logger.error('PictureInPictureModule not found in NativeModules', {
          component: 'services.pictureInPicture',
          action: 'constructor',
          availableModules: Object.keys(NativeModules).filter(key => key.toLowerCase().includes('picture') || key.toLowerCase().includes('pip'))
        });
      }
    }
  }

  private async initialize() {
    if (this.isInitialized) return;
    
    try {
      if (Platform.OS !== 'android') {
        logger.warn('Picture-in-Picture only supported on Android', {
          component: 'services.pictureInPicture',
          action: 'initialize'
        });
        this.isSupported = false;
        this.isInitialized = true;
        return;
      }

      if (!PictureInPictureModule) {
        logger.error('PictureInPictureModule not found - module may not be registered', {
          component: 'services.pictureInPicture',
          action: 'initialize'
        });
        this.isSupported = false;
        this.isInitialized = true;
        return;
      }

      logger.log('Checking Picture-in-Picture support', {
        component: 'services.pictureInPicture',
        action: 'initialize'
      });

      this.isSupported = await PictureInPictureModule.isSupported();
      this.isInitialized = true;
      
      logger.log('PictureInPictureService initialized', {
        component: 'services.pictureInPicture',
        action: 'initialize',
        isSupported: this.isSupported,
        moduleAvailable: !!PictureInPictureModule
      });
    } catch (error) {
      logger.error('Failed to initialize PictureInPictureService', {
        component: 'services.pictureInPicture',
        action: 'initialize',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      this.isSupported = false;
      this.isInitialized = true;
    }
  }

  /**
   * Check if Picture-in-Picture is supported
   */
  async checkSupport(): Promise<boolean> {
    if (!this.isInitialized) {
      await this.initialize();
    }
    return this.isSupported;
  }

  /**
   * Enter Picture-in-Picture mode
   * @param width - Aspect ratio width (default: 16)
   * @param height - Aspect ratio height (default: 9)
   */
  async enterPictureInPictureMode(width: number = 16, height: number = 9): Promise<boolean> {
    try {
      if (Platform.OS !== 'android') {
        logger.warn('Picture-in-Picture only supported on Android', {
          component: 'services.pictureInPicture',
          action: 'enterPictureInPictureMode'
        });
        return false;
      }

      if (!PictureInPictureModule) {
        logger.error('PictureInPictureModule not available', {
          component: 'services.pictureInPicture',
          action: 'enterPictureInPictureMode'
        });
        return false;
      }

      // Try to enter PiP even if checkSupport() returned false
      // Some devices support PiP even if the system feature check fails
      logger.log('Attempting to enter Picture-in-Picture mode', {
        component: 'services.pictureInPicture',
        action: 'enterPictureInPictureMode',
        width,
        height,
        checkSupportResult: this.isSupported
      });

      const result = await PictureInPictureModule.enterPictureInPictureMode({
        width,
        height
      });

      logger.log('Picture-in-Picture mode entry result', {
        component: 'services.pictureInPicture',
        action: 'enterPictureInPictureMode',
        success: result
      });

      return result;
    } catch (error) {
      logger.error('Failed to enter Picture-in-Picture mode', {
        component: 'services.pictureInPicture',
        action: 'enterPictureInPictureMode',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return false;
    }
  }

  /**
   * Check if currently in Picture-in-Picture mode
   */
  async isInPictureInPictureMode(): Promise<boolean> {
    try {
      if (Platform.OS !== 'android' || !PictureInPictureModule) {
        return false;
      }

      return await PictureInPictureModule.isInPictureInPictureMode();
    } catch (error) {
      logger.error('Failed to check Picture-in-Picture mode', {
        component: 'services.pictureInPicture',
        action: 'isInPictureInPictureMode',
        error: error instanceof Error ? error.message : String(error)
      });
      return false;
    }
  }

  /**
   * Enable or disable automatic Picture-in-Picture when user leaves the activity
   * This should be called when a call starts/stops
   */
  async setAutoEnterPictureInPicture(enabled: boolean): Promise<boolean> {
    try {
      if (Platform.OS !== 'android' || !PictureInPictureModule) {
        return false;
      }

      await PictureInPictureModule.setAutoEnterPictureInPicture(enabled);
      
      logger.log('Auto-enter Picture-in-Picture mode set', {
        component: 'services.pictureInPicture',
        action: 'setAutoEnterPictureInPicture',
        enabled
      });

      return true;
    } catch (error) {
      logger.error('Failed to set auto-enter Picture-in-Picture', {
        component: 'services.pictureInPicture',
        action: 'setAutoEnterPictureInPicture',
        error: error instanceof Error ? error.message : String(error)
      });
      return false;
    }
  }

  /**
   * Add listener for Picture-in-Picture mode changes
   */
  addListener(callback: (isInPip: boolean) => void) {
    if (this.eventEmitter) {
      return this.eventEmitter.addListener('pictureInPictureModeChanged', (event: { isInPictureInPictureMode: boolean }) => {
        callback(event.isInPictureInPictureMode);
      });
    }
    return { remove: () => {} };
  }
}

export const pictureInPictureService = new PictureInPictureService();
export default pictureInPictureService;
