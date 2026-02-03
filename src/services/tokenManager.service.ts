import AsyncStorage from '@react-native-async-storage/async-storage';
import isTokenValid, { getTokenValidationResult } from '../utils/jwt';
import { logTokenDebug, logTokenError } from '../utils/logger';

// Global token cache to prevent multiple AsyncStorage calls
let tokenCache: {
  accessToken: string | null;
  refreshToken: string | null;
  lastUpdated: number;
} = {
  accessToken: null,
  refreshToken: null,
  lastUpdated: 0
};

const CACHE_DURATION = 5000; // 5 seconds cache
let isUpdating = false;

/**
 * Centralized token management service
 * Handles all token operations with caching and synchronization
 */
export class TokenManager {
  private static instance: TokenManager;
  private reduxStore: any = null;

  private constructor() {}

  public static getInstance(): TokenManager {
    if (!TokenManager.instance) {
      TokenManager.instance = new TokenManager();
    }
    return TokenManager.instance;
  }

  /**
   * Set Redux store reference for synchronization
   */
  public setReduxStore(store: any) {
    this.reduxStore = store;
  }

  /**
   * Get access token with caching
   * @param forceRefresh - Force refresh from AsyncStorage
   * @returns Promise<string | null>
   */
  public async getAccessToken(forceRefresh: boolean = false): Promise<string | null> {
    const now = Date.now();
    
    // Return cached token if valid and not forcing refresh
    if (!forceRefresh && 
        tokenCache.accessToken && 
        (now - tokenCache.lastUpdated) < CACHE_DURATION) {
      logTokenDebug('[TokenManager.getAccessToken] Using cached access token', { 
        cached: true, 
        age: now - tokenCache.lastUpdated 
      });
      return tokenCache.accessToken;
    }

    // Prevent multiple simultaneous updates
    if (isUpdating) {
      logTokenDebug('[TokenManager.getAccessToken] Token update in progress, returning cached token', { 
        cached: true, 
        isUpdating: true 
      });
      // Return cached token immediately to prevent loops
      return tokenCache.accessToken;
    }

    isUpdating = true;
    logTokenDebug('[TokenManager.getAccessToken] Fetching fresh access token from AsyncStorage', { forceRefresh });
    
    try {
      const accessToken = await AsyncStorage.getItem('accessToken');
      
      // Update cache
      tokenCache.accessToken = accessToken;
      tokenCache.lastUpdated = now;
      
      logTokenDebug('[TokenManager.getAccessToken] Access token fetched successfully', { 
        hasToken: !!accessToken,
        tokenLength: accessToken?.length || 0
      });
      
      return accessToken;
    } catch (error) {
      logTokenError('[TokenManager.getAccessToken] Failed to fetch access token from AsyncStorage', { error: error instanceof Error ? error.message : String(error) });
      return null;
    } finally {
      isUpdating = false;
    }
  }

  /**
   * Get refresh token with caching
   * @param forceRefresh - Force refresh from AsyncStorage
   * @returns Promise<string | null>
   */
  public async getRefreshToken(forceRefresh: boolean = false): Promise<string | null> {
    const now = Date.now();
    
    // Return cached token if valid and not forcing refresh
    if (!forceRefresh && 
        tokenCache.refreshToken && 
        (now - tokenCache.lastUpdated) < CACHE_DURATION) {
      logTokenDebug('[TokenManager.getRefreshToken] Using cached refresh token', { 
        cached: true, 
        age: now - tokenCache.lastUpdated 
      });
      return tokenCache.refreshToken;
    }

    // Prevent multiple simultaneous updates
    if (isUpdating) {
      logTokenDebug('[TokenManager.getRefreshToken] Token update in progress, waiting...', { 
        isUpdating: true 
      });
      while (isUpdating) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      return tokenCache.refreshToken;
    }

    isUpdating = true;
    
    try {
      logTokenDebug('[TokenManager.getRefreshToken] Fetching fresh refresh token from AsyncStorage', { forceRefresh });
      const refreshToken = await AsyncStorage.getItem('refreshToken');
      
      // Update cache
      tokenCache.refreshToken = refreshToken;
      tokenCache.lastUpdated = now;
      
      logTokenDebug('[TokenManager.getRefreshToken] Refresh token updated in cache', { 
        hasToken: !!refreshToken,
        tokenLength: refreshToken?.length || 0
      });
      return refreshToken;
    } catch (error) {
      logTokenError('[TokenManager.getRefreshToken] Error fetching refresh token', { 
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return null;
    } finally {
      isUpdating = false;
    }
  }

  /**
   * Get both tokens with caching
   * @param forceRefresh - Force refresh from AsyncStorage
   * @returns Promise<{accessToken: string | null, refreshToken: string | null}>
   */
  public async getTokens(forceRefresh: boolean = false): Promise<{
    accessToken: string | null;
    refreshToken: string | null;
  }> {
    const now = Date.now();
    
    // Return cached tokens if valid and not forcing refresh
    if (!forceRefresh && 
        tokenCache.accessToken && 
        tokenCache.refreshToken && 
        (now - tokenCache.lastUpdated) < CACHE_DURATION) {
      return {
        accessToken: tokenCache.accessToken,
        refreshToken: tokenCache.refreshToken
      };
    }

    // Prevent multiple simultaneous updates
    if (isUpdating) {
      // Return cached tokens immediately to prevent loops
      return {
        accessToken: tokenCache.accessToken,
        refreshToken: tokenCache.refreshToken
      };
    }

    isUpdating = true;
    
    try {
      const [accessToken, refreshToken] = await Promise.all([
        AsyncStorage.getItem('accessToken'),
        AsyncStorage.getItem('refreshToken')
      ]);
      
      // Update cache
      tokenCache.accessToken = accessToken;
      tokenCache.refreshToken = refreshToken;
      tokenCache.lastUpdated = now;
      
      return { accessToken, refreshToken };
    } catch (error) {
      logTokenError('[TokenManager.getTokens] Error fetching tokens', { 
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return { accessToken: null, refreshToken: null };
    } finally {
      isUpdating = false;
    }
  }

  /**
   * Update tokens in both AsyncStorage and Redux
   * @param accessToken - New access token
   * @param refreshToken - New refresh token
   */
  public async updateTokens(accessToken: string, refreshToken: string): Promise<void> {
    try {
      logTokenDebug('[TokenManager.updateTokens] Updating tokens in storage and Redux', {
        accessTokenLength: accessToken.length,
        refreshTokenLength: refreshToken.length
      });
      
      // Update AsyncStorage
      await Promise.all([
        AsyncStorage.setItem('accessToken', accessToken),
        AsyncStorage.setItem('refreshToken', refreshToken)
      ]);
      
      // Update cache
      tokenCache.accessToken = accessToken;
      tokenCache.refreshToken = refreshToken;
      tokenCache.lastUpdated = Date.now();
      
      // Update Redux store if available
      if (this.reduxStore) {
        const { setCredentials } = await import('../store/slices/authSlice');
        this.reduxStore.dispatch(setCredentials({
          accessToken,
          refreshToken
        }));
        logTokenDebug('[TokenManager.updateTokens] Redux store updated with new tokens');
      }
      
      logTokenDebug('[TokenManager.updateTokens] Tokens updated successfully');
    } catch (error) {
      logTokenError('[TokenManager.updateTokens] Error updating tokens', {
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  /**
   * Clear tokens from both AsyncStorage and Redux
   */
  public async clearTokens(): Promise<void> {
    try {
      logTokenDebug('[TokenManager.clearTokens] Clearing tokens from storage and Redux');
      
      // Clear AsyncStorage
      await Promise.all([
        AsyncStorage.removeItem('accessToken'),
        AsyncStorage.removeItem('refreshToken')
      ]);
      
      // Clear cache
      tokenCache.accessToken = null;
      tokenCache.refreshToken = null;
      tokenCache.lastUpdated = 0;
      
      // Clear Redux auth state if available (dispatch synchronous logout action to avoid loops)
      if (this.reduxStore) {
        const { logout } = await import('../store/slices/authSlice');
        this.reduxStore.dispatch(logout());
        logTokenDebug('[TokenManager.clearTokens] Redux store auth state cleared');
      }
      
      logTokenDebug('[TokenManager.clearTokens] Tokens cleared successfully');
    } catch (error) {
      logTokenError('[TokenManager.clearTokens] Error clearing tokens', {
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  /**
   * Validate access token
   * @param token - Token to validate
   * @returns Validation result
   */
  public validateAccessToken(token: string | null): {
    isValid: boolean;
    hasValidEmail: boolean;
    isExpired: boolean;
  } {
    if (!token) {
      return { isValid: false, hasValidEmail: false, isExpired: true };
    }
    
    const validationResult = getTokenValidationResult(token);
    return {
      isValid: validationResult.isValid,
      hasValidEmail: validationResult.hasValidEmail,
      isExpired: !validationResult.isValid
    };
  }

  /**
   * Validate refresh token
   * @param token - Token to validate
   * @returns boolean
   */
  public validateRefreshToken(token: string | null): boolean {
    if (!token) return false;
    return isTokenValid(token);
  }

  /**
   * Check if tokens are valid and synchronized
   * @returns Promise<boolean>
   */
  public async areTokensValid(): Promise<boolean> {
    const { accessToken, refreshToken } = await this.getTokens();
    
    if (!accessToken || !refreshToken) {
      return false;
    }
    
    const accessTokenValid = this.validateAccessToken(accessToken).isValid;
    const refreshTokenValid = this.validateRefreshToken(refreshToken);
    
    return accessTokenValid && refreshTokenValid;
  }

  /**
   * Force refresh cache from AsyncStorage
   */
  public async refreshCache(): Promise<void> {
    logTokenDebug('[TokenManager.refreshCache] Force refreshing token cache');
    await this.getTokens(true);
  }

  /**
   * Clear cache only (without clearing AsyncStorage)
   * Useful when you want to force a fresh read from AsyncStorage
   */
  public clearCache(): void {
    logTokenDebug('[TokenManager.clearCache] Clearing token cache');
    tokenCache.accessToken = null;
    tokenCache.refreshToken = null;
    tokenCache.lastUpdated = 0;
  }

  /**
   * Get token status for debugging
   * @returns Promise<object>
   */
  public async getTokenStatus(): Promise<{
    hasAccessToken: boolean;
    hasRefreshToken: boolean;
    accessTokenValid: boolean;
    refreshTokenValid: boolean;
    cacheAge: number;
  }> {
    const { accessToken, refreshToken } = await this.getTokens();
    const now = Date.now();
    
    return {
      hasAccessToken: !!accessToken,
      hasRefreshToken: !!refreshToken,
      accessTokenValid: this.validateAccessToken(accessToken).isValid,
      refreshTokenValid: this.validateRefreshToken(refreshToken),
      cacheAge: now - tokenCache.lastUpdated
    };
  }
}

// Export singleton instance
export const tokenManager = TokenManager.getInstance();
