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
import { Ticket } from '../../src/interfaces/support.interface';
import { getSupportService } from '../../src/services';
import logger from '../../src/utils/logger';



export default function ViewAllTickets() {
    const navigation = useNavigation();
    const supportService = getSupportService();

    const [tickets, setTickets] = useState<Ticket[]>([]);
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
                    component: 'Account.view-all-tickets',
                    action: 'fetchToken',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    errorStack: error instanceof Error ? error.stack : undefined
                });
            }
        };
        fetchToken();
    }, []);

    const fetchTickets = useCallback(async (pageNum: number, isLoadMore = false) => {
        if (!accessToken) return;

        try {
            if (isLoadMore) {
                setLoadingMore(true);
            } else {
                setLoading(true);
            }

            const response = await supportService.getTickets(pageSize, pageNum, accessToken);

            if (response?.getTickets?.tickets) {
                const newTickets = response.getTickets.tickets;

                logger.debug('Tickets received', {
                    component: 'Account.view-all-tickets',
                    action: 'fetchTickets',
                    ticketsCount: newTickets.length,
                    page: pageNum,
                    isLoadMore: isLoadMore
                });

                if (isLoadMore) {
                    setTickets(prev => [...prev, ...newTickets]);
                } else {
                    setTickets(newTickets);
                }

                // Check if we have more data
                setHasMore(newTickets.length === pageSize);
            }
        } catch (error) {
            logger.error('Error fetching tickets', {
                component: 'Account.view-all-tickets',
                action: 'fetchTickets',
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
            fetchTickets(1);
        }
    }, [accessToken, fetchTickets]);

    // Refresh data when screen comes into focus
    useFocusEffect(
        useCallback(() => {
            logger.log('View All Tickets page focused - refreshing data', {
                component: 'Account.view-all-tickets',
                action: 'useFocusEffect',
                hasAccessToken: !!accessToken
            });
            if (accessToken) {
                setPage(1); // Reset to first page
                setTickets([]); // Clear existing tickets
                fetchTickets(1, false); // Fetch fresh data
            }
        }, [accessToken, fetchTickets])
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
        logger.log('Navigating back from view all tickets page', {
            component: 'Account.view-all-tickets',
            action: 'handleBackPress'
        });
        navigation.goBack();
    };

    const handleLoadMore = () => {
        if (!loadingMore && hasMore && accessToken) {
            const nextPage = page + 1;
            setPage(nextPage);
            fetchTickets(nextPage, true);
        }
    };

    const handleAddTicket = () => {
        navigation.navigate('RaiseQuery');
    };

    // Pull to refresh handler
    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await fetchTickets(1, false);
        } finally {
            setRefreshing(false);
        }
    }, [fetchTickets]);

    const handleViewAttachment = (media: any) => {
        setPreviewModal({ visible: true, media });
    };

    const closePreviewModal = () => {
        setPreviewModal({ visible: false, media: null });
    };



    const renderTicket = ({ item, index }: { item: Ticket; index: number }) => (
        <SupportCard
            key={`${item.ticketId}-${index}`}
            item={{
                ...item,
                media: item.media || undefined
            }}
            type="ticket"
            onViewAttachment={handleViewAttachment}
        />
    );

    const renderFooter = () => {
        if (loadingMore && tickets.length > 0) {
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
                    <Text style={styles.headerTitle}>View All Tickets</Text>
                </TouchableOpacity>
            </View>

            {/* Add Ticket Button */}
            <View style={styles.addTicketSection}>
                <FilledButton
                    title="Add Ticket"
                    onPress={handleAddTicket}
                    style={styles.addTicketButton}
                />
            </View>

            {/* Section Title */}
            <View>
                <Text style={styles.sectionTitle}>Resolved Ticket List</Text>
            </View>
        </>
    );

    const renderEmpty = () => (
        <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No tickets found</Text>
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
                data={tickets}
                renderItem={renderTicket}
                keyExtractor={(item, index) => `${item.ticketId}-${index}`}
                ListHeaderComponent={renderHeader}
                ListFooterComponent={
                    loading && tickets.length > 0 
                        ? () => <SupportCardSkeleton count={3} />
                        : renderFooter
                }
                ListEmptyComponent={loading && tickets.length === 0 ? renderLoading : renderEmpty}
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
    addTicketSection: {
        marginBottom: 24,
    },
    addTicketButton: {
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
    loadMoreButton: {
        backgroundColor: COLORS.cardBackground,
        borderRadius: 8,
        paddingVertical: 12,
        paddingHorizontal: 24,
        alignItems: 'center',
        marginTop: 16,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    loadMoreText: {
        color: COLORS.buttonBackground,
        fontSize: 14,
        fontWeight: '500',
    },

    listContainer: {
        paddingHorizontal: 24,
        paddingBottom: 20,
    },
});
