// Test file to verify logger works without RNFS
import { logger } from './logger';
import loggerUtil from './logger';

// Test basic logging functionality
export const testLogger = () => {
  loggerUtil.log('Testing logger functionality', {
    component: 'utils.logger-test',
    action: 'testLogger'
  });
  
  // Test all log levels
  logger.debug('Test debug message', 'TEST', { test: true });
  logger.info('Test info message', 'TEST', { test: true });
  logger.warn('Test warning message', 'TEST', { test: true });
  logger.error('Test error message', 'TEST', { test: true });
  logger.critical('Test critical message', 'TEST', { test: true });
  
  // Test specific categories
  logger.tokenDebug('Test token debug', { test: true });
  logger.tokenError('Test token error', { test: true });
  logger.navigationDebug('Test navigation debug', { test: true });
  logger.navigationError('Test navigation error', { test: true });
  logger.apiDebug('Test API debug', { test: true });
  logger.apiError('Test API error', { test: true });
  
  loggerUtil.log('Logger test completed', {
    component: 'utils.logger-test',
    action: 'testLogger'
  });
};

// Test file operations (will work if RNFS is available)
export const testFileOperations = async () => {
  loggerUtil.log('Testing file operations', {
    component: 'utils.logger-test',
    action: 'testFileOperations'
  });
  
  try {
    const filePath = await logger.getLogFilePath();
    const fileSize = await logger.getLogFileSize();
    const exportContent = await logger.exportLogs();
    
    loggerUtil.debug('File operations details', {
      component: 'utils.logger-test',
      action: 'testFileOperations',
      filePath,
      fileSize,
      exportContentLength: exportContent?.length || 0
    });
    
    loggerUtil.log('File operations test completed', {
      component: 'utils.logger-test',
      action: 'testFileOperations'
    });
  } catch (error) {
    loggerUtil.warn('File operations test failed (expected if RNFS not available)', {
      component: 'utils.logger-test',
      action: 'testFileOperations',
      error: error instanceof Error ? error.message : String(error)
    });
  }
};
