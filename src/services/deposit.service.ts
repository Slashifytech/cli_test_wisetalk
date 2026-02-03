import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import { DepositFromRazorpayResponse, IDepositService } from '../interfaces/deposit.interface';

export class DepositService implements IDepositService {
  private apolloClient: ApolloClient<NormalizedCacheObject>;

  constructor(apolloClient: ApolloClient<NormalizedCacheObject>) {
    this.apolloClient = apolloClient;
  }

  async depositFromRazorpay(currency: string, amount: number, accessToken: string): Promise<DepositFromRazorpayResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.DEPOSIT_FROM_RAZORPAY,
      variables: { currency, amount },
      context: {
        headers: {
          Authorization: `${accessToken}`,
        },
      },
    });
    return data;
  }
} 