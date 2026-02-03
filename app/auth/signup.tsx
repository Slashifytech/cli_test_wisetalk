import Icon from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from '@react-native-community/blur';
import * as ImagePicker from 'react-native-image-picker';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useRef, useState } from 'react';
import { ActionSheetIOS, BackHandler, Image, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import DateTimePickerModal from "react-native-modal-datetime-picker";
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BackImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import CustomInput from '../../src/components/ui/inputs/CustomInput';
import LocationPickerModal from '../../src/components/ui/modal/LocationPickerModal';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import apolloClient from '../../src/config/apollo';
import { COLORS } from '../../src/constants/Colors';
import { GET_SIGNED_UPLOAD_URL } from '../../src/graphql/queries';
import { setSignupCompleting } from '../../src/hooks/useAuth';
// Remove useToken import - signup page doesn't need token management
import { NoticeState, UserInfo } from '../../src/interfaces/auth.interface';
import { City, Country, State } from '../../src/interfaces/location.interface';
import { AuthService } from '../../src/services/auth.service';
import { logout, setCompletingLogin, setCredentials } from '../../src/store/slices/authSlice';
import { setUserData } from '../../src/store/slices/userSlice';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

// Add this type definition at the top of the file
type Gender = 'male' | 'female' | 'other';

export default function SignUpScreen() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const authService = new AuthService(apolloClient);
  
  // Get access token from Redux state as backup
  const { accessToken: reduxAccessToken } = useSelector((state: RootState) => state.auth);
  
  // Signup page doesn't need token management - tokens are created after signup completion
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState<Date | null>(new Date('1990-01-01'));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [gender, setGender] = useState<Gender | ''>('');
  const [email, setEmail] = useState('');
  const [showEmailOtpModal, setShowEmailOtpModal] = useState(false);
  const [otp, setOtp] = useState(['', '', '', '', '', '']); // 6 digit OTP
  const [showGenderPicker, setShowGenderPicker] = useState(false);
  const [notice, setNotice] = useState<NoticeState>({visible: false, message: ''});
  const [updating, setUpdating] = useState(false);
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);
  const [verifyingEmailOtp, setVerifyingEmailOtp] = useState(false);
  const [rotating, setRotating] = useState(false);

  // Validation errors for mandatory fields
  const [validationErrors, setValidationErrors] = useState({
    firstName: '',
    lastName: '',
    dob: '',
    gender: '',
    email: '',
    country: '',
    state: '',
    city: '',
    avatar: '',
  });

  // Avatar selection state
  const [selectedAvatar, setSelectedAvatar] = useState<{ name: string; uri: string; file: File } | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showPhotoSourceModal, setShowPhotoSourceModal] = useState(false);

  // Location picker states
  const [selectedCountry, setSelectedCountry] = useState<Country | null>(null);
  const [selectedState, setSelectedState] = useState<State | null>(null);
  const [selectedCity, setSelectedCity] = useState<City | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [locationPickerType, setLocationPickerType] = useState<'country' | 'state' | 'city'>('country');

  // Create refs for each input
  const otpRefs = [
    useRef<TextInput>(null),
    useRef<TextInput>(null),
    useRef<TextInput>(null),
    useRef<TextInput>(null),
    useRef<TextInput>(null),
    useRef<TextInput>(null),
  ];

  // Update the gender options array
  const genderOptions: { label: string; value: Gender }[] = [
    { label: 'Male', value: 'male' },
    { label: 'Female', value: 'female' },
    { label: 'Other', value: 'other' }
  ];

  // Handle Android back button
  useEffect(() => {
    const backAction = () => {
      handleBackPress();
      return true; // Prevent default back behavior
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, []);

  // Signup page doesn't need token checking - tokens are created after signup completion

  // Handle back navigation - clear tokens and go to login
  const handleBackPress = async () => {
    try {
      logger.log('Back button pressed - clearing tokens and redirecting to login', {
        component: 'Auth.signup',
        action: 'handleBackPress'
      });
      
      // Use the proper logout action which handles all cleanup
      dispatch(logout());
      
      logger.log('Tokens cleared, redirecting to login', {
        component: 'Auth.signup',
        action: 'handleBackPress'
      });
      (navigation as any).replace('Auth', { screen: 'Login' });
    } catch (error) {
      logger.error('Error clearing tokens', {
        component: 'Auth.signup',
        action: 'handleBackPress',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      // Still redirect to login even if clearing fails
      (navigation as any).replace('Auth', { screen: 'Login' });
    }
  };

  // Location picker handlers
  const handleCountryPress = () => {
    setLocationPickerType('country');
    setShowLocationPicker(true);
  };

  const handleStatePress = () => {
    if (!selectedCountry) {
      setNotice({
        visible: true, 
        message: 'Please select a country first.', 
        type: 'error', 
        title: 'Error'
      });
      return;
    }
    setLocationPickerType('state');
    setShowLocationPicker(true);
  };

  const handleCityPress = () => {
    if (!selectedState) {
      setNotice({
        visible: true, 
        message: 'Please select a state first.', 
        type: 'error', 
        title: 'Error'
      });
      return;
    }
    setLocationPickerType('city');
    setShowLocationPicker(true);
  };

  const handleLocationSelect = (item: Country | State | City) => {
    switch (locationPickerType) {
      case 'country':
        setSelectedCountry(item as Country);
        // Reset state and city when country changes
        setSelectedState(null);
        setSelectedCity(null);
        break;
      case 'state':
        setSelectedState(item as State);
        // Reset city when state changes
        setSelectedCity(null);
        break;
      case 'city':
        setSelectedCity(item as City);
        break;
    }
  };

  // Upload helper functions
  const getMimeType = (fileName: string): string => {
    const ext = fileName.toLowerCase().split('.').pop();
    switch (ext) {
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'gif':
      case 'webp':
        return `image/${ext === 'jpg' ? 'jpeg' : ext}`;
      default:
        return 'application/octet-stream';
    }
  };

  const uploadFileToS3 = async (file: File, uploadUrl: string, contentType: string): Promise<boolean> => {
    try {
      const headers = new Headers();
      headers.append('Content-Type', contentType);
      const res = await fetch(uploadUrl, { method: 'PUT', headers, body: file });
      return res.status === 200;
    } catch (e) {
      return false;
    }
  };

  const uploadFileWithSignedUrl = async (file: File): Promise<string | null> => {
    try {
      const contentType = getMimeType(file.name);
      const { data } = await apolloClient.query({
        query: GET_SIGNED_UPLOAD_URL,
        variables: { contentMimeType: contentType },
        fetchPolicy: 'no-cache',
      });
      const signed = data?.getSignedUploadUrl;
      if (!signed?.uploadUrl || !signed?.path) return null;
      const ok = await uploadFileToS3(file, signed.uploadUrl, contentType);
      return ok ? signed.path : null;
    } catch (e) {
      return null;
    }
  };

  const pickAvatar = async () => {
    try {
      // Show action sheet on iOS or modal on Android
      if (Platform.OS === 'ios') {
        ActionSheetIOS.showActionSheetWithOptions(
          {
            options: ['Cancel', 'Take Photo', 'Choose from Gallery'],
            cancelButtonIndex: 0,
            title: 'Select Profile Picture'
          },
          (buttonIndex) => {
            if (buttonIndex === 1) {
              takePhoto();
            } else if (buttonIndex === 2) {
              chooseFromGallery();
            }
          }
        );
      } else {
        // Android - show custom modal
        setShowPhotoSourceModal(true);
      }
    } catch (e) {
      setNotice({ visible: true, message: 'Failed to access photo options', type: 'error', title: 'Error' });
    }
  };

  const validateImageSize = (file: File): boolean => {
    const minSize = 300 * 1024; // 300KB
    const maxSize = 5 * 1024 * 1024; // 5MB
    
    if (file.size < minSize) {
      setNotice({ 
        visible: true, 
        message: 'Image size must be at least 300KB', 
        type: 'error', 
        title: 'Image Too Small' 
      });
      return false;
    }
    
    if (file.size > maxSize) {
      setNotice({ 
        visible: true, 
        message: 'Image size must not exceed 5MB', 
        type: 'error', 
        title: 'Image Too Large' 
      });
      return false;
    }
    
    return true;
  };

  const takePhoto = async () => {
    try {
      ImagePicker.launchCamera(
        {
          mediaType: 'photo',
          quality: 0.9,
          includeBase64: false,
        },
        (response) => {
          if (response.didCancel) {
            return;
          }
          if (response.errorCode) {
            setNotice({ visible: true, message: `Camera error: ${response.errorMessage}`, type: 'error', title: 'Camera Error' });
            return;
          }
          if (response.assets && response.assets.length > 0) {
            const asset = response.assets[0];
            const fileName = asset.fileName || `avatar_${Date.now()}.jpg`;
            // Create a File object from the asset
            fetch(asset.uri)
              .then(res => res.blob())
              .then(blob => {
                const file = new File([blob], fileName, { type: asset.type || 'image/jpeg' });
                // Validate image size
                if (validateImageSize(file)) {
                  setSelectedAvatar({ name: fileName, uri: asset.uri, file });
                }
              })
              .catch(error => {
                setNotice({ visible: true, message: 'Failed to process image', type: 'error', title: 'Error' });
              });
          }
        }
      );
    } catch (error) {
      setNotice({ visible: true, message: 'Failed to take photo', type: 'error', title: 'Camera Error' });
    }
  };

  const chooseFromGallery = async () => {
    try {
      ImagePicker.launchImageLibrary(
        {
          mediaType: 'photo',
          quality: 0.9,
          includeBase64: false,
        },
        (response) => {
          if (response.didCancel) {
            return;
          }
          if (response.errorCode) {
            setNotice({ visible: true, message: `Gallery error: ${response.errorMessage}`, type: 'error', title: 'Gallery Error' });
            return;
          }
          if (response.assets && response.assets.length > 0) {
            const asset = response.assets[0];
            const fileName = asset.fileName || `avatar_${Date.now()}.jpg`;
            // Create a File object from the asset
            fetch(asset.uri)
              .then(res => res.blob())
              .then(blob => {
                const file = new File([blob], fileName, { type: asset.type || 'image/jpeg' });
                // Validate image size
                if (validateImageSize(file)) {
                  setSelectedAvatar({ name: fileName, uri: asset.uri, file });
                }
              })
              .catch(error => {
                setNotice({ visible: true, message: 'Failed to process image', type: 'error', title: 'Error' });
              });
          }
        }
      );
    } catch (error) {
      setNotice({ visible: true, message: 'Failed to select image from gallery', type: 'error', title: 'Gallery Error' });
    }
  };

  // Name validation function
  const validateName = (name: string): { isValid: boolean; error?: string } => {
    const trimmedName = name.trim();
    
    if (!trimmedName) {
      return { isValid: false, error: 'is required' };
    }
    
    // Check minimum length (at least 3 characters)
    if (trimmedName.length < 3) {
      return { isValid: false, error: 'must be at least 3 characters long' };
    }
    
    // Check maximum length (no more than 50 characters)
    if (trimmedName.length > 50) {
      return { isValid: false, error: 'cannot exceed 50 characters' };
    }
    
    // Allow letters (including Unicode letters for international names), spaces, hyphens, and apostrophes
    const nameRegex = /^[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF\s'-]+$/;
    if (!nameRegex.test(trimmedName)) {
      return { isValid: false, error: 'should only contain letters' };
    }
    
    return { isValid: true };
  };

  // Email validation function
  const validateEmail = (email: string): boolean => {
    if (!email.trim()) return false; // Empty is invalid
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // Validation function for all required fields
  const validateRequiredFields = () => {
    const errors = {
      firstName: '',
      lastName: '',
      dob: '',
      gender: '',
      email: '',
      country: '',
      state: '',
      city: '',
      avatar: '',
    };

    let hasErrors = false;

    // Validate first name
    const firstNameValidation = validateName(firstName);
    if (!firstNameValidation.isValid) {
      errors.firstName = `First name ${firstNameValidation.error}`;
      hasErrors = true;
    }

    // Validate last name
    const lastNameValidation = validateName(lastName);
    if (!lastNameValidation.isValid) {
      errors.lastName = `Last name ${lastNameValidation.error}`;
      hasErrors = true;
    }

    // Validate email
    if (!email.trim()) {
      errors.email = 'Email address is required';
      hasErrors = true;
    } else if (!validateEmail(email)) {
      errors.email = 'Please enter a valid email address';
      hasErrors = true;
    }

    // Validate date of birth
    if (!dob) {
      errors.dob = 'Date of birth is required';
      hasErrors = true;
    } else {
      // Check age restriction - must be at least 12 years old
      const today = new Date();
      const birthDate = new Date(dob);
      const age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      
      // Calculate exact age considering month and day
      const actualAge = monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate()) 
        ? age - 1 
        : age;
      
      if (actualAge < 12) {
        errors.dob = 'You must be at least 12 years old to sign up';
        hasErrors = true;
      }
    }

    // Validate gender
    if (!gender) {
      errors.gender = 'Gender is required';
      hasErrors = true;
    }

    // Validate country
    if (!selectedCountry) {
      errors.country = 'Country is required';
      hasErrors = true;
    }

    // Validate state
    if (!selectedState) {
      errors.state = 'State is required';
      hasErrors = true;
    }

    // Validate city
    if (!selectedCity) {
      errors.city = 'City is required';
      hasErrors = true;
    }

    // Validate avatar
    if (!selectedAvatar) {
      errors.avatar = 'Profile picture is required';
      hasErrors = true;
    }

    setValidationErrors(errors);
    return !hasErrors;
  };

  const handleContinue = async () => {
    try {
      // Validate all required fields before proceeding
      if (!validateRequiredFields()) {
        setNotice({
          visible: true,
          message: 'Please fill in all required fields.',
          type: 'error',
          title: 'Validation Error'
        });
        return;
      }

      let currentAccessToken = reduxAccessToken;
      logger.debug('Checking for access token', {
        component: 'Auth.signup',
        action: 'handleContinue',
        hasReduxAccessToken: !!reduxAccessToken
      });
      
       // If still no access token found, wait a bit and retry multiple times (in case of timing issues)
       if (!currentAccessToken) {
         logger.debug('No access token found, trying multiple retries', {
           component: 'Auth.signup',
           action: 'handleContinue'
         });
         
         // Try up to 3 times with increasing delays
         for (let attempt = 1; attempt <= 3; attempt++) {
           const delay = attempt * 500; // 500ms, 1000ms, 1500ms
           logger.debug('Retry attempt for access token', {
             component: 'Auth.signup',
             action: 'handleContinue',
             attempt: attempt,
             delay: delay
           });
           await new Promise(resolve => setTimeout(resolve, delay));
           
           // Check Redux token source
           currentAccessToken = reduxAccessToken;
           logger.debug('Access token check after retry', {
             component: 'Auth.signup',
             action: 'handleContinue',
             attempt: attempt,
             hasAccessToken: !!currentAccessToken
           });
           
           if (currentAccessToken) {
             logger.log('Access token found after retry', {
               component: 'Auth.signup',
               action: 'handleContinue',
               attempt: attempt
             });
             break;
           }
         }
       }
      
         if (!currentAccessToken) {
         logger.warn('No access token found after all attempts', {
           component: 'Auth.signup',
           action: 'handleContinue'
         });
         logger.debug('Waiting for token to become available', {
           component: 'Auth.signup',
           action: 'handleContinue'
         });
         
         // Wait up to 5 seconds for token to become available
         let attempts = 0;
         const maxAttempts = 10; // 10 attempts * 500ms = 5 seconds
         
         while (!reduxAccessToken && attempts < maxAttempts) {
           attempts++;
           logger.debug('Waiting for token', {
             component: 'Auth.signup',
             action: 'handleContinue',
             attempt: attempts,
             maxAttempts: maxAttempts
           });
           await new Promise(resolve => setTimeout(resolve, 500));
           
           currentAccessToken = reduxAccessToken;
         }
         
         if (!currentAccessToken) {
           logger.error('Token still not available after waiting, redirecting to login', {
             component: 'Auth.signup',
             action: 'handleContinue',
             attempts: attempts
           });
           (navigation as any).replace('Auth', { screen: 'Login' });
           return;
         } else {
           logger.log('Token became available after waiting', {
             component: 'Auth.signup',
             action: 'handleContinue',
             attempts: attempts
           });
         }
       }

      // Format date to ISO 8601 with timezone offset (native JavaScript)
      const formattedDate = dob ? (() => {
        const year = dob.getFullYear();
        const month = String(dob.getMonth() + 1).padStart(2, '0');
        const day = String(dob.getDate()).padStart(2, '0');
        const hours = String(dob.getHours()).padStart(2, '0');
        const minutes = String(dob.getMinutes()).padStart(2, '0');
        const seconds = String(dob.getSeconds()).padStart(2, '0');
        const milliseconds = String(dob.getMilliseconds()).padStart(3, '0');
        
        // Get timezone offset
        const offset = -dob.getTimezoneOffset();
        const offsetHours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
        const offsetMinutes = String(Math.abs(offset) % 60).padStart(2, '0');
        const offsetSign = offset >= 0 ? '+' : '-';
        
        return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${milliseconds}${offsetSign}${offsetHours}:${offsetMinutes}`;
      })() : undefined;
      const validGender = gender || null;

      const userInfo: UserInfo = {
        firstName,
        lastName,
        gender: validGender,
        email: email.toLowerCase().trim(),
        dateOfBirth: formattedDate,
        countryId: selectedCountry?.countryId || undefined,
        stateId: selectedState?.stateId || undefined,
        cityId: selectedCity?.cityId || undefined,
      };

      // If user selected a profile picture, upload it first via signed URL
      if (selectedAvatar) {
        setUploadingAvatar(true);
        const path = await uploadFileWithSignedUrl(selectedAvatar.file);
        setUploadingAvatar(false);
        if (!path) {
          setNotice({ visible: true, message: 'Failed to upload profile picture. Please try again.', type: 'error', title: 'Upload Failed' });
          setUpdating(false);
          return;
        }
        userInfo.profilePicture = path; // Add the uploaded path to userInfo
      }

      logger.debug('Sending userInfo to API', {
        component: 'Auth.signup',
        action: 'handleContinue',
        hasProfilePicture: !!userInfo.profilePicture,
        hasDateOfBirth: !!userInfo.dateOfBirth,
        hasLocation: !!(userInfo.countryId || userInfo.stateId || userInfo.cityId)
      });

      setUpdating(true);
      logger.debug('Calling authService.updateUserInfo', {
        component: 'Auth.signup',
        action: 'handleContinue'
      });
      const response = await authService.updateUserInfo(userInfo, currentAccessToken);
      logger.debug('API Response received', {
        component: 'Auth.signup',
        action: 'handleContinue',
        hasUpdateUserInfo: !!response?.updateUserInfo
      });
      
      if (response?.updateUserInfo) {
        logger.log('API call successful, updating Redux state', {
          component: 'Auth.signup',
          action: 'handleContinue',
          email: response.updateUserInfo.email
        });
        // Store user data in Redux state
        dispatch(setUserData({
          firstName: response.updateUserInfo.firstName,
          lastName: response.updateUserInfo.lastName,
          email: response.updateUserInfo.email,
          dateOfBirth: response.updateUserInfo.dateOfBirth || null,
          gender: response.updateUserInfo.gender || null,
          countryId: response.updateUserInfo.countryId,
          stateId: response.updateUserInfo.stateId,
          cityId: response.updateUserInfo.cityId,
          city: response.updateUserInfo.city,
          state: response.updateUserInfo.state,
          country: response.updateUserInfo.country,
          profileCompletion: response.updateUserInfo.profileCompletion || null,
          profilePicture: response.updateUserInfo.profilePicture ? 
            (typeof response.updateUserInfo.profilePicture === 'string' 
              ? { url: response.updateUserInfo.profilePicture, path: response.updateUserInfo.profilePicture }
              : response.updateUserInfo.profilePicture
            ) : null,
        }));
        logger.log('Redux state updated successfully', {
          component: 'Auth.signup',
          action: 'handleContinue'
        });

        try {
          logger.log('Starting token rotation', {
            component: 'Auth.signup',
            action: 'handleContinue'
          });
          // Set signup completion flag to prevent multiple auth checks
          setSignupCompleting(true);
          // Set Redux flag to show skeleton in tabs layout
          dispatch(setCompletingLogin(true));
          
          const refreshTokenValue = await AsyncStorage.getItem('refreshToken');
          logger.debug('Refresh token check', {
            component: 'Auth.signup',
            action: 'handleContinue',
            hasRefreshToken: !!refreshTokenValue
          });
          setRotating(true);
          const tokenData = await authService.rotateToken(refreshTokenValue || '');
          logger.debug('Token rotation response received', {
            component: 'Auth.signup',
            action: 'handleContinue',
            hasRotateToken: !!tokenData?.rotateToken
          });
          
          if (tokenData?.rotateToken) {
            logger.log('Token rotation successful, updating storage', {
              component: 'Auth.signup',
              action: 'handleContinue'
            });
            await AsyncStorage.setItem('accessToken', tokenData.rotateToken.accessToken);
            await AsyncStorage.setItem('refreshToken', tokenData.rotateToken.refreshToken);
            dispatch(setCredentials({
              accessToken: tokenData.rotateToken.accessToken, 
              refreshToken: tokenData.rotateToken.refreshToken
            }));
            logger.log('Storage and Redux updated, navigating to homepage', {
              component: 'Auth.signup',
              action: 'handleContinue'
            });
            // Clear local selection after success
            setSelectedAvatar(null);
            
            // Clear Redux flag to allow tabs to render (skeleton will show in tabs layout)
            dispatch(setCompletingLogin(false));
            
            // Navigate immediately without delay to prevent loops
            navigation.replace('MainTabs');
            
            // Reset signup completion flag after a short delay
            setTimeout(() => {
              setSignupCompleting(false);
            }, 2000);
          } else {
            logger.error('Token rotation failed - no token data received', {
              component: 'Auth.signup',
              action: 'handleContinue'
            });
            setSignupCompleting(false);
            dispatch(setCompletingLogin(false));
          }
        } catch (e) {
          logger.error('Error refreshing token', {
            component: 'Auth.signup',
            action: 'handleContinue',
            error: e instanceof Error ? e.message : 'Unknown error',
            errorStack: e instanceof Error ? e.stack : undefined
          });
          setSignupCompleting(false);
          dispatch(setCompletingLogin(false));
        } finally {
          setRotating(false);
        }
      } else {
        logger.error('API response does not contain updateUserInfo', {
          component: 'Auth.signup',
          action: 'handleContinue',
          responseKeys: Object.keys(response || {})
        });
      }
    } catch (e) {
      logger.error('Error updating user info', {
        component: 'Auth.signup',
        action: 'handleContinue',
        error: e instanceof Error ? e.message : 'Unknown error',
        errorStack: e instanceof Error ? e.stack : undefined,
        errorName: e instanceof Error ? e.name : 'Unknown error type'
      });
      
      // Check if error has backend message
      let errorMessage = 'Failed to update your information. Please try again.';
      let errorTitle = 'Error';
      
      // Handle GraphQL/Apollo errors - check multiple possible error locations
      if (e && typeof e === 'object') {
        const error = e as any;
        
        // Check graphQLErrors first
        if (error.graphQLErrors && error.graphQLErrors.length > 0) {
          const firstError = error.graphQLErrors[0];
          if (firstError.message) {
            errorMessage = firstError.message;
          }
        }
        
        // Check networkError.result.errors (most common for Apollo errors)
        else if (error.networkError && error.networkError.result && error.networkError.result.errors) {
          const errors = error.networkError.result.errors;
          if (errors.length > 0) {
            const firstError = errors[0];
            if (firstError.message) {
              errorMessage = firstError.message;
            }
          }
        }
        
        // Check if the error itself has the message
        else if (error.message && typeof error.message === 'string' && !error.message.includes('Response not successful')) {
          errorMessage = error.message;
        }
      }
      
      // Handle API response errors (fallback)
      if (e && typeof e === 'object' && 'response' in e) {
        const apiError = e as any;
        if (apiError.response && apiError.response.data) {
          const data = apiError.response.data;
          if (data.message) {
            errorMessage = data.message;
          } else if (data.error) {
            errorMessage = data.error;
          }
        }
      }
      
      setNotice({
        visible: true, 
        message: errorMessage, 
        type: 'error', 
        title: errorTitle
      });
    } finally {
      setUpdating(false);
      logger.debug('handleContinue function completed', {
        component: 'Auth.signup',
        action: 'handleContinue'
      });
    }
  };

  const handleVerifyEmail = async () => {
    if (!email) {
      setNotice({visible: true, message: 'Please enter your email before verifying.', type: 'error', title: 'Error'});
      return;
    }
    try {
      const currentAccessToken = reduxAccessToken;
      if (!currentAccessToken) {
        (navigation as any).replace('Auth', { screen: 'Login' });
        return;
      }

      setSendingEmailOtp(true);
      const data = await authService.getEmailOtp(email.toLowerCase().trim(), currentAccessToken);
      
      if (data?.getOtpOnEmail?.email) {
        setShowEmailOtpModal(true);
      }
    } catch (e) {
      // Handle backend error messages for email OTP
      let errorMessage = 'Failed to send OTP to your email. Please try again.';
      
      // Handle GraphQL/Apollo errors - check multiple possible error locations
      if (e && typeof e === 'object') {
        const error = e as any;
        
        // Check graphQLErrors first
        if (error.graphQLErrors && error.graphQLErrors.length > 0) {
          const firstError = error.graphQLErrors[0];
          if (firstError.message) {
            errorMessage = firstError.message;
          }
        }
        
        // Check networkError.result.errors (most common for Apollo errors)
        else if (error.networkError && error.networkError.result && error.networkError.result.errors) {
          const errors = error.networkError.result.errors;
          if (errors.length > 0) {
            const firstError = errors[0];
            if (firstError.message) {
              errorMessage = firstError.message;
            }
          }
        }
        
        // Check if the error itself has the message
        else if (error.message && typeof error.message === 'string' && !error.message.includes('Response not successful')) {
          errorMessage = error.message;
        }
      }
      
      setNotice({visible: true, message: errorMessage, type: 'error', title: 'Error'});
    } finally {
      setSendingEmailOtp(false);
    }
  };

  const handleSubmitEmailOtp = async () => {
    const otpValue = otp.join('');
    if (!otpValue || otpValue.length !== 6) {
      setNotice({visible: true, message: 'Please enter the 6-digit OTP sent to your email.', type: 'error', title: 'Error'});
      return;
    }
    try {
      setVerifyingEmailOtp(true);
      const data = await authService.verifyEmailOtp(otpValue, email.toLowerCase().trim());
      
      if (data?.verifyEmailOtp?.email) {
        // Update user state with email verification status
        dispatch(setUserData({
          firstName: null,
          lastName: null,
          email: null,
          dateOfBirth: null,
          gender: null,
          countryId: null,
          stateId: null,
          cityId: null,
          city: null,
          state: null,
          country: null,
        }));
        setNotice({visible: true, message: 'Your email has been successfully verified.', type: 'success', title: 'Email Verified'});
        setShowEmailOtpModal(false);
        setOtp(['', '', '', '', '', '']);
      }
    } catch (e) {
      // Handle backend error messages for email OTP verification
      let errorMessage = 'Failed to verify your email OTP. Please try again.';
      
      // Handle GraphQL/Apollo errors - check multiple possible error locations
      if (e && typeof e === 'object') {
        const error = e as any;
        
        // Check graphQLErrors first
        if (error.graphQLErrors && error.graphQLErrors.length > 0) {
          const firstError = error.graphQLErrors[0];
          if (firstError.message) {
            errorMessage = firstError.message;
          }
        }
        
        // Check networkError.result.errors (most common for Apollo errors)
        else if (error.networkError && error.networkError.result && error.networkError.result.errors) {
          const errors = error.networkError.result.errors;
          if (errors.length > 0) {
            const firstError = errors[0];
            if (firstError.message) {
              errorMessage = firstError.message;
            }
          }
        }
        
        // Check if the error itself has the message
        else if (error.message && typeof error.message === 'string' && !error.message.includes('Response not successful')) {
          errorMessage = error.message;
        }
      }
      
      setNotice({visible: true, message: errorMessage, type: 'error', title: 'Error'});
    } finally {
      setVerifyingEmailOtp(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      {/* Header with Back Navigation */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Back</Text>
        </TouchableOpacity>
      </View>
      
      <View style={styles.container}>
        <TouchableOpacity style={styles.avatarContainer} onPress={pickAvatar} activeOpacity={0.8}>
          {selectedAvatar?.uri ? (
            <Image source={{ uri: selectedAvatar.uri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarRequired, { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.buttonBackground }]}>
              <Icon name="person" size={56} color={COLORS.textWhite} />
            </View>
          )}
          <View style={styles.editIconContainer}>
            <Icon name="camera" size={20} color={COLORS.textWhite} />
          </View>
        </TouchableOpacity>
        <Text style={[styles.avatarLabel, !selectedAvatar && styles.avatarLabelRequired]}>
          Profile Picture {!selectedAvatar && <Text style={{color: COLORS.textWhite}}>*</Text>}
        </Text>
        <ScrollView 
          contentContainerStyle={styles.scrollContent} 
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        >
          <View style={styles.content}>
            <View style={styles.row}>
              <View style={{ flex: 1, marginRight: 12, marginBottom: 16 }}>
                <CustomInput
                  label="First Name"
                  placeholder="First Name"
                  value={firstName}
                  onChangeText={(text) => {
                    setFirstName(text);
                    // Clear error when user starts typing
                    if (validationErrors.firstName) {
                      setValidationErrors(prev => ({ ...prev, firstName: '' }));
                    }
                  }}
                  required={true}
                  error={validationErrors.firstName}
                />
              </View>
              <View style={{ flex: 1 }}>
                <CustomInput
                  label="Last Name"
                  placeholder="Last Name"
                  value={lastName}
                  onChangeText={(text) => {
                    setLastName(text);
                    // Clear error when user starts typing
                    if (validationErrors.lastName) {
                      setValidationErrors(prev => ({ ...prev, lastName: '' }));
                    }
                  }}
                  required={true}
                  error={validationErrors.lastName}
                />
              </View>
            </View>
            <Text style={styles.label}>
              DOB
              <Text style={styles.required}> *</Text>
            </Text>
            <TouchableOpacity 
              style={[
                styles.input, 
                styles.dateInputContainer,
                validationErrors.dob && styles.inputError
              ]} 
              onPress={() => {
                setShowDatePicker(true);
                // Clear error when user starts selecting
                if (validationErrors.dob) {
                  setValidationErrors(prev => ({ ...prev, dob: '' }));
                }
              }}
            >
              <Text style={[styles.dateText, !dob && styles.placeholderText]}>
                {dob ? dob.toLocaleDateString() : 'DOB'}
              </Text>
              <Icon name="calendar-outline" size={24} color={COLORS.textWhite} />
            </TouchableOpacity>
            <TouchableOpacity 
              style={{marginTop: -10, marginBottom: 14}}
            >
              {validationErrors.dob && (
                <Text style={styles.errorText}>{validationErrors.dob}</Text>
              )}
            </TouchableOpacity>
            <DateTimePickerModal
              isVisible={showDatePicker}
              mode="date"
              onConfirm={(date) => {
                setShowDatePicker(false);
                setDob(date);
              }}
              onCancel={() => setShowDatePicker(false)}
              maximumDate={new Date()}
              textColor={COLORS.textWhite}
              accentColor={COLORS.buttonBackground}
              display="spinner"
              modalStyleIOS={{
                backgroundColor: COLORS.modalBackground,
              }}
              style={{
                backgroundColor: COLORS.modalBackground,
              }}
              customHeaderIOS={() => (
                <View style={{ backgroundColor: COLORS.modalBackground, padding: 16 }}>
                  <Text style={{ color: COLORS.textWhite, fontSize: 18, fontWeight: '600' }}>
                    Select Date
                  </Text>
                </View>
              )}
            />
            <Text style={styles.label}>
              Gender
              <Text style={styles.required}> *</Text>
            </Text>
            <TouchableOpacity 
              style={[
                styles.input,
                validationErrors.gender && styles.inputError
              ]} 
              onPress={() => {
                setShowGenderPicker(true);
                // Clear error when user starts selecting
                if (validationErrors.gender) {
                  setValidationErrors(prev => ({ ...prev, gender: '' }));
                }
              }}
            >
              <Text style={[styles.dateText, !gender && styles.placeholderText]}>
                {gender ? genderOptions.find(opt => opt.value === gender)?.label : 'Select Gender'}
              </Text>
            </TouchableOpacity>
            {validationErrors.gender && (
              <Text style={styles.errorText}>{validationErrors.gender}</Text>
            )}
            <CustomInput
              label="Email Id"
              placeholder="Email id"
              value={email}
              onChangeText={(text) => {
                setEmail(text.toLowerCase().trim());
                // Clear error when user starts typing
                if (validationErrors.email) {
                  setValidationErrors(prev => ({ ...prev, email: '' }));
                }
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              required={true}
              error={validationErrors.email}
            />
            <Text
              style={styles.optional}
              onPress={handleVerifyEmail}
            >
              {sendingEmailOtp ? 'Sending OTP...' : 'Verify Email (Optional)'}
            </Text>
            
            {/* Country Picker */}
            <Text style={styles.label}>
              Country
              <Text style={styles.required}> *</Text>
            </Text>
            <TouchableOpacity 
              style={[
                styles.input, 
                styles.dateInputContainer,
                validationErrors.country && styles.inputError
              ]} 
              onPress={() => {
                handleCountryPress();
                // Clear error when user starts selecting
                if (validationErrors.country) {
                  setValidationErrors(prev => ({ ...prev, country: '' }));
                }
              }}
            >
              <Text style={[styles.dateText, !selectedCountry && styles.placeholderText]}>
                {selectedCountry ? `${selectedCountry.countryName} (${selectedCountry.countryCode})` : 'Select Country'}
              </Text>
              <Icon name="chevron-down-outline" size={20} color={COLORS.textWhite} />
            </TouchableOpacity>
            {validationErrors.country && (
              <Text style={styles.errorText}>{validationErrors.country}</Text>
            )}
            
            {/* State Picker */}
            <Text style={styles.label}>
              State
              <Text style={styles.required}> *</Text>
            </Text>
            <TouchableOpacity 
              style={[
                styles.input, 
                styles.dateInputContainer, 
                !selectedCountry && styles.inputDisabled,
                validationErrors.state && styles.inputError
              ]} 
              onPress={() => {
                handleStatePress();
                // Clear error when user starts selecting
                if (validationErrors.state) {
                  setValidationErrors(prev => ({ ...prev, state: '' }));
                }
              }}
              disabled={!selectedCountry}
            >
              <Text style={[styles.dateText, !selectedState && styles.placeholderText]}>
                {selectedState ? selectedState.stateName : 'Select State'}
              </Text>
              <Icon name="chevron-down-outline" size={20} color={COLORS.textWhite} />
            </TouchableOpacity>
            {validationErrors.state && (
              <Text style={styles.errorText}>{validationErrors.state}</Text>
            )}
            
            {/* City Picker */}
            <Text style={styles.label}>
              City
              <Text style={styles.required}> *</Text>
            </Text>
            <TouchableOpacity 
              style={[
                styles.input, 
                styles.dateInputContainer, 
                !selectedState && styles.inputDisabled,
                validationErrors.city && styles.inputError
              ]} 
              onPress={() => {
                handleCityPress();
                // Clear error when user starts selecting
                if (validationErrors.city) {
                  setValidationErrors(prev => ({ ...prev, city: '' }));
                }
              }}
              disabled={!selectedState}
            >
              <Text style={[styles.dateText, !selectedCity && styles.placeholderText]}>
                {selectedCity ? selectedCity.cityName : 'Select City'}
              </Text>
              <Icon name="chevron-down-outline" size={20} color={COLORS.textWhite} />
            </TouchableOpacity>
            {validationErrors.city && (
              <Text style={styles.errorText}>{validationErrors.city}</Text>
            )}

            <View style={styles.buttonWrapper}>
              <FilledButton
                title="Continue"
                onPress={handleContinue}
                disabled={updating || uploadingAvatar}
                loading={updating || uploadingAvatar}
                loadingText={uploadingAvatar ? "Uploading..." : "Updating..."}
              />
            </View>
          </View>
        </ScrollView>
      </View>

      {/* Email OTP Modal */}
      <Modal
        visible={showEmailOtpModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEmailOtpModal(false)}
        onShow={() => setOtp(['', '', '', '', '', ''])}
      >
        <View style={{ flex: 1 }}>
          {/* Blur background */}
          <BlurView
            intensity={60}
            tint="dark"
            style={StyleSheet.absoluteFillObject}
          />
          {/* Optional: dark overlay for extra dimming */}
          <View
            style={[
              StyleSheet.absoluteFillObject,
              { backgroundColor: 'rgba(26, 21, 54, 0.75)' }
            ]}
          />
          {/* Modal content centered */}
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: 12 }}>
                <TouchableOpacity
                  onPress={() => setShowEmailOtpModal(false)}
                  style={{ padding: 8, marginRight: 8 }}
                  hitSlop={{ top: 0, bottom: 10, left: 10, right: 10 }}
                >
                  <Text style={{ color: COLORS.textWhite, fontSize: 42 }}>{'\u2039'}</Text>
                </TouchableOpacity>
                <Text style={[styles.modalTitle, { flex: 1, textAlign: 'left', marginTop: 16 }]}>
                  Email OTP Verification
                </Text>
              </View>
              <Text style={styles.modalSubtitle}>
                Enter the 6 digit code we sent to your email{'\n'}
                <Text style={{ color: COLORS.textWhite, fontWeight: '600' }}>{email}</Text>
              </Text>
              <View style={styles.otpRow}>
                {otp.map((digit, idx) => (
                  <TextInput
                    key={idx}
                    ref={otpRefs[idx]}
                    style={styles.otpInput}
                    value={digit}
                    onChangeText={text => {
                      if (text.length > 1 && text.length === 6 && /^\d{6}$/.test(text)) {
                        setOtp(text.split(''));
                        otpRefs[5].current?.focus();
                      } else {
                        const newOtp = [...otp];
                        newOtp[idx] = text.replace(/[^0-9]/g, '').slice(0, 1);
                        setOtp(newOtp);
                        if (text && idx < otpRefs.length - 1) {
                          otpRefs[idx + 1].current?.focus();
                        }
                      }
                    }}
                    onKeyPress={({ nativeEvent }) => {
                      if (
                        nativeEvent.key === 'Backspace' &&
                        otp[idx] === '' &&
                        idx > 0
                      ) {
                        otpRefs[idx - 1].current?.focus();
                      }
                    }}
                    keyboardType="number-pad"
                    maxLength={6}
                    textAlign="center"
                    placeholder={'-'}
                    placeholderTextColor={COLORS.placeholder}
                  />
                ))} 
              </View>
              <TouchableOpacity style={styles.modalButton} onPress={handleSubmitEmailOtp} disabled={verifyingEmailOtp}>
                <Text style={styles.modalButtonText}>{verifyingEmailOtp ? 'Verifying...' : 'Submit'}</Text>
              </TouchableOpacity>
              <TouchableOpacity>
                <Text style={styles.resendOtpText}>Resend OTP</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Gender Picker Modal */}
      <Modal
        visible={showGenderPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGenderPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Gender</Text>
            <View style={styles.genderOptions}>
              {genderOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.genderOption,
                    gender === option.value && styles.genderOptionSelected
                  ]}
                  onPress={() => {
                    setGender(option.value);
                    setShowGenderPicker(false);
                  }}
                >
                  <Text style={[
                    styles.genderOptionText,
                    gender === option.value && styles.genderOptionTextSelected
                  ]}>
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity 
              style={styles.modalButton}
              onPress={() => setShowGenderPicker(false)}
            >
              <Text style={styles.modalButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Location Picker Modal */}
      <LocationPickerModal
        visible={showLocationPicker}
        onClose={() => setShowLocationPicker(false)}
        type={locationPickerType}
        title={
          locationPickerType === 'country' ? 'Select Country' :
          locationPickerType === 'state' ? 'Select State' : 'Select City'
        }
        onSelect={handleLocationSelect}
        countryId={selectedCountry?.countryId?.toString() || undefined}
        stateId={selectedState?.stateId?.toString() || undefined}
      />

      {/* Photo Source Modal for Android */}
      <Modal
        visible={showPhotoSourceModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPhotoSourceModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Profile Picture</Text>
            <Text style={styles.modalSubtitle}>Choose how you want to add your profile picture</Text>
            
            <TouchableOpacity 
              style={[styles.modalButton, styles.photoSourceButton]} 
              onPress={() => {
                setShowPhotoSourceModal(false);
                takePhoto();
              }}
            >
              <Icon name="camera" size={24} color={COLORS.buttonTextWhite} style={{ marginRight: 12 }} />
              <Text style={styles.modalButtonText}>Take Photo</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.modalButton, styles.photoSourceButton]} 
              onPress={() => {
                setShowPhotoSourceModal(false);
                chooseFromGallery();
              }}
            >
              <Icon name="images" size={24} color={COLORS.buttonTextWhite} style={{ marginRight: 12 }} />
              <Text style={styles.modalButtonText}>Choose from Gallery</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.modalButton, styles.cancelButton]} 
              onPress={() => setShowPhotoSourceModal(false)}
            >
              <Text style={[styles.modalButtonText, { color: COLORS.textWhite }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backIcon: {
    width: 12,
    height: 20,
    tintColor: COLORS.textWhite,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '500',
    letterSpacing: 0.5,
    color: COLORS.titleWhite,
    marginLeft: 18,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: 20,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 40, 
  },
  buttonContainer: {
    paddingHorizontal: 14,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    backgroundColor: COLORS.background,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 20,
  },
  backButton: {
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backText: {
    color: COLORS.textWhite,
    fontSize: 22,
  },
  content: {
    // No flex here, so content stays at the top
  },
  avatarContainer: {
    alignSelf: 'center',
    marginBottom: 42,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: COLORS.buttonBackground,
  },
  avatarRequired: {
    borderColor: COLORS.textWhite,
  },
  editIconContainer: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    padding: 4,
    borderWidth: 2,
    borderColor: COLORS.textWhite,
  },
  avatarLabel: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '400',
    textAlign: 'center',
    marginTop: -30,
    marginBottom: 42,
  },
  avatarLabelRequired: {
    color: COLORS.error,
  },
  row: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  input: {
    backgroundColor: COLORS.inputBackground,
    color: COLORS.textWhite,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    fontSize: 16,
  },
  inputPlaceholder: {
    fontSize: 16,
  },
  optional: {
    color: COLORS.placeholder,
    marginBottom: 14,
    marginLeft: 4,
    fontSize: 14,
    marginTop: 4,
  },
  button: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
  },
  buttonText: {
    color: COLORS.textWhite,
    fontWeight: 600,
    fontSize: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: COLORS.modalBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: 320,
    backgroundColor: COLORS.modalBackground,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: COLORS.boxShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  modalTitle: {
    color: COLORS.titleWhite,
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 12,
  },
  modalSubtitle: {
    color: COLORS.textWhite,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    width: '100%',
    gap: 8,
  },
  otpInput: {
    width: 36,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#231C3F',
    color: '#fff',
    fontSize: 20,
    textAlign: 'center',
    marginHorizontal: 2,
    // Shadow for iOS
    shadowColor: COLORS.boxShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    // Shadow for Android
    elevation: 2,
  },
  modalButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    width: '100%',
    marginBottom: 12,
  },
  modalButtonText: {
    color: COLORS.buttonTextWhite,
    fontWeight: '600',
    fontSize: 18,
  },
  resendOtpText: {
    color: COLORS.textWhite,
    fontSize: 16,
    textAlign: 'center',
    paddingVertical: 16,
    marginTop: 8,
  },
  label: {
    color: COLORS.textWhite,
    marginBottom: 8,
    fontSize: 18,
    fontWeight: '400',
    marginLeft: 4,
  },
  dateText: {
    color: COLORS.textWhite,
    fontSize: 16,
  },
  pickerContainer: {
    backgroundColor: COLORS.inputBackground,
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
  },
  picker: {
    color: COLORS.textWhite,
    height: 60,
    backgroundColor: COLORS.inputBackground,
  },
  genderOptions: {
    width: '100%',
    marginBottom: 24,
  },
  genderOption: {
    backgroundColor: COLORS.inputBackground,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  genderOptionSelected: {
    backgroundColor: COLORS.buttonBackground,
  },
  genderOptionText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  genderOptionTextSelected: {
    fontWeight: '600',
  },
  placeholderText: {
    color: COLORS.placeholder,
  },
  dateInputContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  buttonWrapper: {
    marginTop: 24,
  },
  inputDisabled: {
    opacity: 0.5,
  },
  inputError: {
    borderWidth: 1.5,
    borderColor: '#FF6B6B',
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  required: {
    color: COLORS.textWhite,
    fontSize: 18,
  },
  photoSourceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});
