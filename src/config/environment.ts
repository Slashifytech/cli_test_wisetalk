// Environment configuration for WiseTalk app
// This file handles environment variables and app configuration
// Note: Cannot import logger here due to circular dependency (logger imports this file)

export interface AppConfig {
  troubleshoot: boolean;
  debugMode: boolean;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  apiBaseUrl: string;
  graphqlEndpoint: string;
  appVersion: string;
  buildNumber: string;
}

// Get environment variables with fallbacks
const getEnvVar = (key: string, defaultValue: string = ''): string => {
  // In React Native, we'll use a different approach for environment variables
  // For now, we'll use process.env or a config object
  return process.env[key] || defaultValue;
};

// Parse boolean from string
const parseBoolean = (value: string | undefined, defaultValue: boolean = false): boolean => {
  if (!value) return defaultValue;
  return value.toLowerCase() === 'true';
};

// Parse log level
const parseLogLevel = (value: string | undefined): 'debug' | 'info' | 'warn' | 'error' => {
  const validLevels = ['debug', 'info', 'warn', 'error'];
  const level = value?.toLowerCase() || 'debug';
  return validLevels.includes(level) ? level as any : 'debug';
};

// App configuration
export const appConfig: AppConfig = {
  // Troubleshoot mode - enables file logging for QA testing
  troubleshoot: parseBoolean(getEnvVar('TROUBLESHOOT'), false),
  
  // Debug mode - enables console logging in development
  debugMode: parseBoolean(getEnvVar('DEBUG_MODE'), __DEV__),
  
  // Log level for filtering logs
  logLevel: parseLogLevel(getEnvVar('LOG_LEVEL')),
  
  // API configuration
  apiBaseUrl: getEnvVar('API_BASE_URL', 'https://qa-api.wisetalk.io/core-be'),
  graphqlEndpoint: getEnvVar('GRAPHQL_ENDPOINT', 'https://qa-api.wisetalk.io/core-be/graphql'),
  
  // App version info
  appVersion: getEnvVar('APP_VERSION', '1.0.0'),
  buildNumber: getEnvVar('BUILD_NUMBER', '1'),
};

// Export individual config values for convenience
export const {
  troubleshoot,
  debugMode,
  logLevel,
  apiBaseUrl,
  graphqlEndpoint,
  appVersion,
  buildNumber,
} = appConfig;

// Helper functions
export const isTroubleshootMode = (): boolean => troubleshoot;
export const isDebugMode = (): boolean => debugMode;
export const shouldLogToFile = (): boolean => troubleshoot;
export const shouldLogToConsole = (): boolean => debugMode;

// Log configuration info (using console directly to avoid circular dependency)
// Always log API URLs for debugging
console.log('📡 API Configuration:');
console.log('  - API Base URL:', apiBaseUrl);
console.log('  - GraphQL Endpoint:', graphqlEndpoint);
console.log('  - Debug Mode:', debugMode);
console.log('  - Troubleshoot Mode:', troubleshoot);

if (debugMode && __DEV__) {
  // eslint-disable-next-line no-console
  console.log('App Configuration', {
    component: 'config.environment',
    action: 'appConfig',
    troubleshoot,
    debugMode,
    logLevel,
    apiBaseUrl,
    graphqlEndpoint,
    appVersion,
    buildNumber,
  });
}
