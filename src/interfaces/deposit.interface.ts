export interface DepositFromRazorpayResponse {
  DepositFromRazorpay?: {
    id: string;
    amount: number;
    currency: string;
  };
}

export interface IDepositService {
  depositFromRazorpay: (currency: string, amount: number, accessToken: string) => Promise<DepositFromRazorpayResponse>;
} 