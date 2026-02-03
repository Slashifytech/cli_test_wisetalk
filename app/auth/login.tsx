import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import OutlinedButton from '../../src/components/ui/buttons/OutlinedButton';
import CustomCheckbox from '../../src/components/ui/checkbox/CustomCheckbox';
import CustomInput from '../../src/components/ui/inputs/CustomInput';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import { COLORS } from '../../src/constants/Colors';
import { NoticeState } from '../../src/interfaces/auth.interface';
import { getAuthService } from '../../src/services';
import logger from '../../src/utils/logger';
import { extractErrorMessage } from '../../src/utils/errorHandler';

export default function LoginScreen() {
  const navigation = useNavigation();
  const authService = getAuthService();
  const [checked, setChecked] = useState(false);
  const [mobile, setMobile] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingType, setLoadingType] = useState<'whatsapp' | 'sms' | null>(null);
  const [notice, setNotice] = useState<NoticeState>({visible: false, message: ''});
  const [mobileError, setMobileError] = useState<string>('');

  const isValidIndianMobile = useMemo(() => {
    const isValid = /^[6-9]\d{9}$/.test(mobile);
    return isValid;
  }, [mobile]);
  
  // Debug button state
  useEffect(() => {
    const buttonDisabled = loading || !isValidIndianMobile || !checked;
    logger.debug('Button state updated', { 
      component: 'Auth.login', 
      action: 'buttonState', 
      mobile: mobile,
      mobileLength: mobile.length,
      isValidIndianMobile: isValidIndianMobile,
      checked: checked,
      loading: loading,
      buttonDisabled: buttonDisabled 
    });
  }, [mobile, isValidIndianMobile, checked, loading]);

  const handleMobileChange = (text: string) => {
    // Allow only digits and cap at 10
    const digitsOnly = text.replace(/\D/g, '').slice(0, 10);
    setMobile(digitsOnly);
    
    // Live validation feedback
    if (digitsOnly.length === 0) {
      setMobileError('');
    } else if (digitsOnly.length < 10) {
      setMobileError('Enter 10-digit mobile number');
    } else if (!/^[6-9]\d{9}$/.test(digitsOnly)) {
      setMobileError('Enter a valid mobile number');
    } else {
      setMobileError('');
    }
    
    // Debug logging for validation state
    logger.debug('Mobile number changed', { 
      component: 'Auth.login', 
      action: 'handleMobileChange', 
      mobile: digitsOnly,
      mobileLength: digitsOnly.length,
      firstDigit: digitsOnly.charAt(0),
      isValid: /^[6-9]\d{9}$/.test(digitsOnly),
      checked: checked 
    });
  };

  const handleSmsOtp = async () => {
    logger.log('SMS OTP button pressed', { 
      component: 'Auth.login', 
      action: 'handleSmsOtp', 
      mobile: mobile,
      mobileLength: mobile.length,
      isValidIndianMobile: isValidIndianMobile,
      checked: checked,
      loading: loading 
    });
    
    if (!mobile) {
      logger.warn('Mobile number is empty', { 
        component: 'Auth.login', 
        action: 'handleSmsOtp' 
      });
      setNotice({visible: true, message: 'Please enter your mobile number', type: 'error', title: 'Error'});
      return;
    }

    if (!isValidIndianMobile) {
      logger.warn('Invalid Indian mobile number format', { 
        component: 'Auth.login', 
        action: 'handleSmsOtp', 
        mobile: mobile,
        mobileLength: mobile.length,
        firstDigit: mobile.charAt(0),
        regexMatch: /^[6-9]\d{9}$/.test(mobile) 
      });
      setNotice({visible: true, message: 'Please enter a valid Indian mobile number (starts with 6-9, 10 digits).', type: 'error', title: 'Invalid Number'});
      return;
    }

    if (!checked) {
      logger.warn('Terms and conditions not accepted', { 
        component: 'Auth.login', 
        action: 'handleSmsOtp', 
        checked: checked 
      });
      setNotice({visible: true, message: 'Please accept the terms and conditions', type: 'error', title: 'Error'});
      return;
    }

    try {
      setLoading(true);
      setLoadingType('sms');
      await AsyncStorage.setItem('contactNumber', mobile);
      await AsyncStorage.setItem('otpMethod', 'sms'); // Store the method choice
      logger.log('Sending SMS OTP request', { 
        component: 'Auth.login', 
        action: 'handleSmsOtp', 
        mobile: mobile,
        method: 'sms' 
      });
      
      const data = await authService.getOtp(mobile, false);

      logger.log('SMS OTP response received', { 
        component: 'Auth.login', 
        action: 'handleSmsOtp', 
        mobile: mobile,
        hasResponse: !!data,
        hasContactNumber: !!data?.getOtpOnContactNumber?.contactNumber,
        responseData: data 
      });
      
      if (data?.getOtpOnContactNumber?.contactNumber) {
        // Verify contact number was stored before navigating
        const storedNumber = await AsyncStorage.getItem('contactNumber');
        logger.log('Navigating to OTP screen', { 
          component: 'Auth.login', 
          action: 'handleSmsOtp', 
          mobile: mobile,
          method: 'sms',
          storedInAsyncStorage: !!storedNumber,
          storedMatches: storedNumber === mobile
        });
        (navigation as any).navigate('Auth', { 
          screen: 'OTP',
          params: { contactNumber: mobile, otpMethod: 'sms' }
        });
      } else {
        logger.error('OTP response missing contact number', { 
          component: 'Auth.login', 
          action: 'handleSmsOtp', 
          mobile: mobile,
          responseData: data 
        });
        setNotice({visible: true, message: 'Failed to receive OTP. Please try again.', type: 'error', title: 'Error'});
      }
    } catch (error) {
      logger.error('Error sending SMS OTP', { 
        component: 'Auth.login', 
        action: 'handleSmsOtp', 
        mobile: mobile,
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined,
        errorName: error instanceof Error ? error.name : 'Unknown',
        fullError: error
      });
      
      // Extract specific error message from Apollo/GraphQL errors
      const errorMessage = extractErrorMessage(error);
      const displayMessage = errorMessage !== 'An unexpected error occurred. Please try again.' 
        ? errorMessage 
        : 'Failed to send OTP. Please check your internet connection and try again.';
      
      setNotice({visible: true, message: displayMessage, type: 'error', title: 'Error'});
    } finally {
      setLoading(false);
      setLoadingType(null);
    }
  };

  const handleWhatsappOtp = async () => {
    logger.log('WhatsApp OTP button pressed', { 
      component: 'Auth.login', 
      action: 'handleWhatsappOtp', 
      mobile: mobile,
      mobileLength: mobile.length,
      isValidIndianMobile: isValidIndianMobile,
      checked: checked,
      loading: loading 
    });
    
    if (!mobile) {
      logger.warn('Mobile number is empty', { 
        component: 'Auth.login', 
        action: 'handleWhatsappOtp' 
      });
      setNotice({visible: true, message: 'Please enter your mobile number', type: 'error', title: 'Error'});
      return;
    }

    if (!isValidIndianMobile) {
      logger.warn('Invalid Indian mobile number format', { 
        component: 'Auth.login', 
        action: 'handleWhatsappOtp', 
        mobile: mobile,
        mobileLength: mobile.length,
        firstDigit: mobile.charAt(0),
        regexMatch: /^[6-9]\d{9}$/.test(mobile) 
      });
      setNotice({visible: true, message: 'Please enter a valid Indian mobile number (starts with 6-9, 10 digits).', type: 'error', title: 'Invalid Number'});
      return;
    }

    if (!checked) {
      logger.warn('Terms and conditions not accepted', { 
        component: 'Auth.login', 
        action: 'handleWhatsappOtp', 
        checked: checked 
      });
      setNotice({visible: true, message: 'Please accept the terms and conditions', type: 'error', title: 'Error'});
      return;
    }

    try {
      setLoading(true);
      setLoadingType('whatsapp');
      await AsyncStorage.setItem('contactNumber', mobile);
      await AsyncStorage.setItem('otpMethod', 'whatsapp'); // Store the method choice
      logger.log('Sending WhatsApp OTP request', { 
        component: 'Auth.login', 
        action: 'handleWhatsappOtp', 
        mobile: mobile,
        method: 'whatsapp' 
      });
      
      const data = await authService.getOtp(mobile, true);

      logger.log('WhatsApp OTP response received', { 
        component: 'Auth.login', 
        action: 'handleWhatsappOtp', 
        mobile: mobile,
        hasResponse: !!data,
        hasContactNumber: !!data?.getOtpOnContactNumber?.contactNumber,
        responseData: data 
      });
      
      if (data?.getOtpOnContactNumber?.contactNumber) {
        // Verify contact number was stored before navigating
        const storedNumber = await AsyncStorage.getItem('contactNumber');
        logger.log('Navigating to OTP screen', { 
          component: 'Auth.login', 
          action: 'handleWhatsappOtp', 
          mobile: mobile,
          method: 'whatsapp',
          storedInAsyncStorage: !!storedNumber,
          storedMatches: storedNumber === mobile
        });
        (navigation as any).navigate('Auth', { 
          screen: 'OTP',
          params: { contactNumber: mobile, otpMethod: 'whatsapp' }
        });
      } else {
        logger.error('OTP response missing contact number', { 
          component: 'Auth.login', 
          action: 'handleWhatsappOtp', 
          mobile: mobile,
          responseData: data 
        });
        setNotice({visible: true, message: 'Failed to receive OTP. Please try again.', type: 'error', title: 'Error'});
      }
    } catch (error) {
      logger.error('Error sending WhatsApp OTP', { 
        component: 'Auth.login', 
        action: 'handleWhatsappOtp', 
        mobile: mobile,
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined,
        errorName: error instanceof Error ? error.name : 'Unknown',
        fullError: error
      });
      
      // Extract specific error message from Apollo/GraphQL errors
      const errorMessage = extractErrorMessage(error);
      const displayMessage = errorMessage !== 'An unexpected error occurred. Please try again.' 
        ? errorMessage 
        : 'Failed to send WhatsApp OTP. Please check your internet connection and try again.';
      
      setNotice({visible: true, message: displayMessage, type: 'error', title: 'Error'});
    } finally {
      setLoading(false);
      setLoadingType(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={styles.container}>
        
        {/* Wisetalk Logo in corner */}
        <View style={styles.logoContainer}>
          <Image
            source={require('../../src/assets/icons/Wisetalk.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        
        {/* New text content */}
        <View style={styles.textContainer}>
          <Text style={styles.guidanceText}>guidance</Text>
          <Text style={styles.bankableText}>thats <Text style={{fontWeight: '600'}}>bankable</Text></Text>
          <Text style={styles.title}>Let's get you Started</Text>
        </View>
        
        <View style={styles.contentCard}>
          <View style={styles.formContainer}>
            <CustomInput
              label="Mobile Number"
              value={mobile}
              onChangeText={handleMobileChange}
              placeholder="Your Phone Number"
              keyboardType="phone-pad"
              error={mobileError}
            />
            <View style={styles.checkboxRow}>
              <CustomCheckbox value={checked} onValueChange={setChecked} />
              <Text style={styles.checkboxText}>
                I agree Wisetalk                 <Text style={styles.link} onPress={() => {/* TODO: Navigate to terms */}}>Terms of use</Text> & its{' '}
                <Text style={styles.link} onPress={() => {/* TODO: Navigate to privacy */}}>
                  Privacy Policy
                </Text>
                .
              </Text>
            </View>
            <View style={styles.buttonContainer}>
              <FilledButton
                title="Send OTP Via WhatsApp"
                onPress={handleWhatsappOtp}
                disabled={loading || !isValidIndianMobile || !checked}
                loading={loadingType === 'whatsapp'}
                loadingText="Sending OTP..."
              />
              <OutlinedButton
                title="Send OTP Via SMS"
                onPress={handleSmsOtp}
                disabled={loading || !isValidIndianMobile || !checked}
                loading={loadingType === 'sms'}
                loadingText="Sending OTP..."
              />
              {/* Debug info - remove in production */}
              {/* {__DEV__ && (
                <View style={{ marginTop: 10, padding: 10, backgroundColor: '#1a1a1a', borderRadius: 8 }}>
                  <Text style={{ color: '#fff', fontSize: 12 }}>
                    Debug: Mobile={mobile} ({mobile.length} digits), Valid={isValidIndianMobile ? 'Yes' : 'No'}, Checked={checked ? 'Yes' : 'No'}, Disabled={loading || !isValidIndianMobile || !checked ? 'Yes' : 'No'}
                  </Text>
                </View>
              )} */}
            </View>
          </View>
        </View>
      </View>
      <NoticeModal
        visible={notice.visible}
        onClose={() => setNotice({...notice, visible: false})}
        title={notice.title}
        message={notice.message}
        type={notice.type}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    justifyContent: 'space-between',
  },
  imageContainer: {
    flex: 0.46,
    marginTop: 12,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingLeft: 6,
  },
  backgroundImage: {
    width: '100%',
    height: '100%',
  },
  logoContainer: {
    position: 'absolute',
    top: '30%',
    right: -5,
    zIndex: -10,
  },
  logo: {
    width: 220,
    height: 220,
  },
  textContainer: {
    marginTop: 40,
    paddingLeft: 34,
    paddingRight: 20,
    marginBottom: 20,
    zIndex: 10,
  },
  guidanceText: {
    color: COLORS.titleWhite,
    fontSize: 38,
    fontWeight: '400',
  },
  bankableText: {
    color: COLORS.titleWhite,
    fontSize: 38,
    fontWeight: '400',
    marginBottom: 8,
  },
  title: {
    color: COLORS.titleWhite,
    fontSize: 48,
    lineHeight: 66,
    fontWeight: '600',
    textAlign: 'left',
  },
  contentCard: {
    backgroundColor: COLORS.cardBackground,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    marginTop: 'auto',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 46,
    marginTop: 12,
  },
  checkboxText: {
    color: COLORS.textWhite,
    marginLeft: 8,
    flex: 1,
    flexWrap: 'wrap',
  },
  link: {
    fontWeight: 'bold',
    color: "#2759EF",
  },
  buttonContainer: {
    marginBottom: 20,
    gap: 20,
  },
  formContainer: {
    paddingHorizontal: 8,
  },
});
