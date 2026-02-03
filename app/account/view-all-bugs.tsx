import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, FlatList, Image, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import SupportCard from '../../src/components/ui/cards/SupportCard';
import AttachmentPreviewModal from '../../src/components/ui/modal/AttachmentPreviewModal';
import { SupportCardSkeleton } from '../../src/components/ui/skeleton';
import { COLORS } from '../../src/constants/Colors';
import { Bug } from '../../src/interfaces/support.interface';
import { getSupportService } from '../../src/services';
import logger from '../../src/utils/logger';



export default function ViewAllBugs() {
    const navigation = useNavigation();
    const supportService = getSupportService();

    const [bugs, setBugs] = useState<Bug[]>([]);
    const [loading, setLoading] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    const [previewModal, setPreviewModal] = useState<{ visible: boolean; media: any }>({ visible: false, media: null });
    const [refreshing, setRefreshing] = useState(false);
    const pageSize = 10;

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
                    component: 'Account.view-all-bugs',
                    action: 'fetchToken',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    errorStack: error instanceof Error ? error.stack : undefined
                });
            }
        };
        fetchToken();
    }, []);

    const fetchBugs = useCallback(async (pageNum: number, isLoadMore = false) => {
        if (!accessToken) return;

        try {
            if (isLoadMore) {
                setLoadingMore(true);
            } else {
                setLoading(true);
            }

            const response = await supportService.getBugs(pageSize, pageNum, accessToken);

            if (response?.getBugs?.bugs) {
                const newBugs = response.getBugs.bugs;

                logger.debug('Bugs received', {
                    component: 'Account.view-all-bugs',
                    action: 'fetchBugs',
                    bugsCount: newBugs.length,
                    page: pageNum,
                    isLoadMore: isLoadMore
                });

                if (isLoadMore) {
                    setBugs(prev => [...prev, ...newBugs]);
                } else {
                    setBugs(newBugs);
                }

                // Check if we have more data
                setHasMore(newBugs.length === pageSize);
            }
        } catch (error) {
            logger.error('Error fetching bugs', {
                component: 'Account.view-all-bugs',
                action: 'fetchBugs',
                page: pageNum,
                error: error instanceof Error ? error.message : 'Unknown error',
                errorStack: error instanceof Error ? error.stack : undefined
            });
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, [accessToken, supportService]);

    // Load initial data
    useEffect(() => {
        if (accessToken) {
            fetchBugs(1);
        }
    }, [accessToken, fetchBugs]);

    // Refresh data when screen comes into focus
    useFocusEffect(
        useCallback(() => {
            logger.log('View All Bugs page focused - refreshing data', {
                component: 'Account.view-all-bugs',
                action: 'useFocusEffect',
                hasAccessToken: !!accessToken
            });
            if (accessToken) {
                setPage(1); // Reset to first page
                setBugs([]); // Clear existing bugs
                fetchBugs(1, false); // Fetch fresh data
            }
        }, [accessToken, fetchBugs])
    );

    // Handle Android hardware back button
    useEffect(() => {
        const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
            handleBackPress();
            return true;
        });

        return () => backHandler.remove();
    }, []);

    const handleBackPress = () => {
        logger.log('Navigating back from view all bugs page', {
            component: 'Account.view-all-bugs',
            action: 'handleBackPress'
        });
        navigation.goBack();
    };

    const handleLoadMore = () => {
        if (!loadingMore && hasMore && accessToken) {
            const nextPage = page + 1;
            setPage(nextPage);
            fetchBugs(nextPage, true);
        }
    };

    const handleAddBug = () => {
        navigation.navigate('ReportBugs');
    };

    // Pull to refresh handler
    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await fetchBugs(1, false);
        } finally {
            setRefreshing(false);
        }
    }, [fetchBugs]);

    const handleViewAttachment = (media: any) => {
        setPreviewModal({ visible: true, media });
    };

    const closePreviewModal = () => {
        setPreviewModal({ visible: false, media: null });
    };



    const renderBug = ({ item, index }: { item: Bug; index: number }) => (
        <SupportCard
            key={`${item.bugId}-${index}`}
            item={{
                ...item,
                media: item.media || undefined
            }}
            type="bug"
            onViewAttachment={handleViewAttachment}
        />
    );

    const renderFooter = () => {
        if (loadingMore && bugs.length > 0) {
            return (
                <View style={{ paddingVertical: 10 }}>
                    <ActivityIndicator size="small" color={COLORS.buttonBackground} />
                </View>
            );
        }
        return null;
    };

    const renderHeader = () => (
        <>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
                    <Image source={BackImage} style={styles.backIcon} />
                    <Text style={styles.headerTitle}>View All Bugs & Issues</Text>
                </TouchableOpacity>
            </View>

            {/* Add Bug Button */}
            <View style={styles.addBugSection}>
                <FilledButton
                    title="Add Bugs & Issues"
                    onPress={handleAddBug}
                    style={styles.addBugButton}
                />
            </View>

            {/* Section Title */}
            <View>
                <Text style={styles.sectionTitle}>Resolved Bugs & Issues List</Text>
            </View>
        </>
    );

    const renderEmpty = () => (
        <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No bugs found</Text>
        </View>
    );

    const renderLoading = () => (
        <View style={styles.listContainer}>
            <SupportCardSkeleton count={5} />
        </View>
    );

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
            <FlatList
                data={bugs}
                renderItem={renderBug}
                keyExtractor={(item, index) => `${item.bugId}-${index}`}
                ListHeaderComponent={renderHeader}
                ListFooterComponent={
                    loading && bugs.length > 0 
                        ? () => <SupportCardSkeleton count={3} />
                        : renderFooter
                }
                ListEmptyComponent={loading && bugs.length === 0 ? renderLoading : renderEmpty}
                contentContainerStyle={styles.listContainer}
                showsVerticalScrollIndicator={false}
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
            />

            {/* Preview Modal */}
            <AttachmentPreviewModal
                visible={previewModal.visible}
                media={previewModal.media}
                onClose={closePreviewModal}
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
        fontSize: 20,
        fontWeight: '500',
        color: COLORS.titleWhite,
        letterSpacing: 0.5,
    },
    addBugSection: {
        marginBottom: 24,
    },
    addBugButton: {
        width: '100%',
        paddingVertical: 14,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: COLORS.titleWhite,
        marginBottom: 16,
    },

    loadingContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
    },
    loadingText: {
        color: COLORS.supportText,
        fontSize: 16,
        marginTop: 12,
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
    },
    emptyText: {
        color: COLORS.supportText,
        fontSize: 16,
    },
    loadingMoreContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 20,
    },
    loadingMoreText: {
        color: COLORS.supportText,
        fontSize: 14,
        marginLeft: 8,
    },

    listContainer: {
        paddingHorizontal: 24,
        paddingBottom: 20,
    },
});
