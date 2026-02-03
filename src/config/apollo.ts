import { ApolloClient, DefaultOptions, InMemoryCache, createHttpLink, from } from '@apollo/client';
import { onError } from '@apollo/client/link/error';
import { fromPromise } from '@apollo/client/link/utils';
import { graphqlEndpoint, apiBaseUrl } from './environment';
import { ROTATE_TOKEN } from '../graphql/queries';
import { tokenManager } from '../services/tokenManager.service';
import { checkAuthTokens, getOTPVerificationFlag, setTokenRotationFlag } from '../utils/auth';
import { getTokenValidationResult } from '../utils/jwt';
import { logTokenError, logTokenDebug } from '../utils/logger';
import logger from '../utils/logger';

let store: any = null;
let isRotatingToken = false; // Flag to prevent multiple simultaneous rotations
let lastRotationAttempt = 0; // Track last rotation attempt time
let rotationPromise: Promise<void> | null = null; // Store the rotation promise

// Direct token rotation function to avoid circular dependency
const rotateTokenDirectly = async (refreshToken: string) => {
  try {
    // Get API URL from environment config
    const API_URL = graphqlEndpoint;
    if (!API_URL) {
      throw new Error('API URL not configured');
    }

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Refresh-Token': refreshToken,
      },
      body: JSON.stringify({
        query: ROTATE_TOKEN.loc?.source?.body || `
          mutation RotateToken {
            rotateToken {
              accessToken
              refreshToken
            }
          }
        `,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    return result.data;
  } catch (error) {
    logTokenError('Direct token rotation failed', {
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    throw error;
  }
};

// Global request queue to hold requests during token rotation
let requestQueue: Array<{
  resolve: (value: any) => void;
  reject: (error: any) => void;
  operation: any;
  forward: any;
}> = [];

// Flag to indicate if we should queue requests
let shouldQueueRequests = false;

export const setStore = (storeInstance: any) => {
  store = storeInstance;
};

// Function to clear request queue (useful for logout scenarios)
export const clearRequestQueue = () => {
  logger.log('Clearing queued requests', {
    component: 'config.apollo',
    action: 'clearRequestQueue',
    queueLength: requestQueue.length
  });
  requestQueue.forEach(queuedRequest => {
    queuedRequest.reject(new Error('Request cancelled due to logout'));
  });
  requestQueue = [];
  shouldQueueRequests = false;
  isRotatingToken = false;
  setTokenRotationFlag(false); // Clear the global flag
  logger.log('Request queue cleared', {
    component: 'config.apollo',
    action: 'clearRequestQueue'
  });
};

// Enhanced token rotation handler
const handleTokenRotation = async (): Promise<void> => {
  const now = Date.now();
  const timeSinceLastAttempt = now - lastRotationAttempt;
  const minInterval = 5000; // 5 seconds minimum between attempts (increased from 2s)
  
  // Prevent multiple simultaneous rotations
  if (isRotatingToken) {
    logTokenDebug('Token rotation already in progress, waiting', {
      component: 'config.apollo',
      action: 'handleTokenRotation'
    });
    // Return the existing promise if rotation is already in progress
    if (rotationPromise) {
      return rotationPromise;
    }
    return Promise.resolve();
  }
  
  // Prevent too frequent attempts
  if (timeSinceLastAttempt < minInterval) {
    logTokenDebug('Token rotation attempted too recently, skipping', {
      component: 'config.apollo',
      action: 'handleTokenRotation',
      timeSinceLastAttempt
    });
    return Promise.resolve();
  }
  
  lastRotationAttempt = now;
  isRotatingToken = true;
  setTokenRotationFlag(true); // Set the global flag
  shouldQueueRequests = true; // Start queuing requests
  logger.log('Attempting token rotation', {
    component: 'config.apollo',
    action: 'handleTokenRotation'
  });
  
  // Create and store the rotation promise
  rotationPromise = (async () => {
    try {
      // Add timeout to prevent infinite loops
      const rotationTimeout = setTimeout(() => {
        logger.warn('Token rotation timeout, logging out', {
          component: 'config.apollo',
          action: 'handleTokenRotation'
        });
        handleLogout();
      }, 10000); // 10 second timeout

      // Check current token status
      const tokenStatus = await checkAuthTokens();
      
      logTokenDebug('Token status before rotation', {
        component: 'config.apollo',
        action: 'handleTokenRotation',
        hasAccessToken: !!tokenStatus.accessToken,
        hasRefreshToken: !!tokenStatus.refreshToken,
        accessTokenValid: tokenStatus.accessTokenValid,
        refreshTokenValid: tokenStatus.refreshTokenValid
      });
      
      if (!tokenStatus.refreshToken) {
        logger.log('No refresh token found, logging out', {
          component: 'config.apollo',
          action: 'handleTokenRotation'
        });
        clearTimeout(rotationTimeout);
        await handleLogout();
        return;
      }
      
      // Check if refresh token is still valid
      if (!tokenStatus.refreshTokenValid) {
        logger.log('Refresh token expired, logging out', {
          component: 'config.apollo',
          action: 'handleTokenRotation'
        });
        clearTimeout(rotationTimeout);
        await handleLogout();
        return;
      }
      
      logTokenDebug('Refresh token is valid, attempting rotation', {
        component: 'config.apollo',
        action: 'handleTokenRotation'
      });
      
      // Attempt token rotation using a separate client to avoid circular dependency
      const tokenData = await rotateTokenDirectly(tokenStatus.refreshToken);
      
      clearTimeout(rotationTimeout);
      
      logger.log('Token rotation response', {
        component: 'config.apollo',
        action: 'handleTokenRotation',
        success: !!tokenData
      });
      
      if (tokenData?.rotateToken) {
        // Validate the new access token
        const validationResult = getTokenValidationResult(tokenData.rotateToken.accessToken);
        
        if (!validationResult.isValid) {
          logger.log('New access token is invalid, logging out', {
            component: 'config.apollo',
            action: 'handleTokenRotation'
          });
          await handleLogout();
          return;
        } else if (!validationResult.hasValidEmail) {
          logger.warn('New access token valid but missing email, user needs to complete signup', {
            component: 'config.apollo',
            action: 'handleTokenRotation'
          });
          // Store the token but user will be redirected to signup by useAuth hook
        }
        
        logTokenDebug('Token rotation successful', {
          component: 'config.apollo',
          action: 'handleTokenRotation'
        });
        
        // Update tokens using token manager (handles both AsyncStorage and Redux)
        await tokenManager.updateTokens(
          tokenData.rotateToken.accessToken,
          tokenData.rotateToken.refreshToken
        );
        
        logTokenDebug('Token rotation completed successfully', {
          component: 'config.apollo',
          action: 'handleTokenRotation'
        });
        
        // Process queued requests
        logger.log('Processing queued requests', {
          component: 'config.apollo',
          action: 'handleTokenRotation',
          queueLength: requestQueue.length
        });
        const queuedRequests = [...requestQueue];
        requestQueue = []; // Clear the queue
        
        // Retry all queued requests
        for (const queuedRequest of queuedRequests) {
          try {
            const result = await queuedRequest.forward(queuedRequest.operation);
            queuedRequest.resolve(result);
          } catch (error) {
            queuedRequest.reject(error);
          }
        }
        
        logger.log('All queued requests processed', {
          component: 'config.apollo',
          action: 'handleTokenRotation',
          processedCount: queuedRequests.length
        });
      } else {
        logger.log('Token rotation failed - no token data received, logging out', {
          component: 'config.apollo',
          action: 'handleTokenRotation'
        });
        await handleLogout();
      }
    } catch (error) {
      logTokenError('Error during token rotation', {
        component: 'config.apollo',
        action: 'handleTokenRotation',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      
      // Clear the request queue on error
      logger.log('Clearing queued requests due to rotation error', {
        component: 'config.apollo',
        action: 'handleTokenRotation',
        queueLength: requestQueue.length
      });
      requestQueue.forEach(queuedRequest => {
        queuedRequest.reject(new Error('Token rotation failed'));
      });
      requestQueue = [];
      
      await handleLogout();
    } finally {
      isRotatingToken = false; // Reset flag
      setTokenRotationFlag(false); // Clear the global flag
      shouldQueueRequests = false; // Stop queuing requests
      rotationPromise = null; // Clear the promise
    }
  })();
  
  return rotationPromise;
};

// Enhanced logout handler
const handleLogout = async () => {
  logger.log('Logging out user due to token rotation failure', {
    component: 'config.apollo',
    action: 'handleLogout'
  });
  
  try {
    // Clear request queue first
    clearRequestQueue();
    
    // Use comprehensive logout function
    const { performCompleteLogout } = await import('../utils/auth');
    await performCompleteLogout();
    
    // Don't manually navigate - let the (tabs)/_layout.tsx handle automatic redirect
    // This prevents double navigation that causes login screen to render twice
    logger.log('Logout completed, automatic redirect will happen via _layout.tsx', {
      component: 'config.apollo',
      action: 'handleLogout'
    });
  } catch (error) {
    logger.error('Error during logout', {
      component: 'config.apollo',
      action: 'handleLogout',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
  }
};

// Get API URL from environment config
const API_URL = graphqlEndpoint;
const SOCKET_SERVER_URL = "http://192.168.1.2:4000/"

// Log the API URL being used
console.log('🔗 GraphQL API Endpoint:', API_URL);
console.log('🔗 API Base URL:', apiBaseUrl);
console.log('🔗 Socket Server URL:', SOCKET_SERVER_URL);
logger.log('Apollo Client Configuration', {
  component: 'config.apollo',
  action: 'initialize',
  graphqlEndpoint: API_URL,
  apiBaseUrl: apiBaseUrl,
  socketServerUrl: SOCKET_SERVER_URL
});

const defaultOptions: DefaultOptions = {
  watchQuery: {
    fetchPolicy: 'no-cache',
    errorPolicy: 'ignore',
  },
  query: {
    fetchPolicy: 'no-cache',
    errorPolicy: 'all',
  },
  mutate: {
    fetchPolicy: 'no-cache',
    errorPolicy: 'all',
  },
};

const createHttpLinks = (URI: string) => {
  // Log the URI being used for HTTP link
  console.log('🌐 Creating HTTP Link with URI:', URI);
  console.log('🌐 Full GraphQL Endpoint:', URI);
  logger.log('Creating Apollo HTTP Link', {
    component: 'config.apollo',
    action: 'createHttpLinks',
    uri: URI
  });
  
  const httpLink = createHttpLink({
    uri : URI
  });

  const errorLink = onError(({ graphQLErrors, networkError, operation, forward }) => {
    logger.debug('Apollo error handler triggered', {
      component: 'config.apollo',
      action: 'errorLink',
      operation: operation.operationName,
      graphQLErrorsCount: graphQLErrors?.length || 0,
      hasNetworkError: !!networkError,
      otpVerificationFlag: getOTPVerificationFlag(),
      shouldQueueRequests
    });
    
    // Skip token rotation if we're in the middle of OTP verification
    if (getOTPVerificationFlag()) {
      logger.debug('Skipping token rotation during OTP verification', {
        component: 'config.apollo',
        action: 'errorLink',
        operation: operation.operationName
      });
      return;
    }
    
    // If we're already rotating tokens, queue this request
    if (shouldQueueRequests || isRotatingToken) {
      logger.debug('Token rotation in progress, queuing request', {
        component: 'config.apollo',
        action: 'errorLink',
        operation: operation.operationName
      });
      return fromPromise(new Promise((resolve, reject) => {
        requestQueue.push({
          resolve,
          reject,
          operation,
          forward
        });
      }));
    }
    
    if (graphQLErrors) {
      graphQLErrors.forEach(({ message, extensions }) => {
        logger.error('GraphQL error', {
          component: 'config.apollo',
          action: 'errorLink',
          operation: operation.operationName,
          message,
          extensions
        });
        
        // Check for invalid token error
        if (message.includes('Invalid token') || 
            message.includes('invalid token') || 
            message.includes('Token expired') ||
            message.includes('token expired') ||
            (extensions?.code === 'UNAUTHENTICATED') ||
            (extensions?.code === 'FORBIDDEN') ||
            (extensions?.code === 'INTERNAL_SERVER_ERROR' && message.includes('Invalid token'))) {
          
          logger.debug('Token error detected, checking OTP flag', {
            component: 'config.apollo',
            action: 'errorLink',
            operation: operation.operationName
          });
          
          // Double-check OTP flag before proceeding with token rotation
          if (getOTPVerificationFlag()) {
            logger.debug('Token error during OTP verification - skipping token rotation', {
              component: 'config.apollo',
              action: 'errorLink',
              operation: operation.operationName
            });
            return;
          }
          
          // Queue this request and start token rotation
          logger.debug('Queuing request and starting token rotation', {
            component: 'config.apollo',
            action: 'errorLink',
            operation: operation.operationName
          });
          return fromPromise(new Promise((resolve, reject) => {
            requestQueue.push({
              resolve,
              reject,
              operation,
              forward
            });
            
            // Start token rotation
            handleTokenRotation().catch(error => {
              logTokenError('Error in token rotation', {
                component: 'config.apollo',
                action: 'errorLink',
                operation: operation.operationName,
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
              });
              // Reject all queued requests if rotation fails
              requestQueue.forEach(queuedRequest => {
                queuedRequest.reject(error);
              });
              requestQueue = [];
            });
          }));
        }
      });
    }

    if (networkError) {
      // Log the API URL being used when network error occurs
      console.error('❌ Network Error Details:');
      console.error('  - Operation:', operation.operationName);
      console.error('  - API Endpoint:', API_URL);
      console.error('  - Error:', networkError instanceof Error ? networkError.message : String(networkError));
      console.error('  - Full Error:', networkError);
      
      logger.error('Network error', {
        component: 'config.apollo',
        action: 'errorLink',
        operation: operation.operationName,
        apiEndpoint: API_URL,
        networkError: networkError instanceof Error ? networkError.message : String(networkError),
        statusCode: 'statusCode' in networkError ? networkError.statusCode : undefined,
        fullError: networkError
      });
      
      // Check for 401/403 status codes
      if ('statusCode' in networkError && 
          (networkError.statusCode === 401 || networkError.statusCode === 403)) {
        
        logger.debug('Network token error detected, checking OTP flag', {
          component: 'config.apollo',
          action: 'errorLink',
          operation: operation.operationName,
          statusCode: networkError.statusCode
        });
        
        // Double-check OTP flag before proceeding with token rotation
        if (getOTPVerificationFlag()) {
          logger.debug('Network token error during OTP verification - skipping token rotation', {
            component: 'config.apollo',
            action: 'errorLink',
            operation: operation.operationName
          });
          return;
        }
        
        // Queue this request and start token rotation
        logger.debug('Queuing request and starting token rotation', {
          component: 'config.apollo',
          action: 'errorLink',
          operation: operation.operationName
        });
        return fromPromise(new Promise((resolve, reject) => {
          requestQueue.push({
            resolve,
            reject,
            operation,
            forward
          });
          
          // Start token rotation
          handleTokenRotation().catch(error => {
            logTokenError('Error in token rotation', {
              component: 'config.apollo',
              action: 'errorLink',
              operation: operation.operationName,
              error: error instanceof Error ? error.message : String(error),
              errorStack: error instanceof Error ? error.stack : undefined
            });
            // Reject all queued requests if rotation fails
            requestQueue.forEach(queuedRequest => {
              queuedRequest.reject(error);
            });
            requestQueue = [];
          });
        }));
      }
    }
  });

  return from([errorLink, httpLink]);
}

// Log before creating Apollo Client
console.log('🚀 ========================================');
console.log('🚀 Initializing Apollo Client');
console.log('🚀 API_URL:', API_URL);
console.log('🚀 GraphQL Endpoint:', graphqlEndpoint);
console.log('🚀 API Base URL:', apiBaseUrl);
console.log('🚀 ========================================');

const client = new ApolloClient({
  link: createHttpLinks(API_URL),
  cache: new InMemoryCache(),
  defaultOptions,
});

console.log('✅ Apollo Client initialized successfully');
console.log('✅ Using GraphQL endpoint:', API_URL);

export default client; 