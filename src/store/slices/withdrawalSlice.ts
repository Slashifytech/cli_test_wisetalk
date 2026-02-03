import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { BankDetails } from '../../interfaces/bankDetails.interface';

interface WithdrawalState {
  selectedBankDetails: BankDetails | null;
  withdrawalAmount: number | null;
}

const initialState: WithdrawalState = {
  selectedBankDetails: null,
  withdrawalAmount: null,
};

const withdrawalSlice = createSlice({
  name: 'withdrawal',
  initialState,
  reducers: {
    setSelectedBankDetails: (state, action: PayloadAction<BankDetails>) => {
      state.selectedBankDetails = action.payload;
    },
    setWithdrawalAmount: (state, action: PayloadAction<number>) => {
      state.withdrawalAmount = action.payload;
    },
    clearWithdrawalData: (state) => {
      state.selectedBankDetails = null;
      state.withdrawalAmount = null;
    },
  },
});

export const { setSelectedBankDetails, setWithdrawalAmount, clearWithdrawalData } = withdrawalSlice.actions;
export default withdrawalSlice.reducer; 