import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { BackImage } from '../../src/assets/icons';
import { NotificationItemSkeleton } from '../../src/components/ui/skeleton';
import { COLORS } from '../../src/constants/Colors';
import { useNotificationStore } from '../../src/hooks/useNotificationStore';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';



const NotificationsPage = () => {
  const navigation = useNavigation();
  const { accessToken } = useSelector((state: RootState) => state.auth);
  const [refreshing, setRefreshing] = useState(false);
  const [hasAttemptedFetch, setHasAttemptedFetch] = useState(false);
  
  const { 
    notifications, 
    loading, 
    loadingMore,
    hasMore,
    error, 
    fetchNotifications, 
    markAllAsRead,
    markAsSeen,
    markAsRead
  } = useNotificationStore();

  useEffect(() => {
    // Only fetch notifications if we have an access token and haven't attempted fetch yet
    if (accessToken && !hasAttemptedFetch && !loading) {
      const fetchData = async () => {
        logger.log('Fetching notifications', {
          component: 'Notifications.index',
          action: 'useEffect.fetchData',
          hasAccessToken: !!accessToken,
          hasAttemptedFetch
        });
        await fetchNotifications();
        setHasAttemptedFetch(true);
      };
      fetchData();
    }
  }, [accessToken, hasAttemptedFetch, loading, fetchNotifications]);

  // Log all notifications data when they change
  useEffect(() => {
    if (notifications.length > 0) {
      logger.log('Notifications data loaded', {
        component: 'Notifications.index',
        action: 'useEffect.notifications',
        notificationsCount: notifications.length,
        notifications: notifications.map((notif: any) => ({
          notificationId: notif.notificationId,
          body: notif.body,
          path: notif.path,
          read: notif.read,
          createdAt: notif.createdAt,
          type: notif.type,
          data: notif.data,
          // Log all properties to see what's available
          allKeys: Object.keys(notif),
          fullNotification: JSON.stringify(notif)
        }))
      });
    }
  }, [notifications]);

  // Mark top notification as seen when page opens
  useEffect(() => {
    if (notifications.length > 0) {
      const topNotification = notifications[0];
      markAsSeen(topNotification.notificationId);
    }
  }, [notifications, markAsSeen]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
    
    if (diffInHours < 1) {
      const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
      if (diffInMinutes === 0) {
        const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
        return `${diffInSeconds} seconds ago`;
      }
      return `${diffInMinutes} minutes ago`;
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)} hours ago`;
    } else if (diffInHours < 48) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString();
    }
  };

  const handleNotificationPress = async (item: any) => {
    // Log complete notification data before processing
    logger.log('Notification pressed - full data', {
      component: 'Notifications.index',
      action: 'handleNotificationPress',
      notificationId: item.notificationId,
      notificationBody: item.body,
      notificationPath: item.path,
      notificationType: item.type,
      notificationData: item.data,
      notificationRead: item.read,
      notificationCreatedAt: item.createdAt,
      // Log all available properties
      allNotificationKeys: Object.keys(item),
      fullNotificationObject: JSON.stringify(item, null, 2),
      // Router state
      routerState: router ? 'available' : 'unavailable'
    });

    try {
      // Mark as read first (single notification - markAllPastNotificationsAsRead = false)
      logger.log('Marking notification as read', {
        component: 'Notifications.index',
        action: 'handleNotificationPress.markAsRead',
        notificationId: item.notificationId
      });
      
      await markAsRead(item.notificationId);
      
      logger.log('Notification marked as read successfully', {
        component: 'Notifications.index',
        action: 'handleNotificationPress.markAsRead',
        notificationId: item.notificationId
      });
      
      // Navigate to the path if it exists
      if (item.path) {
        let navigationPath = item.path;
        
        // Check if metadata contains transactionId for invoice/transaction notifications
        if (item.metadata) {
          try {
            // Parse metadata if it's a string
            const metadata = typeof item.metadata === 'string' 
              ? JSON.parse(item.metadata) 
              : item.metadata;
            
            // Extract transactionId from metadata
            const transactionId = metadata?.transactionId || metadata?.transaction_transactionId;
            
            // If path is all-transactions and we have transactionId, append it as query param
            if (transactionId && navigationPath.includes('/account/all-transactions')) {
              const separator = navigationPath.includes('?') ? '&' : '?';
              navigationPath = `${navigationPath}${separator}transactionId=${encodeURIComponent(transactionId.toString())}`;
              
              logger.log('Appending transactionId from metadata to path', {
                component: 'Notifications.index',
                action: 'handleNotificationPress.navigate',
                originalPath: item.path,
                updatedPath: navigationPath,
                transactionId: transactionId,
                metadata: metadata
              });
            }
          } catch (parseError) {
            logger.warn('Error parsing metadata', {
              component: 'Notifications.index',
              action: 'handleNotificationPress.navigate',
              notificationId: item.notificationId,
              metadata: item.metadata,
              error: parseError instanceof Error ? parseError.message : String(parseError)
            });
            // Continue with original path if metadata parsing fails
          }
        }
        
        logger.log('Navigating to notification path', {
          component: 'Notifications.index',
          action: 'handleNotificationPress.navigate',
          notificationId: item.notificationId,
          path: navigationPath,
          originalPath: item.path,
          hasMetadata: !!item.metadata,
          pathType: typeof item.path,
          pathLength: item.path?.length,
          pathIsEmpty: !item.path || item.path.trim() === '',
          navigationAvailable: !!navigation
        });
        
        try {
          // Parse navigation path and navigate
          // navigationPath format: /screen-name or /screen-name?param=value
          const [screenPath, queryString] = navigationPath.split('?');
          const screenName = screenPath.replace(/^\//, '').replace(/\//g, '');
          const params = queryString ? Object.fromEntries(new URLSearchParams(queryString)) : {};
          navigation.navigate(screenName as any, params);
          
          logger.log('Navigation command executed', {
            component: 'Notifications.index',
            action: 'handleNotificationPress.navigate',
            notificationId: item.notificationId,
            path: navigationPath,
            navigationMethod: 'navigation.navigate'
          });
        } catch (navError) {
          logger.error('Error during navigation.navigate', {
            component: 'Notifications.index',
            action: 'handleNotificationPress.navigate',
            notificationId: item.notificationId,
            path: navigationPath,
            error: navError instanceof Error ? navError.message : String(navError),
            errorStack: navError instanceof Error ? navError.stack : undefined
          });
          throw navError;
        }
      } else {
        logger.warn('No path available for notification - cannot navigate', {
          component: 'Notifications.index',
          action: 'handleNotificationPress.navigate',
          notificationId: item.notificationId,
          hasPath: !!item.path,
          pathValue: item.path,
          allItemKeys: Object.keys(item),
          fullItem: JSON.stringify(item, null, 2)
        });
      }
    } catch (error) {
      logger.error('Error handling notification press', {
        component: 'Notifications.index',
        action: 'handleNotificationPress',
        notificationId: item.notificationId,
        path: item.path,
        notificationType: item.type,
        notificationData: item.data,
        fullNotification: JSON.stringify(item, null, 2),
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  // Load more handler
  const handleLoadMore = useCallback(() => {
    if (!loadingMore && hasMore && !loading) {
      fetchNotifications(false, true);
    }
  }, [loadingMore, hasMore, loading, fetchNotifications]);

  // Pull to refresh handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchNotifications(true, false);
      setHasAttemptedFetch(true);
    } finally {
      setRefreshing(false);
    }
  }, [fetchNotifications]);

  // Determine if we should show skeleton
  const shouldShowSkeleton = loading || (!hasAttemptedFetch && notifications.length === 0 && accessToken);

  const renderNotification = ({ item, index }: { item: any; index: number }) => {
    // Log notification data when rendering (only for first few to avoid spam)
    if (index < 3) {
      logger.debug('Rendering notification item', {
        component: 'Notifications.index',
        action: 'renderNotification',
        index,
        notificationId: item.notificationId,
        body: item.body,
        path: item.path,
        read: item.read,
        type: item.type,
        hasPath: !!item.path,
        pathValue: item.path,
        allKeys: Object.keys(item)
      });
    }
    
    return (
      <TouchableOpacity 
        style={[styles.notificationItem, { backgroundColor: "#140D36", opacity: item.read ? 0.6 : 1 }]}
        onPress={() => handleNotificationPress(item)}
        activeOpacity={0.7}
      >
        {!item.read && (
          <View style={[styles.notificationIcon, { backgroundColor: '#2196F3' }]}>
            <Text style={styles.iconText}>•</Text>
          </View>
        )}
        <View style={[styles.notificationContent, { marginLeft: item.read ? 0 : 12 }]}>
          <Text style={styles.notificationMessage}>{item.body}</Text>
          <Text style={styles.notificationTime}>{formatDate(item.createdAt)}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Notifications</Text>
        </TouchableOpacity>
      </View>

      {/* Mark all as read section */}
      {notifications.length > 0 && (
        <View style={styles.markAllSection}>
          <TouchableOpacity 
            style={[styles.markAllButton, (loading || loadingMore) && styles.markAllButtonDisabled]} 
            onPress={markAllAsRead}
            disabled={loading || loadingMore}
          >
            <Text style={[styles.markAllText, (loading || loadingMore) && styles.markAllTextDisabled]}>
              {(loading || loadingMore) ? 'Marking...' : 'Mark all as read'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Notifications List */}
      {shouldShowSkeleton ? (
        <View style={styles.listContainer}>
          <NotificationItemSkeleton count={8} />
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          renderItem={renderNotification}
          keyExtractor={(item, index) => `${item.notificationId}-${index}`}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.buttonBackground}
              colors={[COLORS.buttonBackground]}
            />
          }
          ListFooterComponent={
            loadingMore && notifications.length > 0 
              ? () => <NotificationItemSkeleton count={3} />
              : null
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.2}
          ListEmptyComponent={
            (!loading && hasAttemptedFetch) ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No notifications yet</Text>
              </View>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
  },
  backButton: {
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIcon: {
    width: 12,
    height: 20,
    tintColor: COLORS.titleWhite,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '500',
    color: COLORS.titleWhite,
    letterSpacing: 0.5,
  },
  markAllSection: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    alignItems: 'flex-end',
  },
  markAllButton: {
    backgroundColor: COLORS.chipBackground,
    borderWidth: 1,
    borderColor: COLORS.chipBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  markAllText: {
    color: "#ECE7FF",
    fontSize: 12,
    fontWeight: '400',
  },
  markAllButtonDisabled: {
    opacity: 0.5,
  },
  markAllTextDisabled: {
    color: "#8A84A3",
  },
  listContainer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  notificationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  notificationIcon: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  notificationContent: {
    flex: 1,
  },
  notificationMessage: {
    color: COLORS.textWhite,
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
    marginBottom: 4,
  },
  notificationTime: {
    color: COLORS.supportText,
    fontSize: 10,
    fontWeight: '300',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  errorText: {
    color: COLORS.textWhite,
    fontSize: 16,
    textAlign: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: COLORS.supportText,
    fontSize: 16,
    textAlign: 'center',
  },
});

export default NotificationsPage; 