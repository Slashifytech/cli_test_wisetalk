import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import {
    CancelSessionResponse,
    CreateUserSessionResponse,
    CreateUserSessionVariables,
    GetAllUserSessionsResponse,
    GetSessionResponse,
    ISessionsService,
    UpdateSessionResponse
} from '../interfaces/sessions.interface';
import logger from '../utils/logger';

export class SessionsService implements ISessionsService {
  constructor(private apolloClient: ApolloClient<NormalizedCacheObject>) {}

  private getContext(accessToken: string) {
    return {
      headers: {
        Authorization: accessToken
      }
    };
  }

  async getAllUserSessions(accessToken: string, upcoming?: boolean, page: number = 1, pageSize: number = 10): Promise<GetAllUserSessionsResponse> {
    const { data } = await this.apolloClient.query({
      query: queries.GET_ALL_USER_SESSIONS,
      variables: { upcoming, page, pageSize },
      context: this.getContext(accessToken)
    });
    return data;
  }

  async getSession(sessionId: number, accessToken: string): Promise<GetSessionResponse> {
    const { data } = await this.apolloClient.query({
      query: queries.GET_SESSION,
      variables: { sessionId },
      context: this.getContext(accessToken)
    });
    return data;
  }

  async createUserSession(variables: CreateUserSessionVariables, accessToken: string): Promise<CreateUserSessionResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.CREATE_USER_SESSION,
      variables,
      context: this.getContext(accessToken)
    });
    return data;
  }

  async cancelSession(sessionId: number, accessToken: string): Promise<CancelSessionResponse> {
    try {
      logger.log('Cancelling session', {
        component: 'services.sessions',
        action: 'cancelSession',
        sessionId
      });
      
      const { data } = await this.apolloClient.mutate({
        mutation: queries.CANCEL_SESSION,
        variables: { sessionId },
        context: this.getContext(accessToken)
      });
      
      logger.debug('Cancel session response', {
        component: 'services.sessions',
        action: 'cancelSession',
        sessionId,
        hasData: !!data?.cancelSession
      });
      if (!data?.cancelSession) {
        throw new Error('No response received from server');
      }
      
      return data;
    } catch (error) {
      logger.error('Error cancelling session', {
        component: 'services.sessions',
        action: 'cancelSession',
        sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  async updateSession(sessionId: number, startsAt: string, accessToken: string): Promise<UpdateSessionResponse> {
    try {
      logger.log('Updating session', {
        component: 'services.sessions',
        action: 'updateSession',
        sessionId,
        startsAt
      });
      
      const { data } = await this.apolloClient.mutate({
        mutation: queries.UPDATE_SESSION,
        variables: { sessionId, startsAt },
        context: this.getContext(accessToken)
      });
      
      logger.debug('Update session response', {
        component: 'services.sessions',
        action: 'updateSession',
        sessionId,
        hasData: !!data?.updateSession
      });
      if (!data?.updateSession) {
        throw new Error('No response received from server');
      }
      
      return data;
    } catch (error) {
      logger.error('Error updating session', {
        component: 'services.sessions',
        action: 'updateSession',
        sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }
}

const defaultExport = {
  name: 'sessionsService'
};

export default defaultExport; 