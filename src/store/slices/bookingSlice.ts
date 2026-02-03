import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import logger from '../../utils/logger';

export interface ExpertData {
  id: string;
  name: string;
  avatar: string;
  rating: number;
  designation: string;
  location: string;
  expertise: any[];
  wisetalkVerified: boolean;
  chatRate?: number;
  videoRate?: number;
}

export interface SelectedSlot {
  userAvailabilityId: string;
  startTime: string;
  endTime: string;
}

export interface BookingState {
  selectedExpert: ExpertData | null;
  selectedSlot: SelectedSlot | null;
  sessionType: 'chat' | 'video' | null;
  bookingStep: 'expert' | 'slot' | 'review' | 'complete';
  availableSlots: any[];
  loading: boolean;
  error: string | null;
  // New properties for balance checking
  showInsufficientBalanceModal: boolean;
  requiredAmount: number;
  currentBalance: number;
  // New property for pending booking after add money
  pendingBooking: {
    expert: ExpertData | null;
    slot: SelectedSlot | null;
    sessionType: 'chat' | 'video' | null;
    requiredAmount: number;
  } | null;
}

const initialState: BookingState = {
  selectedExpert: null,
  selectedSlot: null,
  sessionType: null,
  bookingStep: 'expert',
  availableSlots: [],
  loading: false,
  error: null,
  showInsufficientBalanceModal: false,
  requiredAmount: 0,
  currentBalance: 0,
  pendingBooking: null,
};

const bookingSlice = createSlice({
  name: 'booking',
  initialState,
  reducers: {
    setSelectedExpert: (state, action: PayloadAction<ExpertData>) => {
      state.selectedExpert = action.payload;
      state.bookingStep = 'slot';
      state.selectedSlot = null; // Reset slot when expert changes
      state.error = null;
    },
    setSessionType: (state, action: PayloadAction<'chat' | 'video'>) => {
      state.sessionType = action.payload;
    },
    setSelectedSlot: (state, action: PayloadAction<SelectedSlot>) => {
      state.selectedSlot = action.payload;
      state.bookingStep = 'review';
      state.error = null;
    },
    setAvailableSlots: (state, action: PayloadAction<any[]>) => {
      state.availableSlots = action.payload;
    },
    setBookingStep: (state, action: PayloadAction<BookingState['bookingStep']>) => {
      state.bookingStep = action.payload;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    // New actions for balance checking
    showInsufficientBalanceModal: (state, action: PayloadAction<{ requiredAmount: number; currentBalance: number }>) => {
      logger.log('showInsufficientBalanceModal action dispatched', {
        component: 'store.slices.bookingSlice',
        action: 'showInsufficientBalanceModal',
        requiredAmount: action.payload.requiredAmount,
        currentBalance: action.payload.currentBalance
      });
      state.showInsufficientBalanceModal = true;
      state.requiredAmount = action.payload.requiredAmount;
      state.currentBalance = action.payload.currentBalance;
      logger.debug('State updated after showInsufficientBalanceModal', {
        component: 'store.slices.bookingSlice',
        action: 'showInsufficientBalanceModal',
        showInsufficientBalanceModal: state.showInsufficientBalanceModal,
        requiredAmount: state.requiredAmount,
        currentBalance: state.currentBalance
      });
    },
    hideInsufficientBalanceModal: (state) => {
      state.showInsufficientBalanceModal = false;
      state.requiredAmount = 0;
      state.currentBalance = 0;
    },
    // New actions for pending booking after add money
    setPendingBooking: (state, action: PayloadAction<{
      expert: ExpertData;
      slot: SelectedSlot;
      sessionType: 'chat' | 'video';
      requiredAmount: number;
    }>) => {
      state.pendingBooking = action.payload;
      logger.log('Pending booking set', {
        component: 'store.slices.bookingSlice',
        action: 'setPendingBooking',
        expertId: action.payload.expert.id,
        expertName: action.payload.expert.name,
        sessionType: action.payload.sessionType,
        requiredAmount: action.payload.requiredAmount
      });
    },
    clearPendingBooking: (state) => {
      state.pendingBooking = null;
      logger.log('Pending booking cleared', {
        component: 'store.slices.bookingSlice',
        action: 'clearPendingBooking'
      });
    },
    resetBooking: (state) => {
      state.selectedExpert = null;
      state.selectedSlot = null;
      state.sessionType = null;
      state.bookingStep = 'expert';
      state.availableSlots = [];
      state.loading = false;
      state.error = null;
      state.showInsufficientBalanceModal = false;
      state.requiredAmount = 0;
      state.currentBalance = 0;
      state.pendingBooking = null;
    },
    completeBooking: (state) => {
      state.bookingStep = 'complete';
      state.loading = false;
      state.error = null;
    },
  },
});

export const {
  setSelectedExpert,
  setSessionType,
  setSelectedSlot,
  setAvailableSlots,
  setBookingStep,
  setLoading,
  setError,
  showInsufficientBalanceModal,
  hideInsufficientBalanceModal,
  setPendingBooking,
  clearPendingBooking,
  resetBooking,
  completeBooking,
} = bookingSlice.actions;

export default bookingSlice.reducer; 