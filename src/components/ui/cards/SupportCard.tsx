import Icon from 'react-native-vector-icons/Ionicons';
import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import logger from '../../../utils/logger';

interface Media {
    path: string;
    url: string;
}

interface SupportItem {
    ticketId?: string;
    bugId?: string;
    reason?: string;
    description?: string;
    resolutionDescription?: string;
    status?: string;
    createdAt: string;
    media?: Media;
    userId?: string;
}

interface SupportCardProps {
    item: SupportItem;
    type: 'ticket' | 'bug';
    onViewAttachment: (media: Media) => void;
}

const SupportCard: React.FC<SupportCardProps> = ({ item, type, onViewAttachment }) => {
    const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
    const [isResolutionExpanded, setIsResolutionExpanded] = useState(false);
    
    // Click guard to prevent rapid clicks
    const isViewingAttachmentRef = useRef(false);
    
    const DESCRIPTION_MAX_LENGTH = 100;
    const RESOLUTION_MAX_LENGTH = 100;
    
    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        const day = date.getDate();
        const month = date.toLocaleString('en-US', { month: 'short' });
        const year = date.getFullYear();
        return `${day}${getDaySuffix(day)} ${month} ${year}`;
    };

    const getDaySuffix = (day: number) => {
        if (day >= 11 && day <= 13) return 'th';
        switch (day % 10) {
            case 1: return 'st';
            case 2: return 'nd';
            case 3: return 'rd';
            default: return 'th';
        }
    };

    const getId = () => {
        return type === 'ticket' ? item.ticketId : item.bugId;
    };

    const getTitle = () => {
        return type === 'ticket' ? 'Ticket Details' : 'Bugs Details';
    };

    const getPendingText = () => {
        return type === 'ticket' 
            ? 'Your ticket is currently being reviewed by our support team'
            : 'Your bug report is currently being reviewed by our support team';
    };

    const handleViewAttachment = () => {
        if (isViewingAttachmentRef.current) {
            logger.debug('Attachment view already in progress, skipping', {
                component: 'components.ui.cards.SupportCard',
                action: 'handleViewAttachment',
                itemId: type === 'ticket' ? item.ticketId : item.bugId
            });
            return;
        }
        
        isViewingAttachmentRef.current = true;
        onViewAttachment(item.media!);
        
        setTimeout(() => {
            isViewingAttachmentRef.current = false;
        }, 2000);
    };

    const styles = type === 'ticket' ? ticketStyles : bugStyles;

    return (
        <View style={styles.card}>
            <View style={styles.header}>
                <Text style={styles.detailsTitle}>{getTitle()}</Text>
                <Text style={styles.date}>{formatDate(item.createdAt)}</Text>
            </View>
            <View style={styles.idSection}>
                <Text style={styles.id}>Ticket SDC#{getId()}</Text>
            </View>
            <View style={styles.content}>
                {item.reason && (
                    <View style={styles.reasonSection}>
                        <Text style={styles.label}>Reason -</Text>
                        <Text style={styles.value}>{item.reason}</Text>
                    </View>
                )}
                {item.description && (
                    <View style={styles.descriptionSection}>
                        <Text style={styles.label}>Description -</Text>
                        <View style={styles.expandableContent}>
                            <Text style={styles.value} numberOfLines={isDescriptionExpanded ? undefined : 3}>
                                {item.description}
                            </Text>
                            {item.description.length > DESCRIPTION_MAX_LENGTH && (
                                <TouchableOpacity
                                    onPress={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                                    style={styles.expandButton}
                                >
                                    <Text style={styles.expandText}>
                                        {isDescriptionExpanded ? 'Show less' : 'Show more'}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                )}

                {item.media && item.media.url && (
                    <View style={styles.attachmentSection}>
                        <Text style={styles.label}>Attachment -</Text>
                        <TouchableOpacity
                            style={styles.viewAttachment}
                            onPress={handleViewAttachment}
                        >
                            <Icon name="eye" size={16} color={COLORS.buttonBackground} />
                            <Text style={styles.viewText}>View</Text>
                        </TouchableOpacity>
                    </View>
                )}

                <View style={styles.resolvedSection}>
                    <Text style={styles.label}>Resolved Description -</Text>
                    {item.resolutionDescription ? (
                        <View style={styles.resolvedContent}>
                            <Text style={styles.statusResolved}>Resolved</Text>
                            <View style={styles.expandableContent}>
                                <Text style={styles.value} numberOfLines={isResolutionExpanded ? undefined : 3}>
                                    {item.resolutionDescription}
                                </Text>
                                {item.resolutionDescription.length > RESOLUTION_MAX_LENGTH && (
                                    <TouchableOpacity
                                        onPress={() => setIsResolutionExpanded(!isResolutionExpanded)}
                                        style={styles.expandButton}
                                    >
                                        <Text style={styles.expandText}>
                                            {isResolutionExpanded ? 'Show less' : 'Show more'}
                                        </Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>
                    ) : (
                        <View style={styles.pendingContent}>
                            <Text style={styles.statusPending}>Under Review</Text>
                            <Text style={styles.pendingText}>{getPendingText()}</Text>
                        </View>
                    )}
                </View>
            </View>
        </View>
    );
};

const baseStyles = StyleSheet.create({
    card: {
        backgroundColor: '#130B34',
        borderRadius: 16,
        padding: 12,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 5,
    },
    detailsTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: COLORS.titleWhite,
    },
    date: {
        fontSize: 14,
        color: COLORS.supportText,
    },
    idSection: {
        borderBottomWidth: 1,
        borderBottomColor: COLORS.labelText,
        paddingBottom: 12,
        marginBottom: 12,
    },
    id: {
        fontSize: 12,
        fontWeight: '500',
        color: COLORS.supportText,
    },
    content: {
        gap: 12,
    },
    reasonSection: {
        flexDirection: 'row',
        justifyContent: 'flex-start',
        gap: 74,
        alignItems: 'flex-start',
    },
    descriptionSection: {
        flexDirection: 'row',
        justifyContent: 'flex-start',
        gap: 54,
        alignItems: 'flex-start',
    },
    label: {
        fontSize: 14,
        fontWeight: '500',
        color: COLORS.textWhite,
        flex: 0,
        marginRight: 8,
    },
    value: {
        fontSize: 14,
        color: COLORS.supportText,
        lineHeight: 20,
        flex: 1,
        textAlign: 'left',
    },
    attachmentSection: {
        flexDirection: 'row',
        justifyContent: 'flex-start',
        gap: 50,
        alignItems: 'center',
    },
    viewAttachment: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    viewText: {
        fontSize: 14,
        color: COLORS.buttonBackground,
        fontWeight: '500',
    },
    resolvedSection: {
        flexDirection: 'row',
        justifyContent: 'flex-start',
        gap: 2,
        alignItems: 'flex-start',
    },
    resolvedContent: {
        flex: 1,
    },
    statusResolved: {
        color: '#4CAF50',
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 4,
    },
    pendingContent: {
        flex: 1,
    },
    statusPending: {
        color: '#FF9800',
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 4,
    },
    pendingText: {
        color: COLORS.supportText,
        fontSize: 14,
        lineHeight: 20,
    },
    seeMoreText: {
        color: COLORS.buttonBackground,
        fontWeight: '500',
    },
    expandableContent: {
        flex: 1,
    },
    expandButton: {
        marginTop: 4,
        alignSelf: 'flex-start',
    },
    expandText: {
        color: COLORS.buttonBackground,
        fontSize: 14,
        fontWeight: '500',
    },
});

const ticketStyles = StyleSheet.create({
    ...baseStyles,
    card: {
        ...baseStyles.card,
    },
});

const bugStyles = StyleSheet.create({
    ...baseStyles,
    card: {
        ...baseStyles.card,
    },
});

export default SupportCard;
