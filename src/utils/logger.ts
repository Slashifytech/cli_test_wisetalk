const APPLICATION_NAME = 'Wisetalk';

// Global enable/disable
let logsEnabled = true;
export const setLogsEnabled = (enabled: boolean) => { logsEnabled = enabled; };
export const getLogsEnabled = () => logsEnabled;

// Format timestamp
const time = () => new Date().toISOString().replace(/[:.]/g, '-');

// Serialize meta objects safely
const serialize = (obj: any) => {
  if (obj == null || obj === '') return '';
  try {
    if (typeof obj === 'object') return JSON.stringify(obj);
    return String(obj);
  } catch {
    return String(obj);
  }
};

// Core logger
function logger(level: string, message: string, ...meta: any[]) {
  if (!logsEnabled) return;

  const logLine =
    `${time()} | [${level}] | ${APPLICATION_NAME} | ${message}` +
    (meta.length ? ' ' + meta.map(serialize).join(' ') : '');

  if (level === 'ERROR' || level === 'CRITICAL') {
    console.error(logLine);
  } else if (level === 'WARN') {
    console.warn(logLine);
  } else {
    console.log(logLine);
  }
}

// Helper functions for named exports
const logTokenDebug = (msg: string, ...meta: any[]): void => {
  logger('TOKEN_DEBUG', msg, ...meta);
};
const logTokenError = (msg: string, ...meta: any[]): void => {
  logger('TOKEN_ERROR', msg, ...meta);
};
const logNavigationDebug = (msg: string, ...meta: any[]): void => {
  logger('NAVIGATION_DEBUG', msg, ...meta);
};
const logNavigationError = (msg: string, ...meta: any[]): void => {
  logger('NAVIGATION_ERROR', msg, ...meta);
};
const logApiDebug = (msg: string, ...meta: any[]): void => {
  logger('API_DEBUG', msg, ...meta);
};
const logApiError = (msg: string, ...meta: any[]): void => {
  logger('API_ERROR', msg, ...meta);
};

// Public API - default export
const wisetalkLogger = {
  log: (msg: string, ...meta: any[]): void => {
    logger('INFO', msg, ...meta);
  },
  debug: (msg: string, ...meta: any[]): void => {
    logger('DEBUG', msg, ...meta);
  },
  warn: (msg: string, ...meta: any[]): void => {
    logger('WARN', msg, ...meta);
  },
  error: (msg: string, ...meta: any[]): void => {
    logger('ERROR', msg, ...meta);
  },
  critical: (msg: string, ...meta: any[]): void => {
    logger('CRITICAL', msg, ...meta);
  },

  tokenDebug: (msg: string, ...meta: any[]): void => {
    logger('TOKEN_DEBUG', msg, ...meta);
  },
  tokenError: (msg: string, ...meta: any[]): void => {
    logger('TOKEN_ERROR', msg, ...meta);
  },
  logTokenDebug: (msg: string, ...meta: any[]): void => {
    logger('TOKEN_DEBUG', msg, ...meta);
  },

  navigationDebug: (msg: string, ...meta: any[]): void => {
    logger('NAVIGATION_DEBUG', msg, ...meta);
  },
  navigationError: (msg: string, ...meta: any[]): void => {
    logger('NAVIGATION_ERROR', msg, ...meta);
  },

  apiDebug: (msg: string, ...meta: any[]): void => {
    logger('API_DEBUG', msg, ...meta);
  },
  apiError: (msg: string, ...meta: any[]): void => {
    logger('API_ERROR', msg, ...meta);
  },
};

// Export named functions for convenience
export { logApiDebug, logApiError, logNavigationDebug, logNavigationError, logTokenDebug, logTokenError };

// Export default
export default wisetalkLogger;
