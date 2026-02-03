import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import ExpertCard from '../../src/components/ui/cards/ExpertCard';
import FilterModal from '../../src/components/ui/modal/FilterModal';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import SearchBar from '../../src/components/ui/SearchBar';
import { setStore } from '../../src/config/apollo';
import { COLORS } from '../../src/constants/Colors';
import { Expertise, FilterOptions, NoticeState } from '../../src/interfaces/profile.interface';
import { getProfileService } from '../../src/services';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

const Experts = () => {
  const navigation = useNavigation();
  const profileService = getProfileService();
  const { accessToken } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();
  
  // Set store in Apollo client for token rotation
  useEffect(() => {
    setStore({ dispatch });
  }, [dispatch]);
  
  // State declarations
  const [notice, setNotice] = useState<NoticeState>({visible: false, message: ''});
  const [filterVisible, setFilterVisible] = useState(false);
  const [expertiseList, setExpertiseList] = useState<Expertise[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<FilterOptions>({
    ageRange: { min: 0, max: 100 },
    priceRange: { min: 0, max: 10000 },
    yearsOfExperienceRange: { min: 0, max: 50 },
    wisetalkVerified: undefined,
    expertise: [],
    sort: undefined
  });
  
  const [isUsingFilters, setIsUsingFilters] = useState(false);
  const [loadingExperts, setLoadingExperts] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [userListData, setUserListData] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  // Fetch expertise list
  useEffect(() => {
    const fetchExpertise = async () => {
      try {
        const data = await profileService.getExpertise();
        if (data?.getExpertise) {
          setExpertiseList(data.getExpertise);
        }
      } catch (error) {
        logger.error('Error fetching expertise', {
          component: 'Experts.index',
          action: 'fetchExpertise',
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
        setNotice({
          visible: true,
          message: 'Failed to fetch expertise options. Please try again.',
          type: 'error',
          title: 'Error'
        });
      }
    };
    fetchExpertise();
  }, []);

  // Token validation effect
  useEffect(() => {
    if (!accessToken) {
      navigation.replace('Auth', { screen: 'Login' });
      return;
    }
  }, [accessToken, navigation]);

  // Fetch experts
  useEffect(() => {
    const fetchExperts = async () => {
      if (!accessToken) return;
      try {
        setLoadingExperts(true);
        let data;
        if (isUsingFilters) {
          data = await profileService.getExpertList(accessToken, filters);
        } else {
          data = await profileService.getUserList(accessToken, 1, 10);
        }
        setUserListData(data);
        setCurrentPage(1);
        if (!isUsingFilters && 'getUserListing' in data && data.getUserListing) {
          setHasMore(data.getUserListing.page * data.getUserListing.pageSize < data.getUserListing.total);
        }
      } catch (error) {
        logger.error('Error fetching experts', {
          component: 'Experts.index',
          action: 'fetchExperts',
          isUsingFilters: isUsingFilters,
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
        setNotice({
          visible: true,
          message: 'Failed to fetch experts. Please try again.',
          type: 'error',
          title: 'Error'
        });
      } finally {
        setLoadingExperts(false);
      }
    };
    fetchExperts();
  }, [accessToken, isUsingFilters, filters]);

  // Handle filter changes
  const handleFilterChange = (newFilters: FilterOptions) => {
    setFilters(newFilters);
    setIsUsingFilters(true);
  };

  // Reset filters
  const handleResetFilters = () => {
    setFilters({
      ageRange: { min: 0, max: 100 },
      priceRange: { min: 0, max: 10000 },
      yearsOfExperienceRange: { min: 0, max: 50 },
      wisetalkVerified: undefined,
      expertise: [],
      sort: undefined
    });
    setIsUsingFilters(false);
  };

  // Load more handler
  const handleLoadMore = async () => {
    if (!loadingMore && hasMore && !isUsingFilters) {
      try {
        setLoadingMore(true);
        const nextPage = currentPage + 1;
        const data = await profileService.getUserList(accessToken!, nextPage, 10);
        
        if (data?.getUserListing?.users) {
          setUserListData((prev: any) => ({
            getUserListing: {
              ...data.getUserListing,
              users: [...(prev?.getUserListing?.users || []), ...data.getUserListing.users]
            }
          }));
          setCurrentPage(nextPage);
          setHasMore(data.getUserListing.page * data.getUserListing.pageSize < data.getUserListing.total);
        }
      } catch (error) {
        logger.error('Error loading more experts', {
          component: 'Experts.index',
          action: 'handleLoadMore',
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
      } finally {
        setLoadingMore(false);
      }
    }
  };

  // Pull to refresh handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (accessToken) {
        let data;
        if (isUsingFilters) {
          data = await profileService.getExpertList(accessToken, filters);
        } else {
          data = await profileService.getUserList(accessToken, 1, 10);
        }
        setUserListData(data);
        setCurrentPage(1);
        if (!isUsingFilters && 'getUserListing' in data && data.getUserListing) {
          setHasMore(data.getUserListing.page * data.getUserListing.pageSize < data.getUserListing.total);
        }
      }
    } catch (error) {
      logger.error('Error refreshing experts', {
        component: 'Experts.index',
        action: 'onRefresh',
        isUsingFilters: isUsingFilters,
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      setNotice({
        visible: true,
        message: 'Failed to refresh experts. Please try again.',
        type: 'error',
        title: 'Error'
      });
    } finally {
      setRefreshing(false);
    }
  }, [accessToken, isUsingFilters, filters, profileService]);

  // Transform user data for expert cards
  const expertList = userListData?.getUserListing?.users?.map((user: any, index: number) => ({
    id: user.userId,
    name: `${user.firstName} ${user.lastName}`,
    avatar: user?.profilePicture?.url || '',
    rating: user.rating || 0,
    designation: user.designation ? `${user.designation} (Exp. ~ ${user.yearsOfExperience || 0} yrs)` : `${user.yearsOfExperience || 0} yrs of experience`,
    location: `${user.city}, ${user.state}`,
    expertise: user.expertise,  
    wisetalkVerified: user.wisetalkVerified,
    uniqueId: `${user.userId}-${index}`
  })) || [];

  // Filter experts based on search query
  const filteredExperts = expertList.filter((expert: any) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      expert.name.toLowerCase().includes(query) ||
      expert.designation.toLowerCase().includes(query) ||
      expert.location.toLowerCase().includes(query) ||
      expert.expertise.some((exp: any) => exp.name.toLowerCase().includes(query))
    );
  });

  // Capitalize helper
  function capitalize(str: string) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFilterPress={() => setFilterVisible(true)}
            placeholder="Search experts by name, expertise..."
          />
        </View>

        <View>
          <Text style={styles.sectionTitle}>Browse Best Experts</Text>
        </View>

        {/* Notice Modal */}
        <NoticeModal 
          visible={notice.visible} 
          onClose={() => setNotice({visible: false, message: ''})} 
          message={notice.message} 
          type={notice.type} 
          title={notice.title} 
        />

        {/* Filter Modal */}
        <FilterModal 
          visible={filterVisible} 
          onClose={() => setFilterVisible(false)} 
          expertiseList={expertiseList}
          filters={filters}
          onFilterChange={handleFilterChange}
          onReset={handleResetFilters}
        />

        {/* Expert List */}
        {loadingExperts ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.buttonBackground} />
          </View>
        ) : (
          <FlatList
            data={filteredExperts}
            keyExtractor={item => item.uniqueId}
            renderItem={({ item }) => (
              <View style={styles.expertCardContainer}>
                <ExpertCard 
                  expert={item} 
                  capitalize={capitalize}
                />
              </View>
            )}
            contentContainerStyle={styles.listContainer}
            showsVerticalScrollIndicator={false}
            ListFooterComponent={() => {
              if (loadingMore && filteredExperts.length > 0 && !isUsingFilters) {
                return (
                  <View style={{ paddingVertical: 10 }}>
                    <ActivityIndicator size="small" color={COLORS.buttonBackground} />
                  </View>
                );
              }
              return null;
            }}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.3}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={COLORS.textValue}
                colors={[COLORS.textValue]}
                progressBackgroundColor={COLORS.background}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>
                  {searchQuery ? 'No experts found matching your search.' : 'No experts available.'}
                </Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
    backgroundColor: COLORS.background,
  },
  backButton: {
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIcon: {
    width: 24,
    height: 24,
    tintColor: COLORS.textWhite,
  },
  headerTitle: {
    color: COLORS.textWhite,
    fontSize: 20,
    fontWeight: '600',
  },
  placeholder: {
    width: 40,
  },
  searchContainer: {
    paddingHorizontal: 24,
    paddingBottom: 10,
    marginTop: 20,  
  },
  sectionTitle: {
    color: COLORS.textWhite,
    fontSize: 18,
    fontWeight: '400',
    marginBottom: 20,
    paddingHorizontal: 24,
    marginLeft: 2,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  expertCardContainer: {
    paddingHorizontal: 6,
  },
  listContainer: {
    paddingBottom: 24,
    paddingHorizontal: 18,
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
});

export default Experts; 