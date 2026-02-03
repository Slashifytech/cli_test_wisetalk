export interface BankDetails {
  userId: string;
  holderName: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  panCard: string;
  userBankDetailsId: string;
}

export interface AddBankDetailsInput {
  panCard: string;
  bankName: string;
  ifsc: string;
  accountNumber: string;
  holderName: string;
}

export interface BankDetailsResponse {
  getUserBankDetails: BankDetails[];
}

export interface AddBankDetailsResponse {
  addBankDetails: BankDetails;
} 