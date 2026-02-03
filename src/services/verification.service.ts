import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import { IVerificationService, UploadIdentityProofResponse, GetIdentityProofResponse } from '../interfaces/verification.interface';
import logger from '../utils/logger';

export class VerificationService implements IVerificationService {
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

  async uploadIdentityProof(panCard: string | null, aadharCard: string | null, accessToken: string): Promise<UploadIdentityProofResponse> {
    try {
      logger.log('Uploading identity proof', {
        component: 'services.verification',
        action: 'uploadIdentityProof',
        hasPanCard: !!panCard,
        hasAadharCard: !!aadharCard
      });
      const { data } = await this.apolloClient.mutate({
        mutation: queries.UPLOAD_IDENTITY_PROOF,
        variables: { panCard, aadharCard },
        context: this.getContext(accessToken)
      });
      
      logger.debug('Upload identity proof response', {
        component: 'services.verification',
        action: 'uploadIdentityProof',
        hasData: !!data
      });
      if (!data) {
        throw new Error('No data received from server');
      }
      
      return data;
    } catch (error) {
      logger.error('GraphQL mutation error', {
        component: 'services.verification',
        action: 'uploadIdentityProof',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  async getIdentityProof(accessToken: string): Promise<GetIdentityProofResponse> {
    try {
      logger.log('Fetching identity proof documents', {
        component: 'services.verification',
        action: 'getIdentityProof'
      });
      const { data } = await this.apolloClient.mutate({
        mutation: queries.GET_IDENTITY_PROOF,
        context: this.getContext(accessToken)
      });
      
      logger.debug('Get identity proof response', {
        component: 'services.verification',
        action: 'getIdentityProof',
        hasData: !!data
      });
      if (!data) {
        throw new Error('No data received from server');
      }
      
      return data;
    } catch (error) {
      logger.error('GraphQL mutation error', {
        component: 'services.verification',
        action: 'getIdentityProof',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;  
    }
  }
} 