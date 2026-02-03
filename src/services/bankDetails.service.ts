import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import { AddBankDetailsInput, AddBankDetailsResponse, BankDetailsResponse } from '../interfaces/bankDetails.interface';
import logger from '../utils/logger';

export interface CreateWithdrawalRequestInput {
  userBankDetailsId: number;
  walletId: number;
  currency: string;
  amount: number;
}

export interface CreateWithdrawalRequestResponse {
  createWithdrawalRequest: {
    success: boolean;
    message: string;
  };
}

export interface IBankDetailsService {
  getUserBankDetails(accessToken: string): Promise<BankDetailsResponse>;
  addBankDetails(input: AddBankDetailsInput, accessToken: string): Promise<AddBankDetailsResponse>;
  createWithdrawalRequest(input: CreateWithdrawalRequestInput, accessToken: string): Promise<CreateWithdrawalRequestResponse>;
}

export class BankDetailsService implements IBankDetailsService {
  constructor(private apolloClient: ApolloClient<NormalizedCacheObject>) {}

  private getContext(accessToken: string) {
    return {
      headers: {
        Authorization: accessToken
      }
    };
  }

  async getUserBankDetails(accessToken: string): Promise<BankDetailsResponse> {
    const { data } = await this.apolloClient.query({
      query: queries.GET_USER_BANK_DETAILS,
      context: this.getContext(accessToken),
      fetchPolicy: 'no-cache'
    });
    logger.debug('getUserBankDetails response', {
      component: 'services.bankDetails',
      action: 'getUserBankDetails',
      hasData: !!data?.getUserBankDetails,
      bankDetailsCount: data?.getUserBankDetails?.bankDetails?.length || 0
    });
    return data;
  }

  async addBankDetails(input: AddBankDetailsInput, accessToken: string): Promise<AddBankDetailsResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.ADD_BANK_DETAILS,
      variables: input,
      context: this.getContext(accessToken),
      refetchQueries: [{ query: queries.GET_USER_BANK_DETAILS }]
    });
    logger.debug('addBankDetails response', {
      component: 'services.bankDetails',
      action: 'addBankDetails',
      hasData: !!data
    });
    return data;
  }

  async createWithdrawalRequest(input: CreateWithdrawalRequestInput, accessToken: string): Promise<CreateWithdrawalRequestResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.CREATE_WITHDRAWAL_REQUEST,
      variables: input,
      context: this.getContext(accessToken)
    });
    logger.debug('createWithdrawalRequest response', {
      component: 'services.bankDetails',
      action: 'createWithdrawalRequest',
      hasData: !!data?.createWithdrawalRequest,
      amount: input.amount
    });
    return data;
  }
} 