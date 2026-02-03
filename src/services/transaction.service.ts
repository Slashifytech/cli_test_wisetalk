import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import {
    GetPaymentTransactionListVariables,
    ITransactionService,
    PaymentTransactionListResponse
} from '../interfaces/transaction.interface';
import logger from '../utils/logger';

export class TransactionService implements ITransactionService {
  private apolloClient: ApolloClient<NormalizedCacheObject>;

  constructor(apolloClient: ApolloClient<NormalizedCacheObject>) {
    this.apolloClient = apolloClient;
  }

  private getContext(accessToken: string) {
    return {
      headers: {
        Authorization: `${accessToken}`,
      },
    };
  }

  async getPaymentTransactionList(
    variables: GetPaymentTransactionListVariables,
    accessToken: string
  ): Promise<PaymentTransactionListResponse> {
    try {
      logger.log('Fetching payment transaction list', {
        component: 'services.transaction',
        action: 'getPaymentTransactionList',
        variables
      });
      const { data } = await this.apolloClient.query({
        query: queries.GET_PAYMENT_TRANSACTION_LIST,
        variables,
        context: this.getContext(accessToken)
      });
      
      logger.debug('Payment transaction list response', {
        component: 'services.transaction',
        action: 'getPaymentTransactionList',
        hasData: !!data?.getPaymentTransactionList,
        transactionsCount: data?.getPaymentTransactionList?.transactions?.length || 0
      });
      if (!data) {
        throw new Error('No data received from server');
      }
      
      return data.getPaymentTransactionList;
    } catch (error) {
      logger.error('GraphQL query error', {
        component: 'services.transaction',
        action: 'getPaymentTransactionList',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }
} 