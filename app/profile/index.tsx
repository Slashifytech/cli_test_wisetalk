import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Image, Linking, Platform, ScrollView, Share, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BackImage, BadgeImage, CalenderImage, ChatImage, EditImage, FacebookImage, InstagramImage, LinkedInImage, OtherImage, ReviewImage, ShareImage, VideoImage, XImage, YoutubeImage } from '../../src/assets/icons';
import Chip from '../../src/components/ui/chips/Chip';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import { COLORS } from '../../src/constants/Colors';
import { useToken } from '../../src/hooks/useToken';
import { NoticeState } from '../../src/interfaces/profile.interface';
import { UserState } from '../../src/interfaces/slices.interface';
import { getProfileService } from '../../src/services';
import { setUserData } from '../../src/store/slices/userSlice';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

export default function ViewProfile() {
  const navigation = useNavigation();
  const [notice, setNotice] = useState<NoticeState>({visible: false, message: ''});
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const dispatch = useDispatch();
  const profileService = getProfileService();
  
  // Use centralized token management
  const { accessToken, isLoading: tokenLoading, fetchAccessToken, validateAccessToken } = useToken();
  
  // Get user data from Redux store
  const userData = useSelector((state: RootState) => state.user as UserState);

  // Just log token status, don't redirect
  useEffect(() => {
    if (!tokenLoading && accessToken) {
      const validation = validateAccessToken();
      if (validation.isValid) {
        logger.log('Access token validated successfully', { 
          component: 'Profile.index', 
          action: 'checkToken', 
          tokenValid: true,
          userId: userData?.userId 
        });
      } else {
        logger.warn('Access token validation failed', { 
          component: 'Profile.index', 
          action: 'checkToken', 
          tokenValid: false,
          isExpired: validation.isExpired || false,
          hasValidEmail: validation.hasValidEmail || false,
          userId: userData?.userId 
        });
      }
    } else if (!tokenLoading && !accessToken) {
      logger.warn('No access token available', { 
        component: 'Profile.index', 
        action: 'checkToken', 
        tokenLoading: false,
        userId: userData?.userId 
      });
    }
  }, [tokenLoading, accessToken, validateAccessToken]);

  // Remove duplicate data fetching - useFocusEffect handles this

  // Handle Android hardware back button
  useEffect(() => {
    if (Platform.OS === 'android') {
      const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
        navigation.goBack();
        return true; // Prevent default behavior
      });
      return () => backHandler.remove();
    }
  }, []);

  // Smart refresh mechanism - only refresh when coming back from edit, not on initial login
  useFocusEffect(
    useCallback(() => {
      // Skip refresh on initial load to prevent screen fluctuation
      if (isInitialLoad) {
        logger.debug('Skipping refresh on initial load', { 
          component: 'Profile.index', 
          action: 'useFocusEffect', 
          reason: 'prevent_fluctuation',
          isInitialLoad: true 
        });
        setIsInitialLoad(false);
        return;
      }

      // Prevent multiple simultaneous calls
      if (tokenLoading) {
        logger.debug('Token loading in progress, skipping refresh', { 
          component: 'Profile.index', 
          action: 'useFocusEffect', 
          tokenLoading: true,
          hasAccessToken: !!accessToken 
        });
        return;
      }

      // Only refresh if we have a valid token
      if (!accessToken) {
        logger.warn('No access token available for refresh', { 
          component: 'Profile.index', 
          action: 'useFocusEffect', 
          tokenLoading: false,
          userId: userData?.userId 
        });
        return;
      }

      logger.log('Profile page focused, refreshing user data', { 
        component: 'Profile.index', 
        action: 'useFocusEffect', 
        userId: userData?.userId,
        hasAccessToken: !!accessToken 
      });
      
      const refreshUserData = async () => {
        try {
          logger.log('Fetching fresh user profile data', { 
            component: 'Profile.index', 
            action: 'refreshUserData', 
            userId: userData?.userId,
            hasAccessToken: !!accessToken 
          });
          const data = await profileService.getUserProfile(accessToken);
          if (data?.me) {
            logger.log('User profile data received successfully', { 
              component: 'Profile.index', 
              action: 'refreshUserData', 
              userId: data.me.userId,
              firstName: data.me.firstName,
              lastName: data.me.lastName,
              email: data.me.email,
              profileCompletion: data.me.profileCompletion 
            });
            
            // Update Redux state with fresh data
            dispatch(setUserData({
              userId: data.me.userId || '',
              firstName: data.me.firstName || '',
              lastName: data.me.lastName || '',
              dateOfBirth: data.me.dateOfBirth || '',
              gender: data.me.gender || '',
              email: data.me.email || '',
              bio: data.me.bio || '',
              city: data.me.city || '',
              state: data.me.state || '',
              country: data.me.country || '',
              designation: data.me.designation || '',
              yearsOfExperience: data.me.yearsOfExperience || 0,
              currentOrganization: data.me.currentOrganization || '',
              expertise: data.me.expertise || null,
              linkedinLink: data.me.linkedinLink || '',
              websiteLink: data.me.websiteLink || '',
              xLink: data.me.xLink || '',
              youtubeLink: data.me.youtubeLink || '',
              instagramLink: data.me.instagramLink || '',
              facebookLink: data.me.facebookLink || '',
              totalReviews: data.me.totalReviews || 0,
              wisetalkVerified: data.me.wisetalkVerified || false,
              profileCompletion: data.me.profileCompletion || null,
              wallet: data.me.wallet || null,
              profilePicture: data.me.profilePicture || null,
            }));
            
            logger.log('Redux state updated with fresh profile data', { 
              component: 'Profile.index', 
              action: 'refreshUserData', 
              userId: data.me.userId,
              updatedFields: ['firstName', 'lastName', 'email', 'bio', 'location', 'socialLinks'] 
            });
          } else {
            logger.error('No user profile data received from API', { 
              component: 'Profile.index', 
              action: 'refreshUserData', 
              userId: userData?.userId,
              responseData: data 
            });
          }
        } catch (error) {
          logger.error('Error fetching user data after edit', { 
            component: 'Profile.index', 
            action: 'refreshUserData', 
            userId: userData?.userId,
            error: error instanceof Error ? error.message : 'Unknown error',
            errorStack: error instanceof Error ? error.stack : undefined 
          });
          setNotice({
            visible: true,
            message: 'Failed to refresh user data. Please try again.',
            type: 'error',
            title: 'Error'
          });
        }
      };

      refreshUserData();
    }, [profileService, dispatch, tokenLoading, accessToken, isInitialLoad])
  );

  const handleSocialLinkPress = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        setNotice({
          visible: true,
          message: 'Cannot open this URL',
          type: 'error',
          title: 'Error'
        });
      }
    } catch (error) {
      logger.error('Error opening social media URL', { 
        component: 'Profile.index', 
        action: 'handleSocialLinkPress', 
        url: url,
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      setNotice({
        visible: true,
        message: 'Failed to open URL',
        type: 'error',
        title: 'Error'
      });
    }
  };

  const handleShareProfile = async () => {
    try {
      const profileName = `${userData?.firstName || ''} ${userData?.lastName || ''}`.trim();
      const designation = userData?.designation || 'Professional';
      const experience = userData?.yearsOfExperience || 0;
      const location = `${userData?.city || ''}, ${userData?.state || ''}`.replace(/^,\s*|,\s*$/g, '');
      const userId = userData?.userId || '';
      
      // Create deep link for the profile
      const deepLink = `wisetalk://profile/${userId}`;
      const webLink = `https://wisetalk.app/profile/${userId}`;
      const appStoreLink = 'https://apps.apple.com/app/wisetalk'; // Replace with your actual app store link
      const playStoreLink = 'https://play.google.com/store/apps/details?id=com.wisetalk'; // Replace with your actual play store link
      
      // Create a shareable message with deep link
      const shareMessage = `Check out ${profileName}'s profile on WiseTalk! 🚀\n\n` +
        `👤 ${profileName}\n` +
        `💼 ${designation} (${experience} years experience)\n` +
        `📍 ${location}\n\n` +
        `Connect with ${profileName} for expert advice and insights!\n\n` +
        `📱 Open in WiseTalk app: ${deepLink}\n` +
        `Download WiseTalk:\n` +
        `🍎 iOS: ${appStoreLink}\n` +
        `🤖 Android: ${playStoreLink}`;

      const shareOptions = {
        message: shareMessage,
        title: `Share ${profileName}'s Profile`,
        url: deepLink, // This will be used by apps that support deep links
      };

      const result = await Share.share(shareOptions);
      
      if (result.action === Share.sharedAction) {
        logger.log('Profile shared successfully', { 
          component: 'Profile.index', 
          action: 'handleShareProfile', 
          userId: userId,
          profileName: profileName,
          shareMethod: result.activityType || 'unknown' 
        });
      } else if (result.action === Share.dismissedAction) {
        logger.debug('Profile share dismissed by user', { 
          component: 'Profile.index', 
          action: 'handleShareProfile', 
          userId: userId 
        });
      }
    } catch (error) {
      logger.error('Error sharing profile', { 
        component: 'Profile.index', 
        action: 'handleShareProfile', 
        userId: userData?.userId,
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      setNotice({
        visible: true,
        message: 'Failed to share profile. Please try again.',
        type: 'error',
        title: 'Share Error'
      });
    }
  };

  const [bioExpanded, setBioExpanded] = useState(false);

  // Capitalize helper
  function capitalize(str: string) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  // Show loading state only if token is still loading
  if (tokenLoading) {
    logger.debug('Token still loading, showing loading state', { 
      component: 'Profile.index', 
      action: 'render', 
      tokenLoading: true,
      userId: userData?.userId 
    });
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.container}>
          <Text style={styles.headerTitle}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Remove loading state to prevent stuck loading

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
      <StatusBar backgroundColor={COLORS.background} barStyle="light-content" />
      
      {/* Header with Back Navigation */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Profile</Text>
        </TouchableOpacity>
      </View>
      
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, paddingTop: 20 }} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.profileCard}>
          {/* Top half */}
          <View style={styles.profileCardTop}>
            {/* Three-dot menu */}
            <View style={styles.profileCardIcons}>
              <TouchableOpacity onPress={() => navigation.navigate('ProfileEdit')}>
                <Image source={EditImage} style={styles.otherIconImage} />
              </TouchableOpacity>
              <TouchableOpacity style={{ marginLeft: 16 }} onPress={handleShareProfile}>
                <Image source={ShareImage} style={styles.otherIconImage} />
              </TouchableOpacity>
            </View>
          </View>
          {/* Avatar */}
          <View style={styles.avatarContainer}>
            {userData?.profilePicture?.url || userData?.profilePicture ? (
              <Image source={{ uri: userData.profilePicture.url }} style={styles.avatar} />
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
                {capitalize(userData?.firstName || '')} {capitalize(userData?.lastName || '')}
              </Text>
              <Image source={BadgeImage} style={styles.badgeImage} />
            </View>
            <Text style={styles.profileSubtitle}>
              {userData?.designation} ( Exp - {userData?.yearsOfExperience} yrs. )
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
                <Text style={styles.statText}>₹{userData?.chatRate || 0}</Text>
              </View>
              <View style={styles.statBox}>
                <Image source={VideoImage} style={styles.iconImage} />
                <Text style={styles.statText}>₹{userData?.videoRate || 0}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Location : </Text>
            <Text style={styles.infoValue}>{userData?.city}, {userData?.state}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Organization : </Text>
            <Text style={styles.infoValue}>{userData?.currentOrganization}</Text>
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
            {(Array.isArray(userData?.expertise) ? userData.expertise : [])?.map((exp: any, index: number) => (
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
              {userData?.bio}
              {userData?.bio && userData.bio.length > 60 && (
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

        {/* Set Availability Button */}
        <TouchableOpacity 
          style={styles.buttonRow}
          onPress={() => navigation.navigate('SetAvailability')}
        >
          <Text style={styles.buttonText}>Set Availability</Text>
          <Image source={CalenderImage} style={styles.otherIconImage} />
        </TouchableOpacity>

        {/* Social Media Links */}
        <View style={styles.socialRow}>
          <Text style={styles.socialLabel}>Social Media Links</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, justifyContent: 'flex-end' }}>
            {userData?.instagramLink && (
              <TouchableOpacity onPress={() => handleSocialLinkPress(userData.instagramLink || '')}>
                <Image source={InstagramImage} style={styles.socialIcon} />
              </TouchableOpacity>
            )}
            {userData?.linkedinLink && (
              <TouchableOpacity onPress={() => handleSocialLinkPress(userData.linkedinLink || '')}>
                <Image source={LinkedInImage} style={styles.socialIcon} />
              </TouchableOpacity>
            )}
            {userData?.facebookLink && (
              <TouchableOpacity onPress={() => handleSocialLinkPress(userData.facebookLink || '')}>
                <Image source={FacebookImage} style={styles.socialIcon} />
              </TouchableOpacity>
            )}
            {userData?.youtubeLink && (
              <TouchableOpacity onPress={() => handleSocialLinkPress(userData.youtubeLink || '')}>
                <Image source={YoutubeImage} style={styles.socialIcon} />
              </TouchableOpacity>
            )}
            {userData?.xLink && (
              <TouchableOpacity onPress={() => handleSocialLinkPress(userData.xLink || '')}>
                <Image source={XImage} style={styles.socialIcon} />
              </TouchableOpacity>
            )}
            {userData?.websiteLink && (
              <TouchableOpacity onPress={() => handleSocialLinkPress(userData.websiteLink || '')}>
                <Image source={OtherImage} style={styles.socialIcon} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* All Reviews Button */}
        <TouchableOpacity 
          style={styles.buttonRow}
          onPress={() => navigation.navigate('ProfileAllReviews', { userId: userData?.userId })}
        >
          <Text style={styles.buttonText}>All Reviews ({userData?.totalReviews || 0})</Text>
          <Image source={ReviewImage} style={styles.otherIconImage} />
        </TouchableOpacity>
      </ScrollView>

      <NoticeModal
        visible={notice.visible}
        message={notice.message}
        type={notice.type}
        title={notice.title}
        onClose={() => setNotice({ visible: false, message: '', type: 'info', title: '' })}
      />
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
    fontSize: 22,
    fontWeight: '500',
    color: COLORS.titleWhite,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingTop: 16 },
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
    backgroundColor: COLORS.buttonBackground,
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
  infoIcon: {
    width: 20,
    height: 20,
    marginRight: 8,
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
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#5539CC33',
  },
  socialLabel: {
    color: COLORS.labelText,
    fontSize: 14,
    marginRight: 8,
    fontWeight: '500',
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
});
