import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import {
  FcmTokenInput,
  INotificationService,
  NotificationResponse,
  RegisterFcmTokenResponse
} from '../interfaces/notification.interface';
import logger from '../utils/logger';

export class NotificationService implements INotificationService {
  private apolloClient: ApolloClient<NormalizedCacheObject>;

  constructor(apolloClient: ApolloClient<NormalizedCacheObject>) {
    this.apolloClient = apolloClient;
  }

  private getContext(accessToken: string) {
    return {
      headers: {
        Authorization: accessToken,
      },
    };
  }

  async registerFcmToken(input: FcmTokenInput, accessToken: string): Promise<RegisterFcmTokenResponse> {
    try {
      logger.log('Registering FCM token', {
        component: 'services.notification',
        action: 'registerFcmToken',
        hasToken: !!input.token,
        tokenPrefix: input.token ? input.token.substring(0, 20) : null
      });
      
      // Create payload with only token
      const payload = {
        input: {
          token: input.token
        }
      };
      
      const { data } = await this.apolloClient.mutate({
        mutation: queries.REGISTER_FCM_TOKEN,
        variables: payload,
        context: this.getContext(accessToken)
      });
      
      logger.debug('FCM token registration response', {
        component: 'services.notification',
        action: 'registerFcmToken',
        hasData: !!data
      });
      if (!data) {
        throw new Error('No data received from server');
      }
      
      return data;
    } catch (error) {
      logger.error('FCM token registration error', {
        component: 'services.notification',
        action: 'registerFcmToken',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  async getNotifications(accessToken: string, page: number = 1, pageSize: number = 10): Promise<NotificationResponse> {
    try {
      logger.log('Fetching notifications', {
        component: 'services.notification',
        action: 'getNotifications',
        hasAccessToken: !!accessToken,
        page,
        pageSize
      });
      
      const { data } = await this.apolloClient.query({
        query: queries.GET_NOTIFICATIONS,
        variables: { page, pageSize },
        context: this.getContext(accessToken)
      });
      
      logger.debug('Notifications response', {
        component: 'services.notification',
        action: 'getNotifications',
        hasData: !!data?.getNotifications,
        notificationsCount: data?.getNotifications?.notifications?.length || 0,
        page: data?.getNotifications?.page,
        total: data?.getNotifications?.total
      });
      if (!data?.getNotifications) {
        throw new Error('No notifications data received from server');
      }
      
      return data.getNotifications;
    } catch (error) {
      logger.error('Error fetching notifications', {
        component: 'services.notification',
        action: 'getNotifications',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  async markNotificationAsRead(notificationId: number, accessToken: string, markAllPastNotificationsAsRead: boolean = false): Promise<any> {
    try {
      logger.log('Marking notification as read', {
        component: 'services.notification',
        action: 'markNotificationAsRead',
        notificationId,
        markAllPast: markAllPastNotificationsAsRead
      });
      
      const { data } = await this.apolloClient.mutate({
        mutation: queries.MARK_NOTIFICATION_AS_READ,
        variables: { notificationId, markAllPastNotificationsAsRead },
        context: this.getContext(accessToken)
      });
      
      logger.debug('Mark as read response', {
        component: 'services.notification',
        action: 'markNotificationAsRead',
        hasData: !!data?.markNotificationAsRead
      });
      if (!data?.markNotificationAsRead) {
        throw new Error('No response received from server');
      }
      
      return data.markNotificationAsRead;
    } catch (error) {
      logger.error('Error marking notification as read', {
        component: 'services.notification',
        action: 'markNotificationAsRead',
        notificationId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  async markNotificationAsSeen(notificationId: number, accessToken: string): Promise<any> {
    try {
      logger.log('Marking notification as seen', {
        component: 'services.notification',
        action: 'markNotificationAsSeen',
        notificationId
      });
      
      const { data } = await this.apolloClient.mutate({
        mutation: queries.MARK_NOTIFICATION_AS_SEEN,
        variables: { notificationId },
        context: this.getContext(accessToken)
      });
      
      logger.debug('Mark as seen response', {
        component: 'services.notification',
        action: 'markNotificationAsSeen',
        hasData: !!data?.markNotificationAsSeen
      });
      if (!data?.markNotificationAsSeen) {
        throw new Error('No response received from server');
      }
      
      return data.markNotificationAsSeen;
    } catch (error) {
      logger.error('Error marking notification as seen', {
        component: 'services.notification',
        action: 'markNotificationAsSeen',
        notificationId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }
} 