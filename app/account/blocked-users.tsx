import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useState } from 'react';
import { BackHandler, FlatList, Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage } from '../../src/assets/icons';
import ExpertCard from '../../src/components/ui/cards/ExpertCard';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import { ExpertCardSkeleton } from '../../src/components/ui/skeleton';
import { COLORS } from '../../src/constants/Colors';
import { BlockedUser, NoticeState } from '../../src/interfaces/profile.interface';
import { getProfileService } from '../../src/services';
import logger from '../../src/utils/logger';

export default function BlockedUsers() {
  const navigation = useNavigation();
  const profileService = getProfileService();

  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [unblockingUserId, setUnblockingUserId] = useState<number | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeState>({ visible: false, message: '' });
  const [shouldRefreshOnModalClose, setShouldRefreshOnModalClose] = useState(false);
  const [showUnblockModal, setShowUnblockModal] = useState(false);
  const [selectedUserForUnblock, setSelectedUserForUnblock] = useState<BlockedUser | null>(null);

  // Fetch access token
  useEffect(() => {
    const fetchToken = async () => {
      try {
        const token = await AsyncStorage.getItem('accessToken');
        if (!token) {
          navigation.replace('Auth', { screen: 'Login' });
          return;
        }
        setAccessToken(token);
      } catch (error) {
        logger.error('Error fetching access token', {
          component: 'Account.blocked-users',
          action: 'fetchToken',
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
        setNotice({
          visible: true,
          message: 'Failed to fetch access token. Please try again.',
          type: 'error',
          title: 'Error'
        });
      }
    };
    fetchToken();
  }, [navigation]);

  // Fetch blocked users list
  const fetchBlockedUsers = async () => {
    if (!accessToken) return;

    try {
      setLoading(true);
      const data = await profileService.getBlockedUsersList(accessToken);
      
      if (data?.getBlockedUsers?.users) {
        // Log avatar data for each user
        data.getBlockedUsers.users.forEach((user: BlockedUser, index: number) => {
          logger.log(`Blocked user ${index + 1} avatar data`, {
            component: 'Account.blocked-users',
            action: 'fetchBlockedUsers',
            userId: user.userId,
            firstName: user.firstName,
            lastName: user.lastName,
            hasProfilePicture: !!user.profilePicture,
            profilePictureUrl: user.profilePicture?.url || 'NOT_PROVIDED',
            profilePicturePath: user.profilePicture?.path || 'NOT_PROVIDED',
            rating: user.rating
          });
        });
        
        setBlockedUsers(data.getBlockedUsers.users);
      } else {
        setBlockedUsers([]);
      }
    } catch (error) {
      logger.error('Error fetching blocked users', {
        component: 'Account.blocked-users',
        action: 'fetchBlockedUsers',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      setNotice({
        visible: true,
        message: 'Failed to fetch blocked users. Please try again.',
        type: 'error',
        title: 'Error'
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch blocked users when access token is available
  useEffect(() => {
    fetchBlockedUsers();
  }, [accessToken]);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true;
    });

    return () => backHandler.remove();
  }, []);

  const handleBackPress = () => {
    logger.log('Navigating back from blocked users page', {
      component: 'Account.blocked-users',
      action: 'handleBackPress'
    });
    navigation.goBack();
  };

  // Capitalize helper function
  const capitalize = (str: string) => {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  };

  const handleUnblockClick = (user: BlockedUser) => {
    setSelectedUserForUnblock(user);
    setShowUnblockModal(true);
  };

  const handleConfirmUnblock = async () => {
    if (!accessToken || !selectedUserForUnblock) return;

    try {
      setUnblockingUserId(selectedUserForUnblock.userId);
      setShowUnblockModal(false);
      const response = await profileService.unblockUser(selectedUserForUnblock.userId, accessToken);
      
      if (response?.unblockUser?.userId) {
        setShouldRefreshOnModalClose(true); // Mark that we should refresh when modal closes
        setNotice({
          visible: true,
          message: 'User has been unblocked successfully.',
          type: 'success',
          title: 'Success'
        });
      }
    } catch (error) {
      logger.error('Error unblocking user', {
        component: 'Account.blocked-users',
        action: 'handleUnblock',
        userId: selectedUserForUnblock.userId,
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      setNotice({
        visible: true,
        message: 'Failed to unblock user. Please try again.',
        type: 'error',
        title: 'Error'
      });
    } finally {
      setUnblockingUserId(null);
      setSelectedUserForUnblock(null);
    }
  };

  const handleCancelUnblock = () => {
    setShowUnblockModal(false);
    setSelectedUserForUnblock(null);
  };

  const handleNoticeModalClose = async () => {
    setNotice({visible: false, message: ''});
    
    // Only refresh if this was a successful unblock operation
    if (shouldRefreshOnModalClose) {
      setShouldRefreshOnModalClose(false);
      await fetchBlockedUsers();
    }
  };

  // Transform blocked user data to match ExpertCard expected format
  const transformBlockedUserData = (user: BlockedUser) => ({
    id: user.userId,
    name: `${user.firstName} ${user.lastName}`,
    avatar: user.profilePicture?.url || '',
    rating: user.rating || 0,
    designation: `${user.yearsOfExperience || 0} years of experience`,
    location: `${user.city || ''}, ${user.state || ''}`.replace(', ,', '').replace(/^, |, $/g, '') || 'Location not specified',
    expertise: user.expertise || [],
    wisetalkVerified: user.wisetalkVerified,
  });

  const renderBlockedUser = ({ item }: { item: BlockedUser }) => (
    <ExpertCard
      expert={transformBlockedUserData(item)}
      capitalize={capitalize}
      blockPage={true}
      onUnblock={() => handleUnblockClick(item)}
    />
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
            <Image source={BackImage} style={styles.backIcon} />
            <Text style={styles.headerTitle}>Blocked Users</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.listContainer}>
          <ExpertCardSkeleton count={5} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      <NoticeModal 
        visible={notice.visible} 
        onClose={handleNoticeModalClose}
        message={notice.message} 
        type={notice.type} 
        title={notice.title} 
      />

      {/* Unblock Confirmation Modal */}
      <Modal
        transparent
        visible={showUnblockModal && !!selectedUserForUnblock}
        animationType="fade"
        onRequestClose={handleCancelUnblock}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.unblockModal}>
            <Text style={styles.unblockModalTitle}>
              Unblock {selectedUserForUnblock ? capitalize(`${selectedUserForUnblock.firstName} ${selectedUserForUnblock.lastName}`) : 'User'}?
            </Text>
            
            <Text style={styles.unblockModalDescription}>
              Are you sure you want to unblock this user? They will be able to message you, view your profile, and connect with you again.
            </Text>

            <TouchableOpacity 
              style={[styles.unblockConfirmButton, unblockingUserId ? styles.disabledButton : null]}
              onPress={handleConfirmUnblock}
              disabled={!!unblockingUserId}
            >
              <Text style={styles.unblockConfirmButtonText}>
                {unblockingUserId ? 'Unblocking...' : 'Yes, Unblock'}
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.unblockCancelButton}
              onPress={handleCancelUnblock}
              disabled={!!unblockingUserId}
            >
              <Text style={[styles.unblockCancelButtonText, unblockingUserId ? styles.disabledText : null]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Blocked Users</Text>
        </TouchableOpacity>
      </View>

      {/* Blocked Users List */}
      {blockedUsers.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No blocked users found.</Text>
        </View>
      ) : (
        <FlatList
          data={blockedUsers}
          renderItem={renderBlockedUser}
          keyExtractor={(item) => item.userId.toString()}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshing={loading}
          onRefresh={fetchBlockedUsers}
        />
      )}
    </SafeAreaView>
  );
}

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
    paddingBottom: 16,
    gap: 18,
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
  listContainer: {
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    color: COLORS.supportText,
    fontSize: 16,
    textAlign: 'center',
  },
  // Unblock Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  unblockModal: {
    backgroundColor: COLORS.modalBackground || '#170E3B',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
  },
  unblockModalTitle: {
    color: COLORS.textWhite,
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 26,
  },
  unblockModalDescription: {
    color: COLORS.supportText,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 20,
  },
  unblockConfirmButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 24,
    width: '100%',
    alignItems: 'center',
    marginBottom: 16,
  },
  unblockConfirmButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  unblockCancelButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  unblockCancelButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
  disabledButton: {
    opacity: 0.6,
  },
  disabledText: {
    opacity: 0.6,
  },
}); 