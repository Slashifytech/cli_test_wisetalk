import { Linking, Platform } from 'react-native';
import apolloClient from '../config/apollo';
import queries from '../graphql/queries';
import { AppDetails, AppDetailsResponse, VersionCheckResult } from '../interfaces/app.interface';
import logger from '../utils/logger';

// Get current app version from package.json
// Note: In React Native, you can import package.json
// For now, manually update this to match package.json version: 1.0.0
const CURRENT_VERSION = '1.0.0'; // This should match package.json version

// Global flag to prevent multiple simultaneous app update checks
let isUpdateCheckRunning = false;

export class AppVersionService {
  
  /**
   * Get current app version (SILENT)
   */
  getCurrentVersion(): string {
    return CURRENT_VERSION;
  }

  /**
   * Get current platform (SILENT)
   */
  getCurrentPlatform(): string {
    return Platform.OS === 'ios' ? 'iOS' : 'Android';
  }

  /**
   * Fetch app details from server (SILENT)
   */
  async getServerAppDetails(): Promise<AppDetails | null> {
    try {
      const platform = this.getCurrentPlatform();
      
      const { data } = await apolloClient.query<AppDetailsResponse>({
        query: queries.GET_APP_DETAILS,
        variables: {
          input: {
            platform: platform
          }
        },
        fetchPolicy: 'network-only' // Always fetch fresh data
      });

      return data.getAppDetails;
    } catch (error) {
      logger.error('Failed to fetch app details', {
        component: 'services.appVersion',
        action: 'getServerAppDetails',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return null;
    }
  }

  /**
   * Compare version strings (SILENT)
   * Returns true if serverVersion > currentVersion
   */
  isUpdateRequired(currentVersion: string, serverVersion: string): boolean {
    // Parse version strings (e.g., "1.2.3" -> [1, 2, 3])
    const parseVersion = (version: string): number[] => {
      return version.split('.').map(num => parseInt(num, 10));
    };

    const current = parseVersion(currentVersion);
    const server = parseVersion(serverVersion);

    // Compare major, minor, patch versions
    for (let i = 0; i < Math.max(current.length, server.length); i++) {
      const currentNum = current[i] || 0;
      const serverNum = server[i] || 0;

      if (serverNum > currentNum) {
        return true;
      } else if (serverNum < currentNum) {
        return false;
      }
    }

    return false;
  }

  /**
   * Check if app update is required (SILENT unless update required)
   */
  async checkForUpdate(): Promise<VersionCheckResult> {
    // Prevent multiple simultaneous update checks
    if (isUpdateCheckRunning) {
      return { updateRequired: false, appDetails: null };
    }
    
    isUpdateCheckRunning = true;
    
    try {
      const currentVersion = this.getCurrentVersion();
      const serverAppDetails = await this.getServerAppDetails();

      if (!serverAppDetails) {
        return { updateRequired: false, appDetails: null };
      }

      const updateRequired = this.isUpdateRequired(currentVersion, serverAppDetails.version);
      
      // Only log if update is required
      if (updateRequired) {
        logger.warn('App update required', {
          component: 'services.appVersion',
          action: 'checkForUpdate',
          currentVersion,
          serverVersion: serverAppDetails.version,
          platform: serverAppDetails.platform
        });
      }

      return { updateRequired, appDetails: serverAppDetails };
    } catch (error) {
      logger.error('Error during update check', {
        component: 'services.appVersion',
        action: 'checkForUpdate',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return { updateRequired: false, appDetails: null };
    } finally {
      isUpdateCheckRunning = false;
    }
  }

  /**
   * Open app store for update
   */
  async openAppStore(): Promise<void> {
    try {
      const platform = Platform.OS;
      logger.log('Opening app store', {
        component: 'services.appVersion',
        action: 'openAppStore',
        platform
      });

      if (platform === 'ios') {
        // iOS App Store URL (replace with your actual app ID)
        const appStoreUrl = 'https://apps.apple.com/app/id123456789'; // Replace with actual App Store ID
        logger.debug('Opening iOS App Store', {
          component: 'services.appVersion',
          action: 'openAppStore',
          appStoreUrl
        });
        await Linking.openURL(appStoreUrl);
      } else {
        // Google Play Store URL (replace with your actual package name)
        const playStoreUrl = 'https://play.google.com/store/apps/details?id=com.wisetalk.app'; // Replace with actual package name
        logger.debug('Opening Google Play Store', {
          component: 'services.appVersion',
          action: 'openAppStore',
          playStoreUrl
        });
        await Linking.openURL(playStoreUrl);
      }
    } catch (error) {
      logger.error('Failed to open app store', {
        component: 'services.appVersion',
        action: 'openAppStore',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      // Fallback: Try to open generic store URLs
      try {
        if (Platform.OS === 'ios') {
          await Linking.openURL('https://apps.apple.com/');
        } else {
          await Linking.openURL('https://play.google.com/store');
        }
      } catch (fallbackError) {
        logger.error('Failed to open fallback store URL', {
          component: 'services.appVersion',
          action: 'openAppStore',
          error: fallbackError instanceof Error ? fallbackError.message : String(fallbackError),
          errorStack: fallbackError instanceof Error ? fallbackError.stack : undefined
        });
      }
    }
  }
}

// Export singleton instance
export const appVersionService = new AppVersionService();
