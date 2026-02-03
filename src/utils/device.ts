import AsyncStorage from '@react-native-async-storage/async-storage';
import DeviceInfo from 'react-native-device-info';
import logger from './logger';

export const getDeviceId = async (): Promise<string> => {
  try {
    // Try to get existing device ID from storage
    let deviceId = await AsyncStorage.getItem('deviceId');
    
      if (!deviceId) {
      // Generate a new device ID if none exists
      const uniqueId = await DeviceInfo.getUniqueId();
      deviceId = uniqueId || `device-${Date.now()}`;
      
      // Store the device ID
      await AsyncStorage.setItem('deviceId', deviceId);
    }
    
    return deviceId;
  } catch (error) {
    logger.error('Error getting device ID', {
      component: 'utils.device',
      action: 'getDeviceId',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    // Fallback to a timestamp-based ID
    return `device-${Date.now()}`;
  }
};

export const getDeviceInfo = async () => {
  return {
    brand: DeviceInfo.getBrand(),
    manufacturer: DeviceInfo.getManufacturer(),
    modelName: DeviceInfo.getModel(),
    modelId: DeviceInfo.getModelId(),
    designName: DeviceInfo.getDeviceName(),
    productName: DeviceInfo.getProduct(),
    deviceYearClass: DeviceInfo.getDeviceYearClass(),
    totalMemory: DeviceInfo.getTotalMemory(),
    supportedCpuArchitectures: DeviceInfo.getSupportedAbis(),
    osName: DeviceInfo.getSystemName(),
    osVersion: DeviceInfo.getSystemVersion(),
    osBuildId: DeviceInfo.getBuildId(),
    osInternalBuildId: DeviceInfo.getBuildNumber(),
    deviceName: DeviceInfo.getDeviceName(),
    deviceType: DeviceInfo.getDeviceType(),
  };
}; 