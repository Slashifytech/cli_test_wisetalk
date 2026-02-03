import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import { AddBugResponse, AddTicketResponse, CreateRefundRequestResponse, CreateRefundRequestVariables, GetBugsResponse, GetTicketsResponse, ISupportService } from '../interfaces/support.interface';
import logger from '../utils/logger';

export class SupportService implements ISupportService {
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

  async addTicket(reason: string, path: string, description: string, accessToken: string): Promise<AddTicketResponse> {
    try {
      logger.log('Adding support ticket', {
        component: 'services.support',
        action: 'addTicket',
        reason,
        path,
        descriptionLength: description.length
      });
      const { data } = await this.apolloClient.mutate({
        mutation: queries.ADD_TICKET,
        variables: { reason, path, description },
        context: this.getContext(accessToken)
      });
      
      logger.debug('Add ticket response', {
        component: 'services.support',
        action: 'addTicket',
        hasData: !!data
      });
      if (!data) {
        throw new Error('No data received from server');
      }
      
      return data;
    } catch (error) {
      logger.error('GraphQL mutation error', {
        component: 'services.support',
        action: 'addTicket',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

    async getTickets(pageSize: number, page: number, accessToken: string): Promise<GetTicketsResponse> {
    try {
      logger.log('Fetching tickets', {
        component: 'services.support',
        action: 'getTickets',
        pageSize,
        page
      });
      const { data } = await this.apolloClient.query({
        query: queries.GET_TICKETS,
        variables: { pageSize, page },
        context: this.getContext(accessToken),
        fetchPolicy: 'no-cache'
      });

      logger.debug('Get tickets response', {
        component: 'services.support',
        action: 'getTickets',
        hasData: !!data?.getTickets,
        ticketsCount: data?.getTickets?.tickets?.length || 0
      });
      if (!data) {
        throw new Error('No data received from server');
      }

      return data;
    } catch (error) {
      logger.error('GraphQL query error', {
        component: 'services.support',
        action: 'getTickets',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  async getBugs(pageSize: number, page: number, accessToken: string): Promise<GetBugsResponse> {
    try {
      logger.log('Fetching bugs', {
        component: 'services.support',
        action: 'getBugs',
        pageSize,
        page
      });
      const { data } = await this.apolloClient.query({
        query: queries.GET_BUGS,
        variables: { getBugsPageSize2: pageSize, getBugsPage2: page },
        context: this.getContext(accessToken),
        fetchPolicy: 'no-cache'
      });

      logger.debug('Get bugs response', {
        component: 'services.support',
        action: 'getBugs',
        hasData: !!data?.getBugs,
        bugsCount: data?.getBugs?.bugs?.length || 0
      });
      if (!data) {
        throw new Error('No data received from server');
      }

      return data;
    } catch (error) {
      logger.error('GraphQL query error', {
        component: 'services.support',
        action: 'getBugs',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  async addBug(path: string, description: string, accessToken: string): Promise<AddBugResponse> {
    try {
      logger.log('Adding bug report', {
        component: 'services.support',
        action: 'addBug',
        path,
        descriptionLength: description.length
      });
      const { data } = await this.apolloClient.mutate({
        mutation: queries.ADD_BUG,
        variables: { path, description },
        context: this.getContext(accessToken)
      });
      
      logger.debug('Add bug response', {
        component: 'services.support',
        action: 'addBug',
        hasData: !!data
      });
      if (!data) {
        throw new Error('No data received from server');
      }
      
      return data;
    } catch (error) {
      logger.error('GraphQL mutation error', {
        component: 'services.support',
        action: 'addBug',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  async createRefundRequest(variables: CreateRefundRequestVariables, accessToken: string): Promise<CreateRefundRequestResponse> {
    try {
      logger.log('Creating refund request', {
        component: 'services.support',
        action: 'createRefundRequest',
        sessionId: variables.sessionId,
        commentLength: variables.comment?.length || 0
      });
      const { data } = await this.apolloClient.mutate({
        mutation: queries.CREATE_REFUND_REQUEST,
        variables,
        context: this.getContext(accessToken)
      });
      
      logger.debug('Create refund request response', {
        component: 'services.support',
        action: 'createRefundRequest',
        hasData: !!data
      });
      if (!data) {
        throw new Error('No data received from server');
      }
      
      return data;
    } catch (error) {
      logger.error('GraphQL mutation error', {
        component: 'services.support',
        action: 'createRefundRequest',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }
} 