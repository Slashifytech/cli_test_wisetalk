import Icon from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BackImage, BadgeImage, ChatImage, FacebookImage, InstagramImage, LinkedInImage, OptionsImage, OtherImage, ReviewImage, ShareImage, VideoImage, XImage, YoutubeImage } from '../../src/assets/icons';
import SmFilledButton from '../../src/components/ui/buttons/SmFilledButton';
import Chip from '../../src/components/ui/chips/Chip';
import BlockUserConfirmationModal from '../../src/components/ui/modal/BlockUserConfirmationModal';
import BookSessionModal from '../../src/components/ui/modal/BookSessionModal';

import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import ReportUserModal from '../../src/components/ui/modal/ReportUserModal';
import { COLORS } from '../../src/constants/Colors';
import { NoticeState, UserDetails } from '../../src/interfaces/profile.interface';
import { getProfileService } from '../../src/services';
import { setSelectedExpert, setSessionType } from '../../src/store/slices/bookingSlice';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

export default function ViewProfileDetails() {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const { selectedExpert } = useSelector((state: RootState) => state.booking);
  const [bookModalVisible, setBookModalVisible] = useState(false);
  const { userId } = (route.params as any) || {};
  const profileService = getProfileService();
  
  const [menuVisible, setMenuVisible] = useState(false);
  const [bioExpanded, setBioExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState<UserDetails | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeState>({ visible: false, message: '' });
  const [blockModalVisible, setBlockModalVisible] = useState(false);
  const [blockingUser, setBlockingUser] = useState(false);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [reportingUser, setReportingUser] = useState(false);
  
  // Click guards to prevent rapid clicks
  const isNavigatingRef = useRef(false);
  const isBookingRef = useRef(false);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, []);

  const handleBackPress = () => {
    if (isNavigatingRef.current) {
      logger.debug('Navigation already in progress, skipping back press', {
        component: 'Profile.view-details',
        action: 'handleBackPress'
      });
      return;
    }
    
    isNavigatingRef.current = true;
    logger.log('Navigating back from view details page', {
      component: 'Profile.view-details',
      action: 'handleBackPress'
    });
    navigation.goBack();
    
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 1000);
  };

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
          component: 'Profile.view-details', 
          action: 'fetchToken', 
          userId: userId,
          error: error instanceof Error ? error.message : 'Unknown error' 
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

  // Fetch user details
  useEffect(() => {
    const fetchUserDetails = async () => {
      if (!userId || !accessToken) return;
      
      try {
        setLoading(true);
        const userIdNumber = parseInt(String(userId));
        const data = await profileService.getUserDetails(userIdNumber, accessToken);
        
        if (data?.getUserDetails) {
          setProfileData(data.getUserDetails);
        } else {
          setNotice({
            visible: true,
            message: 'User details not found.',
            type: 'error',
            title: 'Error'
          });
        }
      } catch (error) {
        logger.error('Error fetching user details', { 
          component: 'Profile.view-details', 
          action: 'fetchUserDetails', 
          userId: userId,
          hasAccessToken: !!accessToken,
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined 
        });
        setNotice({
          visible: true,
          message: 'Failed to fetch user details. Please try again.',
          type: 'error',
          title: 'Error'
        });
      } finally {
        setLoading(false);
      }
    };

    fetchUserDetails();
  }, [userId, accessToken]);

  const handleSocialLinkPress = (url: string) => {
    // Handle social link press
    logger.debug('Opening social media link', { 
      component: 'Profile.view-details', 
      action: 'handleSocialLinkPress', 
      url: url,
      userId: profileData?.userId 
    });
  };

  const handleBookSession = () => {
    setBookModalVisible(true);
  };

  const openBookModal = () => setBookModalVisible(true);
  const closeBookModal = () => setBookModalVisible(false);



  const onVideoBooking = () => {
    if (!profileData) return;
    
    if (isBookingRef.current) {
      logger.debug('Booking already in progress, skipping video booking', {
        component: 'Profile.view-details',
        action: 'onVideoBooking',
        userId: profileData.userId
      });
      return;
    }
    
    isBookingRef.current = true;
    
    // Seed booking slice with expert so downstream pages have data
    dispatch(setSelectedExpert({
      id: String(profileData.userId),
      name: `${profileData.firstName} ${profileData.lastName}`.trim(),
      avatar: profileData?.profilePicture?.url || '',
      rating: profileData?.totalReviews || 0,
      designation: profileData?.designation || '',
      location: `${profileData?.city || ''}${profileData?.state ? ', ' + profileData.state : ''}`,
      expertise: profileData?.expertise || [],
      wisetalkVerified: !!profileData?.wisetalkVerified,
      videoRate: profileData?.videoRate || 300,
      chatRate: profileData?.chatRate || 300,
    }));
    dispatch(setSessionType('video'));
    navigation.navigate('BookSlot', { expertId: profileData?.userId });
    
    setTimeout(() => {
      isBookingRef.current = false;
    }, 2000);
  };

  const onChatBooking = () => {
    if (!profileData) return;
    
    if (isBookingRef.current) {
      logger.debug('Booking already in progress, skipping chat booking', {
        component: 'Profile.view-details',
        action: 'onChatBooking',
        userId: profileData.userId
      });
      return;
    }
    
    isBookingRef.current = true;
    
    dispatch(setSelectedExpert({
      id: String(profileData.userId),
      name: `${profileData.firstName} ${profileData.lastName}`.trim(),
      avatar: profileData?.profilePicture?.url || '',
      rating: profileData?.totalReviews || 0,
      designation: profileData?.designation || '',
      location: `${profileData?.city || ''}${profileData?.state ? ', ' + profileData.state : ''}`,
      expertise: profileData?.expertise || [],
      wisetalkVerified: !!profileData?.wisetalkVerified,
      videoRate: profileData?.videoRate || 300,
      chatRate: profileData?.chatRate || 300,
    }));
    dispatch(setSessionType('chat'));
    navigation.navigate('BookSessionChat', { expertId: profileData?.userId });
    
    setTimeout(() => {
      isBookingRef.current = false;
    }, 2000);
  };

  const handleBlockPress = () => {
    setMenuVisible(false);
    setBlockModalVisible(true);
  };

  const handleReportPress = () => {
    setMenuVisible(false);
    setReportModalVisible(true);
  };

  const handleReportSubmit = async (reason: string) => {
    if (!profileData || !accessToken) return;

    try {
      setReportingUser(true);
      const response = await profileService.reportUser(reason, profileData.userId, accessToken);
      
      if (response && response.reportUser && response.reportUser.success) {
        setReportModalVisible(false);
        setNotice({
          visible: true,
          message: 'User has been reported successfully. Our team will review this report.',
          type: 'success',
          title: 'Report Submitted'
        });
      } else {
        setNotice({
          visible: true,
          message: 'There was an issue submitting your report. Please try again.',
          type: 'error',
          title: 'Report Failed'
        });
      }
    } catch (error: any) {
      logger.error('Error during user reporting', { 
        component: 'Profile.view-details', 
        action: 'handleReportSubmit', 
        reportedUserId: profileData?.userId,
        hasAccessToken: !!accessToken,
        error: error instanceof Error ? error.message : 'Unknown error',
        graphQLErrors: error.graphQLErrors || null,
        networkError: error.networkError ? 'Network error occurred' : null 
      });
      
      let errorMessage = 'Failed to report user. Please try again.';
      
      if (error.graphQLErrors && error.graphQLErrors.length > 0) {
        errorMessage = error.graphQLErrors[0].message || errorMessage;
      } else if (error.networkError) {
        errorMessage = 'Network error. Please check your connection and try again.';
      }
      
      setNotice({
        visible: true,
        message: errorMessage,
        type: 'error',
        title: 'Report Failed'
      });
    } finally {
      setReportingUser(false);
    }
  };

  const handleNoticeClose = () => {
    const wasSuccess = notice.type === 'success';
    setNotice({ visible: false, message: '' });
    
    // Navigate back only on successful report
    if (wasSuccess && notice.title === 'Report Submitted') {
      navigation.goBack();
    }
  };

  const handleBlockUser = async () => {
    if (!profileData || !accessToken) return;

    try {
      setBlockingUser(true);
      const response = await profileService.blockUser(profileData.userId, accessToken);
      
      if (response?.blockUser?.userId) {
        setNotice({
          visible: true,
          message: 'User has been blocked successfully.',
          type: 'success',
          title: 'Success'
        });
        
        // Navigate back after a short delay to show the success message
        setTimeout(() => {
          navigation.goBack();
        }, 1500);
      }
    } catch (error) {
      logger.error('Error blocking user', { 
        component: 'Profile.view-details', 
        action: 'handleBlockUser', 
        blockedUserId: profileData?.userId,
        hasAccessToken: !!accessToken,
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined 
      });
      setNotice({
        visible: true,
        message: 'Failed to block user. Please try again.',
        type: 'error',
        title: 'Error'
      });
    } finally {
      setBlockingUser(false);
      setBlockModalVisible(false);
    }
  };

  // Capitalize helper
  function capitalize(str: string) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
        <StatusBar backgroundColor={COLORS.background} barStyle="light-content" />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={COLORS.buttonBackground} />
        </View>
      </SafeAreaView>
    );
  }

  if (!profileData) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
        <StatusBar backgroundColor={COLORS.background} barStyle="light-content" />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: COLORS.textWhite, fontSize: 16 }}>User not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
      <StatusBar backgroundColor={COLORS.background} barStyle="light-content" />
      
      <ReportUserModal
        visible={reportModalVisible}
        onClose={() => setReportModalVisible(false)}
        onSubmit={handleReportSubmit}
        userName={`${profileData?.firstName} ${profileData?.lastName}`}
        loading={reportingUser}
      />
      
      <NoticeModal 
        visible={notice.visible} 
        onClose={handleNoticeClose}
        message={notice.message} 
        type={notice.type} 
        title={notice.title} 
      />

      <BlockUserConfirmationModal
        visible={blockModalVisible}
        onClose={() => setBlockModalVisible(false)}
        onConfirm={handleBlockUser}
        userName={`${profileData.firstName} ${profileData.lastName}`}
        loading={blockingUser}
      />
      
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={handleBackPress}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <Image source={BackImage} style={styles.backIconImage} />
            <Text style={styles.backText}>Back</Text>
          </View>
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, paddingTop: 24 }} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          {/* Top half */}
          <View style={styles.profileCardTop}>
            {/* Three-dot menu */}
            <View style={styles.profileCardIcons}>
              <TouchableOpacity>
                <Image source={ShareImage} style={styles.otherIconImage} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setMenuVisible(true)} style={{ marginLeft: 16 }}>
                <Image source={OptionsImage} style={styles.otherIconImage} />
              </TouchableOpacity>
            </View>
            {/* Dropdown menu */}
            <Modal
              transparent
              visible={menuVisible}
              animationType="fade"
              onRequestClose={() => setMenuVisible(false)}
            >
              <Pressable style={styles.menuOverlay} onPress={() => setMenuVisible(false)}>
                <View style={styles.menuDropdown}>
                  <TouchableOpacity style={styles.menuItem} onPress={handleReportPress}>
                    <Text style={styles.menuText}>Report</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.menuItem} onPress={handleBlockPress}>
                    <Text style={styles.menuText}>Block</Text>
                  </TouchableOpacity>
                </View>
              </Pressable>
            </Modal>
          </View>
          {/* Avatar */}
          <View style={styles.avatarContainer}>
            {profileData?.profilePicture?.url ? (
              <Image source={{ uri: profileData.profilePicture.url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.buttonBackground }]}>
                <Icon name="person" size={56} color={COLORS.textWhite} />
              </View>
            )}
          </View>
          {/* Bottom half */}
          <View style={styles.profileCardBottom}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.profileName}>
                {capitalize(profileData?.firstName || '')} {capitalize(profileData?.lastName || '')}
              </Text>
              {profileData?.wisetalkVerified && (
                <Image source={BadgeImage} style={styles.badgeImage} />
              )}
            </View>
            <Text style={styles.profileSubtitle}>
              {profileData?.designation} ( Exp - {profileData?.yearsOfExperience || 0} yrs. )
            </Text>
            <View style={{ width: '100%', alignItems: 'center', position: 'relative', height: 14 }}>
              <View
                style={{
                  position: 'absolute',
                  top: 5,
                  width: '100%',
                  borderBottomWidth: 2,
                  borderBottomColor: "#5539CC33",
                  borderRadius: 1,
                }}
              />
            </View>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Image source={ChatImage} style={styles.iconImage} />
                <Text style={styles.statText}>₹{profileData?.chatRate || 0}</Text>
              </View>
              <View style={styles.statBox}>
                <Image source={VideoImage} style={styles.iconImage} />
                <Text style={styles.statText}>₹{profileData?.videoRate || 0}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Location : </Text>
            <Text style={styles.infoValue}>{profileData?.city || 'N/A'}, {profileData?.state || 'N/A'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Organization : </Text>
            <Text style={styles.infoValue}>{profileData?.currentOrganization || 'N/A'}</Text>
          </View>
          {/* Expertise at - Updated to horizontal scroll */}
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Expertise at : </Text>
          </View>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            style={styles.expertiseScrollView}
            contentContainerStyle={styles.expertiseContainer}
          >
            {(Array.isArray(profileData?.expertise) ? profileData.expertise : [])?.map((exp: any, index: number) => (
              <Chip key={index} label={exp.name} />
            ))}
          </ScrollView>
        </View>

        {/* About/Bio Card - Moved to separate card */}
        <View style={styles.aboutCard}>
          <View style={styles.aboutRow}>
            <Text style={styles.infoLabel}>About / Bio : </Text>
          </View>
          <View style={{ marginTop: -10 }}>
            <Text
              style={styles.infoValue}
              numberOfLines={bioExpanded ? undefined : 2}
              ellipsizeMode="tail"
            >
              {profileData?.bio || 'No bio available.'}
              {profileData?.bio && profileData.bio.length > 60 && (
                <Text
                  style={{ color: COLORS.supportText }}
                  onPress={() => setBioExpanded(!bioExpanded)}
                >
                  {bioExpanded ? ' see less' : ' see more'}
                </Text>
              )}
            </Text>
          </View>
        </View>

        {/* Next Available Slot Card */}
        <View style={styles.slotCard}>
          <View style={styles.slotTextContainer}>
            <Text style={styles.slotText}>
              Next Available Slot at 10:00 AM
            </Text>
          </View>
          <SmFilledButton title="Book Session" textStyle={{ fontSize: 14, fontWeight: '400' }} onPress={openBookModal} />
        </View>

        {/* Social Media Links */}
        <View style={styles.socialRow}>
          <View style={styles.socialLabelContainer}>
            <Text style={styles.socialLabel}>Social Media Links</Text>
          </View>
          <View style={styles.socialIconsContainer}>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.socialIconsScrollContent}
            >
              {profileData?.instagramLink && (
                <TouchableOpacity onPress={() => handleSocialLinkPress(profileData.instagramLink || '')}>
                  <Image source={InstagramImage} style={styles.socialIcon} />
                </TouchableOpacity>
              )}
              {profileData?.linkedinLink && (
                <TouchableOpacity onPress={() => handleSocialLinkPress(profileData.linkedinLink || '')}>
                  <Image source={LinkedInImage} style={styles.socialIcon} />
                </TouchableOpacity>
              )}
              {profileData?.facebookLink && (
                <TouchableOpacity onPress={() => handleSocialLinkPress(profileData.facebookLink || '')}>
                  <Image source={FacebookImage} style={styles.socialIcon} />
                </TouchableOpacity>
              )}
              {profileData?.youtubeLink && (
                <TouchableOpacity onPress={() => handleSocialLinkPress(profileData.youtubeLink || '')}>
                  <Image source={YoutubeImage} style={styles.socialIcon} />
                </TouchableOpacity>
              )}
              {profileData?.xLink && (
                <TouchableOpacity onPress={() => handleSocialLinkPress(profileData.xLink || '')}>
                  <Image source={XImage} style={styles.socialIcon} />
                </TouchableOpacity>
              )}
              {profileData?.websiteLink && (
                <TouchableOpacity onPress={() => handleSocialLinkPress(profileData.websiteLink || '')}>
                  <Image source={OtherImage} style={styles.socialIcon} />
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </View>

        {/* All Reviews Button */}
        <TouchableOpacity 
          style={styles.buttonRow}
          onPress={() => navigation.navigate('ProfileAllReviews', { userId: profileData?.userId })}
        >
          <Text style={styles.buttonText}>All Reviews ({profileData?.totalReviews || 0})</Text>
          <Image source={ReviewImage} style={styles.otherIconImage} />
        </TouchableOpacity>
      </ScrollView>

      {/* Book Session Modal */}
      <BookSessionModal
        visible={bookModalVisible}
        onClose={closeBookModal}
        onVideoBooking={onVideoBooking}
        onChatBooking={onChatBooking}
        videoRate={profileData?.videoRate || 300}
        chatRate={profileData?.chatRate || 300}
      />


    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16 },
  backText: { color: COLORS.textWhite, fontSize: 22 },
  profileCard: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
    backgroundColor: "#140D36",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  profileCardTop: {
    backgroundColor: COLORS.buttonBackground,
    height: 90,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    padding: 12,
  },
  profileCardIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'absolute',
    alignSelf: 'center',
    borderRadius: 50,
    top: 40,
    zIndex: 2,
  },
  avatar: {
    width: 95,
    height: 95,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: COLORS.textWhite,
  },
  profileCardBottom: {
    marginTop: 38,
    alignItems: 'center',
    paddingBottom: 10,
    paddingTop: 16,
    backgroundColor: "#140D36",
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },
  profileName: {
    color: COLORS.textWhite,
    fontSize: 18,
    fontWeight: '400',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  profileSubtitle: {
    color: COLORS.supportText,
    fontSize: 14,
    marginBottom: 10,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  statBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.ratingBackground,
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 12,
    marginHorizontal: 8,
    borderWidth: 1,
    borderColor: COLORS.buttonBackground,
  },
  statText: {
    color: '#130E2B',
    fontWeight: '600',
    fontSize: 16,
    marginLeft: 8,
  },
  infoCard: {
    backgroundColor: "#140D36",
    borderRadius: 16,
    padding: 12,
    paddingBottom: 4,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#5539CC33',
  },
  aboutCard: {
    backgroundColor: "#140D36",
    borderRadius: 16,
    padding: 12,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#5539CC33',
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    flexWrap: 'wrap',
    borderBottomWidth: 1,
    borderBottomColor: '#5539CC33',
    paddingBottom: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  infoLabel: {
    color: COLORS.labelText,
    fontSize: 14,
    marginRight: 4,
    fontWeight: '500',
  },
  infoValue: {
    color: COLORS.textValue,
    fontSize: 16,
    fontWeight: '400',
    flexShrink: 1,
  },
  expertiseScrollView: {
    marginTop: 0,
  },
  expertiseContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 0,
  },
  slotCard: {
    backgroundColor: "#140D36",
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    paddingHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#5539CC33',
  },
  slotTextContainer: {
    flex: 0.8,
  },
  slotText: {
    color: COLORS.labelText,
    fontSize: 14,
    fontWeight: '400',
  },
  slotTime: {
    color: COLORS.textWhite,
    fontWeight: '600',
  },
  buttonRow: {
    backgroundColor: "#140D36",
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    paddingHorizontal: 16,
    marginBottom: 16,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#5539CC33',
  },
  buttonText: {
    color: COLORS.labelText,
    fontSize: 14,
    fontWeight: '500',
  },
  socialRow: {
    backgroundColor: "#140D36",
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    paddingHorizontal: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#5539CC33',
  },
  socialLabelContainer: {
    flex: 1,
    marginRight: 16,
  },
  socialLabel: {
    color: COLORS.labelText,
    fontSize: 14,
    fontWeight: '500',
  },
  socialIconsContainer: {
    flex: 1,
    alignItems: 'flex-end',
  },
  socialIconsScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  socialIcon: {
    width: 32,
    height: 32,
    tintColor: COLORS.textWhite,
  },
  iconImage: {
    width: 28,
    height: 28,
  },
  backIconImage: {
    width: 12,
    height: 20,
  },
  otherIconImage: {
    width: 24,
    height: 24,
  },
  badgeImage: {
    width: 20,
    height: 20,
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
  },
  menuDropdown: {
    backgroundColor: COLORS.modalBackground,
    borderRadius: 8,
    marginTop: 130,
    marginRight: 30,
    paddingVertical: 8,
    width: 100,
  },
  menuItem: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  menuText: {
    color: COLORS.textWhite,
    fontSize: 14,
  },
});
