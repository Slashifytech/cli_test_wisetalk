import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { UserAvailability } from '../../interfaces/availability.interface';
import { AvailabilityState } from '../../interfaces/slices.interface';

const initialState: AvailabilityState = {
  availabilities: [],
  loading: false,
  error: null,
  lastFetched: null,
};

const availabilitySlice = createSlice({
  name: 'availability',
  initialState,
  reducers: {
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
      if (action.payload) {
        state.error = null; // Clear error when starting new request
      }
    },
    setAvailabilities: (state, action: PayloadAction<UserAvailability[]>) => {
      state.availabilities = action.payload;
      state.loading = false;
      state.error = null;
      state.lastFetched = new Date().toISOString();
    },
    addAvailability: (state, action: PayloadAction<UserAvailability>) => {
      state.availabilities.push(action.payload);
      state.lastFetched = new Date().toISOString();
    },
    removeAvailability: (state, action: PayloadAction<number>) => {
      state.availabilities = state.availabilities.filter(
        availability => availability.userAvailabilityId !== action.payload
      );
      state.lastFetched = new Date().toISOString();
    },
    setError: (state, action: PayloadAction<string>) => {
      state.error = action.payload;
      state.loading = false;
    },
    clearAvailabilities: (state) => {
      state.availabilities = [];
      state.error = null;
      state.lastFetched = null;
    },
  },
});

export const {
  setLoading,
  setAvailabilities,
  addAvailability,
  removeAvailability,
  setError,
  clearAvailabilities,
} = availabilitySlice.actions;

// Selectors for easy access to availability data
export const selectAllAvailabilities = (state: any) => state.availability.availabilities;
export const selectAvailabilityById = (state: any, availabilityId: number) => 
  state.availability.availabilities.find((availability: any) => availability.userAvailabilityId === availabilityId);
export const selectAvailabilityIds = (state: any) => 
  state.availability.availabilities.map((availability: any) => availability.userAvailabilityId);
export const selectAvailabilityLoading = (state: any) => state.availability.loading;
export const selectAvailabilityError = (state: any) => state.availability.error;
export const selectLastFetched = (state: any) => state.availability.lastFetched;

export default availabilitySlice.reducer; 