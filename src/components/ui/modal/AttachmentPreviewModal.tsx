import Icon from 'react-native-vector-icons/Ionicons';
import React from 'react';
import { Dimensions, Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import logger from '../../../utils/logger';

interface Media {
    path: string;
    url: string;
}

interface AttachmentPreviewModalProps {
    visible: boolean;
    media: Media | null;
    onClose: () => void;
}

const AttachmentPreviewModal: React.FC<AttachmentPreviewModalProps> = ({
    visible,
    media,
    onClose,
}) => {
    const getFileType = (url: string) => {
        // First try to get extension from URL path
        const urlPath = url.split('?')[0]; // Remove query parameters
        const extension = urlPath.split('.').pop()?.toLowerCase();
        
        logger.debug('File type detection', {
            component: 'components.ui.modal.AttachmentPreviewModal',
            action: 'getFileType',
            url,
            extension
        });
        
        if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(extension || '')) {
            return 'image';
        }
        if (['mp4', 'mov', 'avi', 'mkv', 'webm', '3gp', 'flv'].includes(extension || '')) {
            return 'video';
        }
        if (['pdf', 'doc', 'docx', 'txt', 'rtf'].includes(extension || '')) {
            return 'document';
        }
        
        // If no extension or unknown extension, try to detect from URL content
        if (url.includes('image') || url.includes('photo') || url.includes('img')) {
            return 'image';
        }
        if (url.includes('video') || url.includes('movie')) {
            return 'video';
        }
        
        // Default to document for unknown types
        return 'document';
    };

    const getFileName = (path: string) => {
        return path.split('/').pop() || 'Unknown File';
    };

    const renderPreviewContent = () => {
        if (!media) return null;

        const fileType = getFileType(media.url);
        const fileName = getFileName(media.path);
        
        logger.debug('Preview modal', {
            component: 'components.ui.modal.AttachmentPreviewModal',
            action: 'renderPreviewContent',
            fileType,
            fileName,
            url: media.url,
            path: media.path
        });
        
        if (fileType === 'image') {
            return (
                <View style={styles.imagePreviewContainer}>
                    <Image
                        source={{ uri: media.url }}
                        style={styles.previewImage}
                        resizeMode="contain"
                        onError={(error) => logger.error('Image load error', {
                            component: 'components.ui.modal.AttachmentPreviewModal',
                            action: 'Image.onError',
                            error: error.nativeEvent?.error || String(error),
                            url: media.url
                        })}
                        onLoad={() => logger.debug('Image loaded successfully', {
                            component: 'components.ui.modal.AttachmentPreviewModal',
                            action: 'Image.onLoad',
                            url: media.url
                        })}
                    />
                    <Text style={styles.fileName}>{fileName}</Text>
                </View>
            );
        } else if (fileType === 'video') {
            return (
                <View style={styles.videoContainer}>
                    <Icon name="play-circle" size={64} color={COLORS.buttonBackground} />
                    <Text style={styles.videoText}>Video File</Text>
                    <Text style={styles.fileName}>{fileName}</Text>
                    <Text style={styles.fileUrl}>{media.url}</Text>
                </View>
            );
        } else {
            return (
                <View style={styles.documentContainer}>
                    <Icon name="document" size={64} color={COLORS.buttonBackground} />
                    <Text style={styles.documentText}>Document File</Text>
                    <Text style={styles.fileName}>{fileName}</Text>
                    <Text style={styles.fileUrl}>{media.url}</Text>
                </View>
            );
        }
    };

    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Attachment Preview</Text>
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <Icon name="close" size={24} color={COLORS.titleWhite} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.previewContainer}>
                        {renderPreviewContent()}
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContent: {
        backgroundColor: COLORS.cardBackground,
        borderRadius: 16,
        width: '90%',
        maxWidth: 320,
        maxHeight: Dimensions.get('window').height * 0.8,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: COLORS.titleWhite,
    },
    closeButton: {
        padding: 4,
    },
    previewContainer: {
        padding: 20,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 300,
    },
    previewImage: {
        width: '100%',
        height: 300,
        borderRadius: 8,
    },
    imagePreviewContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
    },
    videoContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
    },
    videoText: {
        color: COLORS.titleWhite,
        fontSize: 16,
        fontWeight: '500',
        marginTop: 12,
    },
    documentContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 40,
    },
    documentText: {
        color: COLORS.titleWhite,
        fontSize: 16,
        fontWeight: '500',
        marginTop: 12,
    },
    fileName: {
        color: COLORS.supportText,
        fontSize: 14,
        marginTop: 8,
        textAlign: 'center',
    },
    fileUrl: {
        color: COLORS.supportText,
        fontSize: 12,
        marginTop: 4,
        textAlign: 'center',
        fontStyle: 'italic',
    },
});

export default AttachmentPreviewModal;
