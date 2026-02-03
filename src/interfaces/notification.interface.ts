export interface FcmTokenInput {
  token: string | null;
  deviceType?: 'ios' | 'android' | 'web';
  deviceId?: string;
}

export interface RegisterFcmTokenResponse {
  registerFcmToken: {
    success: boolean;
    message: string;
  };
}

export interface INotificationService {
  registerFcmToken: (input: FcmTokenInput, accessToken: string) => Promise<RegisterFcmTokenResponse>;
  getNotifications: (accessToken: string, page?: number, pageSize?: number) => Promise<NotificationResponse>;
  markNotificationAsRead: (notificationId: number, accessToken: string, markAllPastNotificationsAsRead?: boolean) => Promise<any>;
  markNotificationAsSeen: (notificationId: number, accessToken: string) => Promise<any>;
}

export interface NotificationMessage {
  title: string;
  body: string;
  data?: Record<string, any>;
  imageUrl?: string;
}

export interface NotificationPermissionStatus {
  granted: boolean;
  canAskAgain: boolean;
  status: 'granted' | 'denied' | 'blocked' | 'unavailable';
}

export interface NotificationItem {
  notificationId: string;
  userId: string;
  title: string;
  body: string;
  read: boolean;
  seen: boolean;
  path: string;
  createdAt: string;
  metadata?: any; // Can be string (JSON) or object
}

export interface NotificationResponse {
  notifications: NotificationItem[];
  unseenCount: number;
  unreadCount: number;
  total: number;
  page: number;
  pageSize: number;
}

export interface NotificationState {
  notifications: NotificationItem[];
  unseenCount: number;
  unreadCount: number;
  total: number;
  page: number;
  pageSize: number;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
} 