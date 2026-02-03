import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthState, Credentials } from '../../../src/interfaces/slices.interface';
import { checkAuthTokens, clearAuthTokens, performCompleteLogout, storeAuthTokens } from '../../utils/auth';
import { setUserData } from './userSlice';
import logger from '../../utils/logger';

const initialState: AuthState = {
  isAuthenticated: false,
  accessToken: null,
  refreshToken: null,
  loading: true,
  error: null,
  isCompletingLogin: false, // NEW: Flag to block tabs rendering during login completion
};

export const checkAuth = createAsyncThunk<
  { isAuthenticated: boolean; accessToken: string | null; refreshToken: string | null },
  void,
  { rejectValue: string; dispatch: any }
>('auth/checkAuth', async (_, { rejectWithValue, dispatch }) => {
  try {
    const authResult = await checkAuthTokens();
    
    // If authenticated, restore user data from AsyncStorage
    if (authResult.isAuthenticated && authResult.accessToken) {
      try {
        const userDataString = await AsyncStorage.getItem('userData');
        if (userDataString) {
          const userData = JSON.parse(userDataString);
          logger.log('Restoring user data from AsyncStorage', {
            component: 'store.slices.authSlice',
            action: 'checkAuth',
            userId: userData.userId
          });
          dispatch(setUserData(userData));
        } else {
          logger.debug('No user data found in AsyncStorage', {
            component: 'store.slices.authSlice',
            action: 'checkAuth'
          });
        }
      } catch (error) {
        logger.warn('Failed to restore user data from AsyncStorage', {
          component: 'store.slices.authSlice',
          action: 'checkAuth',
          error: error instanceof Error ? error.message : String(error)
        });
        // Don't fail auth check if user data restoration fails
      }
    }
    
    return authResult;
  } catch (error) {
    return rejectWithValue('Authentication failed');
  }
});

// Comprehensive logout thunk
export const logoutUser = createAsyncThunk<void, void, { rejectValue: string }>(
  'auth/logoutUser',
  async (_, { rejectWithValue }) => {
    try {
      await performCompleteLogout();
    } catch (error) {
      return rejectWithValue('Logout failed');
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action: { payload: Credentials }) => {
      logger.log('setCredentials action dispatched', {
        component: 'store.slices.authSlice',
        action: 'setCredentials',
        accessTokenLength: action.payload.accessToken?.length || 0,
        refreshTokenLength: action.payload.refreshToken?.length || 0
      });
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.isAuthenticated = true;
      logger.debug('Calling storeAuthTokens', {
        component: 'store.slices.authSlice',
        action: 'setCredentials'
      });
      storeAuthTokens(action.payload).catch((error) => {
        logger.error('Error storing auth tokens', {
          component: 'store.slices.authSlice',
          action: 'setCredentials',
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
      });
      logger.log('setCredentials action completed', {
        component: 'store.slices.authSlice',
        action: 'setCredentials'
      });
    },
    logout: (state) => {
      logger.log('logout action dispatched', {
        component: 'store.slices.authSlice',
        action: 'logout'
      });
      state.accessToken = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      logger.debug('Calling clearAuthTokens', {
        component: 'store.slices.authSlice',
        action: 'logout'
      });
      clearAuthTokens().catch((error) => {
        logger.error('Error clearing auth tokens', {
          component: 'store.slices.authSlice',
          action: 'logout',
          error: error instanceof Error ? error.message : String(error),
          errorStack: error instanceof Error ? error.stack : undefined
        });
      });
      logger.log('logout action completed', {
        component: 'store.slices.authSlice',
        action: 'logout'
      });
    },
    setCompletingLogin: (state, action: { payload: boolean }) => {
      logger.log('Setting isCompletingLogin', {
        component: 'store.slices.authSlice',
        action: 'setCompletingLogin',
        isCompletingLogin: action.payload
      });
      state.isCompletingLogin = action.payload;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(checkAuth.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(checkAuth.fulfilled, (state, action) => {
        state.loading = false;
        state.isAuthenticated = action.payload.isAuthenticated;
        state.accessToken = action.payload.accessToken;
        state.refreshToken = action.payload.refreshToken;
      })
      .addCase(checkAuth.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
        state.isAuthenticated = false;
      })
      .addCase(logoutUser.pending, (state) => {
        // Don't set loading to true - we want instant logout without loading screen
        state.loading = false;
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.accessToken = null;
        state.refreshToken = null;
        state.error = null;
      })
      .addCase(logoutUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { setCredentials, logout, setCompletingLogin } = authSlice.actions;
export default authSlice.reducer; 