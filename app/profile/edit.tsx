import { useApolloClient } from '@apollo/client';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { BlurView } from '@react-native-community/blur';
import * as ImagePicker from 'react-native-image-picker';
import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import { ActionSheetIOS, Image, Modal, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BackImage, BadgeImage, EditImage, FacebookImage, InstagramImage, LinkedInImage, OtherImage, XImage, YoutubeImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import CustomInput from '../../src/components/ui/inputs/CustomInput';
import LocationPickerModal from '../../src/components/ui/modal/LocationPickerModal';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import { COLORS } from '../../src/constants/Colors';
import { GET_SIGNED_UPLOAD_URL } from '../../src/graphql/queries';
import { useToken } from '../../src/hooks/useToken';
import { City, Country, State } from '../../src/interfaces/location.interface';
import { EditProfilePayload, Expertise } from '../../src/interfaces/profile.interface';
import { UserState } from '../../src/interfaces/slices.interface';
import { getLocationService, getProfileService } from '../../src/services';
import { AuthService } from '../../src/services/auth.service';
import { setUserData } from '../../src/store/slices/userSlice';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

// Add this type definition at the top of the file after the imports
type Gender = 'male' | 'female' | 'other';

export default function EditProfile() {
  const apolloClient = useApolloClient();
  const [tab, setTab] = useState<'personal' | 'professional'>('personal');
  const [notice, setNotice] = useState<{visible: boolean, message: string, type?: 'success' | 'error' | 'info', title?: string}>({visible: false, message: ''});
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const profileService = getProfileService();
  const userState = useSelector((state: RootState) => state.user);
  const authService = new AuthService(apolloClient as any);
  
  // Use centralized token management
  const { accessToken, validateAccessToken } = useToken();
  const locationService = getLocationService();
  const [updating, setUpdating] = useState(false);
  const [showExpertisePicker, setShowExpertisePicker] = useState(false);
  const [showGenderPicker, setShowGenderPicker] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [hasLoadedData, setHasLoadedData] = useState(false);

  // Avatar selection state
  const [selectedAvatar, setSelectedAvatar] = useState<{ name: string; uri: string; file: File } | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showPhotoSourceModal, setShowPhotoSourceModal] = useState(false);

  // Email verification states
  const [showEmailOtpModal, setShowEmailOtpModal] = useState(false);
  const [otp, setOtp] = useState(['', '', '', '', '', '']); // 6 digit OTP
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);
  const [verifyingEmailOtp, setVerifyingEmailOtp] = useState(false);
  
  // Create refs for each input
  const otpRefs = [
    useRef<TextInput>(null),
    useRef<TextInput>(null),
    useRef<TextInput>(null),
    useRef<TextInput>(null),
    useRef<TextInput>(null),
    useRef<TextInput>(null),
  ];

  // Add this array after the state declarations
  const genderOptions: { label: string; value: Gender }[] = [
    { label: 'Male', value: 'male' },
    { label: 'Female', value: 'female' },
    { label: 'Other', value: 'other' }
  ];

  // Personal Info States
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dob, setDob] = useState<Date | null>(null);
  const [gender, setGender] = useState('');
  const [email, setEmail] = useState('');
  const [about, setAbout] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Location picker states
  const [selectedCountry, setSelectedCountry] = useState<Country | null>(null);
  const [selectedState, setSelectedState] = useState<State | null>(null);
  const [selectedCity, setSelectedCity] = useState<City | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [locationPickerType, setLocationPickerType] = useState<'country' | 'state' | 'city'>('country');

  // Professional Info States
  const [designation, setDesignation] = useState('');
  const [experience, setExperience] = useState(0);
  const [originalExperience, setOriginalExperience] = useState<number | null>(null);
  const [organization, setOrganization] = useState('');
  const [showExperienceChangeModal, setShowExperienceChangeModal] = useState(false);
  const [selectedExpertiseIds, setSelectedExpertiseIds] = useState<string[]>([]);
  const [selectedExpertiseNames, setSelectedExpertiseNames] = useState<string[]>([]);
  // const [expertiseError, setExpertiseError] = useState<string>('');
  const [socialLinks, setSocialLinks] = useState({
    instagram: '',
    linkedin: '',
    facebook: '',
    youtube: '',
    x: '',
    other: '',
  });

  // Validation errors for mandatory fields
  const [validationErrors, setValidationErrors] = useState({
    firstName: '',
    lastName: '',
    dob: '',
    email: '',
    about: '',
    designation: '',
    experience: '',
    organization: '',
    expertise: '',
    linkedin: '',
    instagram: '',
    facebook: '',
    youtube: '',
    x: '',
    other: '',
  });

  // Add this to fetch user data from Redux store
  const userData = useSelector((state: RootState) => state.user as UserState);
  // console.log("from the profile edit page", userData);
  const [loadingExpertise, setLoadingExpertise] = useState(false);
  const [expertiseData, setExpertiseData] = useState<{ getExpertise?: Expertise[] } | null>(null);
  
  // Fetch expertise data
  useEffect(() => {
    const fetchExpertise = async () => {
      if (!accessToken) return;
      
      setLoadingExpertise(true);
      try {
        const data = await profileService.getExpertise();
        setExpertiseData(data);
      } catch (error) {
        logger.error('Error fetching expertise data', { 
          component: 'Profile.edit', 
          action: 'fetchExpertise', 
          hasAccessToken: !!accessToken,
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
        setNotice({
          visible: true,
          message: 'Failed to fetch expertise options. Please try again.',
          type: 'error',
          title: 'Error'
        });
      } finally {
        setLoadingExpertise(false);
      }
    };

    fetchExpertise();
  }, [accessToken]);

  // Location picker handlers
  const handleCountryPress = () => {
    setLocationPickerType('country');
    setShowLocationPicker(true);
  };

  const handleStatePress = () => {
    if (!selectedCountry) {
      setNotice({
        visible: true,
        message: 'Please select a country first',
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
        message: 'Please select a state first',
        type: 'error',
        title: 'Error'
      });
      return;
    }
    setLocationPickerType('city');
    setShowLocationPicker(true);
  };

  const handleLocationSelect = (item: Country | State | City) => {
    if (locationPickerType === 'country') {
      const country = item as Country;
      setSelectedCountry(country);
      setSelectedState(null);
      setSelectedCity(null);
    } else if (locationPickerType === 'state') {
      const state = item as State;
      setSelectedState(state);
      setSelectedCity(null);
    } else if (locationPickerType === 'city') {
      const city = item as City;
      setSelectedCity(city);
    }
    setShowLocationPicker(false);
  };

  // Helpers copied from chat flow (simplified)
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

  // Load user data from Redux store only once - no API calls needed
  useEffect(() => {
    if (!hasLoadedData && userState.firstName && userState.lastName && userState.email) {
      logger.log('Loading user data from Redux store', { 
        component: 'Profile.edit', 
        action: 'loadUserData', 
        userId: userState.userId,
        hasFirstName: !!userState.firstName,
        hasLastName: !!userState.lastName,
        hasEmail: !!userState.email 
      });
      
      // Load all data from Redux store
      setFirstName(userState.firstName || '');
      setLastName(userState.lastName || '');
      setDob(userState.dateOfBirth ? new Date(userState.dateOfBirth) : null);
      setGender(userState.gender || '');
      setEmail((userState.email || '').toLowerCase().trim());
      setAbout(userState.bio || '');
      setDesignation(userState.designation || '');
      const initialExperience = userState.yearsOfExperience || 0;
      setExperience(initialExperience);
      setOriginalExperience(initialExperience);
      setOrganization(userState.currentOrganization || '');
      
      // Handle expertise data
      if (userState.expertise && userState.expertise.length > 0) {
        const expertiseIds = userState.expertise.map((exp: any) => exp.expertiseId.toString());
        const expertiseNames = userState.expertise.map((exp: any) => exp.name);
        setSelectedExpertiseIds(expertiseIds);
        setSelectedExpertiseNames(expertiseNames);
      } else {
        setSelectedExpertiseIds([]);
        setSelectedExpertiseNames([]);
      }

      // Handle social links
      setSocialLinks({
        instagram: userState.instagramLink || '',
        linkedin: userState.linkedinLink || '',
        facebook: userState.facebookLink || '',
        youtube: userState.youtubeLink || '',
        x: userState.xLink || '',
        other: userState.websiteLink || '',
      });

      // Do not initialize selectedAvatar from existing picture; only set when user picks a new one

      // Simple location handling - use stored data directly (NO API CALLS)
      if (userState.country) {
        setSelectedCountry({
          countryId: userState.countryId || 0,
          countryName: userState.country,
          countryCode: ''
        });
      }
      
      if (userState.state) {
        setSelectedState({
          stateId: userState.stateId || 0,
          stateName: userState.state,
          countryId: userState.countryId || 0,
          stateCode: ''
        });
      }
      
      if (userState.city) {
        setSelectedCity({
          cityId: userState.cityId || 0,
          cityName: userState.city,
          stateId: userState.stateId || 0,
          countryId: userState.countryId || 0,
          cityCode: ''
        });
      }
      
      setHasLoadedData(true);
      logger.log('User data loaded from Redux store successfully', { 
        component: 'Profile.edit', 
        action: 'loadUserData', 
        userId: userState.userId,
        loadedFields: ['firstName', 'lastName', 'email', 'dob', 'gender', 'location', 'expertise', 'socialLinks'] 
      });
    }
  }, [hasLoadedData, userState]);


  // Simplified focus effect - just set tab
  useFocusEffect(
    React.useCallback(() => {
      setTab('personal');
      logger.debug('Profile edit page focused, tab reset to personal', { 
        component: 'Profile.edit', 
        action: 'useFocusEffect', 
        userId: userState.userId,
        currentTab: 'personal' 
      });
    }, [])
  );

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

  // URL validation functions for social media links
  const validateInstagramUrl = (url: string): boolean => {
    if (!url.trim()) return true; // Empty is valid
    const instagramRegex = /^https?:\/\/(www\.)?instagram\.com\/[a-zA-Z0-9_.]+\/?$/;
    return instagramRegex.test(url);
  };

  const validateFacebookUrl = (url: string): boolean => {
    if (!url.trim()) return true; // Empty is valid
    const facebookRegex = /^https?:\/\/(www\.)?facebook\.com\/[a-zA-Z0-9_.]+\/?$/;
    return facebookRegex.test(url);
  };

  const validateLinkedInUrl = (url: string): boolean => {
    if (!url.trim()) return true; // Empty is valid
    const linkedinRegex = /^https?:\/\/(www\.)?linkedin\.com\/(in|company)\/[a-zA-Z0-9_.-]+\/?$/;
    return linkedinRegex.test(url);
  };

  const validateYouTubeUrl = (url: string): boolean => {
    if (!url.trim()) return true; // Empty is valid
    const youtubeRegex = /^https?:\/\/(www\.)?(youtube\.com\/(channel\/|c\/|user\/|@)?[a-zA-Z0-9_.-]+|youtu\.be\/[a-zA-Z0-9_.-]+)\/?$/;
    return youtubeRegex.test(url);
  };

  const validateXUrl = (url: string): boolean => {
    if (!url.trim()) return true; // Empty is valid
    const xRegex = /^https?:\/\/(www\.)?(x\.com|twitter\.com)\/[a-zA-Z0-9_]+\/?$/;
    return xRegex.test(url);
  };

  const validateWebsiteUrl = (url: string): boolean => {
    if (!url.trim()) return true; // Empty is valid
    const websiteRegex = /^https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/;
    return websiteRegex.test(url);
  };

  // Validation function for personal fields
  const validatePersonalFields = () => {
    const errors = {
      firstName: '',
      lastName: '',
      dob: '',
      email: '',
      about: '',
      designation: '',
      experience: '',
      organization: '',
      expertise: '',
      linkedin: '',
      instagram: '',
      facebook: '',
      youtube: '',
      x: '',
      other: '',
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
      errors.email = 'Email is required';
      hasErrors = true;
    } else if (!validateEmail(email)) {
      errors.email = 'Please enter a valid email address';
      hasErrors = true;
    }

    // Validate date of birth and age restriction
    if (dob) {
      const today = new Date();
      const birthDate = new Date(dob);
      const age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      
      // Calculate exact age considering month and day
      const actualAge = monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate()) 
        ? age - 1 
        : age;
      
      if (actualAge < 12) {
        errors.dob = 'You must be at least 12 years old';
        hasErrors = true;
      }
    }

    setValidationErrors(errors);
    return !hasErrors;
  };

  // Validation function for professional fields
  const validateProfessionalFields = () => {
    const errors = {
      firstName: '',
      lastName: '',
      dob: '',
      email: '',
      about: '',
      designation: '',
      experience: '',
      organization: '',
      expertise: '',
      linkedin: '',
      instagram: '',
      facebook: '',
      youtube: '',
      x: '',
      other: '',
    };

    let hasErrors = false;

    // Validate about (optional, but if provided, enforce length)
    const aboutTrimmed = about.trim();
    if (aboutTrimmed) {
      if (aboutTrimmed.length < 50) {
        errors.about = 'About Me must be at least 50 characters long.';
        hasErrors = true;
      } else if (aboutTrimmed.length > 600) {
        errors.about = 'About Me cannot exceed 600 characters.';
        hasErrors = true;
      }
    }

    // Validate designation (optional, but if provided, enforce allowed chars)
    const designationTrimmed = designation.trim();
    if (designationTrimmed) {
      if (!/^[A-Za-z0-9 ]+$/.test(designationTrimmed)) {
        errors.designation = 'Designation should only contain alphabets and numbers.';
        hasErrors = true;
      }
    }

    // Validate experience (optional). 0 is allowed; disallow negatives only.
    if (String(experience).trim() !== '' && Number(experience) < 0) {
      errors.experience = 'Experience cannot be negative';
      hasErrors = true;
    }

    // Organization optional (no validation if empty)

    // Expertise optional (no validation if empty)

    // Validate LinkedIn (mandatory social link)
    if (!socialLinks.linkedin.trim()) {
      errors.linkedin = 'LinkedIn profile is required';
      hasErrors = true;
    } else if (!validateLinkedInUrl(socialLinks.linkedin)) {
      errors.linkedin = 'Please enter a valid LinkedIn URL (e.g., https://linkedin.com/in/username)';
      hasErrors = true;
    }

    // Validate Instagram URL
    if (socialLinks.instagram.trim() && !validateInstagramUrl(socialLinks.instagram)) {
      errors.instagram = 'Please enter a valid Instagram URL (e.g., https://instagram.com/username)';
      hasErrors = true;
    }

    // Validate Facebook URL
    if (socialLinks.facebook.trim() && !validateFacebookUrl(socialLinks.facebook)) {
      errors.facebook = 'Please enter a valid Facebook URL (e.g., https://facebook.com/username)';
      hasErrors = true;
    }

    // Validate YouTube URL
    if (socialLinks.youtube.trim() && !validateYouTubeUrl(socialLinks.youtube)) {
      errors.youtube = 'Please enter a valid YouTube URL (e.g., https://youtube.com/@username)';
      hasErrors = true;
    }

    // Validate X (Twitter) URL
    if (socialLinks.x.trim() && !validateXUrl(socialLinks.x)) {
      errors.x = 'Please enter a valid X/Twitter URL (e.g., https://x.com/username)';
      hasErrors = true;
    }

    // Validate Website URL
    if (socialLinks.other.trim() && !validateWebsiteUrl(socialLinks.other)) {
      errors.other = 'Please enter a valid website URL (e.g., https://example.com)';
      hasErrors = true;
    }

    setValidationErrors(errors);
    return !hasErrors;
  };

  // Handle Next button for personal tab
  const handleNext = () => {
    if (!validatePersonalFields()) {
      setNotice({
        visible: true,
        message: 'Please fill in all required fields in the Personal tab.',
        type: 'error',
        title: 'Validation Error'
      });
      return;
    }
    setTab('professional');
  };

  const handleSubmit = async () => {
    // Validate both personal and professional fields before submission
    if (!validatePersonalFields()) {
      setNotice({
        visible: true,
        message: 'Please fill in all required fields in the Personal tab.',
        type: 'error',
        title: 'Validation Error'
      });
      setTab('personal'); // Switch to personal tab to show errors
      return;
    }

    if (!validateProfessionalFields()) {
      setNotice({
        visible: true,
        message: 'Please fill in all required fields in the Professional tab.',
        type: 'error',
        title: 'Validation Error'
      });
      setTab('professional'); // Switch to professional tab to show errors
      return;
    }

    // Check if experience changed to/from 0
    const originalExp = originalExperience ?? 0;
    const currentExp = experience;
    const isChangingToZero = originalExp > 0 && currentExp === 0;
    const isChangingFromZero = originalExp === 0 && currentExp > 0;

    if (isChangingToZero || isChangingFromZero) {
      // Show confirmation modal
      setShowExperienceChangeModal(true);
      return;
    }

    // No experience change to/from 0, proceed with submission
    performSubmit();
  };

  const performSubmit = async () => {
    try {
      setUpdating(true);
      
      if (!accessToken) {
        navigation.replace('Auth', { screen: 'Login' });
        return;
      }

      const payload: EditProfilePayload = {
        firstName,
        lastName,
        gender,
        email: email.toLowerCase().trim(),
        dateOfBirth: dob ? dob.toISOString() : undefined,
        bio: about,
        cityId: selectedCity?.cityId || undefined,
        stateId: selectedState?.stateId || undefined,
        countryId: selectedCountry?.countryId || undefined,
        designation,
        yearsOfExperience: parseFloat(experience.toString()),
        currentOrganization: organization,
        expertise: selectedExpertiseIds.map(Number),
        linkedinLink: socialLinks.linkedin,
        xLink: socialLinks.x,
        youtubeLink: socialLinks.youtube,
        instagramLink: socialLinks.instagram,
        facebookLink: socialLinks.facebook,
      };

      // If user selected a new avatar, upload it first via signed URL and include path
      if (selectedAvatar) {
        setUploadingAvatar(true);
        const path = await uploadFileWithSignedUrl(selectedAvatar.file);
        setUploadingAvatar(false);
        if (!path) {
          setNotice({ visible: true, message: 'Failed to upload profile picture. Please try again.', type: 'error', title: 'Upload Failed' });
          setUpdating(false);
          return;
        }
        payload.profilePicture = path; // send path string as required
      }

      const response = await profileService.updateUserInfo(payload, accessToken);

      if (response?.updateUserInfo) {
        const preservedProfilePicture = response.updateUserInfo.profilePicture ?? userState.profilePicture ?? null;
        logger.log('Profile update response received', { 
          component: 'Profile.edit', 
          action: 'performSubmit', 
          userId: response.updateUserInfo.userId || userState.userId,
          updatedFields: Object.keys(response.updateUserInfo),
          hasProfilePicture: !!preservedProfilePicture 
        });
        dispatch(setUserData({
          firstName: response.updateUserInfo.firstName,
          lastName: response.updateUserInfo.lastName,
          dateOfBirth: response.updateUserInfo.dateOfBirth,
          gender: response.updateUserInfo.gender,
          email: response.updateUserInfo.email,
          bio: response.updateUserInfo.bio,
          cityId: response.updateUserInfo.cityId,
          stateId: response.updateUserInfo.stateId,
          countryId: response.updateUserInfo.countryId,
          city: response.updateUserInfo.city,
          state: response.updateUserInfo.state,
          country: response.updateUserInfo.country,
          designation: response.updateUserInfo.designation,
          yearsOfExperience: response.updateUserInfo.yearsOfExperience,
          currentOrganization: response.updateUserInfo.currentOrganization,
          expertise: response.updateUserInfo.expertise || null,
          linkedinLink: response.updateUserInfo.linkedinLink,
          websiteLink: response.updateUserInfo.websiteLink,
          xLink: response.updateUserInfo.xLink,
          youtubeLink: response.updateUserInfo.youtubeLink,
          instagramLink: response.updateUserInfo.instagramLink,
          facebookLink: response.updateUserInfo.facebookLink,
          profileCompletion: response.updateUserInfo.profileCompletion || null,
          profilePicture: preservedProfilePicture,
          wallet: response.updateUserInfo.wallet || null,
          isEmailVerified: (response.updateUserInfo as any).emailVerified ?? (response.updateUserInfo as any).isEmailVerified ?? userState.isEmailVerified ?? false,
        }));
        
        // Update original experience after successful save
        setOriginalExperience(response.updateUserInfo.yearsOfExperience || 0);
        
        setNotice({
          visible: true,
          message: 'Profile updated successfully',
          type: 'success',
          title: 'Success'
        });
        // Clear local selection after success
        setSelectedAvatar(null);
        // Close experience change modal if open
        setShowExperienceChangeModal(false);
      }
    } catch (e) {
      logger.error('Error updating user profile information', { 
        component: 'Profile.edit', 
        action: 'performSubmit', 
        userId: userState.userId,
        error: e instanceof Error ? e.message : 'Unknown error',
        errorName: e instanceof Error ? e.name : 'Unknown error type',
        errorStack: e instanceof Error ? e.stack : 'No stack trace',
        payload: {
          hasFirstName: !!firstName,
          hasLastName: !!lastName,
          hasEmail: !!email,
          hasAvatar: !!selectedAvatar,
          expertiseCount: selectedExpertiseIds.length 
        } 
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
    }
  };

  const handleVerifyEmail = async () => {
    if (!email) {
      setNotice({visible: true, message: 'Please enter your email before verifying.', type: 'error', title: 'Error'});
      return;
    }
    try {
      if (!accessToken) {
        navigation.replace('Auth', { screen: 'Login' });
        return;
      }

      setSendingEmailOtp(true);
      const data = await authService.getEmailOtp(email.toLowerCase().trim(), accessToken);
      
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

  // Remove loading state to prevent stuck loading

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      
      {/* Header with Back Navigation */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Edit Profile</Text>
        </TouchableOpacity>
      </View>

      {/* Tab Navigation Box */}
      <View style={styles.tabContainer}>
        <View style={styles.tabBox}>
          <TouchableOpacity
            style={[
              styles.tabButton,
              tab === 'personal' && styles.tabButtonActive
            ]}
            onPress={() => setTab('personal')}
          >
            <Text style={[
              styles.tabButtonText,
              tab === 'personal' && styles.tabButtonTextActive
            ]}>
              Personal
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabButton,
              tab === 'professional' && styles.tabButtonActive
            ]}
            onPress={() => setTab('professional')}
          >
            <Text style={[
              styles.tabButtonText,
              tab === 'professional' && styles.tabButtonTextActive
            ]}>
              Professional
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {tab === 'personal' ? (
          <>
            {/* Avatar */}
            <View style={styles.avatarContainer}>
              <TouchableOpacity onPress={pickAvatar} activeOpacity={0.8}>
                {selectedAvatar?.uri ? (
                  <Image source={{ uri: selectedAvatar.uri }} style={styles.avatar} />
                ) : userData?.profilePicture?.url ? (
                  <Image source={{ uri: userData.profilePicture.url }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.buttonBackground }]}>
                    <Icon name="person" size={56} color={COLORS.textWhite} />
                  </View>
                )}
                <View style={styles.editIconContainer}>
                  <Image source={EditImage} style={styles.editIcon} />
                </View>
              </TouchableOpacity>
            </View>
            <View style={[styles.row, {marginBottom: 16}]}>
              <View style={{ flex: 1, marginRight: 12 }}>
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
            <View style={styles.column}>
              <Text style={styles.label}>
                DOB
                <Text style={styles.required}> *</Text>
              </Text>
              <TouchableOpacity 
                style={[styles.input, styles.dateInputContainer]} 
                onPress={() => setShowDatePicker(true)}
              >
                <Text style={[styles.dateText, !dob && styles.placeholderText]}>
                  {dob ? dob.toLocaleDateString() : 'Select Date of Birth'}
                </Text>
                <Icon name="calendar-outline" size={24} color={COLORS.textWhite} />
              </TouchableOpacity>
              <TouchableOpacity style={{marginTop: -10, marginBottom: 14}}>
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
            </View>
            <View style={styles.column}>
              <Text style={styles.label}>
                Gender
                <Text style={styles.required}> *</Text>
              </Text>
              <TouchableOpacity 
                style={styles.input} 
                onPress={() => setShowGenderPicker(true)}
              >
                <Text style={[styles.dateText, !gender && styles.placeholderText]}>
                  {gender ? genderOptions.find(opt => opt.value === gender)?.label : 'Select Gender'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.column}>
              <Text style={styles.label}>
                Email Id
                <Text style={styles.required}> *</Text>
              </Text>
              <View style={styles.emailInputContainer}>
                <TextInput
                  style={[
                    styles.input,
                    styles.emailInput,
                    validationErrors.email && styles.inputError
                  ]}
                  placeholder="Email id"
                  placeholderTextColor={COLORS.placeholder}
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
                  editable={false}
                />
                {(userState.isEmailVerified ?? false) && (
                  <View style={styles.emailVerifiedBadge}>
                    <Image source={BadgeImage} style={styles.emailVerifiedIcon} />
                  </View>
                )}
              </View>
              {validationErrors.email && (
                <Text style={styles.errorText}>{validationErrors.email}</Text>
              )}
            </View>
            {!(userState.isEmailVerified ?? false) && (
              <Text
                style={styles.verifyEmailText}
                onPress={handleVerifyEmail}
              >
                {sendingEmailOtp ? 'Sending OTP...' : 'Verify Email (Optional)'}
              </Text>
            )}
            <View style={{marginBottom: 16}}>
              <Text style={styles.label}>
                Country
                <Text style={styles.required}> *</Text>
              </Text>
              <TouchableOpacity 
                style={styles.input} 
                onPress={handleCountryPress}
              >
                <Text style={[styles.dateText, !selectedCountry && styles.placeholderText]}>
                  {selectedCountry ? selectedCountry.countryName : 'Select Country'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={{marginBottom: 16}}>
              <Text style={styles.label}>
                State
                <Text style={styles.required}> *</Text>
              </Text>
              <TouchableOpacity 
                style={styles.input} 
                onPress={handleStatePress}
              >
                <Text style={[styles.dateText, !selectedState && styles.placeholderText]}>
                  {selectedState ? selectedState.stateName : 'Select State'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={{marginBottom: 16}}>
              <Text style={styles.label}>
                City
                <Text style={styles.required}> *</Text>
              </Text>
              <TouchableOpacity 
                style={styles.input} 
                onPress={handleCityPress}
              >
                <Text style={[styles.dateText, !selectedCity && styles.placeholderText]}>
                  {selectedCity ? selectedCity.cityName : 'Select City'}
                </Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <View style={[styles.column, { marginTop: 16 }]}>
              <Text style={styles.label}>
                About
              </Text>
              <TextInput
                style={[
                  styles.input, 
                  { height: 140 },
                  validationErrors.about && styles.inputError
                ]}
                value={about}
                onChangeText={(text) => {
                  // Enforce max length in real time
                  const limited = text.length > 600 ? text.slice(0, 600) : text;
                  setAbout(limited);
                  // Clear error when user starts typing
                  if (validationErrors.about) {
                    setValidationErrors(prev => ({ ...prev, about: '' }));
                  }
                }}
                placeholder="Write Here... "
                placeholderTextColor={COLORS.placeholder}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
              />
              <Text style={[styles.helperText]}>{about.length}/600</Text>
              {validationErrors.about && (
                <Text style={styles.errorText}>{validationErrors.about}</Text>
              )}
            </View>
            <View>
              <CustomInput
                label="Your Designation"
                placeholder="Your Designation"
                value={designation}
                onChangeText={(text) => {
                  // Allow only letters, numbers, and spaces
                  const sanitized = text.replace(/[^A-Za-z0-9 ]+/g, '');
                  setDesignation(sanitized);
                  // Show error immediately if user attempted invalid characters
                  if (text !== sanitized) {
                    setValidationErrors(prev => ({ ...prev, designation: 'Designation should only contain alphabets and numbers.' }));
                  } else if (validationErrors.designation) {
                    setValidationErrors(prev => ({ ...prev, designation: '' }));
                  }
                  // Clear error when user starts typing
                }}
                required={false}
                error={validationErrors.designation}
              />
            </View>
            <View>
              <CustomInput
                label="Experience"
                placeholder="Experience (in years)"
                value={String(experience)}
                onChangeText={(text) => {
                  const numValue = Number(text) || 0;
                  // Limit experience to maximum 40 years
                  if (numValue <= 40) {
                    setExperience(numValue);
                  }
                  // Clear error when user starts typing
                  if (validationErrors.experience) {
                    setValidationErrors(prev => ({ ...prev, experience: '' }));
                  }
                }}
                keyboardType="phone-pad"
                required={false}
                error={validationErrors.experience}
              />
            </View>
            <View style={{marginBottom: 16}}>
              <CustomInput
                label="Current Organization"
                placeholder="Current Organization"
                value={organization}
                onChangeText={(text) => {
                  setOrganization(text);
                  // Clear error when user starts typing
                  if (validationErrors.organization) {
                    setValidationErrors(prev => ({ ...prev, organization: '' }));
                  }
                }}
                required={false}
                error={validationErrors.organization}
              />
            </View>
            <View style={[styles.column, {marginBottom: 16}]}>
              <Text style={styles.label}>
                Expertise at
              </Text>
              <TouchableOpacity 
                style={[
                  styles.input, 
                  validationErrors.expertise ? styles.inputError : null, 
                  { minHeight: 60 }
                ]}
                onPress={() => setShowExpertisePicker(true)}
                activeOpacity={0.8}
              >
                {selectedExpertiseNames.length === 0 ? (
                  <Text style={[styles.inputText, styles.placeholderText]}>
                    Select your expertise
                  </Text>
                ) : (
                  <View style={styles.chipContainer}>
                    {selectedExpertiseNames.map((name, idx) => (
                      <View key={idx} style={styles.chip}>
                        <Text style={styles.chipText}>{name}</Text>
                        <TouchableOpacity
                          onPress={() => {
                            // Remove from selected
                            const newIds = [...selectedExpertiseIds];
                            const newNames = [...selectedExpertiseNames];
                            newIds.splice(idx, 1);
                            newNames.splice(idx, 1);
                            setSelectedExpertiseIds(newIds);
                            setSelectedExpertiseNames(newNames);
                            // Clear error when user makes selection
                            if (newIds.length > 0 && validationErrors.expertise) {
                              setValidationErrors(prev => ({ ...prev, expertise: '' }));
                            }
                          }}
                        >
                          <Text style={styles.chipRemove}>×</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </TouchableOpacity>
              {validationErrors.expertise ? (
                <Text style={styles.errorText}>{validationErrors.expertise}</Text>
              ) : null}
            </View>
            <View style={styles.column}>
              <Text style={[styles.label, {marginBottom: 16}]}>Social Media Links</Text>
            </View>
            <View style={styles.socialRow}>
              <View style={styles.iconBox}>
                <Image source={InstagramImage} style={styles.socialIcon} />
              </View>
              <View style={{ flex: 1 }}>
                <TextInput
                  style={[
                    styles.inputSocial,
                    validationErrors.instagram && styles.inputError
                  ]}
                  value={socialLinks.instagram}
                  onChangeText={(v) => {
                    setSocialLinks({ ...socialLinks, instagram: v });
                    // Clear error when user starts typing
                    if (validationErrors.instagram) {
                      setValidationErrors(prev => ({ ...prev, instagram: '' }));
                    }
                  }}
                  placeholder="Instagram Link"
                  placeholderTextColor={COLORS.placeholder}
                />
                {validationErrors.instagram && (
                  <Text style={styles.errorText}>{validationErrors.instagram}</Text>
                )}
              </View>
            </View>
            <View style={styles.socialRow}>
              <View style={styles.iconBox}>
                <Image source={LinkedInImage} style={styles.socialIcon} />
                <Text style={styles.requiredAsterisk}>*</Text>
              </View>
              <View style={{ flex: 1 }}>
                <TextInput
                  style={[
                    styles.inputSocial,
                    validationErrors.linkedin && styles.inputError
                  ]}
                  value={socialLinks.linkedin}
                  onChangeText={(v) => {
                    setSocialLinks({ ...socialLinks, linkedin: v });
                    // Clear error when user starts typing
                    if (validationErrors.linkedin) {
                      setValidationErrors(prev => ({ ...prev, linkedin: '' }));
                    }
                  }}
                  placeholder="Linkedin Link *"
                  placeholderTextColor={COLORS.placeholder}
                />
                {validationErrors.linkedin && (
                  <Text style={styles.errorText}>{validationErrors.linkedin}</Text>
                )}
              </View>
            </View>
            <View style={styles.socialRow}>
              <View style={styles.iconBox}>
                <Image source={FacebookImage} style={styles.socialIcon} />
              </View>
              <View style={{ flex: 1 }}>
                <TextInput
                  style={[
                    styles.inputSocial,
                    validationErrors.facebook && styles.inputError
                  ]}
                  value={socialLinks.facebook}
                  onChangeText={(v) => {
                    setSocialLinks({ ...socialLinks, facebook: v });
                    // Clear error when user starts typing
                    if (validationErrors.facebook) {
                      setValidationErrors(prev => ({ ...prev, facebook: '' }));
                    }
                  }}
                  placeholder="Facebook Link"
                  placeholderTextColor={COLORS.placeholder}
                />
                {validationErrors.facebook && (
                  <Text style={styles.errorText}>{validationErrors.facebook}</Text>
                )}
              </View>
            </View>
            <View style={styles.socialRow}>
              <View style={styles.iconBox}>
                <Image source={YoutubeImage} style={styles.socialIcon} />
              </View>
              <View style={{ flex: 1 }}>
                <TextInput
                  style={[
                    styles.inputSocial,
                    validationErrors.youtube && styles.inputError
                  ]}
                  value={socialLinks.youtube}
                  onChangeText={(v) => {
                    setSocialLinks({ ...socialLinks, youtube: v });
                    // Clear error when user starts typing
                    if (validationErrors.youtube) {
                      setValidationErrors(prev => ({ ...prev, youtube: '' }));
                    }
                  }}
                  placeholder="Youtube Link"
                  placeholderTextColor={COLORS.placeholder}
                />
                {validationErrors.youtube && (
                  <Text style={styles.errorText}>{validationErrors.youtube}</Text>
                )}
              </View>
            </View>
            <View style={styles.socialRow}>
              <View style={styles.iconBox}>
                <Image source={XImage} style={styles.socialIcon} />
              </View>
              <View style={{ flex: 1 }}>
                <TextInput
                  style={[
                    styles.inputSocial,
                    validationErrors.x && styles.inputError
                  ]}
                  value={socialLinks.x}
                  onChangeText={(v) => {
                    setSocialLinks({ ...socialLinks, x: v });
                    // Clear error when user starts typing
                    if (validationErrors.x) {
                      setValidationErrors(prev => ({ ...prev, x: '' }));
                    }
                  }}
                  placeholder="X Link"
                  placeholderTextColor={COLORS.placeholder}
                />
                {validationErrors.x && (
                  <Text style={styles.errorText}>{validationErrors.x}</Text>
                )}
              </View>
            </View>
            <View style={styles.socialRow}>
              <View style={styles.iconBox}>
                <Image source={OtherImage} style={styles.socialIcon} />
              </View>
              <View style={{ flex: 1 }}>
                <TextInput
                  style={[
                    styles.inputSocial,
                    validationErrors.other && styles.inputError
                  ]}
                  value={socialLinks.other}
                  onChangeText={(v) => {
                    setSocialLinks({ ...socialLinks, other: v });
                    // Clear error when user starts typing
                    if (validationErrors.other) {
                      setValidationErrors(prev => ({ ...prev, other: '' }));
                    }
                  }}
                  placeholder="Other Link"
                  placeholderTextColor={COLORS.placeholder}
                />
                {validationErrors.other && (
                  <Text style={styles.errorText}>{validationErrors.other}</Text>
                )}
              </View>
            </View>
          </>
        )}
        <View style={{marginTop: 16}}>
          {tab === 'personal' ? (
            <FilledButton
              title="Next"
              onPress={handleNext}
            />
          ) : (
            <FilledButton
              title="Submit"
              onPress={handleSubmit}
              loading={updating}
              loadingText="Updating..."
            />
          )}
        </View>
        <NoticeModal
          visible={notice.visible}
          message={notice.message}
          type={notice.type}
          title={notice.title}
          onClose={() => {
            const wasSuccess = notice.type === 'success';
            setNotice({ visible: false, message: '', type: 'info', title: '' });
            if (wasSuccess) {
              navigation.replace('Profile');
            }
          }}
        />
        <LocationPickerModal
          visible={showLocationPicker}
          type={locationPickerType}
          title={`Select ${locationPickerType.charAt(0).toUpperCase() + locationPickerType.slice(1)}`}
          onClose={() => setShowLocationPicker(false)}
          onSelect={handleLocationSelect}
          countryId={selectedCountry?.countryId?.toString()}
          stateId={selectedState?.stateId?.toString()}
        />
      </ScrollView>
      {/* Experience Change Confirmation Modal */}
      <Modal
        visible={showExperienceChangeModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowExperienceChangeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.experienceChangeModal}>
            <Text style={styles.experienceChangeTitle}>
              Experience Change Requires Verification
            </Text>
            <Text style={styles.experienceChangeMessage}>
              Changing your experience to/from 0 years will remove your verification badge. You'll need to complete the verification process again to restore your verified status.
            </Text>
            <View style={styles.experienceChangeButtons}>
              <TouchableOpacity
                style={[styles.experienceChangeButton, styles.skipButton]}
                onPress={() => {
                  setShowExperienceChangeModal(false);
                  // Revert experience to original value
                  if (originalExperience !== null) {
                    setExperience(originalExperience);
                  }
                }}
              >
                <Text style={styles.skipButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.experienceChangeButton, styles.continueButton]}
                onPress={() => {
                  setShowExperienceChangeModal(false);
                  performSubmit();
                }}
              >
                <Text style={styles.continueButtonText}>Continue & Submit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        visible={showExpertisePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowExpertisePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Expertise</Text>
            <View style={styles.scrollableOptions}>
              <ScrollView showsVerticalScrollIndicator={false}>
                {loadingExpertise ? (
                  <Text style={styles.loadingText}>Loading...</Text>
                ) : (
                  expertiseData?.getExpertise?.map((exp: any) => {
                    const isSelected = selectedExpertiseIds.includes(exp.expertiseId.toString());
                    return (
                      <TouchableOpacity
                        key={exp.expertiseId}
                        style={[
                          styles.expertiseOption,
                          isSelected && styles.expertiseOptionSelected
                        ]}
                        onPress={() => {
                          let newIds = [...selectedExpertiseIds];
                          let newNames = [...selectedExpertiseNames];
                          if (isSelected) {
                            // Remove
                            newIds = newIds.filter(id => id !== exp.expertiseId.toString());
                            newNames = newNames.filter(name => name !== exp.name);
                          } else {
                            // Add
                            newIds.push(exp.expertiseId.toString());
                            newNames.push(exp.name);
                          }
                          setSelectedExpertiseIds(newIds);
                          setSelectedExpertiseNames(newNames);
                          
                          // Clear error when user makes selection
                          if (newIds.length > 0 && validationErrors.expertise) {
                            setValidationErrors(prev => ({ ...prev, expertise: '' }));
                          }
                        }}
                      >
                        <Text style={[
                          styles.expertiseOptionText,
                          isSelected && styles.expertiseOptionTextSelected
                        ]}>
                          {exp.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>
            </View>
            <TouchableOpacity 
              style={styles.modalButton}
              onPress={() => setShowExpertisePicker(false)}
            >
              <Text style={styles.modalButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backButton: {
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIcon: {
    width: 12,
    height: 20,
    tintColor: COLORS.titleWhite,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '500',
    color: COLORS.titleWhite,
  },

  // New tab container styles
  tabContainer: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    backgroundColor: COLORS.background,
  },
  tabBox: {
    flexDirection: 'row',
    backgroundColor: '#231C3F',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: COLORS.buttonBackground,
  },
  tabButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.textWhite,
  },
  tabButtonTextActive: {
    color: COLORS.textWhite,
    fontWeight: '600',
  },

  // Remove old tab styles and keep existing ones
  scrollContent: { paddingHorizontal: 24, paddingBottom: 24 },
  avatarContainer: { 
    alignSelf: 'center', 
    marginBottom: 38, 
    marginTop: 20,
    position: 'relative',
  },
  avatar: { 
    width: 100, 
    height: 100, 
    borderRadius: 50 
  },
  editIconContainer: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 2,
    borderWidth: 2,
    borderColor: COLORS.buttonBackground,
  },
  editIcon: {
    width: 16,
    height: 16,
    tintColor: COLORS.buttonBackground,
  },
  row: { flexDirection: 'row', marginBottom: 1 },
  column: { flexDirection: 'column' },
  label: { color: COLORS.textWhite, marginBottom: 8, fontSize: 18, fontWeight: '400', marginLeft: 4 },
  input: { backgroundColor: COLORS.inputBackground, color: COLORS.textWhite, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, padding: 18, fontSize: 16 },
  
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconBox: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    position: 'relative',
  },
  requiredAsterisk: {
    position: 'absolute',
    top: -4,
    right: -4,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  inputSocial: {
    flex: 1,
    backgroundColor: COLORS.inputBackground,
    color: COLORS.textWhite,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    fontSize: 16,
    padding: 18,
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
  helperText: {
    color: COLORS.supportText,
    fontSize: 12,
    marginTop: 4,
    marginLeft: 4,
  },
  required: {
    color: COLORS.textWhite,
    fontSize: 18,
  },
  inputText: {
    color: COLORS.textWhite,
    fontSize: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '80%',
    backgroundColor: COLORS.modalBackground,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  modalTitle: {
    color: COLORS.textWhite,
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
  scrollableOptions: {
    width: '100%',
    maxHeight: 300,
    marginBottom: 16,
  },
  expertiseOption: {
    backgroundColor: COLORS.inputBackground,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  expertiseOptionSelected: {
    backgroundColor: '#2d1e6b',
  },
  expertiseOptionText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  expertiseOptionTextSelected: {
    fontWeight: '700',
    color: COLORS.textWhite,
  },
  loadingText: {
    color: COLORS.textWhite,
    fontSize: 16,
    textAlign: 'center',
  },
  modalButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    width: '100%',
    marginTop: 12,
  },
  modalButtonText: {
    color: COLORS.textWhite,
    fontWeight: '600',
    fontSize: 18,
  },
  placeholderText: {
    color: COLORS.placeholder,
    fontSize: 16,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 8,
  },
  chipText: {
    color: COLORS.textWhite,
    fontSize: 14,
    marginRight: 4,
  },
  chipRemove: {
    color: COLORS.textWhite,
    fontWeight: 'bold',
    fontSize: 16,
    marginLeft: 2,
  },
  dateText: {
    color: COLORS.textWhite,
    fontSize: 16,
  },
  socialIcon: {
    width: 34,
    height: 34,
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
  dateInputContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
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
  experienceChangeModal: {
    width: '90%',
    maxWidth: 380,
    backgroundColor: COLORS.modalBackground,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    shadowColor: COLORS.boxShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 2,
    borderColor: '#FF6B6B',
  },
  experienceChangeTitle: {
    color: COLORS.titleWhite,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
    textAlign: 'center',
  },
  experienceChangeMessage: {
    color: COLORS.textWhite,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 28,
    textAlign: 'center',
  },
  experienceChangeButtons: {
    width: '100%',
    gap: 12,
  },
  experienceChangeButton: {
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    width: '100%',
  },
  skipButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  skipButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  continueButton: {
    backgroundColor: COLORS.buttonBackground,
  },
  continueButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  optional: {
    color: COLORS.placeholder,
    fontSize: 12,
    marginLeft: 4,
    marginTop: 6,
    marginBottom: 12,
  },
  verifyEmailText: {
    color: COLORS.buttonBackground,
    fontSize: 12,
    marginLeft: 4,
    marginTop: 6,
    marginBottom: 12,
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
  resendOtpText: {
    color: COLORS.textWhite,
    fontSize: 16,
    textAlign: 'center',
    paddingVertical: 16,
    marginTop: 8,
  },
  emailInputContainer: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  emailInput: {
    flex: 1,
    paddingRight: 50, // Add padding to make room for the badge icon
  },
  emailVerifiedBadge: {
    position: 'absolute',
    right: 16,
    top: 16, // Position at same vertical level as text input padding
    justifyContent: 'center',
    alignItems: 'center',
  },
  emailVerifiedIcon: {
    width: 20,
    height: 20,
    tintColor: COLORS.buttonBackground,
  },
});
