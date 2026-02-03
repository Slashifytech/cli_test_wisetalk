import { tokenManager } from './tokenManager.service';
import { logTokenDebug, logTokenError } from '../utils/logger';

/**
 * Token initialization service
 * Ensures tokens are properly loaded and available before app navigation
 */
export class TokenInitializer {
  private static instance: TokenInitializer;
  private isInitialized = false;
  private initializationPromise: Promise<boolean> | null = null;

  private constructor() {}

  public static getInstance(): TokenInitializer {
    if (!TokenInitializer.instance) {
      TokenInitializer.instance = new TokenInitializer();
    }
    return TokenInitializer.instance;
  }

  /**
   * Initialize tokens and ensure they're available
   * @returns Promise<boolean> - true if tokens are available, false otherwise
   */
  public async initializeTokens(): Promise<boolean> {
    if (this.isInitialized) {
      logTokenDebug('[TokenInitializer.initializeTokens] Tokens already initialized');
      return true;
    }

    if (this.initializationPromise) {
      logTokenDebug('[TokenInitializer.initializeTokens] Initialization already in progress, waiting...');
      return this.initializationPromise;
    }

    this.initializationPromise = this._performInitialization();
    return this.initializationPromise;
  }

  private async _performInitialization(): Promise<boolean> {
    try {
      logTokenDebug('[TokenInitializer._performInitialization] Starting token initialization...');
      
      // Force refresh tokens from AsyncStorage
      const tokens = await tokenManager.getTokens(true);
      
      if (!tokens.accessToken) {
        logTokenError('[TokenInitializer._performInitialization] No access token found in storage');
        this.isInitialized = false;
        return false;
      }

      logTokenDebug('[TokenInitializer._performInitialization] Tokens initialized successfully', {
        hasAccessToken: !!tokens.accessToken,
        hasRefreshToken: !!tokens.refreshToken
      });

      this.isInitialized = true;
      return true;
    } catch (error) {
      logTokenError('[TokenInitializer._performInitialization] Failed to initialize tokens', {
        error: error instanceof Error ? error.message : String(error)
      });
      this.isInitialized = false;
      return false;
    }
  }

  /**
   * Check if tokens are initialized and available
   */
  public isTokensInitialized(): boolean {
    return this.isInitialized;
  }

  /**
   * Reset initialization state (useful for logout)
   */
  public reset(): void {
    this.isInitialized = false;
    this.initializationPromise = null;
    logTokenDebug('[TokenInitializer.reset] Token initialization state reset');
  }

  /**
   * Get current token status
   */
  public async getTokenStatus(): Promise<{
    isInitialized: boolean;
    hasAccessToken: boolean;
    hasRefreshToken: boolean;
  }> {
    const tokens = await tokenManager.getTokens();
    return {
      isInitialized: this.isInitialized,
      hasAccessToken: !!tokens.accessToken,
      hasRefreshToken: !!tokens.refreshToken
    };
  }
}

export const tokenInitializer = TokenInitializer.getInstance();
