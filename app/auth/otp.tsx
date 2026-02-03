import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useState } from 'react';
import { Image, Keyboard, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { NotificationPermissionModal } from '../../src/components/NotificationPermissionModal';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import OTPInput from '../../src/components/ui/inputs/OTPInput';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import { COLORS } from '../../src/constants/Colors';
import { useNotifications } from '../../src/hooks/useNotifications';
import { NoticeState } from '../../src/interfaces/auth.interface';
import { appVersionService, getAuthService, getProfileService } from '../../src/services';
import { setCompletingLogin, setCredentials } from '../../src/store/slices/authSlice';
import { setUserData } from '../../src/store/slices/userSlice';
import logger from '../../src/utils/logger';

export default function OTPScreen({ route }: any) {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const authService = getAuthService();
  const { initializeNotifications, checkCurrentPermissions } = useNotifications();

  // Get contact number from route params as fallback
  const routeContactNumber = route?.params?.contactNumber;
  const routeOtpMethod = route?.params?.otpMethod;

  const [otp, setOtp] = useState(['', '', '', '', '']); // Changed to 5 digits
  const [contactNumber, setContactNumber] = useState(routeContactNumber || '');
  const [otpMethod, setOtpMethod] = useState<'sms' | 'whatsapp'>(routeOtpMethod || 'sms');
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [notice, setNotice] = useState<NoticeState>({ visible: false, message: '' });
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [pendingAuthData, setPendingAuthData] = useState<any>(null);
  const [hasNavigated, setHasNavigated] = useState(false);
  const [isVerificationComplete, setIsVerificationComplete] = useState(false); // Prevent double submission


  // Set Redux flag when starting OTP flow to block tabs from rendering
  useEffect(() => {
    dispatch(setCompletingLogin(true));
    logger.debug('Set isCompletingLogin Redux flag to block tabs rendering', {
      component: 'Auth.otp',
      action: 'useEffect'
    });
    
    // DO NOT clear the flag on unmount - it will be cleared after notifications complete
  }, [dispatch]);

  useEffect(() => {
    // Retrieve contact number and OTP method from storage
    const loadStoredData = async () => {
      try {
        const num = await AsyncStorage.getItem('contactNumber');
        const method = await AsyncStorage.getItem('otpMethod');

        logger.debug('Loading stored data for OTP screen', {
          component: 'Auth.otp',
          action: 'loadStoredData',
          hasRouteContactNumber: !!routeContactNumber,
          hasStoredNumber: !!num,
          storedMethod: method,
          routeMethod: routeOtpMethod
        });

        // Prefer route params, then AsyncStorage
        // Route params are most reliable as they're passed directly
        if (routeContactNumber) {
          setContactNumber(routeContactNumber);
          logger.log('Using contact number from route params', {
            component: 'Auth.otp',
            action: 'loadStoredData'
          });
        } else if (num) {
          setContactNumber(num);
          logger.log('Using contact number from AsyncStorage', {
            component: 'Auth.otp',
            action: 'loadStoredData'
          });
        }

        if (routeOtpMethod && (routeOtpMethod === 'whatsapp' || routeOtpMethod === 'sms')) {
          setOtpMethod(routeOtpMethod);
        } else if (method === 'whatsapp' || method === 'sms') {
          setOtpMethod(method);
        }

        // Final check - if still no contact number, log error
        const finalNum = routeContactNumber || num || contactNumber;
        if (!finalNum) {
          logger.error('Contact number not found in route params, AsyncStorage, or state', {
            component: 'Auth.otp',
            action: 'loadStoredData',
            hasRouteParam: !!routeContactNumber,
            hasStored: !!num,
            hasState: !!contactNumber
          });
        }
      } catch (error) {
        logger.error('Error loading stored data', {
          component: 'Auth.otp',
          action: 'loadStoredData',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    };

    loadStoredData();

    // Start countdown timer
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setCanResend(true);
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  const handleOtpChange = (value: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
  };

  const handleKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      // This is handled in the OTPInput component
    }
  };

  const handleResendCode = async () => {
    if (!contactNumber || !canResend) return;

    try {
      setResending(true);
      const isWhatsApp = otpMethod === 'whatsapp';
      const data = await authService.getOtp(contactNumber, isWhatsApp);
      if (data?.getOtpOnContactNumber) {
        setNotice({
          visible: true,
          message: `OTP has been resent successfully via ${isWhatsApp ? 'WhatsApp' : 'SMS'}!`,
          type: 'success',
          title: 'Success'
        });
        setCountdown(60);
        setCanResend(false);
      }
    } catch (e) {
      setNotice({
        visible: true,
        message: 'Failed to resend OTP. Please try again.',
        type: 'error',
        title: 'Error'
      });
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async () => {
    const otpString = otp.join('');
    
    // Debug logging to help identify the issue
    logger.debug('OTP Submit Validation', {
      component: 'Auth.otp',
      action: 'handleSubmit',
      otpArray: otp,
      otpString: otpString,
      otpLength: otpString.length,
      contactNumber: contactNumber ? `${contactNumber.slice(0, 3)}***${contactNumber.slice(-2)}` : 'missing',
      hasContactNumber: !!contactNumber,
      validationFailed: !otpString || otpString.length < 5 || !contactNumber
    });
    
    // If contactNumber is missing, try to reload it from multiple sources
    let currentContactNumber = contactNumber;
    if (!currentContactNumber) {
      logger.warn('Contact number missing, attempting to reload from multiple sources', {
        component: 'Auth.otp',
        action: 'handleSubmit',
        hasRouteParam: !!routeContactNumber,
        hasState: !!contactNumber
      });
      
      // Try route params first (most reliable)
      if (routeContactNumber) {
        currentContactNumber = routeContactNumber;
        setContactNumber(routeContactNumber);
        logger.log('Contact number reloaded from route params', {
          component: 'Auth.otp',
          action: 'handleSubmit',
          hasContactNumber: true
        });
      } else {
        // Fallback to AsyncStorage
        const storedNumber = await AsyncStorage.getItem('contactNumber');
        if (storedNumber) {
          currentContactNumber = storedNumber;
          setContactNumber(storedNumber);
          logger.log('Contact number reloaded from AsyncStorage', {
            component: 'Auth.otp',
            action: 'handleSubmit',
            hasContactNumber: true
          });
        }
      }
    }
    
    if (!otpString || otpString.length < 5) {
      const missingDigits = 5 - otpString.length;
      setNotice({ 
        visible: true, 
        message: `Please enter the complete 5-digit OTP. ${missingDigits > 0 ? `(${missingDigits} digit${missingDigits > 1 ? 's' : ''} remaining)` : ''}`, 
        type: 'error', 
        title: 'Error' 
      });
      return;
    }
    
    if (!currentContactNumber) {
      logger.error('Contact number still missing after reload attempt', {
        component: 'Auth.otp',
        action: 'handleSubmit'
      });
      setNotice({ 
        visible: true, 
        message: 'Contact number not found. Please go back and request OTP again.', 
        type: 'error', 
        title: 'Error' 
      });
      return;
    }
    try {
      setVerifying(true);
      setIsVerificationComplete(true); // Mark as complete to prevent double submission
      const data = await authService.verifyOtp(otpString, currentContactNumber);
      // Don't remove contact number from storage immediately - keep it in state
      // Only remove after successful navigation
      await AsyncStorage.removeItem('otpMethod'); // Clean up the stored method

      if (data?.verifyMobileOtp?.accessToken) {
        logger.log('OTP verification successful', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp',
          otpMethod: otpMethod,
          hasAccessToken: !!data.verifyMobileOtp.accessToken,
          hasRefreshToken: !!data.verifyMobileOtp.refreshToken
        });

        // Store tokens in AsyncStorage first
        logger.debug('Storing tokens in AsyncStorage', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp'
        });
        await AsyncStorage.setItem('accessToken', data.verifyMobileOtp.accessToken);
        await AsyncStorage.setItem('refreshToken', data.verifyMobileOtp.refreshToken);
        logger.debug('Tokens stored in AsyncStorage', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp',
          accessTokenLength: data.verifyMobileOtp.accessToken?.length || 0,
          refreshTokenLength: data.verifyMobileOtp.refreshToken?.length || 0
        });

        if (!data.verifyMobileOtp.accessToken || !data.verifyMobileOtp.refreshToken) {
          logger.warn('Tokens not properly stored, retrying', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
          // Retry storing tokens
          await AsyncStorage.setItem('accessToken', data.verifyMobileOtp.accessToken);
          await AsyncStorage.setItem('refreshToken', data.verifyMobileOtp.refreshToken);
          logger.debug('Tokens re-stored', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp',
            hasAccessToken: !!data.verifyMobileOtp.accessToken,
            hasRefreshToken: !!data.verifyMobileOtp.refreshToken
          });

          if (!data.verifyMobileOtp.accessToken || !data.verifyMobileOtp.refreshToken) {
            logger.error('Failed to store tokens after retry, staying on OTP page', {
              component: 'Auth.otp',
              action: 'handleVerifyOtp'
            });
            setNotice({
              visible: true,
              message: 'Failed to store authentication tokens. Please try again.',
              type: 'error',
              title: 'Error'
            });
            return;
          }
        }

        // Set credentials in Redux
        logger.debug('Setting credentials in Redux store', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp'
        });
        dispatch(setCredentials({
          accessToken: data.verifyMobileOtp.accessToken,
          refreshToken: data.verifyMobileOtp.refreshToken
        }));
        logger.debug('Credentials set in Redux store', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp'
        });

        // Fetch user profile data
        logger.debug('Fetching user profile data', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp'
        });
        const profileService = getProfileService();
        let profileData;

        try {
          logger.debug('Making profile API call', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
          profileData = await profileService.getUserProfile(data.verifyMobileOtp.accessToken);
          logger.debug('Profile API call completed successfully', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp',
            hasProfileData: !!profileData?.me
          });
        } catch (profileError) {
          logger.warn('Failed to fetch user profile data', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp',
            error: profileError instanceof Error ? profileError.message : 'Unknown error',
            errorStack: profileError instanceof Error ? profileError.stack : undefined
          });
          // Don't let profile fetch failure block the authentication flow
          profileData = null;
        }

        if (profileData?.me) {
          //  console.log('✅ User profile data received:', profileData.me);
          //  console.log('👤 User data details:', {
          //    userId: profileData.me.userId,
          //    firstName: profileData.me.firstName,
          //    lastName: profileData.me.lastName,
          //    email: profileData.me.email,
          //    walletAmount: profileData.me.wallet?.[0]?.amount
          // });

          // Store user data in Redux store
          logger.debug('Storing user data in Redux store', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp',
            userId: profileData.me.userId
          });
          dispatch(setUserData({
            userId: profileData.me.userId,
            firstName: profileData.me.firstName,
            lastName: profileData.me.lastName,
            email: profileData.me.email,
            dateOfBirth: profileData.me.dateOfBirth,
            gender: profileData.me.gender,
            bio: profileData.me.bio,
            cityId: profileData.me.cityId,
            stateId: profileData.me.stateId,
            countryId: profileData.me.countryId,
            city: profileData.me.city,
            state: profileData.me.state,
            country: profileData.me.country,
            designation: profileData.me.designation,
            yearsOfExperience: profileData.me.yearsOfExperience,
            currentOrganization: profileData.me.currentOrganization,
            expertise: profileData.me.expertise,
            linkedinLink: profileData.me.linkedinLink,
            websiteLink: profileData.me.websiteLink,
            xLink: profileData.me.xLink,
            youtubeLink: profileData.me.youtubeLink,
            instagramLink: profileData.me.instagramLink,
            facebookLink: profileData.me.facebookLink,
            chatRate: profileData.me.chatRate,
            videoRate: profileData.me.videoRate,
            totalReviews: profileData.me.totalReviews,
            wisetalkVerified: profileData.me.wisetalkVerified,
            profileCompletion: profileData.me.profileCompletion,
            completeProfilePath: profileData.me.completeProfilePath,
            profilePicture: profileData.me.profilePicture,
            wallet: profileData.me.wallet,
          }));
          logger.debug('User data stored in Redux store', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp',
            userId: profileData.me.userId
          });

          // Store user data in AsyncStorage for persistence
          logger.debug('Storing user data in AsyncStorage', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
          await AsyncStorage.setItem('userData', JSON.stringify(profileData.me));
          logger.debug('User data stored in AsyncStorage', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
        } else {
          logger.warn('No user profile data received', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
        }

        // Store auth data for notification initialization
        setPendingAuthData(data);

        // Add a small delay to ensure all operations complete before clearing OTP flag
        logger.debug('Adding delay to ensure all operations complete', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp'
        });
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Final verification that tokens are still present after all operations
        logger.debug('Final verification after all operations', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp'
        });
        const finalCheckAccessToken = await AsyncStorage.getItem('accessToken');
        const finalCheckRefreshToken = await AsyncStorage.getItem('refreshToken');
        logger.debug('Final token check', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp',
          hasAccessToken: !!finalCheckAccessToken,
          hasRefreshToken: !!finalCheckRefreshToken,
          accessTokenLength: finalCheckAccessToken?.length || 0,
          refreshTokenLength: finalCheckRefreshToken?.length || 0
        });

        if (!finalCheckAccessToken || !finalCheckRefreshToken) {
          logger.warn('Tokens were cleared during operations, re-storing', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
          await AsyncStorage.setItem('accessToken', data.verifyMobileOtp.accessToken);
          await AsyncStorage.setItem('refreshToken', data.verifyMobileOtp.refreshToken);
          logger.debug('Tokens re-stored after final check', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
        }

        // Decode the JWT token to check for email
        const tokenPayload = JSON.parse(atob(data.verifyMobileOtp.accessToken.split('.')[1]));
        logger.debug('Token payload decoded', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp',
          hasEmail: !!tokenPayload.email
        });

        // Verify tokens are stored before proceeding
        logger.debug('Checking tokens before proceeding', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp'
        });
        const storedAccessToken = await AsyncStorage.getItem('accessToken');
        const storedRefreshToken = await AsyncStorage.getItem('refreshToken');
        logger.debug('Token check results', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp',
          hasAccessToken: !!storedAccessToken,
          hasRefreshToken: !!storedRefreshToken,
          accessTokenLength: storedAccessToken?.length || 0,
          refreshTokenLength: storedRefreshToken?.length || 0
        });

        if (!storedAccessToken || !storedRefreshToken) {
          logger.error('Tokens not properly stored, retrying', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
          // Retry storing tokens
          try {
            logger.debug('Retrying token storage', {
              component: 'Auth.otp',
              action: 'handleVerifyOtp'
            });
            await AsyncStorage.setItem('accessToken', data.verifyMobileOtp.accessToken);
            await AsyncStorage.setItem('refreshToken', data.verifyMobileOtp.refreshToken);
            logger.debug('Tokens re-stored successfully', {
              component: 'Auth.otp',
              action: 'handleVerifyOtp'
            });
          } catch (retryError) {
            logger.error('Failed to re-store tokens', {
              component: 'Auth.otp',
              action: 'handleVerifyOtp',
              error: retryError instanceof Error ? retryError.message : 'Unknown error',
              errorStack: retryError instanceof Error ? retryError.stack : undefined
            });
            setNotice({
              visible: true,
              message: 'Failed to store authentication tokens. Please try again.',
              type: 'error',
              title: 'Error'
            });
            return;
          }
        } else {
          logger.debug('Tokens are properly stored, proceeding', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
        }

        // Longer delay to ensure Redux state and AsyncStorage are properly set
        await new Promise(resolve => setTimeout(resolve, 500));

        // Final verification of tokens before proceeding
        logger.debug('Performing final token verification', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp'
        });
        const finalAccessToken = await AsyncStorage.getItem('accessToken');
        const finalRefreshToken = await AsyncStorage.getItem('refreshToken');
        logger.debug('Final token verification results', {
          component: 'Auth.otp',
          action: 'handleVerifyOtp',
          hasAccessToken: !!finalAccessToken,
          hasRefreshToken: !!finalRefreshToken,
          accessTokenLength: finalAccessToken?.length || 0,
          refreshTokenLength: finalRefreshToken?.length || 0,
          accessTokenMatches: finalAccessToken === data.verifyMobileOtp.accessToken,
          refreshTokenMatches: finalRefreshToken === data.verifyMobileOtp.refreshToken
        });

        if (!finalAccessToken || !finalRefreshToken) {
          logger.error('Tokens still not properly stored, staying on OTP page', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
          setNotice({
            visible: true,
            message: 'Failed to store authentication tokens. Please try again.',
            type: 'error',
            title: 'Error'
          });
          return;
        }

        // Check current notification permission status
        const permissionStatus = await checkCurrentPermissions();

        if (permissionStatus === 'granted') {
          // Permissions already granted, initialize notifications in the background
          logger.log('Notification permissions already granted, initializing notifications', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
          
          try {
            logger.debug('Calling initializeNotifications', {
              component: 'Auth.otp',
              action: 'handleVerifyOtp'
            });
            await initializeNotifications(data.verifyMobileOtp.accessToken);
            logger.log('Notifications initialized successfully', {
              component: 'Auth.otp',
              action: 'handleVerifyOtp'
            });
          } catch (notificationError) {
            logger.error('Failed to initialize notifications', {
              component: 'Auth.otp',
              action: 'handleVerifyOtp',
              error: notificationError instanceof Error ? notificationError.message : 'Unknown error',
              errorStack: notificationError instanceof Error ? notificationError.stack : undefined
            });
            // Don't block the login flow if notifications fail
          }

          // Check for app updates BEFORE clearing the login flag to prevent flicker
          logger.debug('Checking for app updates', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
          try {
            const { updateRequired, appDetails } = await appVersionService.checkForUpdate();
            if (updateRequired && appDetails) {
              logger.warn('Update required, will redirect to update screen', {
                component: 'Auth.otp',
                action: 'handleVerifyOtp'
              });
              // Clear flag and navigate to update screen
              dispatch(setCompletingLogin(false));
              navigation.replace('Update');
              return; // Exit early
            }
            logger.debug('No update required, proceeding with login', {
              component: 'Auth.otp',
              action: 'handleVerifyOtp'
            });
          } catch (updateError) {
            logger.error('Update check failed', {
              component: 'Auth.otp',
              action: 'handleVerifyOtp',
              error: updateError instanceof Error ? updateError.message : 'Unknown error',
              errorStack: updateError instanceof Error ? updateError.stack : undefined
            });
            // Continue with login even if update check fails
          }

          // IMPORTANT: Clear the Redux flag ONLY after ALL operations are complete (including update check)
          logger.debug('Clearing isCompletingLogin Redux flag - all operations complete', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
          dispatch(setCompletingLogin(false));
          logger.debug('Redux flag cleared, tabs can now render', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });

          // Everything is ready, navigate immediately
          const tokenPayload = JSON.parse(atob(data.verifyMobileOtp.accessToken.split('.')[1]));
          
          if (tokenPayload.email && tokenPayload.email.includes('@gmail.com')) {
            logger.log('Login complete, redirecting to tabs layout', {
              component: 'Auth.otp',
              action: 'handleVerifyOtp',
              hasEmail: !!tokenPayload.email
            });
            // Remove contact number from storage only after successful navigation
            await AsyncStorage.removeItem('contactNumber');
            navigation.replace('MainTabs');
          } else {
            logger.log('Login complete, redirecting to signup', {
              component: 'Auth.otp',
              action: 'handleVerifyOtp',
              hasEmail: !!tokenPayload.email
            });
            (navigation as any).replace('Auth', { screen: 'Signup' });
          }
        } else {
          // Show notification permission modal only if permissions not granted
          logger.debug('Showing notification permission modal', {
            component: 'Auth.otp',
            action: 'handleVerifyOtp'
          });
          setShowNotificationModal(true);
        }

        Keyboard.dismiss();
        setOtp(['', '', '', '', '']); // Changed to 5 digits
      }
    } catch (e) {
      logger.error('OTP verification failed', {
        component: 'Auth.otp',
        action: 'handleVerifyOtp',
        error: e instanceof Error ? e.message : 'Unknown error',
        errorStack: e instanceof Error ? e.stack : undefined,
        errorName: e instanceof Error ? e.name : 'Unknown error type'
      });
      setIsVerificationComplete(false); // Reset flag on error to allow retry
      setNotice({ visible: true, message: 'Failed to verify OTP. Please try again.', type: 'error', title: 'Error' });
      setVerifying(false);
    }
  };

  const handleNotificationPermissionGranted = async () => {
    setShowNotificationModal(false);
    
    try {
      logger.log('Notification permission granted, initializing notifications', {
        component: 'Auth.otp',
        action: 'handleNotificationPermissionGranted'
      });
      await initializeNotifications(pendingAuthData?.verifyMobileOtp?.accessToken);
      logger.log('Notifications initialized successfully', {
        component: 'Auth.otp',
        action: 'handleNotificationPermissionGranted'
      });
    } catch (notificationError) {
      logger.error('Failed to initialize notifications', {
        component: 'Auth.otp',
        action: 'handleNotificationPermissionGranted',
        error: notificationError instanceof Error ? notificationError.message : 'Unknown error',
        errorStack: notificationError instanceof Error ? notificationError.stack : undefined
      });
      // Don't block the login flow if notifications fail
    }

    // Check for app updates BEFORE clearing the login flag to prevent flicker
    logger.debug('Checking for app updates', {
      component: 'Auth.otp',
      action: 'handleNotificationPermissionGranted'
    });
    try {
      const { updateRequired, appDetails } = await appVersionService.checkForUpdate();
      if (updateRequired && appDetails) {
        logger.warn('Update required, will redirect to update screen', {
          component: 'Auth.otp',
          action: 'handleNotificationPermissionGranted'
        });
        // Clear flag and navigate to update screen
        dispatch(setCompletingLogin(false));
        await AsyncStorage.removeItem('contactNumber');
        navigation.replace('Update');
        return; // Exit early
      }
      logger.debug('No update required, proceeding with login', {
        component: 'Auth.otp',
        action: 'handleNotificationPermissionGranted'
      });
    } catch (updateError) {
      logger.error('Update check failed', {
        component: 'Auth.otp',
        action: 'handleNotificationPermissionGranted',
        error: updateError instanceof Error ? updateError.message : 'Unknown error',
        errorStack: updateError instanceof Error ? updateError.stack : undefined
      });
      // Continue with login even if update check fails
    }

    // IMPORTANT: Clear the Redux flag ONLY after ALL operations are complete (including update check)
    logger.debug('Clearing isCompletingLogin Redux flag - all operations complete', {
      component: 'Auth.otp',
      action: 'handleNotificationPermissionGranted'
    });
    dispatch(setCompletingLogin(false));
    logger.debug('Redux flag cleared, tabs can now render', {
      component: 'Auth.otp',
      action: 'handleNotificationPermissionGranted'
    });

    // Navigate based on user data
    const tokenPayload = JSON.parse(atob(pendingAuthData.verifyMobileOtp.accessToken.split('.')[1]));
    
    if (tokenPayload.email && tokenPayload.email.includes('@gmail.com')) {
      logger.log('Login complete, redirecting to tabs layout', {
        component: 'Auth.otp',
        action: 'handleNotificationPermissionGranted',
        hasEmail: !!tokenPayload.email
      });
      await AsyncStorage.removeItem('contactNumber');
      navigation.replace('MainTabs');
    } else {
      logger.log('Login complete, redirecting to signup', {
        component: 'Auth.otp',
        action: 'handleNotificationPermissionGranted',
        hasEmail: !!tokenPayload.email
      });
      (navigation as any).replace('Auth', { screen: 'Signup' });
    }
  };

  const handleNotificationPermissionDenied = async () => {
    setShowNotificationModal(false);
    
    logger.warn('Notification permission denied, proceeding without notifications', {
      component: 'Auth.otp',
      action: 'handleNotificationPermissionDenied'
    });

    // Check for app updates BEFORE clearing the login flag to prevent flicker
    logger.debug('Checking for app updates', {
      component: 'Auth.otp',
      action: 'handleNotificationPermissionDenied'
    });
    try {
      const { updateRequired, appDetails } = await appVersionService.checkForUpdate();
      if (updateRequired && appDetails) {
        logger.warn('Update required, will redirect to update screen', {
          component: 'Auth.otp',
          action: 'handleNotificationPermissionDenied'
        });
        // Clear flag and navigate to update screen
        dispatch(setCompletingLogin(false));
        await AsyncStorage.removeItem('contactNumber');
        navigation.replace('Update');
        return; // Exit early
      }
      logger.debug('No update required, proceeding with login', {
        component: 'Auth.otp',
        action: 'handleNotificationPermissionDenied'
      });
    } catch (updateError) {
      logger.error('Update check failed', {
        component: 'Auth.otp',
        action: 'handleNotificationPermissionDenied',
        error: updateError instanceof Error ? updateError.message : 'Unknown error',
        errorStack: updateError instanceof Error ? updateError.stack : undefined
      });
      // Continue with login even if update check fails
    }

    // IMPORTANT: Clear the Redux flag even without notifications (after update check)
    logger.debug('Clearing isCompletingLogin Redux flag - proceeding without notifications', {
      component: 'Auth.otp',
      action: 'handleNotificationPermissionDenied'
    });
    dispatch(setCompletingLogin(false));
    logger.debug('Redux flag cleared, tabs can now render', {
      component: 'Auth.otp',
      action: 'handleNotificationPermissionDenied'
    });

    // Navigate based on user data even without notifications
    const tokenPayload = JSON.parse(atob(pendingAuthData.verifyMobileOtp.accessToken.split('.')[1]));
    
    if (tokenPayload.email && tokenPayload.email.includes('@gmail.com')) {
      logger.log('Login complete, redirecting to tabs layout', {
        component: 'Auth.otp',
        action: 'handleNotificationPermissionDenied',
        hasEmail: !!tokenPayload.email
      });
      await AsyncStorage.removeItem('contactNumber');
      navigation.replace('MainTabs');
    } else {
      logger.log('Login complete, redirecting to signup', {
        component: 'Auth.otp',
        action: 'handleNotificationPermissionDenied',
        hasEmail: !!tokenPayload.email
      });
      (navigation as any).replace('Auth', { screen: 'Signup' });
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

        {/* Text content */}
        <View style={styles.textContainer}>
          <Text style={styles.guidanceText}>guidance</Text>
          <Text style={styles.bankableText}>thats <Text style={{ fontWeight: '600' }}>bankable</Text></Text>
          <Text style={styles.title}>We just need to verify it's you</Text>
        </View>

        <View style={styles.contentCard}>
          <View style={styles.formContainer}>
            <OTPInput
              otp={otp}
              onOtpChange={handleOtpChange}
              onKeyPress={handleKeyPress}
            />
            <Text style={styles.subtitle}>
              Enter the 5 digit code we sent to your mobile number{contactNumber ? ` ending in ${contactNumber.slice(-4)}` : ''} via <Text style={styles.contactNumber}>{otpMethod === 'whatsapp' ? 'WhatsApp' : 'SMS'}</Text>. {/* Changed to 5 digits */}
            </Text>
            <TouchableOpacity
              onPress={handleResendCode}
              disabled={!canResend || resending}
              style={[styles.resendButton, !canResend && styles.resendButtonDisabled]}
            >
              <Text style={[styles.resend, canResend && styles.resendEnabled]}>
                {resending ? 'Sending...' : canResend ? `Resend code via ${otpMethod === 'whatsapp' ? 'WhatsApp' : 'SMS'}` : `Resend code : ${String(Math.floor(countdown / 60)).padStart(2, '0')}:${String(countdown % 60).padStart(2, '0')}`}
              </Text>
            </TouchableOpacity>
            <FilledButton
              title="Submit"
              onPress={handleSubmit}
              disabled={verifying}
              loading={verifying}
              loadingText="Verifying..."
            />
          </View>
        </View>
      </View>

      <NoticeModal
        visible={notice.visible}
        onClose={() => setNotice({ ...notice, visible: false })}
        title={notice.title}
        message={notice.message}
        type={notice.type}
      />

      <NotificationPermissionModal
        visible={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
        onPermissionGranted={handleNotificationPermissionGranted}
        onPermissionDenied={handleNotificationPermissionDenied}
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
  logoContainer: {
    position: 'absolute',
    top: '35%',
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
    flex: 1, // Allow text container to grow
    justifyContent: 'flex-start', // Align content to top
  },
  guidanceText: {
    color: COLORS.titleWhite,
    fontSize: 38,
    fontWeight: '400',
    marginBottom: 4,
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
    minHeight: 350, // Make card bigger
  },
  formContainer: {
    paddingHorizontal: 8,
    flex: 1, // Allow form container to use available space
    justifyContent: 'center', // Center the form content vertically
  },
  subtitle: {
    color: COLORS.buttonTextWhite,
    fontSize: 16,
    lineHeight: 20,
    marginBottom: 24,
    textAlign: 'center',
  },
  contactNumber: {
    color: "#9F8DED",
    fontWeight: '600',
  },
  resendButton: {
    alignItems: 'center',
    marginBottom: 40,
  },
  resendButtonDisabled: {
    opacity: 0.5,
  },
  resend: {
    color: COLORS.supportText,
    fontSize: 16,
  },
  resendEnabled: {
    color: COLORS.buttonBackground,
  },
  loadingContent: {
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    color: COLORS.textWhite,
    fontSize: 16,
    marginTop: 16,
  },
});
