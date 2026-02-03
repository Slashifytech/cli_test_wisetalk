import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { tokenInitializer } from '../services/tokenInitializer.service';
import { tokenManager } from '../services/tokenManager.service';
import { RootState } from '../store/store';
import { logTokenError, logTokenDebug } from '../utils/logger';

/**
 * Custom hook for token management
 * Provides easy access to tokens with automatic caching and synchronization
 */
export const useToken = () => {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Watch Redux auth state for token changes (when setCredentials is called)
  const reduxAccessToken = useSelector((state: RootState) => state.auth.accessToken);
  const reduxRefreshToken = useSelector((state: RootState) => state.auth.refreshToken);

  /**
   * Fetch tokens from storage
   * @param forceRefresh - Force refresh from AsyncStorage
   */
  const fetchTokens = useCallback(async (forceRefresh: boolean = false) => {
    // Prevent multiple simultaneous fetches
    if (isLoading) {
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      const tokens = await tokenManager.getTokens(forceRefresh);
      setAccessToken(tokens.accessToken);
      setRefreshToken(tokens.refreshToken);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch tokens';
      setError(errorMessage);
      logTokenError('[useToken.fetchTokens] Error fetching tokens', {
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]);

  /**
   * Fetch only access token
   * @param forceRefresh - Force refresh from AsyncStorage
   */
  const fetchAccessToken = useCallback(async (forceRefresh: boolean = false) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const token = await tokenManager.getAccessToken(forceRefresh);
      setAccessToken(token);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch access token';
      setError(errorMessage);
      logTokenError('[useToken.fetchAccessToken] Error fetching access token', {
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Update tokens
   * @param newAccessToken - New access token
   * @param newRefreshToken - New refresh token
   */
  const updateTokens = useCallback(async (newAccessToken: string, newRefreshToken: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      await tokenManager.updateTokens(newAccessToken, newRefreshToken);
      setAccessToken(newAccessToken);
      setRefreshToken(newRefreshToken);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update tokens';
      setError(errorMessage);
      logTokenError('[useToken.updateTokens] Error updating tokens', {
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Clear tokens
   */
  const clearTokens = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      await tokenManager.clearTokens();
      setAccessToken(null);
      setRefreshToken(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to clear tokens';
      setError(errorMessage);
      logTokenError('[useToken.clearTokens] Error clearing tokens', {
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Validate access token
   */
  const validateAccessToken = useCallback((token?: string) => {
    const tokenToValidate = token || accessToken;
    return tokenManager.validateAccessToken(tokenToValidate);
  }, [accessToken]);

  /**
   * Validate refresh token
   */
  const validateRefreshToken = useCallback((token?: string) => {
    const tokenToValidate = token || refreshToken;
    return tokenManager.validateRefreshToken(tokenToValidate);
  }, [refreshToken]);

  /**
   * Check if tokens are valid
   */
  const areTokensValid = useCallback(async () => {
    return await tokenManager.areTokensValid();
  }, []);

  /**
   * Get token status for debugging
   */
  const getTokenStatus = useCallback(async () => {
    return await tokenManager.getTokenStatus();
  }, []);

  /**
   * Force refresh cache
   */
  const refreshCache = useCallback(async () => {
    await tokenManager.refreshCache();
    await fetchTokens(true);
  }, [fetchTokens]);

  // Auto-fetch tokens on mount only
  useEffect(() => {
    logTokenDebug('[useToken] Auto-fetching tokens on mount');
    const initializeTokens = async () => {
      try {
        // First try to initialize tokens properly
        const initialized = await tokenInitializer.initializeTokens();
        if (initialized) {
          logTokenDebug('[useToken] Tokens initialized successfully');
          await fetchTokens();
        } else {
          logTokenDebug('[useToken] Token initialization failed, fetching anyway');
          await fetchTokens();
        }
      } catch (error) {
        logTokenError('[useToken] Error during token initialization', {
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
        await fetchTokens();
      }
    };
    
    initializeTokens();
  }, []); // Empty dependency array to prevent loops
  
  // CRITICAL: Sync with Redux auth state when tokens change (e.g., after login)
  useEffect(() => {
    if (reduxAccessToken && reduxAccessToken !== accessToken) {
      logTokenDebug('[useToken] Redux token changed, refreshing from TokenManager', {
        reduxTokenLength: reduxAccessToken.length,
        currentTokenLength: accessToken?.length || 0
      });
      // Force refresh from TokenManager to get the latest token
      fetchTokens(true);
    } else if (!reduxAccessToken && accessToken) {
      logTokenDebug('[useToken] Redux token cleared, clearing local state');
      setAccessToken(null);
      setRefreshToken(null);
    }
  }, [reduxAccessToken, reduxRefreshToken]); // Watch Redux state changes

  return {
    // Token values
    accessToken,
    refreshToken,
    
    // Loading and error states
    isLoading,
    error,
    
    // Actions
    fetchTokens,
    fetchAccessToken,
    updateTokens,
    clearTokens,
    refreshCache,
    
    // Validation
    validateAccessToken,
    validateRefreshToken,
    areTokensValid,
    getTokenStatus,
    
    // Computed values
    hasAccessToken: !!accessToken,
    hasRefreshToken: !!refreshToken,
    hasTokens: !!accessToken && !!refreshToken,
    isAccessTokenValid: validateAccessToken().isValid,
    isRefreshTokenValid: validateRefreshToken(),
    areBothTokensValid: validateAccessToken().isValid && validateRefreshToken()
  };
};
