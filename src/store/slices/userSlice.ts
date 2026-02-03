import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile } from '../../../src/interfaces/profile.interface';
import logger from '../../utils/logger';

const initialState: UserProfile = {
  userId: null,
  firstName: null,
  lastName: null,
  email: null,
  dateOfBirth: null,
  gender: null,
  isEmailVerified: false,
  bio: null,
  cityId: null,
  stateId: null,
  countryId: null,
  city: null,
  state: null,
  country: null,
  designation: null,
  yearsOfExperience: null,
  currentOrganization: null,
  expertise: null,
  linkedinLink: null,
  websiteLink: null,
  xLink: null,
  youtubeLink: null,
  instagramLink: null,
  facebookLink: null,
  chatRate: null,
  videoRate: null,
  totalReviews: null,
  wisetalkVerified: null,
  profileCompletion: null,
  completeProfilePath: null,
  profilePicture: null,
  wallet: null,
};

// Thunk to set user data and persist to AsyncStorage
export const setUserDataAndPersist = createAsyncThunk<
  Partial<UserProfile>,
  Partial<UserProfile>,
  { rejectValue: string }
>('user/setUserDataAndPersist', async (userData, { rejectWithValue, dispatch }) => {
  try {
    // Save to AsyncStorage
    await AsyncStorage.setItem('userData', JSON.stringify(userData));
    logger.log('User data saved to AsyncStorage', {
      component: 'store.slices.userSlice',
      action: 'setUserDataAndPersist',
      userId: userData.userId
    });
    
    // Dispatch the regular setUserData action
    dispatch(setUserData(userData));
    
    return userData;
  } catch (error) {
    logger.error('Failed to save user data to AsyncStorage', {
      component: 'store.slices.userSlice',
      action: 'setUserDataAndPersist',
      error: error instanceof Error ? error.message : String(error)
    });
    // Still update Redux state even if AsyncStorage save fails
    dispatch(setUserData(userData));
    return rejectWithValue('Failed to persist user data');
  }
});

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUserData: (state, action: PayloadAction<Partial<UserProfile>>) => {
      const newState = { ...state, ...action.payload };
      
      // Also save to AsyncStorage when user data is set
      // This ensures data is persisted even if setUserData is called directly
      AsyncStorage.setItem('userData', JSON.stringify(newState)).catch((error) => {
        logger.warn('Failed to save user data to AsyncStorage in reducer', {
          component: 'store.slices.userSlice',
          action: 'setUserData',
          error: error instanceof Error ? error.message : String(error)
        });
      });
      
      return newState;
    },
    clearUserData: (state) => {
      logger.log('clearUserData action dispatched', {
        component: 'store.slices.userSlice',
        action: 'clearUserData'
      });
      // Also clear from AsyncStorage
      AsyncStorage.removeItem('userData').catch((error) => {
        logger.warn('Failed to remove user data from AsyncStorage', {
          component: 'store.slices.userSlice',
          action: 'clearUserData',
          error: error instanceof Error ? error.message : String(error)
        });
      });
      return initialState;
    },
  },
});

export const { setUserData, clearUserData } = userSlice.actions;
export default userSlice.reducer; 