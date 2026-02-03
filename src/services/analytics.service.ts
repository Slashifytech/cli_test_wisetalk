import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import logger from '../utils/logger';

export interface AnalyticsOfEarningResponse {
  getAnalyticsOfEarning: {
    textTotalEarning: number;
    textTotalSession: number;
    videoTotalEarning: number;
    videoTotalSession: number;
  };
}

export interface GetAnalyticsOfEarningInput {
  totalEarning?: {
    startDate: string;
    endDate: string;
  };
  totalSession?: {
    startDate: string;
    endDate: string;
  };
}

export interface GetAnalyticsOfEarningVariables {
  input?: GetAnalyticsOfEarningInput;
}

export class AnalyticsService {
  constructor(private apolloClient: ApolloClient<NormalizedCacheObject>) {}

  async getAnalyticsOfEarning(
    variables: GetAnalyticsOfEarningVariables,
    accessToken: string
  ): Promise<AnalyticsOfEarningResponse> {
    logger.log('Fetching analytics data', {
      component: 'services.analytics',
      action: 'getAnalyticsOfEarning',
      variables
    });
    
    const { data } = await this.apolloClient.query({
      query: queries.GET_ANALYTICS_OF_EARNING,
      variables,
      context: {
        headers: {
          Authorization: `${accessToken}`,
        },
      },
      fetchPolicy: 'network-only', // Always fetch fresh data for analytics
    });
    
    logger.debug('Analytics response', {
      component: 'services.analytics',
      action: 'getAnalyticsOfEarning',
      hasData: !!data?.getAnalyticsOfEarning
    });
    return data;
  }
}
