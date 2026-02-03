import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import { AddReviewResponse, GetReviewForSessionResponse, GetReviewForSessionVariables, IReviewService } from '../interfaces/review.interface';
import logger from '../utils/logger';

export class ReviewService implements IReviewService {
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

  async addReview(sessionId: number, stars: number, review: string, userId: number, accessToken: string): Promise<AddReviewResponse> {
    try {
      logger.log('Adding review', {
        component: 'services.review',
        action: 'addReview',
        sessionId,
        stars,
        reviewLength: review.length,
        userId
      });
      const { data } = await this.apolloClient.mutate({
        mutation: queries.ADD_REVIEW,
        variables: { sessionId, stars, review, userId },
        context: this.getContext(accessToken)
      });
      
      logger.debug('Add review response', {
        component: 'services.review',
        action: 'addReview',
        hasData: !!data
      });
      if (!data) {
        throw new Error('No data received from server');
      }
      
      return data;
    } catch (error) {
      logger.error('GraphQL mutation error', {
        component: 'services.review',
        action: 'addReview',
        sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  async getReviewForSession(variables: GetReviewForSessionVariables, accessToken: string): Promise<GetReviewForSessionResponse> {
    try {
      logger.log('Getting review for session', {
        component: 'services.review',
        action: 'getReviewForSession',
        variables
      });
      const { data } = await this.apolloClient.query({
        query: queries.GET_REVIEW_FOR_SESSION,
        variables,
        context: this.getContext(accessToken)
      });
      
      logger.debug('Get review response', {
        component: 'services.review',
        action: 'getReviewForSession',
        hasData: !!data
      });
      if (!data) {
        throw new Error('No data received from server');
      }
      
      return data;
    } catch (error) {
      logger.error('GraphQL query error', {
        component: 'services.review',
        action: 'getReviewForSession',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }
} 