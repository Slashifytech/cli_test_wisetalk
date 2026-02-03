export interface PaymentTransaction {
  transactionHistoryId: string;
  senderId: string;
  receiverId: string;
  amount: number;
  paymentOrderId: string;
  paymentType: string;
  comment: string;
  paymentStatus: 'Completed' | 'Pending' | 'Failed';
  sourceType: string;
  paymentMethod: string;
  paymentUniqueId: string;
  invoiceUrl: string;
  transactionSummaryId: string;
  currency: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  paymentTitle: string;
  platformFee: number;
}

export interface PaymentTransactionListResponse {
  page: number;
  pageSize: number;
  total: number;
  payments: PaymentTransaction[];
}

export interface GetPaymentTransactionListVariables {
  endDate?: string;
  startDate?: string;
  paymentStatus?: string;
  pageSize: number;
  page: number;
  sourceType?: string;
}

export interface ITransactionService {
  getPaymentTransactionList(
    variables: GetPaymentTransactionListVariables,
    accessToken: string
  ): Promise<PaymentTransactionListResponse>;
} 