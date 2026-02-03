import { useApolloClient } from '@apollo/client';
import Icon from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import { jwtDecode } from 'jwt-decode';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { BadgeImage, ChatMicImage, OptionsImage, SendImage } from '../../src/assets/icons';
import BlockUserConfirmationModal from '../../src/components/ui/modal/BlockUserConfirmationModal';
import BookSessionModal from '../../src/components/ui/modal/BookSessionModal';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import ReportUserModal from '../../src/components/ui/modal/ReportUserModal';
import { ChatDetailSkeleton } from '../../src/components/ui/skeleton';
import { COLORS } from '../../src/constants/Colors';
import { GET_SIGNED_UPLOAD_URL } from '../../src/graphql/queries';
import { ChatItem } from '../../src/interfaces/chat.interface';
import { NoticeState } from '../../src/interfaces/profile.interface';
import { getChatService, getProfileService, getSessionsService } from '../../src/services';
import { chatSocketService } from '../../src/socketService';
import { setSelectedExpert, setSessionType } from '../../src/store/slices/bookingSlice';
import { addSessionMessage, clearSelectedChat, deleteMessage, fetchChatMessages, sendChatMessage, setSelectedChat, updateMessageContent, updateMessageReadStatus, updateSelectedChat } from '../../src/store/slices/chatSlice';
import { RootState } from '../../src/store/store';
import logger from '../../src/utils/logger';

// Import React Native libraries (replaced Expo libraries)
import DocumentPicker from 'react-native-document-picker';
import RNFS from 'react-native-fs';
import * as ImagePicker from 'react-native-image-picker';
import { CameraRoll } from '@react-native-community/cameraroll';
import { check, request, openSettings, PERMISSIONS, RESULTS } from 'react-native-permissions';
import Sound from 'react-native-sound';
import { useAudioRecording } from '../../src/hooks/useAudioRecording';
import { VoiceRecordingUI } from '../../src/components/ui/VoiceRecordingUI';
import audioManager from '../../src/services/audioManager';

// Enable Sound playback in silent mode
Sound.setCategory('Playback', true);

// Dedicated logger for chat detail page - always enabled for debugging
const chatLogger = {
  log: (message: string, meta?: any) => {
    const timestamp = new Date().toISOString();
    if (meta) {
      console.log(`[CHAT_DEBUG ${timestamp}] ${message}`, meta);
    } else {
      console.log(`[CHAT_DEBUG ${timestamp}] ${message}`);
    }
  },
  debug: (message: string, meta?: any) => {
    const timestamp = new Date().toISOString();
    if (meta) {
      console.log(`[CHAT_DEBUG ${timestamp}] ${message}`, meta);
    } else {
      console.log(`[CHAT_DEBUG ${timestamp}] ${message}`);
    }
  },
  error: (message: string, meta?: any) => {
    const timestamp = new Date().toISOString();
    if (meta) {
      console.error(`[CHAT_ERROR ${timestamp}] ${message}`, meta);
    } else {
      console.error(`[CHAT_ERROR ${timestamp}] ${message}`);
    }
  }
};

interface Message {
  id: string;
  text?: string;
  updatedAt: string;
  originalTimestamp: string; // Store original timestamp for sorting
  sortIndex: number; // Store original position for consistent ordering
  isMe: boolean;
  type: 'text' | 'voice' | 'media' | 'system';
  duration?: string;
  isDelivered?: boolean;
  isRead?: boolean;
  images?: { name: string; path: string; url: string }[];
  documents?: { name: string; path: string; url: string }[];
  voice?: { name: string; path: string; url: string; duration?: number };
  _id?: string | null; // Add _id for read functionality, null if missing from API
}

// Utility function to format file size
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

// Utility function to get file extension from file name (for display)
const getFileExtension = (fileName: string): string => {
  const extension = fileName.toLowerCase().split('.').pop();
  return extension ? extension.toUpperCase() : 'FILE';
};

// Utility function to get MIME type from file extension (for upload)
const getMimeType = (fileName: string): string => {
  const extension = fileName.toLowerCase().split('.').pop();
  switch (extension) {
    case 'png':
    case 'jpg':
    case 'jpeg':
    case 'gif':
    case 'webp':
      return `image/${extension === 'jpg' ? 'jpeg' : extension}`;
    case 'pdf':
      return 'application/pdf';
    case 'doc':
    case 'docx':
      return 'application/msword';
    case 'xls':
    case 'xlsx':
      return 'application/vnd.ms-excel';
    case 'ppt':
    case 'pptx':
      return 'application/vnd.ms-powerpoint';
    case 'txt':
      return 'text/plain';
    case 'mp3':
    case 'wav':
    case 'm4a':
      return `audio/${extension}`;
    case 'mp4':
    case 'mov':
    case 'avi':
      return `video/${extension}`;
    default:
      return 'application/octet-stream';
  }
};

// Utility function to upload file to S3
const uploadFileToS3 = async (file: File, uploadUrl: string, contentType: string): Promise<boolean> => {
  try {
    const myHeaders = new Headers();
    myHeaders.append("Content-Type", contentType);

    // console.log(file, uploadUrl, contentType);

    const requestOptions = {
      method: "PUT",
      headers: myHeaders,
      body: file,
      redirect: "follow" as const
    };

    const response = await fetch(uploadUrl, requestOptions);
    
    if (response.status === 200) {
      logger.log('File uploaded successfully to S3', {
        component: 'ChatDetail',
        action: 'uploadFileToS3',
        fileName: file.name,
        contentType: contentType
      });
      return true;
    } else {
      logger.error('Failed to upload file to S3', {
        component: 'ChatDetail',
        action: 'uploadFileToS3',
        fileName: file.name,
        contentType: contentType,
        status: response.status,
        statusText: response.statusText
      });
      return false;
    }
  } catch (error) {
    logger.error('Error uploading file to S3', {
      component: 'ChatDetail',
      action: 'uploadFileToS3',
      fileName: file.name,
      contentType: contentType,
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
};

// Utility function to get signed upload URL and upload file
const uploadFileWithSignedUrl = async (file: File, apolloClient: any): Promise<{ path: string; url: string } | null> => {
  try {
    const contentType = getMimeType(file.name);
    logger.debug('Getting signed URL for file', {
      component: 'ChatDetail',
      action: 'uploadFileWithSignedUrl',
      fileName: file.name,
      contentType: contentType
    });

    // Get signed upload URL
    const { data } = await apolloClient.query({
      query: GET_SIGNED_UPLOAD_URL,
      variables: { contentMimeType: contentType },
      fetchPolicy: 'no-cache'
    });

    if (!data?.getSignedUploadUrl) {
      logger.error('No signed URL received', {
        component: 'ChatDetail',
        action: 'uploadFileWithSignedUrl',
        fileName: file.name,
        contentType: contentType
      });
      return null;
    }

    const { uploadUrl, path, cdnUrl } = data.getSignedUploadUrl;
    logger.debug('Got signed URL from backend', {
      component: 'ChatDetail',
      action: 'uploadFileWithSignedUrl',
      fileName: file.name,
      uploadUrl: uploadUrl,
      path: path,
      cdnUrl: cdnUrl,
      note: 'Using CDN URL from backend instead of constructing URL manually'
    });

    // Upload file to S3
    const uploadSuccess = await uploadFileToS3(file, uploadUrl, contentType);
    
    if (uploadSuccess) {
      logger.log('File uploaded successfully, returning path and CDN URL from backend', {
        component: 'ChatDetail',
        action: 'uploadFileWithSignedUrl',
        fileName: file.name,
        path: path,
        url: cdnUrl
      });
      return { path, url: cdnUrl };
    } else {
      logger.error('Failed to upload file to S3', {
        component: 'ChatDetail',
        action: 'uploadFileWithSignedUrl',
        fileName: file.name,
        contentType: contentType
      });
      return null;
    }
  } catch (error) {
    logger.error('Error in uploadFileWithSignedUrl', {
      component: 'ChatDetail',
      action: 'uploadFileWithSignedUrl',
      fileName: file.name,
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return null;
  }
};

// Helper function to show notice modal (defined outside component for use in utility functions)
let showNoticeGlobal: (title: string, message: string, type: 'success' | 'error' | 'info') => void;

// Utility function to download file (mobile-only)
const downloadFile = async (url: string, fileName: string): Promise<void> => {
  try {
    // Create a temporary file path
    const fileUri = `${RNFS.DocumentDirectoryPath}/${fileName}`;
    
    // Download the file
    const downloadResult = await RNFS.downloadFile({
      fromUrl: url,
      toFile: fileUri,
    }).promise;
    
    if (downloadResult.statusCode === 200) {
      // Check if it's a media file (image, video, audio)
      const fileExtension = fileName.toLowerCase().split('.').pop();
      const isMediaFile = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov', 'avi', 'mp3', 'wav', 'm4a'].includes(fileExtension || '');
      
      if (isMediaFile) {
        // For media files, save to media library
        try {
          const hasPermission = await CameraRoll.hasMediaLibraryPermission();
          if (hasPermission) {
            await CameraRoll.save(fileUri, { type: isMediaFile ? 'auto' : 'photo' });
            showNoticeGlobal('Download Complete', `${fileName} has been saved to your device.`, 'success');
          } else {
            showNoticeGlobal('Permission needed', 'Please grant media library permissions to save media files', 'error');
          }
        } catch (mediaError) {
          logger.error('Error saving media file', {
            component: 'ChatDetail',
            action: 'downloadFile',
            fileName: fileName,
            error: mediaError instanceof Error ? mediaError.message : String(mediaError)
          });
          showNoticeGlobal('Download Failed', 'Unable to save media file. Please try again.', 'error');
        }
      } else {
        // For documents, just save to app's document directory
        showNoticeGlobal('Download Complete', `${fileName} has been saved to your device.`, 'success');
      }
    } else {
      throw new Error('Download failed');
    }
  } catch (error) {
    logger.error('Error downloading file', {
      component: 'ChatDetail',
      action: 'downloadFile',
      fileName: fileName,
      url: url,
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    showNoticeGlobal('Download Failed', 'Unable to download the file. Please try again.', 'error');
  }
};

// Utility function to pick image from mobile gallery (real mobile implementation)
const pickImageFromGallery = async (): Promise<{ name: string; path: string; file: File } | null> => {
  try {
    // Request permissions
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showNoticeGlobal('Permission needed', 'Please grant camera roll permissions to select images', 'error');
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsEditing: false,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      // console.log('📸 Image selected from gallery:', asset);

      // Convert to File object
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const fileName = asset.fileName || `image_${Date.now()}.jpg`;
      const file = new File([blob], fileName, { type: 'image/jpeg' });

      return {
        name: fileName,
        path: asset.uri,
        file
      };
    }
    return null;
  } catch (error) {
    logger.error('Error picking image from gallery', {
      component: 'ChatDetail',
      action: 'pickImageFromGallery',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    showNoticeGlobal('Error', 'Failed to pick image from gallery', 'error');
    return null;
  }
};

const pickImageFromCamera = async (): Promise<{ name: string; path: string; file: File } | null> => {
  try {
    // Request permissions
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showNoticeGlobal('Permission needed', 'Please grant camera permissions to take photos', 'error');
      return null;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsEditing: false,
    });
            
    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      // console.log('📸 Image captured from camera:', asset);

      // Convert to File object
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const fileName = asset.fileName || `camera_${Date.now()}.jpg`;
      const file = new File([blob], fileName, { type: 'image/jpeg' });

      return {
        name: fileName,
        path: asset.uri,
        file
      };
    }
    return null;
    } catch (error) {
    logger.error('Error capturing image from camera', {
      component: 'ChatDetail',
      action: 'pickImageFromCamera',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    showNoticeGlobal('Error', 'Failed to capture image from camera', 'error');
    return null;
  }
};

// Utility function to pick document from mobile storage (real mobile implementation)
const pickDocumentFromStorage = async (): Promise<{ name: string; path: string; file: File } | null> => {
  try {
    const result = await DocumentPicker.pick({
      type: [DocumentPicker.types.allFiles],
      copyTo: 'cachesDirectory',
    });
            
    if (result && result.length > 0) {
      const doc = result[0];
      // console.log('📄 Document selected from storage:', doc);

      // Convert to File object
      const response = await fetch(doc.uri);
      const blob = await response.blob();
      const fileName = doc.name || `document_${Date.now()}`;
      const file = new File([blob], fileName, { type: doc.type || 'application/octet-stream' });
      
      // console.log('📄 Document selected from storage:', {
      //   fileName,
      //   fileSize: file.size,
      //   path: doc.uri,
      //   type: doc.mimeType
      // });

      return {
        name: fileName,
        path: doc.uri,
        file
      };
      }
    return null;
    } catch (error) {
    logger.error('Error picking document from storage', {
      component: 'ChatDetail',
      action: 'pickDocumentFromStorage',
      error: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    showNoticeGlobal('Error', 'Failed to pick document from storage', 'error');
    return null;
  }
};

// Audio recording functionality now handled by useAudioRecording hook

// Media Picker Overlay Component
const MediaPickerOverlay: React.FC<{
  visible: boolean;
  onClose: () => void;
  onSelectImages: (images: { name: string; path: string; file: File }[]) => void;
  onSelectDocuments: (documents: { name: string; path: string; file: File }[]) => void;
  onSelectVoice: (voice: { name: string; path: string; file: File; duration: number }) => void;
}> = ({ visible, onClose, onSelectImages, onSelectDocuments, onSelectVoice }) => {
  const [isRecording, setIsRecording] = useState(false);

  const handleImagePicker = async () => {
    try {
      onClose(); // close overlay immediately when user selects an option
      Alert.alert(
        'Select Image',
        'Choose how you want to add an image',
        [
          {
            text: 'Gallery',
            onPress: async () => {
              const image = await pickImageFromGallery();
              if (image) {
                onSelectImages([image]);
              }
            }
          },
          {
            text: 'Camera',
            onPress: async () => {
              const image = await pickImageFromCamera();
              if (image) {
                onSelectImages([image]);
              }
            }
          },
          {
            text: 'Cancel',
            style: 'cancel'
          }
        ]
      );
    } catch (error) {
      logger.error('Error in image picker', {
        component: 'ChatDetail',
        action: 'handleImagePicker',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  const handleDocumentPicker = async () => {
    try {
      onClose(); // close overlay immediately when user selects an option
      const document = await pickDocumentFromStorage();
      if (document) {
        onSelectDocuments([document]);
      }
    } catch (error) {
      logger.error('Error in document picker', {
        component: 'ChatDetail',
        action: 'handleDocumentPicker',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
    <TouchableOpacity 
        style={styles.menuOverlay} 
      activeOpacity={1} 
      onPress={onClose}
    >
        <View style={styles.mediaMenuDropdown}>
      <TouchableOpacity 
            style={styles.mediaMenuItem}
          onPress={handleImagePicker}
            disabled={isRecording}
        >
            <Icon name="images" size={20} color={COLORS.textWhite} />
            <Text style={styles.mediaMenuText}>Images</Text>
        </TouchableOpacity>
        
        <View style={styles.mediaSeparator} />
        
        <TouchableOpacity 
            style={styles.mediaMenuItem}
          onPress={handleDocumentPicker}
            disabled={isRecording}
        >
            <Icon name="document" size={20} color={COLORS.textWhite} />
            <Text style={styles.mediaMenuText}>Documents</Text>
        </TouchableOpacity>
        </View>
        </TouchableOpacity>
    </Modal>
  );
};

// Message Action Modal Component
const MessageActionModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  message: Message | null;
  onEdit: (message: Message) => void;
  onDelete: (messageId: string) => void;
}> = ({ visible, onClose, message, onEdit, onDelete }) => {
  if (!message) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity 
        style={styles.modalOverlay} 
        activeOpacity={1} 
        onPress={onClose}
      >
        <View style={styles.modalContent}>
          <TouchableOpacity 
            style={styles.modalOption}
            onPress={() => {
              onEdit(message);
              onClose();
            }}
          >
            <Icon name="create-outline" size={20} color={COLORS.textWhite} />
            <Text style={styles.modalOptionText}>Edit</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.modalOption, styles.deleteOption]}
            onPress={() => {
              if (message._id) {
                onDelete(message._id);
              }
              onClose();
            }}
          >
            <Icon name="trash-outline" size={20} color="#FF6B6B" />
            <Text style={[styles.modalOptionText, styles.deleteText]}>Delete</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

/**
 * SystemMessageItem - Displays system messages (like WhatsApp security notices, group creation, etc.)
 * These messages appear centered in the chat with a subtle background
 */
const SystemMessageItem: React.FC<{ message: Message }> = ({ message }) => {
  return (
    <View style={styles.systemMessageContainer}>
      <View style={styles.systemMessageBubble}>
        <Text style={styles.systemMessageText}>
          {message.text}
        </Text>
      </View>
    </View>
  );
};

// Separate component for image items to avoid hooks in map
const ImageMessageItem: React.FC<{ 
  image: { name: string; path: string; url: string }; 
  index: number;
  isMe: boolean;
  onImagePress: (image: { name: string; path: string; url: string }) => void;
}> = React.memo(({ image, index, isMe, onImagePress }) => {
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  
  return (
    <View key={index} style={styles.imageMessageContainer}>
      <TouchableOpacity 
        style={styles.imageContainer}
        onPress={() => onImagePress(image)}
        activeOpacity={0.8}
      >
        <Image 
          source={{ uri: image.url || image.path }} 
          style={styles.imageMessage}
          onLoadStart={() => {
            setImageLoading(true);
            setImageError(false);
          }}
          onLoad={() => {
            setImageLoading(false);
          }}
          onError={(error) => {
            setImageLoading(false);
            setImageError(true);
          }}
        />
        {imageLoading && (
          <View style={styles.imageOverlay}>
            <ActivityIndicator size="large" color={COLORS.buttonBackground} />
          </View>
        )}
        {imageError && (
          <View style={styles.imageOverlay}>
            <Text style={styles.imageErrorText}>Failed to load image</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function for memo
  return (
    prevProps.image.url === nextProps.image.url &&
    prevProps.image.path === nextProps.image.path &&
    prevProps.image.name === nextProps.image.name &&
    prevProps.index === nextProps.index &&
    prevProps.isMe === nextProps.isMe
  );
});

ImageMessageItem.displayName = 'ImageMessageItem';

// Separate component for voice items to avoid hooks in map
const VoiceMessageItem: React.FC<{ 
  voice: { name: string; path: string; url: string; duration?: number }; 
  index: number;
  isMe: boolean;
  messageId: string;
}> = ({ voice, index, isMe, messageId }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number | null>(voice.duration ? voice.duration * 1000 : null);
  const [isLoading, setIsLoading] = useState(false);
  const soundRef = useRef<Sound | null>(null);
  const durationLoadedRef = useRef(!!voice.duration);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  // Generate random waveform heights once per message (using messageId as seed)
  const waveformHeights = useMemo(() => {
    // Create deterministic random heights based on messageId with more variation
    const seed = messageId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const random = (index: number) => {
      const x = Math.sin(seed + index * 1.5) * 10000;
      return x - Math.floor(x);
    };
    
    return Array.from({ length: 15 }, (_, i) => {
      const minHeight = 8;  // Lower min for more contrast
      const maxHeight = 28; // Higher max for more peaks
      const baseHeight = minHeight + random(i) * (maxHeight - minHeight);
      
      // Add some peaks - every 3rd or 4th bar can be taller
      const isPeak = random(i + 100) > 0.7;
      return isPeak ? Math.min(baseHeight * 1.3, 32) : baseHeight;
    });
  }, [messageId]);
  
  // Cleanup sound on unmount
  useEffect(() => {
    return () => {
      if (soundRef.current) {
        soundRef.current.stop();
        soundRef.current.release();
        soundRef.current = null;
      }
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      // Stop audio session
      audioManager.stopAudioSession(`voice-${messageId}`);
    };
  }, [messageId]);

  // Preload duration so UI shows length without needing to play
  useEffect(() => {
    // If we already have duration from the message, skip loading
    if (voice.duration && voice.duration > 0) {
      durationLoadedRef.current = true;
      setDuration(voice.duration * 1000); // Convert to milliseconds
      logger.debug('Using duration from message', {
        component: 'ChatDetail',
        action: 'voice.preloadDuration',
        messageId,
        durationSeconds: voice.duration
      });
      return;
    }

    let cancelled = false;
    durationLoadedRef.current = false;
    setDuration(null);

    const loadDuration = async () => {
      if (!voice?.url || durationLoadedRef.current || cancelled) return;

      try {
        // Determine if this is a local file or remote URL
        const isLocalFile = voice.url.startsWith('file://') || voice.url.startsWith('/');
        const audioUrl = isLocalFile ? voice.url.replace('file://', '') : voice.url;
        
        logger.debug('Attempting to preload voice duration', {
          component: 'ChatDetail',
          action: 'voice.preloadDuration',
          messageId,
          voiceUrl: voice.url,
          audioUrl,
          isLocalFile
        });
        
        // Load sound to get duration without playing
        const tempSound = new Sound(audioUrl, isLocalFile ? '' : Sound.MAIN_BUNDLE, (error) => {
          if (error) {
            logger.debug('Failed to preload voice duration', {
              component: 'ChatDetail',
              action: 'voice.preloadDuration',
              messageId,
              audioUrl,
              isLocalFile,
              error: error.message,
              errorDetails: JSON.stringify(error)
            });
            return;
          }
          
          if (!cancelled && tempSound) {
            const durationSeconds = tempSound.getDuration();
            logger.debug('Duration preloaded successfully', {
              component: 'ChatDetail',
              action: 'voice.preloadDuration',
              messageId,
              durationSeconds,
              isLoaded: tempSound.isLoaded()
            });
            
            if (durationSeconds > 0) {
              setDuration(Math.floor(durationSeconds * 1000)); // Convert to milliseconds
              durationLoadedRef.current = true;
            }
            tempSound.release();
          }
        });
      } catch (error) {
        logger.debug('Failed to preload voice duration', {
          component: 'ChatDetail',
          action: 'voice.preloadDuration',
          messageId,
          error: error instanceof Error ? error.message : String(error)
        });
      }
    };

    loadDuration();

    return () => {
      cancelled = true;
    };
  }, [voice?.url, voice?.duration, messageId]);
  
  const handlePlayPause = async () => {
    try {
      setIsLoading(true);
      
      // Start audio session for background playback
      await audioManager.startAudioSession(`voice-${messageId}`, 'media');
      
      logger.log('🎵 ====== VOICE MESSAGE PLAYBACK ATTEMPT ======', {
        component: 'ChatDetail',
        action: 'handlePlayPause',
        messageId
      });
      
      // If no sound loaded yet, load it first
      if (!soundRef.current) {
        logger.log('📥 Loading audio file for playback...', {
          component: 'ChatDetail',
          action: 'handlePlayPause',
          messageId,
          voiceUrl: voice.url,
          voicePath: voice.path,
          voiceName: voice.name,
          voiceDuration: voice.duration
        });
        
        // Determine if this is a local file or remote URL
        const isLocalFile = voice.url.startsWith('file://') || voice.url.startsWith('/');
        const audioUrl = isLocalFile ? voice.url.replace('file://', '') : voice.url;
        
        logger.log('🎯 Audio source analysis:', {
          component: 'ChatDetail',
          action: 'handlePlayPause',
          messageId,
          originalUrl: voice.url,
          processedUrl: audioUrl,
          isLocalFile,
          willUseBasePath: isLocalFile ? '(empty string)' : 'Sound.MAIN_BUNDLE'
        });
        
        // Create new sound instance
        // For remote URLs, pass Sound.MAIN_BUNDLE as basePath
        // For local files, Sound library will handle the path
        const newSound = new Sound(audioUrl, isLocalFile ? '' : Sound.MAIN_BUNDLE, (error) => {
          if (error) {
            logger.error('❌ Failed to load audio file!', {
              component: 'ChatDetail',
              action: 'handlePlayPause',
              messageId,
              audioUrl,
              isLocalFile,
              errorMessage: error.message,
              errorCode: error.code,
              errorDetails: JSON.stringify(error)
            });
            setIsLoading(false);
            showNoticeGlobal('Error', `Failed to load audio file: ${error.message}`, 'error');
            return;
          }
          
          // Sound loaded successfully
          const durationSeconds = newSound.getDuration();
          logger.log('✅ Audio file loaded successfully!', {
            component: 'ChatDetail',
            action: 'handlePlayPause',
            messageId,
            audioUrl,
            durationSeconds,
            durationFormatted: `${Math.floor(durationSeconds / 60)}:${Math.floor(durationSeconds % 60).toString().padStart(2, '0')}`,
            isLoaded: newSound.isLoaded(),
            volume: newSound.getVolume(),
            numberOfChannels: newSound.getNumberOfChannels()
          });
          
          if (durationSeconds > 0 && !duration) {
            setDuration(Math.floor(durationSeconds * 1000));
          }
          
          logger.log('▶️  Starting audio playback...', {
            component: 'ChatDetail',
            action: 'handlePlayPause',
            messageId
          });
          
          // Start playback
          newSound.play((success) => {
            if (success) {
              logger.log('✅ Audio playback completed successfully!', {
                component: 'ChatDetail',
                action: 'handlePlayPause',
                messageId
              });
              setIsPlaying(false);
              setCurrentTime(0);
              
              // Clean up
              if (progressIntervalRef.current) {
                clearInterval(progressIntervalRef.current);
                progressIntervalRef.current = null;
              }
              
              // Release sound after a delay
              setTimeout(() => {
                if (soundRef.current === newSound) {
                  newSound.release();
                  soundRef.current = null;
                }
              }, 100);
            } else {
              logger.error('❌ Audio playback failed!', {
                component: 'ChatDetail',
                action: 'handlePlayPause',
                messageId,
                audioUrl,
                reason: 'play() callback returned false'
              });
              setIsPlaying(false);
              showNoticeGlobal('Error', 'Failed to play audio', 'error');
            }
          });
          
          setIsPlaying(true);
          setIsLoading(false);
          
          // Start progress tracking
          if (progressIntervalRef.current) {
            clearInterval(progressIntervalRef.current);
          }
          
          progressIntervalRef.current = setInterval(() => {
            if (newSound && newSound.isLoaded()) {
              newSound.getCurrentTime((seconds) => {
                setCurrentTime(Math.floor(seconds * 1000));
              });
            }
          }, 100);
        });
        
        soundRef.current = newSound;
        return;
      }
      
      // Sound already loaded, toggle play/pause
      const currentSound = soundRef.current;
      
      if (isPlaying) {
        // Currently playing, so pause
        currentSound.pause();
        setIsPlaying(false);
        
        if (progressIntervalRef.current) {
          clearInterval(progressIntervalRef.current);
          progressIntervalRef.current = null;
        }
        
        logger.debug('Voice paused', {
          component: 'ChatDetail',
          action: 'handlePlayPause',
          messageId
        });
      } else {
        // Not playing, so play
        // If at the end, reset to beginning
        currentSound.getCurrentTime((seconds) => {
          const currentSeconds = seconds;
          const durationSeconds = currentSound.getDuration();
          
          if (currentSeconds >= durationSeconds - 0.1) {
            currentSound.setCurrentTime(0);
            setCurrentTime(0);
          }
          
          currentSound.play((success) => {
            if (success) {
              logger.debug('Voice playback finished', {
                component: 'ChatDetail',
                action: 'handlePlayPause',
                messageId
              });
              setIsPlaying(false);
              setCurrentTime(0);
              
              if (progressIntervalRef.current) {
                clearInterval(progressIntervalRef.current);
                progressIntervalRef.current = null;
              }
              
              setTimeout(() => {
                if (soundRef.current === currentSound) {
                  currentSound.release();
                  soundRef.current = null;
                }
              }, 100);
            } else {
              setIsPlaying(false);
            }
          });
          
          setIsPlaying(true);
          
          // Start progress tracking
          if (progressIntervalRef.current) {
            clearInterval(progressIntervalRef.current);
          }
          
          progressIntervalRef.current = setInterval(() => {
            if (currentSound && currentSound.isLoaded()) {
              currentSound.getCurrentTime((seconds) => {
                setCurrentTime(Math.floor(seconds * 1000));
              });
            }
          }, 100);
        });
        
        logger.debug('Voice resumed', {
          component: 'ChatDetail',
          action: 'handlePlayPause',
          messageId
        });
      }
      
      setIsLoading(false);
    } catch (error) {
      logger.error('Error in handlePlayPause', {
        component: 'ChatDetail',
        action: 'handlePlayPause',
        messageId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      setIsLoading(false);
      setIsPlaying(false);
      
      // If error, try to cleanup and allow retry
      if (soundRef.current) {
        soundRef.current.stop();
        soundRef.current.release();
        soundRef.current = null;
      }
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
    }
  };

  const formatTime = (milliseconds: number | null) => {
    if (milliseconds === null || milliseconds === 0) {
      return '0:00';
    }
    const totalSeconds = Math.floor(milliseconds / 1000);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };
  
  // Calculate waveform progress (0 to 1) based on playback position
  const getWaveformProgress = () => {
    if (!duration || duration === 0) return 0;
    return Math.min(currentTime / duration, 1);
  };
  
  return (
    <View key={index} style={styles.voiceMessageContainer}>
      <View style={styles.voiceContainer}>
        <View style={styles.voiceButtonContainer}>  
          <TouchableOpacity 
            style={[styles.playButton, isLoading && { opacity: 0.6 }]}
            onPress={handlePlayPause}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator 
                size="small" 
                color={isMe ? COLORS.textWhite : '#1A1A1A'} 
              />
            ) : (
              <Icon 
                name={isPlaying ? "pause" : "play"} 
                size={16} 
                color={isMe ? COLORS.textWhite : '#1A1A1A'} 
              />
            )}
          </TouchableOpacity>
          
          <Text style={[styles.voiceDuration, { color: isMe ? COLORS.textWhite : '#1A1A1A' }]}>
            {isPlaying ? formatTime(currentTime) : formatTime(duration)}
          </Text>
        </View>
        
        <View style={styles.waveform}>
          {waveformHeights.map((barHeight, i) => {
            // Calculate progress more accurately
            const progressRatio = getWaveformProgress();
            const totalBars = waveformHeights.length;
            
            // Each bar represents 1/totalBars of the progress
            // Bar i fills when progress reaches i/totalBars
            const barStartProgress = i / totalBars;
            const barEndProgress = (i + 1) / totalBars;
            
            // Determine fill state
            let opacity = 0.35; // Unfilled default
            
            if (progressRatio >= barEndProgress) {
              // Fully filled
              opacity = 1.0;
            } else if (progressRatio > barStartProgress) {
              // Partially filled (currently playing this segment)
              // Calculate partial fill based on position within this bar's range
              const barProgressRatio = (progressRatio - barStartProgress) / (barEndProgress - barStartProgress);
              opacity = 0.35 + (barProgressRatio * 0.65); // 0.35 to 1.0
            }
            
            return (
              <View 
                key={i} 
                style={[
                  styles.waveBar,
                  { 
                    height: barHeight, // Random unique height per message
                    backgroundColor: isMe ? COLORS.textWhite : '#1A1A1A',
                    // Smooth progressive opacity - synced with actual playback
                    opacity
                  }
                ]} 
              />
            );
          })}
        </View>
      </View>
    </View>
  );
};

VoiceMessageItem.displayName = 'VoiceMessageItem';

const MessageItem: React.FC<{ 
  message: Message; 
  onLongPress: (message: Message) => void;
  onImagePress: (image: { name: string; path: string; url: string }) => void;
  onDocumentDownload: (document: { name: string; path: string; url: string }) => void;
}> = ({ message, onLongPress, onImagePress, onDocumentDownload }) => {
  // Handle system messages
  if (message.type === 'system') {
    return <SystemMessageItem message={message} />;
  }

  if (message.type === 'voice') {
    // Only show voice message if there's a valid voice URL
    const hasValidVoice = message.voice && (
      Array.isArray(message.voice) 
        ? message.voice.some((v: any) => v.url) 
        : (message.voice as any).url
    );
    
    if (!hasValidVoice) {
      return null; // Don't render anything if no valid voice URL
    }
    
    return (
      <TouchableOpacity 
        style={[styles.messageContainer, message.isMe ? styles.myMessageContainer : styles.otherMessageContainer]}
        onLongPress={() => onLongPress(message)}
        activeOpacity={0.8}
      >
        <View style={[styles.messageBubble, message.isMe ? styles.myVoiceMessage : styles.otherVoiceMessage]}>
          <VoiceMessageItem 
            voice={Array.isArray(message.voice) ? message.voice[0] : message.voice}
            index={0}
            isMe={message.isMe}
            messageId={message.id}
          />
          <View style={styles.messageFooterOutside}>
            <Text style={[styles.messageTimeOutside, message.isMe ? styles.myMessageTimeOutside : styles.otherMessageTimeOutside]}>
              {message.updatedAt}
            </Text>
            {/* Show double tick only for user's own messages */}
            {message.isMe && (
              <View style={styles.messageStatusOutside}>
                <Icon 
                  name="checkmark-done" 
                  size={14} 
                  color={message.isRead ? '#7C9AFF' : COLORS.textWhite}
                />
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  if (message.type === 'media' && (message.images?.length || message.documents?.length || message.voice)) {
    return (
      <TouchableOpacity 
        style={[styles.messageContainer, message.isMe ? styles.myMessageContainer : styles.otherMessageContainer]}
        onLongPress={() => onLongPress(message)}
        activeOpacity={0.8}
      >
        <View style={[styles.mediaMessageBubble, message.isMe ? styles.myMessage : styles.otherMessage]}>
          {/* Render media first */}
          {message.images?.map((image, index) => (
            <ImageMessageItem 
              key={index}
              image={image} 
              index={index} 
              isMe={message.isMe} 
              onImagePress={onImagePress}
            />
          ))}
          
          {/* Handle voice messages - could be single object or array */}
          {message.voice && (
            Array.isArray(message.voice) ? 
              message.voice.filter((voice: any) => voice.url).map((voice, index) => (
                <VoiceMessageItem 
                  key={index}
                  voice={voice} 
                  index={index} 
                  isMe={message.isMe}
                  messageId={`${message.id}-voice-${index}`}
                />
              )) :
              (message.voice as any).url && (
              <VoiceMessageItem 
                key="voice-0"
                voice={message.voice} 
                index={0} 
                isMe={message.isMe}
                messageId={`${message.id}-voice-0`}
              />
              )
          )}
          
          {message.documents?.map((doc, index) => {
            
            return (
              <TouchableOpacity 
                key={index}
                style={styles.documentMessageContainer}
                onPress={() => onDocumentDownload(doc)}
                activeOpacity={0.8}
              >
                <View style={styles.documentIconContainer}>
                  <Icon name="document" size={32} color={message.isMe ? COLORS.textWhite : '#1A1A1A'} />
                </View>
                <View style={styles.documentInfo}>
                  <Text 
                    style={[
                      styles.documentName, 
                      { color: message.isMe ? COLORS.textWhite : '#1A1A1A' }
                    ]}
                    numberOfLines={3}
                  >
                    {doc.name || 'Unnamed Document'}
                  </Text>
                  <Text 
                    style={[
                      styles.documentDetails, 
                      { color: message.isMe ? COLORS.textWhite : '#1A1A1A' }
                    ]}
                  >
                    {getFileExtension(doc.name)} • {formatFileSize(doc.name.length * 1000)}
                  </Text>
                </View>
                <TouchableOpacity 
                  style={styles.documentDownloadButton}
                  onPress={() => onDocumentDownload(doc)}
                >
                  <Icon name="open-outline" size={20} color={message.isMe ? COLORS.textWhite : '#1A1A1A'} />
                </TouchableOpacity>
              </TouchableOpacity>
            );
          })}
          
          {/* Render caption text below media */}
          {message.text && (
            <Text style={[styles.messageText, styles.mediaCaptionText, message.isMe ? styles.myMessageText : styles.otherMessageText]}>
              {message.text}
            </Text>
          )}
          
          {/* Footer with time and status - always show for media messages */}
          <View style={styles.messageFooterInside}>
            <Text style={[styles.messageTimeInside, message.isMe ? styles.myMessageTimeInside : styles.otherMessageTimeInside]}>
              {message.updatedAt}
            </Text>
            {/* Show double tick only for user's own messages */}
              {message.isMe && (
                <View style={styles.messageStatusInside}>
                  <Icon 
                    name="checkmark-done" 
                    size={14} 
                    color={message.isRead ? '#7C9AFF' : COLORS.textWhite}
                  />
                </View>
              )}
            {/* Show edited indicator if message was updated */}
            {/* {message.originalTimestamp !== message.updatedAt && (
              <Text style={[styles.editedIndicator, message.isMe ? styles.myEditedIndicator : styles.otherEditedIndicator]}>
                edited
              </Text>
            )} */}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity 
      style={[styles.messageContainer, message.isMe ? styles.myMessageContainer : styles.otherMessageContainer]}
      onLongPress={() => onLongPress(message)}
      activeOpacity={0.8}
    >
      <View style={[styles.messageBubble, message.isMe ? styles.myMessage : styles.otherMessage]}>
        <Text style={[styles.messageText, message.isMe ? styles.myMessageText : styles.otherMessageText]}>
          {message.text}
        </Text>
        <View style={styles.messageFooterInside}>
          <Text style={[styles.messageTimeInside, message.isMe ? styles.myMessageTimeInside : styles.otherMessageTimeInside]}>
            {message.updatedAt}
          </Text>
          {/* Show double tick only for user's own messages */}
            {message.isMe && (
              <View style={styles.messageStatusInside}>
                <Icon 
                  name="checkmark-done" 
                  size={14} 
                  color={message.isRead ? '#7C9AFF' : COLORS.textWhite}
                />
              </View>
            )}
          {/* Show edited indicator if message was updated */}
          {/* {message.originalTimestamp !== message.updatedAt && (
            <Text style={[styles.editedIndicator, message.isMe ? styles.myEditedIndicator : styles.otherEditedIndicator]}>
              edited
            </Text>
          )} */}
        </View>
      </View>
    </TouchableOpacity>
  );
};

// Helper function to format date as Today, Yesterday, or full date
const formatDateLabel = (dateString: string): string => {
  const messageDate = new Date(dateString);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  // Reset time to compare dates only
  const messageDateOnly = new Date(messageDate.getFullYear(), messageDate.getMonth(), messageDate.getDate());
  const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const yesterdayOnly = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate());

  if (messageDateOnly.getTime() === todayOnly.getTime()) {
    return 'Today';
  } else if (messageDateOnly.getTime() === yesterdayOnly.getTime()) {
    return 'Yesterday';
  } else {
    // Format as "14th June 2025"
    const day = messageDate.getDate();
    const month = messageDate.toLocaleString('en-US', { month: 'long' });
    const year = messageDate.getFullYear();
    
    // Get day suffix (st, nd, rd, th)
    const getDaySuffix = (day: number) => {
      if (day >= 11 && day <= 13) return 'th';
      switch (day % 10) {
        case 1: return 'st';
        case 2: return 'nd';
        case 3: return 'rd';
        default: return 'th';
      }
    };
    
    return `${day}${getDaySuffix(day)} ${month} ${year}`;
  }
};

// Helper function to get date string for comparison (YYYY-MM-DD format)
const getDateString = (dateString: string): string => {
  const date = new Date(dateString);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const DateSeparator: React.FC<{ date: string }> = ({ date }) => (
  <View style={styles.dateSeparator}>
    <Text style={styles.dateText}>{date}</Text>
  </View>
);

// FullScreenImageViewer Component
const FullScreenImageViewer: React.FC<{
  visible: boolean;
  image: { name: string; path: string; url: string } | null;
  onClose: () => void;
  onDownload: (url: string, fileName: string) => void;
  isDownloading: boolean;
}> = ({ visible, image, onClose, onDownload, isDownloading }) => {
  if (!visible || !image) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.fullScreenOverlay}>
        <View style={styles.fullScreenHeader}>
          <TouchableOpacity onPress={onClose} style={styles.fullScreenCloseButton}>
            <Icon name="close" size={24} color={COLORS.textWhite} />
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={() => onDownload(image.url, image.name)}
            disabled={isDownloading}
            style={styles.fullScreenDownloadButton}
          >
            {isDownloading ? (
              <ActivityIndicator size="small" color={COLORS.textWhite} />
            ) : (
              <Icon name="download" size={24} color={COLORS.textWhite} />
            )}
          </TouchableOpacity>
        </View>
        
        <View style={styles.fullScreenImageContainer}>
          <Image 
            source={{ uri: image.url }} 
            style={styles.fullScreenImage}
            resizeMode="contain"
          />
        </View>
        
        <View style={styles.fullScreenFooter}>
          <Text style={styles.fullScreenImageName}>{image.name}</Text>
        </View>
      </View>
    </Modal>
  );
};

export default function ChatDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { id } = (route.params as any) || {};
  const dispatch = useDispatch();
  const apolloClient = useApolloClient();
  const profileService = getProfileService();
  const [message, setMessage] = useState('');
  const flatListRef = React.useRef<FlatList>(null);
  
  // Audio recording hook
  const { 
    isRecording, 
    duration: recordingDuration,
    startRecording, 
    stopRecording, 
    cancelRecording 
  } = useAudioRecording();
  
  // Message action modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  
  // Edit mode state
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  
  // Track recently sent messages to prevent immediate editing
  const [recentlySentMessages, setRecentlySentMessages] = useState<Set<string>>(new Set());

  // Media picker modal state
  const [mediaPickerVisible, setMediaPickerVisible] = useState(false);
  const [selectedImages, setSelectedImages] = useState<{ name: string; path: string; file: File }[]>([]);
  const [selectedDocuments, setSelectedDocuments] = useState<{ name: string; path: string; file: File }[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<{ name: string; path: string; file: File; duration: number } | null>(null);

  // Upload state
  const [isUploading, setIsUploading] = useState(false);

  // Add inputFocused state at the top of ChatDetailScreen
  const [inputFocused, setInputFocused] = useState(false);

  // Pagination state
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [canScroll, setCanScroll] = useState(false); // Track if content is scrollable
  const [scrollPosition, setScrollPosition] = useState(0); // Track scroll position for smooth loading
  const [previousScrollY, setPreviousScrollY] = useState(0); // Track previous scroll position to detect direction
  const lastScrollYRef = React.useRef(0); // Ref to track last scroll position for drag detection
  const dragStartYRef = React.useRef<number | null>(null); // Track where drag started
  const isDraggingRef = React.useRef(false); // Track if user is actively dragging
  const scrollAtTopRef = React.useRef(false); // Track if we're at the top
  const initialScrollDoneRef = React.useRef(false); // Track if initial scroll has been completed
  const [isInitialLoad, setIsInitialLoad] = useState(true); // Track if this is the first load
  const loadingMoreRef = React.useRef(false); // Ref to prevent multiple simultaneous loads
  const previousScrollPositionRef = React.useRef(0); // Ref to store scroll position before loading
  const previousMessageCountRef = React.useRef(0); // Ref to store message count before loading
  const previousContentHeightRef = React.useRef(0); // Ref to store content height before loading
  const isMarkingMessagesAsReadRef = React.useRef(false); // Ref to prevent multiple simultaneous mark-as-read calls
  const justFinishedLoadingMoreRef = React.useRef(false); // Ref to track if we just finished loading more
  const scrollPositionMaintainedRef = React.useRef(false); // Ref to track if scroll position was already maintained
  // Whether current chat session is already ended/past
  const [isSessionPast, setIsSessionPast] = useState(false);
  // Store session start time to check if session has started
  const [sessionStartTime, setSessionStartTime] = useState<Date | null>(null);
  
  // New message indicator state
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [showNewMessageIndicator, setShowNewMessageIndicator] = useState(false);
  const [lastMessageCount, setLastMessageCount] = useState(0);
  const isNearBottomRef = React.useRef(true); // Ref to track if user is near bottom (more reliable than state)

  // Full-screen image viewer state
  const [fullScreenImageVisible, setFullScreenImageVisible] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ name: string; path: string; url: string } | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  // Options modal state
  const [optionsMenuVisible, setOptionsMenuVisible] = useState(false);

  // Notice modal state
  const [noticeModalVisible, setNoticeModalVisible] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState('');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeType, setNoticeType] = useState<'success' | 'error' | 'info'>('info');

  // Block and Report modal state
  const [blockModalVisible, setBlockModalVisible] = useState(false);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [notice, setNotice] = useState<NoticeState>({ visible: false, message: '' });

  // Book Session Modal state
  const [bookSessionModalVisible, setBookSessionModalVisible] = useState(false);
  const [expertRates, setExpertRates] = useState({ videoRate: 300, chatRate: 300 });
  const [loadingExpertRates, setLoadingExpertRates] = useState(false);

  const { accessToken } = useSelector((state: RootState) => state.auth);
  const { selectedChat, chatMessages, loading, error } = useSelector((state: RootState) => state.chat);
  const { userId } = useSelector((state: RootState) => state.user);

  // Track if we've already fetched session data to prevent loops
  const hasFetchedSessionRef = useRef<number | null>(null);
  const skeletonLoggedRef = useRef(false);
  const selectedChatRef = useRef<ChatItem | null>(null);
  const lastSessionFetchRef = useRef<number>(0);
  const fetchingSessionRef = useRef<boolean>(false);
  const lastMessagesFetchSessionRef = useRef<number | null>(null);
  const messagesFetchInFlightRef = useRef<boolean>(false);

  useEffect(() => {
    selectedChatRef.current = selectedChat || null;
  }, [selectedChat]);

  // Helper to ensure we always fetch session + chat data (even if navigating to same chat again)
  const fetchSessionAndSetChat = useCallback(async (reason: string) => {
    const normalizeRoomCode = (roomCode?: string | null) => {
      if (!roomCode) return null;
      if (!roomCode.startsWith('chat:')) return roomCode;
      const parts = roomCode.replace('chat:', '').split('-');
      if (parts.length !== 2) return roomCode;
      const [a, b] = parts;
      const xi = parseInt(a);
      const yi = parseInt(b);
      const sorted = (!isNaN(xi) && !isNaN(yi))
        ? [xi, yi].sort((m, n) => m - n).map(String)
        : [a, b].sort((m, n) => m.localeCompare(n));
      return `chat:${sorted[0]}-${sorted[1]}`;
    };

    if (!id || !accessToken) {
      chatLogger.log('Skipping fetchSessionAndSetChat - missing params', {
        component: 'ChatDetail',
        action: 'fetchSessionAndSetChat',
        reason,
        hasId: !!id,
        hasAccessToken: !!accessToken
      });
      return;
    }
    
    const sessionIdStr = Array.isArray(id) ? id[0] : id;
    const sessionIdMatch = sessionIdStr.match(/(\d+)/);
    if (!sessionIdMatch) {
      chatLogger.log('No session id in route params', {
        component: 'ChatDetail',
        action: 'fetchSessionAndSetChat',
        reason,
        sessionIdStr
      });
      return;
    }
    
    const now = Date.now();
    if (fetchingSessionRef.current) {
      chatLogger.debug('fetchSessionAndSetChat skipped - fetch already in progress', {
        component: 'ChatDetail',
        action: 'fetchSessionAndSetChat',
        reason,
        sessionIdStr
      });
      return;
    }

    if (now - lastSessionFetchRef.current < 1200) {
      chatLogger.debug('fetchSessionAndSetChat skipped - debounced recent fetch', {
        component: 'ChatDetail',
        action: 'fetchSessionAndSetChat',
        reason,
        sessionIdStr,
        msSinceLastFetch: now - lastSessionFetchRef.current
      });
      return;
    }

    fetchingSessionRef.current = true;
    lastSessionFetchRef.current = now;

    const sessionIdNum = parseInt(sessionIdMatch[1]);
    if (isNaN(sessionIdNum)) {
      chatLogger.log('Session id is not a number', {
        component: 'ChatDetail',
        action: 'fetchSessionAndSetChat',
        reason,
        sessionIdStr
      });
      return;
    }
    
    const alreadyFetchedSameSession = hasFetchedSessionRef.current === sessionIdNum;
    const selectedChatMatches = selectedChatRef.current?.sessionId === sessionIdNum;

    chatLogger.log('Ensuring chat session data', {
      component: 'ChatDetail',
      action: 'fetchSessionAndSetChat',
      reason,
      sessionId: sessionIdNum,
      alreadyFetchedSameSession,
      selectedChatSessionId: selectedChatRef.current?.sessionId
    });

    // If we already fetched this session and selectedChat matches, avoid re-fetch and re-render loops
    if (alreadyFetchedSameSession && selectedChatMatches) {
      chatLogger.debug('fetchSessionAndSetChat early exit - session already fetched and selectedChat matches', {
        component: 'ChatDetail',
        action: 'fetchSessionAndSetChat',
        reason,
        sessionId: sessionIdNum
      });
      fetchingSessionRef.current = false;
      return;
    }
    
    try {
      const sessionsService = getSessionsService();
      const response = await sessionsService.getSession(sessionIdNum, accessToken);
      const session = response?.getSession;
      
      if (session) {
        // Determine the current user's ID
        const currentUserId = userId ? parseInt(userId.toString()) : null;
        
        // Guard: Check if session belongs to current user
        // Session should have currentUserId as either clientId or expertId
        if (currentUserId && session.clientId !== currentUserId && session.expertId !== currentUserId) {
          logger.warn('Session does not belong to current user, clearing state and redirecting', {
            component: 'ChatDetail',
            action: 'fetchSessionAndSetChat',
            reason,
            sessionId: sessionIdNum,
            currentUserId: currentUserId,
            sessionClientId: session.clientId,
            sessionExpertId: session.expertId
          });
          
          // Clear selectedChat and redirect to chat list
          dispatch(clearSelectedChat());
          navigation.replace('MainTabs', { screen: 'Chat' });
          return;
        }
        
        // Construct roomCode from expertId and clientId
        const roomCode = `chat:${session.expertId}-${session.clientId}`;
        const normalizedRoomCode = normalizeRoomCode(roomCode) || roomCode;
        const otherUserName = `${session.firstName} ${session.lastName}`;
        const otherUserAvatar = session.avatar?.url || '';
        
        // Determine the other user's ID
        const otherUserId = currentUserId === session.clientId ? session.expertId : session.clientId;
        
        // Try to fetch online status from chat list if available
        let isOnline = false;
        const isVerified = session.wisetalkVerified || false;
        
        try {
          const chatService = getChatService();
          const chatListResponse = await chatService.getChatList(accessToken, true, 1, 100);
          const chatList = chatListResponse?.getChatList?.messages || [];
          const matchingChat = chatList.find((chat: any) => 
            parseInt(chat.sessionId) === sessionIdNum || 
            chat.roomCode === roomCode
          );
          
          if (matchingChat) {
            isOnline = matchingChat.isOnline || false;
            
            logger.log('Found matching chat in chat list, using online status', {
              component: 'ChatDetail',
              action: 'fetchSessionAndSetChat',
              reason,
              sessionId: sessionIdNum,
              isOnline: isOnline
            });
          }
        } catch (error) {
          logger.debug('Error fetching chat list for online status, using session data', {
            component: 'ChatDetail',
            action: 'fetchSessionAndSetChat',
            reason,
            sessionId: sessionIdNum,
            error: error instanceof Error ? error.message : String(error)
          });
          // Continue with session data if chat list fetch fails
        }
        
        if (
          selectedChatRef.current &&
          selectedChatRef.current.sessionId === sessionIdNum &&
          normalizeRoomCode(selectedChatRef.current.roomCode) === normalizedRoomCode
        ) {
          chatLogger.debug('selectedChat already up to date, skipping dispatch', {
            component: 'ChatDetail',
            action: 'fetchSessionAndSetChat',
            reason,
            sessionId: sessionIdNum,
            roomCode: normalizedRoomCode
          });
          hasFetchedSessionRef.current = sessionIdNum;
          return;
        }

        const chatItem: ChatItem = {
          id: `chat-${sessionIdNum}`,
          name: otherUserName,
          avatar: otherUserAvatar,
          roomCode: normalizedRoomCode,
          sessionId: sessionIdNum,
          lastMessage: '',
          timestamp: new Date().toISOString(),
          isVerified: isVerified,
          isOnline: isOnline,
          clientId: session.clientId,
          expertId: session.expertId,
          otherUserId: otherUserId,
        };
        
        logger.log('Setting selectedChat from session details', {
          component: 'ChatDetail',
          action: 'fetchSessionAndSetChat',
          reason,
          sessionId: sessionIdNum,
          chatItem: {
            id: chatItem.id,
            name: chatItem.name,
            sessionId: chatItem.sessionId,
            roomCode: chatItem.roomCode
          }
        });
        
        // Mark this session as fetched to prevent unnecessary duplicate calls in the same focus
        hasFetchedSessionRef.current = sessionIdNum;
        dispatch(setSelectedChat(chatItem));
      }
    } catch (error) {
      logger.error('Error fetching session details', {
        component: 'ChatDetail',
        action: 'fetchSessionAndSetChat',
        reason,
        sessionId: sessionIdNum,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    } finally {
      fetchingSessionRef.current = false;
    }
  }, [id, accessToken, userId, dispatch, navigation]);

  // Fetch session details and set up selectedChat if not available but we have sessionId from URL
  useEffect(() => {
    fetchSessionAndSetChat('useEffect');
  }, [fetchSessionAndSetChat]); // Allow refetch on navigation/focus

  // Clear selected chat and reset edit state when screen loses focus (user navigates back)
  useFocusEffect(
    useCallback(() => {
      chatLogger.log('Chat detail focused - ensuring session data', {
        component: 'ChatDetail',
        action: 'useFocusEffect',
        idParam: id,
        selectedChatSessionId: selectedChat?.sessionId
      });
      fetchSessionAndSetChat('focus');
      
      return () => {
        // This runs when the screen loses focus (user navigates back)
        chatLogger.log('Chat detail lost focus - clearing state', {
          component: 'ChatDetail',
          action: 'useFocusEffectCleanup',
          idParam: id,
          selectedChatSessionId: selectedChat?.sessionId
        });
        
        // Reset edit state
        setIsEditMode(false);
        setEditingMessageId(null);
        setMessage('');
        setModalVisible(false);
        setSelectedMessage(null);
        
        // Reset modal states
        setMediaPickerVisible(false);
        setSelectedImages([]);
        setSelectedDocuments([]);
        setSelectedVoice(null);
        setIsUploading(false);
      };
    }, [dispatch, fetchSessionAndSetChat, id, selectedChat?.sessionId])
  );

  useEffect(() => {
    if (selectedChat && accessToken) {
      const sessionId = selectedChat.sessionId;
      if (!isNaN(sessionId)) {
        // Throttle duplicate fetches for the same session to avoid double render on first load
        if (messagesFetchInFlightRef.current && lastMessagesFetchSessionRef.current === sessionId) {
          chatLogger.debug('Skipping fetchChatMessages - already in flight for session', {
            component: 'ChatDetail',
            action: 'fetchMessagesGuard',
            sessionId
          });
          return;
        }
        const now = Date.now();
        if (lastMessagesFetchSessionRef.current === sessionId && now - (lastSessionFetchRef.current || 0) < 800) {
          chatLogger.debug('Skipping fetchChatMessages - recently fetched for session', {
            component: 'ChatDetail',
            action: 'fetchMessagesGuard',
            sessionId,
            msSinceLastSessionFetch: now - (lastSessionFetchRef.current || 0)
          });
          return;
        }
        messagesFetchInFlightRef.current = true;
        lastMessagesFetchSessionRef.current = sessionId;
        
        chatLogger.log('Fetching messages for session', {
          component: 'ChatDetail',
          action: 'useEffect',
          sessionId: sessionId,
          hasAccessToken: !!accessToken,
          roomCode: selectedChat.roomCode
        });
        dispatch(fetchChatMessages({ sessionId, accessToken }) as any)
          .finally(() => {
            messagesFetchInFlightRef.current = false;
          });
        // Reset initial load flag when fetching messages for a new chat
        setIsInitialLoad(true);
        justFinishedLoadingMoreRef.current = false; // Reset this flag
        scrollPositionMaintainedRef.current = false; // Reset this flag
        previousContentHeightRef.current = 0; // Reset content height
        previousScrollPositionRef.current = 0; // Reset scroll position
        lastScrollYRef.current = 0; // Reset drag detection
        dragStartYRef.current = null; // Reset drag start
        isDraggingRef.current = false; // Reset drag flag
        scrollAtTopRef.current = false; // Reset top flag
        initialScrollDoneRef.current = false; // Reset initial scroll flag for new chat
        isNearBottomRef.current = true; // Reset to true for new chat (will scroll to bottom initially)
        chatLogger.log('Starting initial load for new chat', {
          component: 'ChatDetail',
          action: 'useEffect',
          sessionId: sessionId
        });
        
        // Ensure socket is connected and we're joined to the chat session socket
        // This is especially important when coming from external sources like call screen or killed state
        // Add retry logic for killed state scenarios where socket connection takes time
        const joinChatSession = async (retryCount = 0) => {
          const maxRetries = 5;
          const retryDelay = 1000; // 1 second between retries
          
          try {
            // Check if socket is connected, if not, connect it
            if (!chatSocketService.isConnected()) {
              logger.log('Socket not connected, establishing connection', {
                component: 'ChatDetail',
                action: 'joinChatSession',
                sessionId: sessionId,
                retryCount
              });
              
              try {
                await chatSocketService.connectToChatSocket(accessToken);
                logger.log('Socket connected successfully', {
                  component: 'ChatDetail',
                  action: 'joinChatSession',
                  sessionId: sessionId,
                  socketId: chatSocketService.getSocketId()
                });
              } catch (connectError) {
                logger.warn('Socket connection failed, will retry', {
                  component: 'ChatDetail',
                  action: 'joinChatSession',
                  sessionId: sessionId,
                  retryCount,
                  error: connectError instanceof Error ? connectError.message : String(connectError)
                });
                
                // Retry connection if we haven't exceeded max retries
                if (retryCount < maxRetries) {
                  setTimeout(() => {
                    joinChatSession(retryCount + 1);
                  }, retryDelay);
                  return;
                } else {
                  throw connectError;
                }
              }
            } else {
              logger.debug('Socket already connected, reusing existing connection', {
                component: 'ChatDetail',
                action: 'joinChatSession',
                sessionId: sessionId,
                socketId: chatSocketService.getSocketId()
              });
            }

            // Wait a bit to ensure socket is fully ready (especially important for killed state)
            await new Promise(resolve => setTimeout(resolve, 200));

            // Verify socket is still connected before joining
            if (!chatSocketService.isConnected()) {
              logger.warn('Socket disconnected after connection, retrying', {
                component: 'ChatDetail',
                action: 'joinChatSession',
                sessionId: sessionId,
                retryCount
              });
              
              if (retryCount < maxRetries) {
                setTimeout(() => {
                  joinChatSession(retryCount + 1);
                }, retryDelay);
                return;
              } else {
                throw new Error('Socket connection unstable');
              }
            }

            logger.debug('Ensuring chat session is joined', {
              component: 'ChatDetail',
              action: 'joinChatSession',
              sessionId: sessionId
            });
            
            try {
              await chatSocketService.joinChatSession(sessionId);
              logger.log('Successfully joined chat session', {
                component: 'ChatDetail',
                action: 'joinChatSession',
                sessionId: sessionId
              });
            } catch (joinError) {
              logger.warn('Failed to join chat session, will retry', {
                component: 'ChatDetail',
                action: 'joinChatSession',
                sessionId: sessionId,
                retryCount,
                error: joinError instanceof Error ? joinError.message : String(joinError)
              });
              
              // Retry join if we haven't exceeded max retries
              if (retryCount < maxRetries) {
                setTimeout(() => {
                  joinChatSession(retryCount + 1);
                }, retryDelay);
                return;
              } else {
                throw joinError;
              }
            }
            
            // Trigger a re-render to ensure socket listeners are attached after join completes
            // This is important when navigating from call screen where socket join might already be done
            // Use a small timeout to ensure join is fully processed
            setTimeout(() => {
              chatLogger.debug('Socket join completed, ensuring listeners are active', {
                component: 'ChatDetail',
                action: 'joinChatSession',
                sessionId: sessionId
              });
            }, 100);
          } catch (error) {
            logger.error('Failed to join chat session after retries', {
              component: 'ChatDetail',
              action: 'joinChatSession',
              sessionId: sessionId,
              retryCount,
              error: error instanceof Error ? error.message : 'Unknown error',
              errorStack: error instanceof Error ? error.stack : undefined
            });
          }
        };
        
        // Run join with retry logic to handle killed state scenarios
        joinChatSession();
      }
    }
  }, [selectedChat, accessToken, dispatch]);

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, []);

  const handleBackPress = () => {
    logger.log('Navigating back to chat index from chat detail', {
      component: 'ChatDetail',
      action: 'handleBackPress'
    });
    dispatch(clearSelectedChat());
    navigation.navigate('MainTabs', { screen: 'Chat' });
  };

  // Determine if session is past to gate chat input and socket join
  useEffect(() => {
    const checkStatus = async () => {
      try {
        if (!selectedChat || !accessToken) return;
        const res = await getSessionsService().getSession(selectedChat.sessionId, accessToken);
        const session = res?.getSession;
        const status = (session?.status || '').toLowerCase();
        setIsSessionPast(status !== 'upcoming');
        // Store session start time to check if session has started
        if (session?.scheduledStartsAt) {
          setSessionStartTime(new Date(session.scheduledStartsAt));
        } else {
          setSessionStartTime(null);
        }
      } catch (e) {
        // ignore
        logger.debug('Error checking session status', {
          component: 'ChatDetail',
          action: 'checkStatus',
          error: e instanceof Error ? e.message : 'Unknown error'
        });
      }
    };
    checkStatus();
  }, [selectedChat, accessToken]);


  // Function to load more messages (pagination) - optimized for infinite scroll
  const loadMoreMessages = async () => {
    if (!selectedChat || !accessToken || isLoadingMore || chatMessages.length === 0 || !hasMoreMessages || loadingMoreRef.current) {
      return;
    }

    // Only load if content is scrollable (enough messages)
    if (!canScroll) {
      return;
    }

    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    scrollPositionMaintainedRef.current = false; // Reset flag
    dragStartYRef.current = null; // Reset drag start position
    isDraggingRef.current = false; // Reset drag flag
    
    // Store current scroll position, message count, and content height before loading
    const previousMessageCount = chatMessages.length;
    previousMessageCountRef.current = previousMessageCount;
    // Scroll position is already stored in previousScrollPositionRef.current from onScroll handler
    
    // Store current content height if available
    if (flatListRef.current) {
      // We'll get the actual content height from onContentSizeChange
    }
    
    try {
      // Get the oldest message ID for pagination
      const oldestMessage = chatMessages[0]; // First message in the array (oldest)
      const lastMessageId = oldestMessage._id;
      
      if (!lastMessageId) {
        logger.warn('No message ID found for pagination', {
          component: 'ChatDetail',
          action: 'loadMoreMessages',
          sessionId: selectedChat.sessionId
        });
        setIsLoadingMore(false);
        return;
      }

      chatLogger.log('Loading more messages (pagination)', {
        component: 'ChatDetail',
        action: 'loadMoreMessages',
        sessionId: selectedChat.sessionId,
        lastMessageId: lastMessageId,
        currentMessageCount: previousMessageCount,
        scrollPosition: previousScrollPositionRef.current
      });
      
      const sessionId = selectedChat.sessionId;
      const result = await dispatch(fetchChatMessages({ 
        sessionId, 
        accessToken, 
        lastMessageId 
      }) as any);
      
      // Check if we got any new messages
      if (result.payload && result.payload.length === 0) {
        setHasMoreMessages(false);
        logger.debug('No more messages to load', {
          component: 'ChatDetail',
          action: 'loadMoreMessages',
          sessionId: selectedChat.sessionId
        });
      } else if (result.payload && result.payload.length > 0) {
        const newMessageCount = result.payload.length;
        chatLogger.log('Loaded more messages successfully', {
          component: 'ChatDetail',
          action: 'loadMoreMessages',
          sessionId: selectedChat.sessionId,
          newMessagesCount: newMessageCount,
          previousMessageCount: previousMessageCount,
          scrollPosition: previousScrollPositionRef.current
        });
        
        // Log all messages status after loading more (including newly loaded ones)
        // Use a delay to ensure messages are processed in Redux store first
        setTimeout(() => {
          if (selectedChat && userId) {
            logAllMessagesReadStatus('AFTER_LOAD_MORE');
            
            // Mark unread messages after loading more (including newly loaded ones)
            if (chatSocketService.isConnected()) {
              markAllUnreadMessages();
            }
          }
        }, 300);
        
        // Scroll position maintenance is handled in onContentSizeChange
        // This ensures smooth position maintenance after messages are added to the list
      }
    } catch (error) {
      logger.error('Error loading more messages', {
        component: 'ChatDetail',
        action: 'loadMoreMessages',
        sessionId: selectedChat.sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showNotice('Error', 'Failed to load more messages. Please try again.', 'error');
    } finally {
      // Add a small delay before resetting isLoadingMore to ensure scroll position is maintained
      setTimeout(() => {
        setIsLoadingMore(false);
        loadingMoreRef.current = false;
        justFinishedLoadingMoreRef.current = true; // Mark that we just finished loading
        chatLogger.log('Reset isLoadingMore flag', {
          component: 'ChatDetail',
          action: 'loadMoreMessages',
          messagesCount: chatMessages.length,
          scrollPositionMaintained: scrollPositionMaintainedRef.current
        });
        
        // Reset the flag after a longer delay to prevent any unwanted scrolls
        setTimeout(() => {
          justFinishedLoadingMoreRef.current = false;
          scrollPositionMaintainedRef.current = false; // Reset for next load
          
          // Reset scroll tracking refs to allow immediate drag detection after loading more
          const resetScrollY = 70; // Date separator offset position
          lastScrollYRef.current = resetScrollY; // Reset for drag down detection
          setPreviousScrollY(resetScrollY);
          dragStartYRef.current = null; // Reset drag start
          chatLogger.log('Reset scroll tracking refs after loading more', {
            component: 'ChatDetail',
            action: 'loadMoreMessages',
            lastScrollY: lastScrollYRef.current,
            previousScrollY: resetScrollY,
            note: 'Reset to allow drag down detection from top'
          });
        }, 800); // Reduced delay slightly to allow faster subsequent loads
      }, 300); // Increased delay to ensure scroll position is maintained first
    }
  };

  // Listen for incoming session messages in this specific chat
  useEffect(() => {
    if (!selectedChat) return;

    const sessionId = selectedChat.sessionId?.toString();
    
    chatLogger.log('Setting up session message listener for chat', {
      component: 'ChatDetail',
      action: 'useEffect-socketListeners',
      sessionId: sessionId,
      roomCode: selectedChat.roomCode,
      socketConnected: chatSocketService.isConnected(),
      socketId: chatSocketService.getSocketId() || 'N/A'
    });
    
    // Clean up any existing listeners first to avoid duplicates
    chatSocketService.offIncomingSessionMessage();
    chatSocketService.offSessionMessageUpdate();
    chatSocketService.offDeleteMessage();
    
    // Listen for incoming session messages (receive only)
    chatSocketService.onIncomingSessionMessage((message: any) => {
      // Enhanced logging with full image/document/voice object details
      chatLogger.log('=== NEW SOCKET MESSAGE (live in chat detail) ===', {
        component: 'ChatDetail',
        action: 'onIncomingSessionMessage-highlight',
        selectedSessionId: selectedChat?.sessionId,
        selectedRoomCode: selectedChat?.roomCode,
        messageId: message?._id,
        messageSessionId: message?.sessionId,
        messageRoomCode: message?.roomCode,
        sender: message?.sender,
        receiver: message?.receiver,
        type: message?.type || message?.messageType,
        hasImages: !!message?.images?.length,
        hasDocuments: !!message?.documents?.length,
        hasVoice: !!message?.voice,
        // Detailed media breakdown
        imagesArray: message?.images ? JSON.stringify(message.images, null, 2) : 'null',
        documentsArray: message?.documents ? JSON.stringify(message.documents, null, 2) : 'null',
        voiceObject: message?.voice ? JSON.stringify(message.voice, null, 2) : 'null',
        // Full message structure
        fullMessage: JSON.stringify(message, null, 2)
      });
      chatLogger.debug('Received incoming session message', {
        component: 'ChatDetail',
        action: 'onIncomingSessionMessage',
        messageId: message._id,
        messageSessionId: message.sessionId,
        messageRoomCode: message.roomCode,
        selectedSessionId: selectedChat?.sessionId,
        selectedRoomCode: selectedChat?.roomCode
      });
      
      // Only add messages from OTHER users to avoid duplicates
      // (current user's messages are already added locally for immediate display)
      const isFromCurrentUser = userId && message.sender && message.sender.toString() === userId.toString();
      
      // Helper function to normalize roomCode (handles both "chat:clientId-expertId" and "chat:expertId-clientId" formats)
      const normalizeRoomCode = (roomCode: string | undefined): string | null => {
        if (!roomCode || !roomCode.startsWith('chat:')) {
          return roomCode || null;
        }
        
        // Extract IDs from "chat:ID1-ID2" format
        const idsPart = roomCode.replace('chat:', '');
        const ids = idsPart.split('-');
        
        if (ids.length !== 2) {
          return roomCode; // Return as-is if format is unexpected
        }
        
        // Sort IDs to ensure consistent comparison regardless of order
        const sortedIds = ids.sort((a, b) => parseInt(a) - parseInt(b));
        return `chat:${sortedIds[0]}-${sortedIds[1]}`;
      };

      // Ensure message has roomCode matching selectedChat
      const messageRoomCode = message.roomCode || selectedChat.roomCode || `chat:${message.sessionId}`;
      const normalizedMessageRoomCode = normalizeRoomCode(messageRoomCode);
      const normalizedSelectedRoomCode = normalizeRoomCode(selectedChat.roomCode);
      const matchesRoomCode = normalizedMessageRoomCode === normalizedSelectedRoomCode;
      
      // Only process messages that match the current chat's roomCode or sessionId
      if (!matchesRoomCode && message.sessionId !== selectedChat?.sessionId) {
        chatLogger.debug('Skipping message - does not match current chat', {
          component: 'ChatDetail',
          action: 'onIncomingSessionMessage',
          messageSessionId: message.sessionId,
          selectedSessionId: selectedChat?.sessionId,
          messageRoomCode: messageRoomCode,
          normalizedMessageRoomCode: normalizedMessageRoomCode,
          selectedRoomCode: selectedChat?.roomCode,
          normalizedSelectedRoomCode: normalizedSelectedRoomCode
        });
        return;
      }
      
      if (!isFromCurrentUser) {
        // Ensure message has correct roomCode before adding to store
        const messageToAdd = {
          ...message,
          roomCode: messageRoomCode
        };
        
        // Add the message to Redux store only if it's from another user
        dispatch(addSessionMessage(messageToAdd));
        
        // Show new message indicator if user is scrolled up (not near bottom)
        // Use ref for more reliable check since state might be stale
        if (!isNearBottomRef.current) {
          chatLogger.log('New message received while scrolled up - showing indicator', {
            component: 'ChatDetail',
            action: 'onIncomingSessionMessage',
            messageId: message._id,
            isNearBottom: isNearBottomRef.current,
            isScrolledUp: isScrolledUp
          });
          setShowNewMessageIndicator(true);
        } else {
          chatLogger.debug('New message received but user is near bottom - auto-scrolling to bottom', {
            component: 'ChatDetail',
            action: 'onIncomingSessionMessage',
            messageId: message._id,
            isNearBottom: isNearBottomRef.current,
            showNewMessageIndicator: showNewMessageIndicator
          });
          // Auto-scroll to bottom when new message arrives from other user and user is already at bottom
          // Only scroll if the new message indicator is not showing (user is at bottom)
          if (!showNewMessageIndicator && flatListRef.current) {
            setTimeout(() => {
              if (flatListRef.current) {
                flatListRef.current.scrollToEnd({ animated: true });
                chatLogger.log('Auto-scrolled to bottom for new message from other user', {
                  component: 'ChatDetail',
                  action: 'onIncomingSessionMessage',
                  messageId: message._id
                });
              }
            }, 100);
          }
        }
      } else {
        // console.log('🚫 Skipping message from current user to avoid duplicate:', message._id);
      }
    });

    // Listen for session message updates (read status changes)
    chatSocketService.onSessionMessageUpdate((message: any) => {
      // console.log('📝 Received session message update:', message);
      
      // Update the message in Redux store
      if (message._id && message.message !== undefined) {
            dispatch(updateMessageContent({
              _id: message._id,
              message: message.message,
              updatedAt: message.updatedAt
            }));
      }
      
      if (message._id && message.read !== undefined) {
            dispatch(updateMessageReadStatus({
              _id: message._id,
              read: message.read,
              updatedAt: message.updatedAt
            }));
      }
    });

    // Listen for delete message events
    chatSocketService.onDeleteMessage((message: any) => {
      // console.log('🗑️ Received delete message event:', message);
      
      // Remove the message from Redux store
      if (message._id) {
        dispatch(deleteMessage({ _id: message._id }));
      }
    });

    // Log that listeners are now active
    chatLogger.log('Socket listeners successfully set up and active', {
      component: 'ChatDetail',
      action: 'useEffect-socketListeners',
      sessionId: sessionId,
      roomCode: selectedChat.roomCode,
      socketConnected: chatSocketService.isConnected(),
      socketId: chatSocketService.getSocketId() || 'N/A',
      listenersActive: true
    });

    return () => {
      if (selectedChat) {
        chatLogger.debug('Cleaning up session message listener for chat', {
          component: 'ChatDetail',
          action: 'useEffect-socketListeners-cleanup',
          sessionId: selectedChat.sessionId
        });
      }
      chatSocketService.offIncomingSessionMessage();
      chatSocketService.offSessionMessageUpdate();
      chatSocketService.offDeleteMessage();
    };
  }, [selectedChat, dispatch, userId]);

  // Re-register socket listeners when socket connects (important for killed app state)
  // When app is killed and opened via notification, listeners are set up before socket connects
  // This ensures listeners are active once socket is connected
  // Use a ref to track if we've already set up listeners for this connection
  const listenersRegisteredForConnectionRef = React.useRef<string | null>(null);
  
  useEffect(() => {
    if (!selectedChat) return;
    
    // Check socket connection status periodically
    const checkInterval = setInterval(() => {
      const isConnected = chatSocketService.isConnected();
      const socketId = chatSocketService.getSocketId();
      
      // If socket is connected and we haven't registered listeners for this connection yet
      if (isConnected && socketId && listenersRegisteredForConnectionRef.current !== socketId) {
        chatLogger.log('Socket connected - re-registering listeners', {
          component: 'ChatDetail',
          action: 'useEffect-socketConnection',
          sessionId: selectedChat.sessionId,
          roomCode: selectedChat.roomCode,
          socketId: socketId,
          previousSocketId: listenersRegisteredForConnectionRef.current
        });
        
        // Mark that we've registered listeners for this connection
        listenersRegisteredForConnectionRef.current = socketId;
        
        // Re-register listeners to ensure they're active
        // Clean up first to avoid duplicates
        chatSocketService.offIncomingSessionMessage();
        chatSocketService.offSessionMessageUpdate();
        chatSocketService.offDeleteMessage();
        
        // Re-register incoming session message listener (same logic as main listener setup)
        chatSocketService.onIncomingSessionMessage((message: any) => {
          // Enhanced logging with full image/document/voice object details
          chatLogger.log('=== NEW SOCKET MESSAGE (live in chat detail, re-registered) ===', {
            component: 'ChatDetail',
            action: 'onIncomingSessionMessage-highlight',
            selectedSessionId: selectedChat?.sessionId,
            selectedRoomCode: selectedChat?.roomCode,
            messageId: message?._id,
            messageSessionId: message?.sessionId,
            messageRoomCode: message?.roomCode,
            sender: message?.sender,
            receiver: message?.receiver,
            type: message?.type || message?.messageType,
            hasImages: !!message?.images?.length,
            hasDocuments: !!message?.documents?.length,
            hasVoice: !!message?.voice,
            // Detailed media breakdown
            imagesArray: message?.images ? JSON.stringify(message.images, null, 2) : 'null',
            documentsArray: message?.documents ? JSON.stringify(message.documents, null, 2) : 'null',
            voiceObject: message?.voice ? JSON.stringify(message.voice, null, 2) : 'null',
            // Full message structure
            fullMessage: JSON.stringify(message, null, 2)
          });
          chatLogger.debug('Received incoming session message (re-registered after connection)', {
            component: 'ChatDetail',
            action: 'onIncomingSessionMessage',
            messageId: message._id,
            messageSessionId: message.sessionId,
            messageRoomCode: message.roomCode,
            selectedSessionId: selectedChat?.sessionId,
            selectedRoomCode: selectedChat?.roomCode
          });
          
          // Only add messages from OTHER users to avoid duplicates
          const isFromCurrentUser = userId && message.sender && message.sender.toString() === userId.toString();
          
          // Helper function to normalize roomCode
          const normalizeRoomCode = (roomCode: string | undefined): string | null => {
            if (!roomCode || !roomCode.startsWith('chat:')) {
              return roomCode || null;
            }
            const idsPart = roomCode.replace('chat:', '');
            const ids = idsPart.split('-');
            if (ids.length !== 2) {
              return roomCode;
            }
            const sortedIds = ids.sort((a, b) => parseInt(a) - parseInt(b));
            return `chat:${sortedIds[0]}-${sortedIds[1]}`;
          };

          const messageRoomCode = message.roomCode || selectedChat.roomCode || `chat:${message.sessionId}`;
          const normalizedMessageRoomCode = normalizeRoomCode(messageRoomCode);
          const normalizedSelectedRoomCode = normalizeRoomCode(selectedChat.roomCode);
          const matchesRoomCode = normalizedMessageRoomCode === normalizedSelectedRoomCode;
          
          if (!matchesRoomCode && message.sessionId !== selectedChat?.sessionId) {
            return;
          }
          
          if (!isFromCurrentUser) {
            const messageToAdd = {
              ...message,
              roomCode: messageRoomCode
            };
            
            dispatch(addSessionMessage(messageToAdd));
            
            if (!isNearBottomRef.current) {
              setShowNewMessageIndicator(true);
            } else {
              // Auto-scroll to bottom when new message arrives from other user and user is already at bottom
              if (!showNewMessageIndicator && flatListRef.current) {
                setTimeout(() => {
                  if (flatListRef.current) {
                    flatListRef.current.scrollToEnd({ animated: true });
                    chatLogger.log('Auto-scrolled to bottom for new message from other user (re-registered)', {
                      component: 'ChatDetail',
                      action: 'onIncomingSessionMessage',
                      messageId: message._id
                    });
                  }
                }, 100);
              }
            }
          }
        });
        
        // Re-register session message update listener
        chatSocketService.onSessionMessageUpdate((message: any) => {
          if (message._id && message.message !== undefined) {
            dispatch(updateMessageContent({
              _id: message._id,
              message: message.message,
              updatedAt: message.updatedAt
            }));
          }
          if (message._id && message.read !== undefined) {
            dispatch(updateMessageReadStatus({
              _id: message._id,
              read: message.read,
              updatedAt: message.updatedAt
            }));
          }
        });
        
        // Re-register delete message listener
        chatSocketService.onDeleteMessage((message: any) => {
          if (message._id) {
            dispatch(deleteMessage({ _id: message._id }));
          }
        });
        
        chatLogger.log('Socket listeners re-registered after connection', {
          component: 'ChatDetail',
          action: 'useEffect-socketConnection',
          sessionId: selectedChat.sessionId,
          socketId: socketId
        });
      } else if (!isConnected) {
        // Socket disconnected, reset the ref so we re-register when it reconnects
        listenersRegisteredForConnectionRef.current = null;
      }
    }, 500); // Check every 500ms
    
    return () => {
      clearInterval(checkInterval);
    };
  }, [selectedChat, dispatch, userId]);

  // When server emits session-ended for this session, mark as past and leave chat
  useEffect(() => {
    if (!selectedChat) return;
    chatSocketService.onSessionEnded(({ sessionId }) => {
      if (sessionId === selectedChat.sessionId) {
        setIsSessionPast(true);
        showNotice('Session Ended', 'This chat session has ended. Please book a new session to continue.', 'info');
        navigation.navigate('MainTabs', { screen: 'Chat' });
      }
    });
    return () => {
      chatSocketService.offSessionEnded();
    };
  }, [selectedChat]);

  const markMessageAsRead = useCallback(async (messageId: string) => {
    try {
      logger.debug('Marking message as read', {
        component: 'ChatDetail',
        action: 'markMessageAsRead',
        messageId: messageId,
        sessionId: selectedChat?.sessionId
      });
      
      const response = await chatSocketService.sendReadMessage({ _id: messageId });
      
      logger.log('Message marked as read successfully', {
        component: 'ChatDetail',
        action: 'markMessageAsRead',
        messageId: messageId,
        sessionId: selectedChat?.sessionId,
        responseOk: response.ok
      });
    } catch (error) {
      logger.error('Failed to mark message as read', {
        component: 'ChatDetail',
        action: 'markMessageAsRead',
        messageId: messageId,
        sessionId: selectedChat?.sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  }, [selectedChat?.sessionId]);

  // Log all messages with their read/unread status
  const logAllMessagesReadStatus = useCallback((context: string) => {
    if (!selectedChat || chatMessages.length === 0) {
      return;
    }

    const messagesStatus = chatMessages.map((msg, index) => {
      const isMe = userId ? msg.sender?.toString() === userId.toString() : false;
      const isReceiver = userId ? msg.receiver?.toString() === userId.toString() : false;
      
      return {
        index,
        messageId: msg._id || 'NO_ID',
        text: msg.message?.substring(0, 50) || 'NO_TEXT',
        read: msg.read ? 'READ' : 'UNREAD',
        sender: msg.sender,
        receiver: msg.receiver,
        isMe,
        isReceiver,
        sessionId: msg.sessionId,
        roomCode: msg.roomCode,
        timestamp: msg.updatedAt
      };
    });

    const unreadCount = chatMessages.filter(msg => !msg.read && 
      msg.receiver?.toString() === userId?.toString() && 
      msg.sender?.toString() !== userId?.toString()).length;
    const readCount = chatMessages.filter(msg => msg.read || 
      msg.sender?.toString() === userId?.toString()).length;

    // chatLogger.log(`📋 ALL MESSAGES READ STATUS [${context}]`, {
    //   component: 'ChatDetail',
    //   action: 'logAllMessagesReadStatus',
    //   sessionId: selectedChat.sessionId,
    //   roomCode: selectedChat.roomCode,
    //   totalMessages: chatMessages.length,
    //   unreadCount,
    //   readCount,
    //   messages: messagesStatus,
    //   summary: {
    //     total: chatMessages.length,
    //     unread: unreadCount,
    //     read: readCount,
    //     myMessages: chatMessages.filter(msg => msg.sender?.toString() === userId?.toString()).length,
    //     receivedMessages: chatMessages.filter(msg => msg.receiver?.toString() === userId?.toString()).length
    //   }
    // });
  }, [selectedChat, chatMessages, userId]);

  // Reusable function to mark all unread messages as read
  // This works for both active and past chats - users should still be able to mark messages as read in past chats
  const markAllUnreadMessages = useCallback(async (retryCount = 0) => {
    if (!selectedChat) {
      return;
    }
    
    // Get userId from multiple sources - Redux, token, or retry
    let currentUserId = userId;
    if (!currentUserId && accessToken) {
      try {
        const decodedToken = jwtDecode(accessToken) as any;
        currentUserId = decodedToken.id || decodedToken.userId || null;
        if (currentUserId) {
          chatLogger.debug('Retrieved userId from token for marking messages as read', {
            component: 'ChatDetail',
            action: 'markAllUnreadMessages',
            userId: currentUserId
          });
        }
      } catch (e) {
        chatLogger.error('Failed to decode userId from token for marking as read', {
          component: 'ChatDetail',
          action: 'markAllUnreadMessages',
          error: e instanceof Error ? e.message : String(e)
        });
      }
    }
    
    // If still no userId, retry with delay
    if (!currentUserId) {
      if (retryCount < 3) {
        chatLogger.debug('userId not available yet, retrying mark as read', {
          component: 'ChatDetail',
          action: 'markAllUnreadMessages',
          sessionId: selectedChat.sessionId,
          retryCount: retryCount + 1
        });
        setTimeout(() => {
          markAllUnreadMessages(retryCount + 1);
        }, 500);
      } else {
        chatLogger.error('userId not available after retries, cannot mark messages as read', {
          component: 'ChatDetail',
          action: 'markAllUnreadMessages',
          sessionId: selectedChat.sessionId
        });
      }
      return;
    }

    // Wait for socket connection with retry mechanism (especially important for small message counts)
    // Note: This works for past chats too - socket connection and read status updates are allowed for past sessions
    const maxRetries = 5;
    const retryDelay = 300;
    
    if (!chatSocketService.isConnected()) {
      if (retryCount < maxRetries) {
        chatLogger.debug('Socket not connected, retrying mark as read', {
          component: 'ChatDetail',
          action: 'markAllUnreadMessages',
          sessionId: selectedChat.sessionId,
          retryCount: retryCount + 1,
          totalMessages: chatMessages.length
        });
        setTimeout(() => {
          markAllUnreadMessages(retryCount + 1);
        }, retryDelay);
        return;
      } else {
        chatLogger.log('Socket not connected after retries, skipping mark as read', {
          component: 'ChatDetail',
          action: 'markAllUnreadMessages',
          sessionId: selectedChat.sessionId,
          totalMessages: chatMessages.length
        });
        return;
      }
    }

    // Helper function to normalize roomCode (handles both "chat:clientId-expertId" and "chat:expertId-clientId" formats)
    const normalizeRoomCode = (roomCode: string | undefined): string | null => {
      if (!roomCode || !roomCode.startsWith('chat:')) {
        return roomCode || null;
      }
      
      // Extract IDs from "chat:ID1-ID2" format
      const idsPart = roomCode.replace('chat:', '');
      const ids = idsPart.split('-');
      
      if (ids.length !== 2) {
        return roomCode; // Return as-is if format is unexpected
      }
      
      // Sort IDs to ensure consistent comparison regardless of order
      const sortedIds = ids.sort((a, b) => parseInt(a) - parseInt(b));
      return `chat:${sortedIds[0]}-${sortedIds[1]}`;
    };

    const normalizedSelectedRoomCode = normalizeRoomCode(selectedChat.roomCode);
    
    // Filter all unread messages where current user is the receiver
    // Note: A chat can have messages from multiple sessions (different sessionIds)
    // but they all share the same roomCode, so we only filter by roomCode
    
    const unreadMessages = chatMessages.filter(msg => {
      const normalizedMessageRoomCode = normalizeRoomCode(msg.roomCode);
      const isUnread = !msg.read;
      const isReceiver = msg.receiver && msg.receiver.toString() === currentUserId.toString();
      const isNotSender = msg.sender && msg.sender.toString() !== currentUserId.toString();
      const roomMatches = normalizedMessageRoomCode === normalizedSelectedRoomCode;
      const hasId = !!msg._id;
      
      // Log each message for debugging
      // chatLogger.debug('Message filter check', {
      //   component: 'ChatDetail',
      //   action: 'markAllUnreadMessages',
      //   messageId: msg._id,
      //   isUnread,
      //   isReceiver,
      //   isNotSender,
      //   roomMatches,
      //   hasId,
      //   passes: isUnread && isReceiver && isNotSender && roomMatches && hasId
      // });
      
      return isUnread && isReceiver && isNotSender && roomMatches && hasId;
    });
    
    if (unreadMessages.length === 0) {
      chatLogger.debug('No unread messages to mark as read', {
        component: 'ChatDetail',
        action: 'markAllUnreadMessages',
        sessionId: selectedChat.sessionId,
        roomCode: selectedChat.roomCode,
        normalizedRoomCode: normalizedSelectedRoomCode,
        totalMessages: chatMessages.length,
        unreadMessagesInChat: chatMessages.filter(msg => {
          const normalizedMsgRoomCode = normalizeRoomCode(msg.roomCode);
          return !msg.read && normalizedMsgRoomCode === normalizedSelectedRoomCode;
        }).length,
        unreadMessagesForUser: chatMessages.filter(msg => {
          const normalizedMsgRoomCode = normalizeRoomCode(msg.roomCode);
          return !msg.read && 
            msg.receiver?.toString() === currentUserId?.toString() && 
            msg.sender?.toString() !== currentUserId?.toString() &&
            normalizedMsgRoomCode === normalizedSelectedRoomCode;
        }).length
      });
      // Log all messages status even when no unread messages
      logAllMessagesReadStatus('NO_UNREAD_TO_MARK');
      return;
    }
    
    chatLogger.log('Marking all unread messages as read', {
      component: 'ChatDetail',
      action: 'markAllUnreadMessages',
      unreadCount: unreadMessages.length,
      totalMessages: chatMessages.length,
      sessionId: selectedChat.sessionId,
      isSessionPast: isSessionPast, // Log session status to verify it works for past chats too
      note: 'This works for both active and past chats'
    });
    
    // Log all messages status before marking as read
    logAllMessagesReadStatus('BEFORE_MARKING_AS_READ');
    
    // Mark each unread message as read - send socket events for all
    try {
      await Promise.all(
        unreadMessages.map(async (msg) => {
          if (msg._id) {
            chatLogger.debug('Sending read-message request', {
              component: 'ChatDetail',
              action: 'markAllUnreadMessages',
              messageId: msg._id,
              sessionId: selectedChat.sessionId
            });
            await markMessageAsRead(msg._id);
          }
        })
      );
      
      chatLogger.log('All unread messages marked as read successfully', {
        component: 'ChatDetail',
        action: 'markAllUnreadMessages',
        count: unreadMessages.length,
        sessionId: selectedChat.sessionId
      });
      
      // Log all messages status after marking as read
      logAllMessagesReadStatus('AFTER_MARKING_AS_READ');
    } catch (error) {
      logger.error('Error marking unread messages as read', {
        component: 'ChatDetail',
        action: 'markAllUnreadMessages',
        sessionId: selectedChat.sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    }
  }, [selectedChat, userId, chatMessages, markMessageAsRead, logAllMessagesReadStatus]);

  // Handle message long press to show action modal
  const handleMessageLongPress = (message: Message) => {
    // Only allow actions on user's own messages and non-system messages
    if (message.isMe && message.type !== 'system') {
      setSelectedMessage(message);
      setModalVisible(true);
    }
  };

  // Handle edit message
  const handleEditMessage = (message: Message) => {
    // Check if the message was recently sent (prevent immediate editing)
    if (message._id && recentlySentMessages.has(message._id)) {
      logger.warn('Cannot edit recently sent message', {
        component: 'ChatDetail',
        action: 'handleEditMessage',
        messageId: message._id,
        sessionId: selectedChat?.sessionId
      });
      showNotice('Cannot Edit', 'Please wait a moment before editing this message.', 'info');
      return;
    }

    // Check if the message is from the current user
    if (!message.isMe) {
      logger.warn('Cannot edit message from another user', {
        component: 'ChatDetail',
        action: 'handleEditMessage',
        messageId: message._id,
        sessionId: selectedChat?.sessionId
      });
      showNotice('Cannot Edit', 'You can only edit your own messages.', 'info');
      return;
    }

    // Check if the message has text content to edit
    if (!message.text || message.text.trim().length === 0) {
      logger.warn('Cannot edit message without text content', {
        component: 'ChatDetail',
        action: 'handleEditMessage',
        messageId: message._id,
        sessionId: selectedChat?.sessionId
      });
      showNotice('Cannot Edit', 'You can only edit text messages.', 'info');
      return;
    }

    // Check if this is a media-only message (no text content)
    const hasMedia = (message.images && message.images.length > 0) || 
                    (message.documents && message.documents.length > 0) || 
                    message.voice;
    if (hasMedia && (!message.text || message.text.trim().length === 0)) {
      logger.warn('Cannot edit media-only messages', {
        component: 'ChatDetail',
        action: 'handleEditMessage',
        messageId: message._id,
        sessionId: selectedChat?.sessionId
      });
      showNotice('Cannot Edit', 'You can only edit text messages.', 'info');
      return;
    }

    logger.log('Starting edit mode for message', {
      component: 'ChatDetail',
      action: 'handleEditMessage',
      messageId: message._id,
      sessionId: selectedChat?.sessionId,
      textLength: message.text?.length || 0
    });
    
    setIsEditMode(true);
    setEditingMessageId(message._id || null);
    setMessage(message.text || '');
    
    // Close the action modal
    setModalVisible(false);
    setSelectedMessage(null);
  };

  // Handle delete message
  const handleDeleteMessage = async (messageId: string) => {
    try {
      logger.debug('Deleting message', {
        component: 'ChatDetail',
        action: 'handleDeleteMessage',
        messageId: messageId,
        sessionId: selectedChat?.sessionId
      });
      const response = await chatSocketService.sendDeleteMessage({ _id: messageId });
      
      // Check if delete was successful
      if (response.ok) {
        logger.log('Message deleted successfully', {
          component: 'ChatDetail',
          action: 'handleDeleteMessage',
          messageId: messageId,
          sessionId: selectedChat?.sessionId
        });
        // The message will be removed from the store via the socket listener
      } else {
        logger.error('Failed to delete message', {
          component: 'ChatDetail',
          action: 'handleDeleteMessage',
          messageId: messageId,
          sessionId: selectedChat?.sessionId,
          error: response.error
        });
        showNotice('Error', 'Failed to delete message', 'error');
      }
    } catch (error) {
      logger.error('Error deleting message', {
        component: 'ChatDetail',
        action: 'handleDeleteMessage',
        messageId: messageId,
        sessionId: selectedChat?.sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showNotice('Error', 'Failed to delete message', 'error');
    }
  };

  // Handle update message
  const handleUpdateMessage = async () => {
    if (!editingMessageId) {
      logger.warn('No message ID for editing', {
        component: 'ChatDetail',
        action: 'handleUpdateMessage',
        sessionId: selectedChat?.sessionId
      });
      return;
    }

    // Validate the message content
    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      showNotice('Invalid Message', 'Message cannot be empty.', 'error');
      return;
    }

    // Check if the message is too long (optional validation)
    if (trimmedMessage.length > 1000) {
      showNotice('Message Too Long', 'Message cannot exceed 1000 characters.', 'error');
      return;
    }

    try {
      logger.log('Updating message', {
        component: 'ChatDetail',
        action: 'handleUpdateMessage',
        messageId: editingMessageId,
        sessionId: selectedChat?.sessionId,
        messageLength: trimmedMessage.length
      });
      
      const response = await chatSocketService.sendUpdateMessage({
        _id: editingMessageId,
        message: trimmedMessage
      });
      
      // Check if update was successful
      if (response.ok && response.data) {
        logger.log('Message updated successfully', {
          component: 'ChatDetail',
          action: 'handleUpdateMessage',
          messageId: editingMessageId,
          sessionId: selectedChat?.sessionId,
          updatedMessageId: response.data._id
        });
        
        // Update the store with the new message content
        dispatch(updateMessageContent({
          _id: response.data._id,
          message: response.data.message,
          updatedAt: response.data.updatedAt
        }));
        
        // Exit edit mode
        setIsEditMode(false);
        setEditingMessageId(null);
        setMessage('');
        
        // Show success feedback
        showNotice('Message Updated', 'Your message has been updated successfully.', 'success');
      } else {
        logger.error('Server returned error', {
          component: 'ChatDetail',
          action: 'handleUpdateMessage',
          messageId: editingMessageId,
          sessionId: selectedChat?.sessionId,
          error: response.error
        });
        showNotice('Update Failed', response.error || 'Failed to update message. Please try again.', 'error');
      }
    } catch (error) {
      logger.error('Failed to update message', {
        component: 'ChatDetail',
        action: 'handleUpdateMessage',
        messageId: editingMessageId,
        sessionId: selectedChat?.sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showNotice('Update Failed', 'Network error. Please check your connection and try again.', 'error');
    }
  };

  // Cancel edit mode
  const cancelEditMode = () => {
    setIsEditMode(false);
    setEditingMessageId(null);
    setMessage('');
  };

  // Transform API messages to match the existing Message interface
  // Wait for userId to be available before transforming (important for killed state)
  // logger.debug('Transforming chat messages', {
  //   component: 'ChatDetail',
  //   action: 'transformMessages',
  //   messagesCount: chatMessages.length,
  //   messages: chatMessages,
  //   sessionId: selectedChat?.sessionId,
  //   roomCode: selectedChat?.roomCode,
  //   userId: userId,
  //   hasUserId: !!userId
  // });
  
  // If userId is not available yet, log warning and wait
  if (!userId && chatMessages.length > 0) {
    logger.warn('userId not available when transforming messages - messages may show incorrect alignment', {
      component: 'ChatDetail',
      action: 'transformMessages',
      messagesCount: chatMessages.length,
      sessionId: selectedChat?.sessionId
    });
  }
  
  // Debug: Log messages with images
  chatMessages.forEach((msg, index) => {
    if (msg.images?.length) {
      // console.log(`📸 Message ${index} has images:`, msg.images);
    }
    if (msg.documents?.length) {
      // console.log(`📄 Message ${index} has documents:`, msg.documents);
    }
    if (msg.voice) {
      // console.log(`🎤 Message ${index} has voice:`, msg.voice);
    }
  });
  
  // Helper function to normalize roomCode (handles both "chat:clientId-expertId" and "chat:expertId-clientId" formats)
  const normalizeRoomCode = (roomCode: string | undefined): string | null => {
    if (!roomCode || !roomCode.startsWith('chat:')) {
      return roomCode || null;
    }
    
    // Extract IDs from "chat:ID1-ID2" format
    const idsPart = roomCode.replace('chat:', '');
    const ids = idsPart.split('-');
    
    if (ids.length !== 2) {
      return roomCode; // Return as-is if format is unexpected
    }
    
    // Sort IDs to ensure consistent comparison regardless of order
    const sortedIds = ids.sort((a, b) => parseInt(a) - parseInt(b));
    return `chat:${sortedIds[0]}-${sortedIds[1]}`;
  };

  // Filter messages for current chat room only
  // Note: Messages may have different sessionIds but same roomCode for the same conversation
  const normalizedSelectedRoomCode = normalizeRoomCode(selectedChat?.roomCode);
  const currentSessionMessages = chatMessages.filter(msg => {
    const matchesSessionId = msg.sessionId === selectedChat?.sessionId;
    const normalizedMessageRoomCode = normalizeRoomCode(msg.roomCode);
    const matchesRoomCode = normalizedMessageRoomCode === normalizedSelectedRoomCode;
    
    // Check if message is read from current user's perspective
    // const isFromCurrentUser = userId && msg.sender && msg.sender.toString() === userId.toString();
    // const isCurrentUserReceiver = userId && msg.receiver && msg.receiver.toString() === userId.toString();
    // const isRead = msg.read || false;
    // const shouldBeMarkedAsRead = !isRead && isCurrentUserReceiver && !isFromCurrentUser && msg._id;
    
    // logger.debug('Message filter check', {
    //   component: 'ChatDetail',
    //   action: 'filterMessages',
    //   messageSessionId: msg.sessionId,
    //   selectedSessionId: selectedChat?.sessionId,
    //   messageRoomCode: msg.roomCode,
    //   normalizedMessageRoomCode: normalizedMessageRoomCode,
    //   selectedRoomCode: selectedChat?.roomCode,
    //   normalizedSelectedRoomCode: normalizedSelectedRoomCode,
    //   matchesSessionId,
    //   matchesRoomCode,
    //   messagePreview: msg.message ? msg.message.substring(0, 50) : 'No text message',
    //   isRead: isRead,
    //   isFromCurrentUser: isFromCurrentUser,
    //   isCurrentUserReceiver: isCurrentUserReceiver,
    //   shouldBeMarkedAsRead: shouldBeMarkedAsRead,
    //   messageId: msg._id
    // });
    
    // Note: Mark-as-read logic is handled in scroll handlers (onScroll, onContentSizeChange)
    // to avoid infinite loops. The filter should only filter, not perform side effects.
    
    // Use roomCode as the primary filter since it's consistent across the conversation
    // Fallback to sessionId if roomCode doesn't match (for backward compatibility)
    return matchesRoomCode || (matchesSessionId && !normalizedMessageRoomCode);
  });
  
  useEffect(() => {
    // Debug visibility of messages after filters
    chatLogger.debug('Message filter status', {
      component: 'ChatDetail',
      action: 'transformMessagesFilter',
      totalMessagesInStore: chatMessages.length,
      filteredMessages: currentSessionMessages.length,
      normalizedSelectedRoomCode,
      selectedChatRoomCode: selectedChat?.roomCode,
      sessionId: selectedChat?.sessionId
    });
  }, [chatMessages.length, currentSessionMessages.length, normalizedSelectedRoomCode, selectedChat?.roomCode, selectedChat?.sessionId]);

  const transformedMessages: Message[] = currentSessionMessages
    .map((msg, index) => {
      const formattedTime = new Date(msg.updatedAt).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });

      // Debug: Log the raw message structure
      // console.log(`🔍 Processing message ${index}:`, {
      //   _id: msg._id,
      //   message: msg.message,
      //   images: msg.images,
      //   documents: msg.documents,
      //   voice: msg.voice,
      //   sender: msg.sender,
      //   receiver: msg.receiver
      // });

      // Check if this is a system message (both sender and receiver are null or empty)
      // System messages are typically used for security notices, group creation, etc.
      const isSystemMessage = (!msg.sender || msg.sender === 0) && (!msg.receiver || msg.receiver === 0);
      
      if (isSystemMessage) {
        return {
          id: `${msg.sessionId}-${index}`,
          text: msg.message || 'System message',
          updatedAt: msg.updatedAt, // Use original timestamp for system messages to calculate relative date
          originalTimestamp: msg.updatedAt,
          sortIndex: index, // Add sort index to maintain order
          isMe: false, // System messages are not from the user
          type: 'system' as const,
          isDelivered: true,
          isRead: true,
          images: msg.images,
          documents: msg.documents,
          voice: msg.voice
        };
      }

      // Determine if message is from current user
      // Try to get userId from multiple sources if not available in Redux (for killed state scenarios)
      let currentUserId = userId;
      
      // Fallback: try to get userId from accessToken if not in Redux
      if (!currentUserId && accessToken) {
        try {
          const decodedToken = jwtDecode(accessToken) as any;
          currentUserId = decodedToken.id || decodedToken.userId || null;
          if (currentUserId) {
            // logger.debug('Retrieved userId from token for message transformation', {
            //   component: 'ChatDetail',
            //   action: 'transformMessages',
            //   userId: currentUserId
            // });
          }
        } catch (e) {
          logger.debug('Failed to decode userId from token', {
            component: 'ChatDetail',
            action: 'transformMessages',
            error: e instanceof Error ? e.message : String(e)
          });
        }
      }
      
      // Compare sender with current user's ID
      const isMe = currentUserId && msg.sender 
        ? msg.sender.toString() === currentUserId.toString() 
        : false;
      
      // Log if userId is still not available
      if (!currentUserId && msg.sender) {
        logger.warn('Cannot determine message sender - userId not available', {
          component: 'ChatDetail',
          action: 'transformMessages',
          messageSender: msg.sender,
          messagePreview: msg.message?.substring(0, 50)
        });
      }
      const hasMedia = msg.images?.length || msg.documents?.length || msg.voice;
      const messageType = hasMedia ? 'media' as const : 'text' as const;

      // Log if _id is missing from API response
      // if (!msg._id) {
      //   console.log('⚠️ Message missing _id from API:', { 
      //     sessionId: msg.sessionId, 
      //     index, 
      //     message: msg.message,
      //     read: msg.read,
      //     sender: msg.sender,
      //     isMe
      //   });
      // }

      // Debug: Log media detection
      // if (hasMedia) {
      //   console.log(`📸 Message ${index} detected as media type:`, {
      //     images: msg.images,
      //     documents: msg.documents,
      //     voice: msg.voice,
      //     messageType
      //   });
      // }

    return {
      id: `${msg.sessionId}-${index}`,
      text: msg.message || '',
        updatedAt: formattedTime,
        originalTimestamp: msg.updatedAt, // Keep original timestamp for sorting
        sortIndex: index, // Add sort index to maintain order
      isMe,
      type: messageType,
      isDelivered: true,
      isRead: msg.read,
      images: msg.images,
        documents: msg.documents,
        voice: msg.voice,
        _id: msg._id || null // Store the MongoDB _id for read functionality, null if missing
      };
    })
    .sort((a, b) => {
      // Sort by original position to maintain order - oldest first
      return a.sortIndex - b.sortIndex;
    });
  
  // logger.debug('Transformed and sorted messages', {
  //   component: 'ChatDetail',
  //   action: 'transformMessages',
  //   transformedCount: transformedMessages.length,
  //   sessionId: selectedChat?.sessionId
  // });

  // Track if we've already marked messages as read on this focus to prevent loops
  const hasMarkedAsReadRef = React.useRef<Set<number>>(new Set());
  
  // Mark all unread messages as read when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      if (!selectedChat) return;
      
      const sessionId = selectedChat.sessionId;
      
      // Check if we've already marked messages for this session recently
      if (hasMarkedAsReadRef.current.has(sessionId)) {
        chatLogger.log('⏭️ Skipping mark as read - already processed recently', {
          component: 'ChatDetail',
          action: 'useFocusEffect',
          sessionId: sessionId
        });
        return;
      }
      
      // Log status when screen comes into focus
      chatLogger.log('🔍 Chat screen focused - checking status', {
        component: 'ChatDetail',
        action: 'useFocusEffect',
        sessionId: sessionId,
        roomCode: selectedChat.roomCode,
        messagesCount: chatMessages.length,
        socketConnected: chatSocketService.isConnected(),
        socketId: chatSocketService.getSocketId() || 'N/A',
        loading: loading,
        alreadyMarked: hasMarkedAsReadRef.current.has(sessionId)
      });
      
      if (chatMessages.length > 0) {
        // Always check and mark unread messages when focused
        // This ensures messages are marked as read even after app kill + notification navigation
        
        hasMarkedAsReadRef.current.add(sessionId);
        markAllUnreadMessages();
        
        // Clear the flag after a delay to allow re-marking if needed
        setTimeout(() => {
          hasMarkedAsReadRef.current.delete(sessionId);
        }, 3000); // 3 seconds cooldown (reduced from 5)
      }
    }, [markAllUnreadMessages, selectedChat?.sessionId, chatMessages.length])
  );

  // Track last message count to prevent duplicate marking
  const lastMessageCountRef = React.useRef<number>(0);
  const lastMarkedSessionIdRef = React.useRef<number | null>(null);
  
  // Mark unread messages after messages are loaded (initial load or pagination)
  // This works for any number of messages (1, 2, 3, or more)
  useEffect(() => {
    if (!selectedChat || !userId) return;
    
    const sessionId = selectedChat.sessionId;
    const currentMessageCount = chatMessages.length;
    
    // Skip if we've already processed this exact state
    if (lastMessageCountRef.current === currentMessageCount && 
        lastMarkedSessionIdRef.current === sessionId &&
        currentMessageCount > 0) {
      return;
    }
    
    // Log socket and listener status when messages change
    chatLogger.log('📊 Chat Screen Status Check', {
      component: 'ChatDetail',
      action: 'useEffect-messagesLoaded',
      sessionId: sessionId,
      roomCode: selectedChat.roomCode,
      messagesCount: currentMessageCount,
      socketConnected: chatSocketService.isConnected(),
      socketId: chatSocketService.getSocketId() || 'N/A',
      hasMessages: currentMessageCount > 0,
      loading: loading
    });
    
    if (currentMessageCount > 0) {
      // Update refs to track this state
      lastMessageCountRef.current = currentMessageCount;
      lastMarkedSessionIdRef.current = sessionId;
      
      // Use a small delay to ensure messages are fully processed in Redux store
      // This is especially important when there are only a few messages
      const timeoutId = setTimeout(() => {
        chatLogger.log('✅ Messages successfully loaded and ready', {
          component: 'ChatDetail',
          action: 'useEffect-messagesLoaded',
          sessionId: sessionId,
          roomCode: selectedChat.roomCode,
          messagesCount: currentMessageCount,
          socketConnected: chatSocketService.isConnected(),
          socketId: chatSocketService.getSocketId() || 'N/A'
        });
        
        // Log all messages status after initial load or when new messages arrive
        logAllMessagesReadStatus('MESSAGES_LOADED');
        
        // Mark unread messages (will retry if socket not connected yet)
        // This ensures it works even with only 1-3 messages
        markAllUnreadMessages();
      }, 200);
      
      return () => clearTimeout(timeoutId);
    } else if (!loading) {
      // Reset refs when no messages
      lastMessageCountRef.current = 0;
      lastMarkedSessionIdRef.current = null;
      
      // If no messages and not loading, log a warning
      chatLogger.log('⚠️ No messages loaded yet', {
        component: 'ChatDetail',
        action: 'useEffect-messagesLoaded',
        sessionId: sessionId,
        roomCode: selectedChat.roomCode,
        loading: loading,
        socketConnected: chatSocketService.isConnected()
      });
    }
  }, [chatMessages.length, selectedChat?.sessionId, loading]); // Removed markAllUnreadMessages and logAllMessagesReadStatus from deps

  const handleSend = async () => {
    if (isSessionPast) {
      showNotice('Session Ended', 'You cannot send messages in a past chat. Please book a new session.', 'info');
      return;
    }
    
    // Check if session has started
    if (sessionStartTime && Date.now() < sessionStartTime.getTime()) {
      showNotice('Session Not Started', 'This chat session has not started yet. Please wait for the session to start.', 'info');
      return;
    }
    
    if (selectedChat) {
      const sessionId = selectedChat.sessionId;
      if (!isNaN(sessionId)) {
        setIsUploading(true);
        try {
          const uploadedImages: { name: string; path: string; url: string }[] = [];
          const uploadedDocuments: { name: string; path: string; url: string }[] = [];
          let uploadedVoice: { name: string; path: string; url: string; duration: number } | null = null;
          const failedUploads: string[] = [];

          // Keep track of local media for immediate display (only if uploads succeed)
          const localImages: { name: string; path: string; url: string }[] = [];
          const localDocuments: { name: string; path: string; url: string }[] = [];
          let localVoice: { name: string; path: string; url: string; duration: number } | null = null;

          if (selectedImages.length > 0) {
            for (const image of selectedImages) {
              const uploadResult = await uploadFileWithSignedUrl(image.file, apolloClient);
              if (uploadResult) {
                // Use CDN URL from backend response (no manual URL construction)
                uploadedImages.push({ 
                  name: image.name, 
                  path: uploadResult.path, 
                  url: uploadResult.url 
                });
                
                // Only add to local display if upload was successful
                localImages.push({ 
                  name: image.name, 
                  path: image.path, 
                  url: image.path // Use local path for immediate display
                });
              } else {
                failedUploads.push(image.name);
              }
            }
          }

          if (selectedDocuments.length > 0) {
            for (const doc of selectedDocuments) {
              const uploadResult = await uploadFileWithSignedUrl(doc.file, apolloClient);
              if (uploadResult) {
                // Use CDN URL from backend response (no manual URL construction)
                uploadedDocuments.push({ 
                  name: doc.name, 
                  path: uploadResult.path, 
                  url: uploadResult.url 
                });
                
                // Only add to local display if upload was successful
                localDocuments.push({ 
                  name: doc.name, 
                  path: doc.path, 
                  url: doc.path // Use local path for immediate display
                });
              } else {
                failedUploads.push(doc.name);
              }
            }
          }

          if (selectedVoice) {
            logger.log('📤 ====== STARTING VOICE MESSAGE UPLOAD ======', {
              component: 'ChatDetail',
              action: 'handleSend',
              sessionId: sessionId,
            });
            
            logger.log('📋 Voice file details:', {
              component: 'ChatDetail',
              action: 'handleSend',
              fileName: selectedVoice.name,
              fileSize: selectedVoice.file.size,
              fileSizeKB: (selectedVoice.file.size / 1024).toFixed(2) + ' KB',
              fileType: selectedVoice.file.type,
              localPath: selectedVoice.path,
              duration: selectedVoice.duration,
              durationFormatted: `${Math.floor(selectedVoice.duration / 60)}:${(selectedVoice.duration % 60).toString().padStart(2, '0')}`
            });
            
            logger.log('🚀 Uploading voice file to S3...', {
              component: 'ChatDetail',
              action: 'handleSend',
              fileName: selectedVoice.name
            });
            
            const uploadStartTime = Date.now();
            const uploadResult = await uploadFileWithSignedUrl(selectedVoice.file, apolloClient);
            const uploadDuration = Date.now() - uploadStartTime;
            
            if (uploadResult) {
              logger.log('✅ Voice file uploaded successfully to S3!', {
                component: 'ChatDetail',
                action: 'handleSend',
                uploadDurationMs: uploadDuration,
                uploadDurationSeconds: (uploadDuration / 1000).toFixed(2) + 's',
                s3Path: uploadResult.path,
                cdnUrl: uploadResult.url
              });
              
              logger.log('🌐 CDN URL from backend:', {
                component: 'ChatDetail',
                action: 'handleSend',
                fileName: selectedVoice.name,
                cdnUrl: uploadResult.url,
                isValidUrl: uploadResult.url.startsWith('http'),
                urlLength: uploadResult.url.length
              });
              
              uploadedVoice = { 
                name: selectedVoice.name, 
                path: uploadResult.path, 
                url: uploadResult.url,
                duration: selectedVoice.duration
              };
              
              logger.log('📦 Uploaded voice object:', {
                component: 'ChatDetail',
                action: 'handleSend',
                uploadedVoice: JSON.stringify(uploadedVoice, null, 2)
              });
              
              // Only add to local display if upload was successful
              localVoice = { 
                name: selectedVoice.name, 
                path: selectedVoice.path, 
                url: selectedVoice.path, // Use local path for immediate display
                duration: selectedVoice.duration
              };
              
              logger.log('📱 Local voice object for display:', {
                component: 'ChatDetail',
                action: 'handleSend',
                localVoice: JSON.stringify(localVoice, null, 2)
              });
            } else {
              logger.error('❌ Voice upload failed - no result from uploadFileWithSignedUrl', {
                component: 'ChatDetail',
                action: 'handleSend',
                sessionId: sessionId,
                fileName: selectedVoice.name,
                uploadDurationMs: uploadDuration
              });
              failedUploads.push(selectedVoice.name);
            }
            
            logger.log('📤 ====== VOICE MESSAGE UPLOAD COMPLETED ======');
          }

          // Handle failed uploads
          if (failedUploads.length > 0) {
            const errorMessage = `Unable to send: ${failedUploads.join(', ')}. Please try again.`;
            showNotice('Upload Failed', errorMessage, 'error');
            
            // If all uploads failed and there's no text message, don't proceed
            if (failedUploads.length === (selectedImages.length + selectedDocuments.length + (selectedVoice ? 1 : 0)) && !message.trim()) {
              logger.warn('All uploads failed and no text message - not sending anything', {
                component: 'ChatDetail',
                action: 'handleSend',
                sessionId: sessionId,
                failedUploads: failedUploads
              });
              setIsUploading(false);
              return;
            }
          }

          // Check if there's any content to send (text, successful images, documents, or voice)
          const hasText = message.trim().length > 0;
          const hasImages = uploadedImages.length > 0;
          const hasDocuments = uploadedDocuments.length > 0;
          const hasVoice = uploadedVoice !== null;

          if (!hasText && !hasImages && !hasDocuments && !hasVoice) {
            logger.warn('No content to send - skipping message', {
              component: 'ChatDetail',
              action: 'handleSend',
              sessionId: sessionId
            });
            setIsUploading(false);
            return;
          }

          // Prepare the socket payload with uploaded URLs (only successful uploads)
          const socketPayload = {
          sessionId, 
            message: message.trim() || undefined, // Send undefined if no text
            ...(hasImages && { images: uploadedImages }),
            ...(hasDocuments && { documents: uploadedDocuments }),
            ...(hasVoice && uploadedVoice && { 
              voice: {
                ...uploadedVoice
              }
            }) // Send as single object
          };

          logger.debug('Sending socket payload', {
            component: 'ChatDetail',
            action: 'handleSend',
            sessionId: sessionId,
            payload: socketPayload
          });

          // Send message to backend
          const sendResult = await dispatch(sendChatMessage(socketPayload) as any);
          
          // Check if sending was successful
          if (sendResult.type?.includes('fulfilled')) {
            const response = sendResult.payload;
            
            // Handle different message types based on content
            const hasText = message.trim().length > 0;
            const hasMedia = hasImages || hasDocuments || hasVoice;
            
            if (hasMedia && !hasText) {
              // Media-only messages: Show immediately with local display (no editing needed)
              
              // Determine current user's ID - fallback to session data if userId not available
              let currentUserId: number | null = userId ? parseInt(userId) : null;
              
              // If userId not available (e.g., app killed and reopened), use session data
              if (!currentUserId && selectedChat.otherUserId) {
                // otherUserId is the person we're chatting with
                // So we must be the other person in the session
                if (selectedChat.clientId && selectedChat.expertId) {
                  currentUserId = selectedChat.otherUserId === selectedChat.expertId 
                    ? selectedChat.clientId 
                    : selectedChat.expertId;
                  
                  logger.log('Retrieved current user ID from session data', {
                    component: 'ChatDetail',
                    action: 'handleSend',
                    currentUserId: currentUserId,
                    otherUserId: selectedChat.otherUserId,
                    clientId: selectedChat.clientId,
                    expertId: selectedChat.expertId,
                    note: 'Used session data to determine current user since Redux userId not available'
                  });
                }
              }
              
              const localMessage = {
                _id: `local-${Date.now()}-${Math.random()}`, // Temporary local ID
                message: '', // Empty string for media-only messages
                sessionId: sessionId,
                sender: currentUserId || 0,
                receiver: 0,
                roomCode: selectedChat.roomCode || `chat:${selectedChat.sessionId}`, // Ensure roomCode is always set
                read: false,
                updatedAt: new Date().toISOString(),
                createdAt: new Date().toISOString(),
                ...(localImages.length > 0 && { images: localImages }),
                ...(localDocuments.length > 0 && { documents: localDocuments }),
                ...(localVoice && { voice: localVoice })
              };

              logger.debug('Adding media-only local message for immediate display', {
                component: 'ChatDetail',
                action: 'handleSend',
                sessionId: sessionId,
                localMessageId: localMessage._id,
                sender: localMessage.sender,
                currentUserId: currentUserId,
                hasImages: localImages.length > 0,
                hasDocuments: localDocuments.length > 0,
                hasVoice: !!localVoice,
                willBeSystemMessage: localMessage.sender === 0,
                note: localMessage.sender === 0 ? 'WARNING: No userId found - will show as system message!' : 'Will show as sender message'
              });
              dispatch(addSessionMessage(localMessage));
              
            } else if (hasText) {
              // Text messages (with or without media): Use server acknowledgment with real ID
              if (response.data) {
                logger.log('Text message acknowledged by server with real ID', {
                  component: 'ChatDetail',
                  action: 'handleSend',
                  sessionId: sessionId,
                  messageId: response.data._id,
                  hasMedia: hasMedia
                });
                
                // Ensure the response data has the correct roomCode from selectedChat
                // For messages with media, ALWAYS use local media URLs for immediate display
                const messageWithRoomCode = {
                  ...response.data,
                  roomCode: response.data.roomCode || selectedChat.roomCode || `chat:${sessionId}`,
                  // Always use local images for immediate display, even if server has them
                  ...(hasMedia && localImages.length > 0 && { images: localImages }),
                  ...(hasMedia && localDocuments.length > 0 && { documents: localDocuments }),
                  ...(hasMedia && localVoice && { voice: localVoice })
                };
                
                logger.debug('Message with media and text - adding with local media for immediate display', {
                  component: 'ChatDetail',
                  action: 'handleSend',
                  hasLocalImages: localImages.length > 0,
                  hasServerImages: !!response.data.images?.length,
                  usingLocalImages: localImages.length > 0
                });
                
                // Add the server response message with real ID to the store
                dispatch(addSessionMessage(messageWithRoomCode));
                
                // Track this message as recently sent to prevent immediate editing
                setRecentlySentMessages(prev => new Set([...prev, response.data._id]));
                
                // Remove from recently sent after 3 seconds
                setTimeout(() => {
                  setRecentlySentMessages(prev => {
                    const newSet = new Set(prev);
                    newSet.delete(response.data._id);
                    return newSet;
                  });
                }, 3000);
              } else {
                logger.error('Server response missing data for text message', {
                  component: 'ChatDetail',
                  action: 'handleSend',
                  sessionId: sessionId
                });
                showNotice('Send Failed', 'Message sent but server response incomplete. Please try again.', 'error');
                setIsUploading(false);
                return;
              }
            }
          } else {
            // If sending failed, show error
            showNotice('Send Failed', 'Unable to send message. Please try again.', 'error');
            logger.error('Failed to send message via socket', {
              component: 'ChatDetail',
              action: 'handleSend',
              sessionId: sessionId
            });
            setIsUploading(false);
            return;
          }
          
          // Clear input and selected media only on success
          setMessage('');
          setSelectedImages([]);
          setSelectedDocuments([]);
          setSelectedVoice(null);
          
          // Auto-scroll to the latest message after sending
          // For messages with media, we need multiple scroll attempts to account for image loading
          const hasMediaContent = selectedImages.length > 0 || selectedDocuments.length > 0 || selectedVoice;
          
          setTimeout(() => {
            if (flatListRef.current) {
              flatListRef.current.scrollToEnd({ animated: true });
              isNearBottomRef.current = true; // Update ref when scrolling after sending message
            }
          }, 100);
          
          // Additional scroll for media messages to ensure we scroll after images are loaded
          if (hasMediaContent) {
            setTimeout(() => {
              if (flatListRef.current) {
                flatListRef.current.scrollToEnd({ animated: true });
                isNearBottomRef.current = true;
              }
            }, 500);
            
            // Final scroll attempt for large images
            setTimeout(() => {
              if (flatListRef.current) {
                flatListRef.current.scrollToEnd({ animated: true });
                isNearBottomRef.current = true;
              }
            }, 1000);
          }
        } catch (error) {
          logger.error('Error sending message with files', {
            component: 'ChatDetail',
            action: 'handleSend',
            sessionId: sessionId,
            error: error instanceof Error ? error.message : String(error),
            errorStack: error instanceof Error ? error.stack : undefined
          });
          showNotice('Error', 'Unable to send message. Please check your connection and try again.', 'error');
        } finally {
          setIsUploading(false);
        }
      }
    }
  };

  // Handle media selection
  const handleSelectImages = (images: { name: string; path: string; file: File }[]) => {
    setSelectedImages(images);
    logger.debug('Selected images', {
      component: 'ChatDetail',
      action: 'handleSelectImages',
      imagesCount: images.length
    });
  };

  const handleSelectDocuments = (documents: { name: string; path: string; file: File }[]) => {
    setSelectedDocuments(documents);
    logger.debug('Selected documents', {
      component: 'ChatDetail',
      action: 'handleSelectDocuments',
      documentsCount: documents.length
    });
  };

  const handleSelectVoice = (voice: { name: string; path: string; file: File; duration: number }) => {
    setSelectedVoice(voice);
    logger.debug('Selected voice message', {
      component: 'ChatDetail',
      action: 'handleSelectVoice',
      fileName: voice.name,
      duration: voice.duration
    });
  };

  // Handle voice recording - tap to start, tap again to stop
  const handleVoiceRecordToggle = async () => {
    try {
      if (!isRecording) {
        // Start recording
        logger.debug('Starting voice recording', {
          component: 'ChatDetail',
          action: 'handleVoiceRecordToggle'
        });
        
        await startRecording();
      } else {
        // Stop recording and save
        logger.debug('Stopping voice recording', {
          component: 'ChatDetail',
          action: 'handleVoiceRecordToggle'
        });
        
        const result = await stopRecording();
        
        if (result) {
          setSelectedVoice(result);
          logger.debug('Voice recording completed and set', {
            component: 'ChatDetail',
            action: 'handleVoiceRecordToggle',
            fileName: result.name,
            duration: result.duration
          });
        }
      }
    } catch (error) {
      logger.error('Error toggling voice recording', {
        component: 'ChatDetail',
        action: 'handleVoiceRecordToggle',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      Alert.alert('Error', 'Failed to record voice message. Please try again.');
    }
  };

  const handleVoiceStopRecording = async () => {
    try {
      if (!isRecording) {
        return;
      }

      logger.debug('Stopping voice recording from UI', {
        component: 'ChatDetail',
        action: 'handleVoiceStopRecording'
      });
      
      const result = await stopRecording();
      
      if (result) {
        setSelectedVoice(result);
        logger.debug('Voice recording stopped and set', {
          component: 'ChatDetail',
          action: 'handleVoiceStopRecording',
          fileName: result.name,
          duration: result.duration
        });
      }
    } catch (error) {
      logger.error('Error stopping voice recording', {
        component: 'ChatDetail',
        action: 'handleVoiceStopRecording',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      Alert.alert('Error', 'Failed to save recording. Please try again.');
    }
  };

  const handleVoiceCancelRecording = async () => {
    try {
      logger.debug('Voice recording cancelled', {
        component: 'ChatDetail',
        action: 'handleVoiceCancelRecording'
      });
      
      await cancelRecording();
    } catch (error) {
      logger.error('Error cancelling voice recording', {
        component: 'ChatDetail',
        action: 'handleVoiceCancelRecording',
        error: error instanceof Error ? error.message : String(error)
      });
    }
  };

  // Handle document open - uses Android intent system to view documents
  const handleDocumentDownload = async (document: { name: string; path: string; url: string }) => {
    try {
      setIsDownloading(true);
      
      logger.debug('Opening document with intent launcher', {
        component: 'ChatDetail',
        action: 'handleDocumentDownload',
        fileName: document.name,
        url: document.url,
        platform: Platform.OS
      });
      
      if (Platform.OS === 'android') {
        // Get MIME type based on file extension
        const getMimeType = (filename: string): string => {
          const ext = filename.toLowerCase().split('.').pop();
          const mimeTypes: { [key: string]: string } = {
            'pdf': 'application/pdf',
            'doc': 'application/msword',
            'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'xls': 'application/vnd.ms-excel',
            'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'ppt': 'application/vnd.ms-powerpoint',
            'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'txt': 'text/plain',
            'jpg': 'image/jpeg',
            'jpeg': 'image/jpeg',
            'png': 'image/png',
            'gif': 'image/gif',
            'zip': 'application/zip',
            'rar': 'application/x-rar-compressed',
          };
          return mimeTypes[ext || ''] || '*/*';
        };
        
        const mimeType = getMimeType(document.name);
        
        logger.debug('Opening document directly with URL via intent', {
          component: 'ChatDetail',
          action: 'handleDocumentDownload',
          mimeType: mimeType,
          url: document.url
        });
        
        // Use Linking to open the document URL directly with Android's app chooser
        // This avoids FileUriExposedException by using the remote URL
        if (Platform.OS === 'android') {
          await Linking.openURL(document.url);
        } else {
          await Linking.openURL(document.url);
        }
        
        logger.debug('Document opened successfully with intent', {
          component: 'ChatDetail',
          action: 'handleDocumentDownload',
          fileName: document.name
        });
      } else {
        // For iOS, use Linking.openURL
        const supported = await Linking.canOpenURL(document.url);
        if (supported) {
          await Linking.openURL(document.url);
        } else {
          throw new Error('Cannot open URL on this device');
        }
      }
    } catch (error) {
      logger.error('Error opening document', {
        component: 'ChatDetail',
        action: 'handleDocumentDownload',
        fileName: document.name,
        url: document.url,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      
      // Show error message to user
      showNotice('Error', 'Unable to open document. Please try again.', 'error');
    } finally {
      setIsDownloading(false);
    }
  };

  // Handle image press to open full screen
  const handleImagePress = (image: { name: string; path: string; url: string }) => {
    setSelectedImage(image);
    setFullScreenImageVisible(true);
  };

  // Handle image download from full screen
  const handleImageDownload = async (url: string, fileName: string) => {
    try {
      setIsDownloading(true);
      await downloadFile(url, fileName);
    } catch (error) {
      logger.error('Error downloading image', {
        component: 'ChatDetail',
        action: 'handleImageDownload',
        fileName: fileName,
        url: url,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const renderMessage = ({ item, index }: { item: Message; index: number }) => {
    // Determine if we should show a date separator
    // Show separator if:
    // 1. This is the first message, OR
    // 2. This message is from a different day than the previous message
    let showDateSeparator = false;
    
    if (index === 0) {
      // Always show date separator for the first message
      showDateSeparator = true;
    } else {
      // Compare with previous message's date
      const currentMessageDate = getDateString(item.originalTimestamp);
      const previousMessage = transformedMessages[index - 1];
      const previousMessageDate = getDateString(previousMessage.originalTimestamp);
      
      // Show separator if dates are different
      if (currentMessageDate !== previousMessageDate) {
        showDateSeparator = true;
      }
    }
    
    return (
      <>
        {showDateSeparator && (
          <DateSeparator date={formatDateLabel(item.originalTimestamp)} />
        )}
        <MessageItem 
          message={item} 
          onLongPress={handleMessageLongPress} 
          onImagePress={handleImagePress}
          onDocumentDownload={handleDocumentDownload}
        />
      </>
    );
  };

  // Show loading state only for initial load (not during pagination)
  // During pagination, isLoadingMore is used and the UI remains visible
  // Don't show skeleton if we have selectedChat (e.g., from notification) even if loading is true
  // This prevents skeleton from showing when navigating from notification (killed app state)
  // Also check if we have a valid sessionId in URL - if we do, we're fetching from URL, so don't show skeleton
  // Only show skeleton if:
  // 1. No selectedChat AND no valid sessionId in URL AND (loading OR no messages yet)
  // 2. This ensures that when selectedChat is set from notification OR we have a URL sessionId, we show the UI even if loading is true
  const sessionIdStr = Array.isArray(id) ? id[0] : id;
  // Ensure sessionIdStr is a string before calling match
  const sessionIdMatch = (typeof sessionIdStr === 'string' && sessionIdStr) ? sessionIdStr.match(/(\d+)/) : null;
  const hasValidSessionIdInUrl = !!sessionIdMatch;
  
  const shouldShowSkeleton = !selectedChat && !hasValidSessionIdInUrl && (loading && !isLoadingMore);
  
  useEffect(() => {
    if (shouldShowSkeleton && !skeletonLoggedRef.current) {
      chatLogger.log('Showing chat skeleton - waiting for session data', {
        component: 'ChatDetail',
        action: 'skeletonCheck',
        hasSelectedChat: !!selectedChat,
        hasValidSessionIdInUrl,
        loading,
        isLoadingMore,
        idParam: id
      });
      skeletonLoggedRef.current = true;
    } else if (!shouldShowSkeleton && skeletonLoggedRef.current) {
      chatLogger.log('Hiding chat skeleton - data ready', {
        component: 'ChatDetail',
        action: 'skeletonResolved',
        hasSelectedChat: !!selectedChat,
        hasValidSessionIdInUrl,
        loading,
        isLoadingMore,
        idParam: id
      });
      skeletonLoggedRef.current = false;
    }
  }, [shouldShowSkeleton, selectedChat, hasValidSessionIdInUrl, loading, isLoadingMore, id]);
  
  if (shouldShowSkeleton) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <ChatDetailSkeleton count={8} />
      </SafeAreaView>
    );
  }

  // Show error state
  if (error) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => {
            if (selectedChat && accessToken) {
              const sessionId = selectedChat.sessionId;
              if (!isNaN(sessionId)) {
                setIsInitialLoad(true);
                justFinishedLoadingMoreRef.current = false;
                scrollPositionMaintainedRef.current = false;
                previousContentHeightRef.current = 0;
                previousScrollPositionRef.current = 0;
                dispatch(fetchChatMessages({ sessionId, accessToken }) as any);
              }
            }
          }}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Helper function to show notice modal
  const showNotice = (title: string, message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNoticeTitle(title);
    setNoticeMessage(message);
    setNoticeType(type);
    setNoticeModalVisible(true);
  };

  // Helper function for block/report notices (compatible with profile interface)
  const showProfileNotice = (title: string, message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNotice({
      visible: true,
      message,
      type,
      title
    });
  };

  // Handle block user press
  const handleBlockPress = () => {
    setOptionsMenuVisible(false);
    setBlockModalVisible(true);
  };

  // Handle block user confirmation
  const handleBlockUser = async () => {
    if (!selectedChat || !accessToken || !userId) {
      showProfileNotice('Error', 'Unable to block user. Please try again.', 'error');
      return;
    }

    // Extract the other user's ID from roomCode (format: "chat:41-43") or from chat messages as fallback
    let otherUserId: string | null = null;
    try {
      // Get current user's ID from JWT token first
      const decodedToken = jwtDecode(accessToken) as any;
      const currentUserId = decodedToken.id;
      
      if (!currentUserId) {
        logger.error('Current user ID is undefined or null', {
          component: 'ChatDetail',
          action: 'handleBlockUser'
        });
        showProfileNotice('Error', 'Unable to identify current user. Please try again.', 'error');
        return;
      }
      
      // Try to extract from roomCode first (handle different formats)
      const roomCode = selectedChat.roomCode;
      if (roomCode) {
        logger.debug('Extracting user ID from roomCode for blocking', {
          component: 'ChatDetail',
          action: 'handleBlockUser',
          roomCode: roomCode
        });
        
        // Handle different roomCode formats: "chat:41-43" or "41-43" or just "41-43"
        let userIds: string[] = [];
        if (roomCode.includes('chat:')) {
          userIds = roomCode.replace('chat:', '').split('-');
        } else if (roomCode.includes('-')) {
          userIds = roomCode.split('-');
        }
        
        if (userIds.length >= 2) {
          const foundUserId = userIds.find(id => id && id.trim() !== currentUserId.toString());
          otherUserId = foundUserId ? foundUserId.trim() : null;
          
          if (otherUserId) {
            logger.debug('User IDs extracted from roomCode for blocking', {
              component: 'ChatDetail',
              action: 'handleBlockUser',
              currentUserId: currentUserId,
              otherUserId: otherUserId,
              roomCode: roomCode,
              userIds: userIds
            });
          }
        }
      }
      
      // Fallback 1: Extract from selectedChat sender/receiver if available
      if (!otherUserId && selectedChat.sender && selectedChat.receiver) {
        logger.debug('Falling back to extract user ID from selectedChat for blocking', {
          component: 'ChatDetail',
          action: 'handleBlockUser',
          sender: selectedChat.sender,
          receiver: selectedChat.receiver
        });
        
        if (selectedChat.sender.toString() !== currentUserId.toString()) {
          otherUserId = selectedChat.sender.toString();
        } else if (selectedChat.receiver.toString() !== currentUserId.toString()) {
          otherUserId = selectedChat.receiver.toString();
        }
        
        if (otherUserId) {
          logger.debug('User ID extracted from selectedChat for blocking', {
            component: 'ChatDetail',
            action: 'handleBlockUser',
            currentUserId: currentUserId,
            otherUserId: otherUserId
          });
        }
      }
      
      // Fallback 2: Extract from chat messages if previous methods failed
      if (!otherUserId && chatMessages.length > 0) {
        logger.debug('Falling back to extract user ID from chat messages for blocking', {
          component: 'ChatDetail',
          action: 'handleBlockUser',
          messagesCount: chatMessages.length
        });
        
        const otherUserFromMessages = chatMessages.find(msg => 
          msg.sender && msg.sender.toString() !== currentUserId.toString()
        )?.sender || 
        chatMessages.find(msg => 
          msg.receiver && msg.receiver.toString() !== currentUserId.toString()
        )?.receiver;
        
        if (otherUserFromMessages) {
          otherUserId = otherUserFromMessages.toString();
          logger.debug('User ID extracted from chat messages for blocking', {
            component: 'ChatDetail',
            action: 'handleBlockUser',
            currentUserId: currentUserId,
            otherUserId: otherUserId
          });
        }
      }
      
      if (!otherUserId) {
        logger.error('Unable to find other user ID from roomCode or messages', {
          component: 'ChatDetail',
          action: 'handleBlockUser',
          roomCode: roomCode,
          messagesCount: chatMessages.length,
          currentUserId: currentUserId
        });
        showProfileNotice('Error', 'Unable to identify user to block. Please try again.', 'error');
        return;
      }
    } catch (error) {
      logger.error('Error extracting user ID', {
        component: 'ChatDetail',
        action: 'handleBlockUser',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showProfileNotice('Error', 'Unable to identify user to block. Please try again.', 'error');
      return;
    }

    setIsBlocking(true);
    try {
      logger.log('Blocking user', {
        component: 'ChatDetail',
        action: 'handleBlockUser',
        otherUserId: otherUserId,
        sessionId: selectedChat.sessionId
      });
      const response = await profileService.blockUser(Number(otherUserId), accessToken);
      
      if (response?.blockUser?.userId) {
        logger.log('User blocked successfully', {
          component: 'ChatDetail',
          action: 'handleBlockUser',
          blockedUserId: response.blockUser.userId,
          sessionId: selectedChat.sessionId
        });
        showProfileNotice('Success', `${selectedChat.name} has been blocked successfully.`, 'success');
        setBlockModalVisible(false);
        
        // Navigate back to chat index after a short delay
        setTimeout(() => {
          navigation.navigate('MainTabs', { screen: 'Chat' });
        }, 1500);
      } else {
        showProfileNotice('Error', 'Failed to block user. Please try again.', 'error');
      }
    } catch (error) {
      logger.error('Error blocking user', {
        component: 'ChatDetail',
        action: 'handleBlockUser',
        otherUserId: otherUserId,
        sessionId: selectedChat.sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      let errorMessage = 'Failed to block user. Please try again.';
      if (error instanceof Error) {
        if (error.message.includes('Network')) {
          errorMessage = 'Network error. Please check your connection and try again.';
        } else if (error.message.includes('GraphQL')) {
          errorMessage = 'Server error. Please try again later.';
        }
      }
      showProfileNotice('Error', errorMessage, 'error');
    } finally {
      setIsBlocking(false);
    }
  };

  // Handle report user press
  const handleReportPress = () => {
    setOptionsMenuVisible(false);
    setReportModalVisible(true);
  };

  // Handle report user submission
  const handleReportSubmit = async (reason: string) => {
    if (!selectedChat || !accessToken || !userId) {
      showProfileNotice('Error', 'Unable to report user. Please try again.', 'error');
      return;
    }

    // Extract the other user's ID from roomCode (format: "chat:41-43") or from chat messages as fallback
    let otherUserId: string | null = null;
    try {
      // Get current user's ID from JWT token first
      const decodedToken = jwtDecode(accessToken) as any;
      const currentUserId = decodedToken.id;
      
      if (!currentUserId) {
        logger.error('Current user ID is undefined or null', {
          component: 'ChatDetail',
          action: 'handleReportSubmit'
        });
        showProfileNotice('Error', 'Unable to identify current user. Please try again.', 'error');
        return;
      }
      
      // Try to extract from roomCode first (handle different formats)
      const roomCode = selectedChat.roomCode;
      if (roomCode) {
        logger.debug('Extracting user ID from roomCode for reporting', {
          component: 'ChatDetail',
          action: 'handleReportSubmit',
          roomCode: roomCode
        });
        
        // Handle different roomCode formats: "chat:41-43" or "41-43" or just "41-43"
        let userIds: string[] = [];
        if (roomCode.includes('chat:')) {
          userIds = roomCode.replace('chat:', '').split('-');
        } else if (roomCode.includes('-')) {
          userIds = roomCode.split('-');
        }
        
        if (userIds.length >= 2) {
          const foundUserId = userIds.find(id => id && id.trim() !== currentUserId.toString());
          otherUserId = foundUserId ? foundUserId.trim() : null;
          
          if (otherUserId) {
            logger.debug('User IDs extracted from roomCode for reporting', {
              component: 'ChatDetail',
              action: 'handleReportSubmit',
              currentUserId: currentUserId,
              otherUserId: otherUserId,
              roomCode: roomCode,
              userIds: userIds
            });
          }
        }
      }
      
      // Fallback 1: Extract from selectedChat sender/receiver if available
      if (!otherUserId && selectedChat.sender && selectedChat.receiver) {
        logger.debug('Falling back to extract user ID from selectedChat for reporting', {
          component: 'ChatDetail',
          action: 'handleReportSubmit',
          sender: selectedChat.sender,
          receiver: selectedChat.receiver
        });
        
        if (selectedChat.sender.toString() !== currentUserId.toString()) {
          otherUserId = selectedChat.sender.toString();
        } else if (selectedChat.receiver.toString() !== currentUserId.toString()) {
          otherUserId = selectedChat.receiver.toString();
        }
        
        if (otherUserId) {
          logger.debug('User ID extracted from selectedChat for reporting', {
            component: 'ChatDetail',
            action: 'handleReportSubmit',
            currentUserId: currentUserId,
            otherUserId: otherUserId
          });
        }
      }
      
      // Fallback 2: Extract from chat messages if previous methods failed
      if (!otherUserId && chatMessages.length > 0) {
        logger.debug('Falling back to extract user ID from chat messages for reporting', {
          component: 'ChatDetail',
          action: 'handleReportSubmit',
          messagesCount: chatMessages.length
        });
        
        const otherUserFromMessages = chatMessages.find(msg => 
          msg.sender && msg.sender.toString() !== currentUserId.toString()
        )?.sender || 
        chatMessages.find(msg => 
          msg.receiver && msg.receiver.toString() !== currentUserId.toString()
        )?.receiver;
        
        if (otherUserFromMessages) {
          otherUserId = otherUserFromMessages.toString();
          logger.debug('User ID extracted from chat messages for reporting', {
            component: 'ChatDetail',
            action: 'handleReportSubmit',
            currentUserId: currentUserId,
            otherUserId: otherUserId
          });
        }
      }
      
      if (!otherUserId) {
        logger.error('Unable to find other user ID from roomCode, selectedChat, or messages', {
          component: 'ChatDetail',
          action: 'handleReportSubmit',
          roomCode: roomCode,
          hasSelectedChatSender: !!selectedChat.sender,
          hasSelectedChatReceiver: !!selectedChat.receiver,
          messagesCount: chatMessages.length,
          currentUserId: currentUserId
        });
        showProfileNotice('Error', 'Unable to identify user to report. Please try again.', 'error');
        return;
      }
    } catch (error) {
      logger.error('Error extracting user ID', {
        component: 'ChatDetail',
        action: 'handleReportSubmit',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showProfileNotice('Error', 'Unable to identify user to report. Please try again.', 'error');
      return;
    }

    setIsReporting(true);
    try {
      logger.log('Reporting user', {
        component: 'ChatDetail',
        action: 'handleReportSubmit',
        otherUserId: otherUserId,
        reason: reason,
        sessionId: selectedChat.sessionId
      });
      const response = await profileService.reportUser(reason, Number(otherUserId), accessToken);
      
      if (response?.reportUser?.success) {
        logger.log('User reported successfully', {
          component: 'ChatDetail',
          action: 'handleReportSubmit',
          otherUserId: otherUserId,
          sessionId: selectedChat.sessionId
        });
        showProfileNotice('Success', `${selectedChat.name} has been reported successfully. We'll review your report.`, 'success');
        setReportModalVisible(false);
        
        // Navigate back to chat index after a short delay
        setTimeout(() => {
          navigation.navigate('MainTabs', { screen: 'Chat' });
        }, 1500);
      } else {
        showProfileNotice('Error', 'Failed to report user. Please try again.', 'error');
      }
    } catch (error) {
      logger.error('Error reporting user', {
        component: 'ChatDetail',
        action: 'handleReportSubmit',
        otherUserId: otherUserId,
        reason: reason,
        sessionId: selectedChat.sessionId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      let errorMessage = 'Failed to report user. Please try again.';
      if (error instanceof Error) {
        if (error.message.includes('Network')) {
          errorMessage = 'Network error. Please check your connection and try again.';
        } else if (error.message.includes('GraphQL')) {
          errorMessage = 'Server error. Please try again later.';
        }
      }
      showProfileNotice('Error', errorMessage, 'error');
    } finally {
      setIsReporting(false);
    }
  };

  // Handle notice modal close for block/report success navigation
  const handleNoticeClose = () => {
    setNotice({ visible: false, message: '' });
    // No automatic navigation here since we handle it in the success callbacks above
  };

  // Handle book session button press
  const handleBookSessionPress = async () => {
    if (!selectedChat || !accessToken) {
      showNotice('Error', 'Unable to fetch expert details. Please try again.', 'error');
      return;
    }

    setLoadingExpertRates(true);
    try {
      // Extract the other user's ID from roomCode (format: "chat:41-43")
      logger.debug('Selected chat for booking', {
        component: 'ChatDetail',
        action: 'handleBookSessionPress',
        selectedChat: selectedChat
      });
      const roomCode = selectedChat.roomCode;
      const userIds = roomCode.replace('chat:', '').split('-');
      
      // Get current user's ID from JWT token
      logger.debug('Decoding access token', {
        component: 'ChatDetail',
        action: 'handleBookSessionPress',
        hasAccessToken: !!accessToken
      });
      const decodedToken = jwtDecode(accessToken) as any;
      const currentUserId = decodedToken.id;
      logger.debug('Current user ID extracted', {
        component: 'ChatDetail',
        action: 'handleBookSessionPress',
        currentUserId: currentUserId
      });
      
      if (!currentUserId) {
        logger.error('Current user ID is undefined or null', {
          component: 'ChatDetail',
          action: 'handleBookSessionPress'
        });
        showNotice('Error', 'Unable to identify current user. Please try again.', 'error');
        return;
      }
      
      // Find the other user's ID (the expert)
      const otherUserId = userIds.find(id => id !== currentUserId.toString());
      
      if (!otherUserId) {
        showNotice('Error', 'Unable to identify expert. Please try again.', 'error');
        return;
      }

      logger.debug('User IDs extracted', {
        component: 'ChatDetail',
        action: 'handleBookSessionPress',
        currentUserId: currentUserId,
        otherUserId: otherUserId,
        roomCode: roomCode
      });

      // Fetch expert's detailed profile to get videoRate and chatRate
      logger.debug('Fetching expert details for booking', {
        component: 'ChatDetail',
        action: 'handleBookSessionPress',
        otherUserId: otherUserId
      });
      const expertDetails = await profileService.getUserDetails(Number(otherUserId), accessToken);
      
      if (expertDetails?.getUserDetails) {
        const details = expertDetails.getUserDetails;
        const rates = {
          videoRate: details.videoRate,
          chatRate: details.chatRate
        };
        
        logger.log('Expert rates fetched', {
          component: 'ChatDetail',
          action: 'handleBookSessionPress',
          otherUserId: otherUserId,
          videoRate: rates.videoRate,
          chatRate: rates.chatRate
        });
        setExpertRates(rates);
        
        // Store complete expert data in Redux store
        const expertData = {
          id: String(otherUserId),
          name: selectedChat.name,
          avatar: selectedChat.avatar,
          rating: 0, // We don't have rating in chat context, default to 0
          designation: '', // We don't have designation in chat context
          location: '', // We don't have location in chat context
          expertise: [], // We don't have expertise in chat context
          wisetalkVerified: selectedChat.isVerified || false,
          videoRate: rates.videoRate,
          chatRate: rates.chatRate,
        };
        
        logger.debug('Storing expert data in Redux', {
          component: 'ChatDetail',
          action: 'handleBookSessionPress',
          expertData: expertData
        });
        dispatch(setSelectedExpert(expertData));
        
        // Open the modal with the fetched rates
        setBookSessionModalVisible(true);
      } else {
        logger.error('Failed to fetch expert details', {
          component: 'ChatDetail',
          action: 'handleBookSessionPress',
          otherUserId: otherUserId
        });
        // Fallback to default rates
        setExpertRates({ videoRate: 300, chatRate: 300 });
        setBookSessionModalVisible(true);
      }
    } catch (error) {
      logger.error('Error fetching expert details', {
        component: 'ChatDetail',
        action: 'handleBookSessionPress',
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      // Fallback to default rates
      setExpertRates({ videoRate: 300, chatRate: 300 });
      setBookSessionModalVisible(true);
    } finally {
      setLoadingExpertRates(false);
    }
  };

  // Handle video booking from modal
  const handleVideoBooking = () => {
    // Only set session type since expert is already selected
    dispatch(setSessionType('video'));
    setBookSessionModalVisible(false);
    navigation.navigate('BookSlot');
  };

  // Handle chat booking from modal
  const handleChatBooking = () => {
    // Only set session type since expert is already selected
    dispatch(setSessionType('chat'));
    setBookSessionModalVisible(false);
    navigation.navigate('BookSessionChat');
  };

  // Assign the global function for use in utility functions
  showNoticeGlobal = showNotice;

  // Guard: Ensure selectedChat exists before rendering (should not happen due to skeleton check above)
  if (!selectedChat) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <ChatDetailSkeleton count={8} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Card */}
      <View style={styles.headerCard}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
            <Icon name="chevron-back" size={24} color={COLORS.textWhite} />
          </TouchableOpacity>
          
          <View style={styles.userInfo}>
            <View style={styles.headerAvatarContainer}>
              {selectedChat.avatar ? (
                <Image
                  source={{ uri: selectedChat.avatar }}
                  style={styles.headerAvatar}
                />
              ) : (
                <View style={[styles.headerAvatar, { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background }]}>
                  <Icon name="person" size={24} color={COLORS.textWhite} />
                </View>
              )}
              {selectedChat.isOnline && <View style={styles.headerOnlineIndicator} />}
            </View>
            <View style={styles.userDetails}>
              <View style={styles.nameContainer}>
                <Text style={styles.headerName} numberOfLines={1} ellipsizeMode="tail">{selectedChat.name}</Text>
                {selectedChat.isVerified && (
                  <Image source={BadgeImage} style={styles.headerBadge} />
                )}
              </View>
              {selectedChat.isOnline && (
                <Text style={styles.headerStatus}>Active Now</Text>
              )}
            </View>
          </View>

          <View style={styles.headerActions}>
            {/* <TouchableOpacity style={styles.headerButton}>
              <Image source={VideoImage} style={styles.headerVideoIcon} />
            </TouchableOpacity> */}
            <TouchableOpacity 
              style={styles.headerButton}
              onPress={() => setOptionsMenuVisible(true)}
            >
              <Image source={OptionsImage} style={styles.headerOptionsIcon} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView 
        style={styles.chatContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.messagesWrapper}>
        <FlatList
          ref={flatListRef}
          data={transformedMessages}
          renderItem={renderMessage}
          keyExtractor={(item, index) => `${item.id}-${item.updatedAt}-${index}`}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          extraData={transformedMessages.length} // Force re-render when message count changes
          onScrollToIndexFailed={(info) => {
            // Handle scroll to index failure gracefully
            chatLogger.log('ScrollToIndex failed, using offset fallback', {
              component: 'ChatDetail',
              action: 'onScrollToIndexFailed',
              index: info.index,
              highestMeasuredFrameIndex: info.highestMeasuredFrameIndex,
              averageItemLength: info.averageItemLength
            });
            // Fallback to scroll to offset
            if (flatListRef.current) {
              // For index 0 (top), scroll to offset that accounts for date separator
              if (info.index === 0) {
                const dateSeparatorOffset = 70; // Account for date separator height (margin + padding + text + extra)
                flatListRef.current.scrollToOffset({ offset: dateSeparatorOffset, animated: false });
                chatLogger.log('ScrollToIndex failed for index 0, using offset with date separator', {
                  component: 'ChatDetail',
                  action: 'onScrollToIndexFailed',
                  offset: dateSeparatorOffset
                });
              } else {
                const offset = info.averageItemLength * info.index;
                flatListRef.current.scrollToOffset({ offset, animated: false });
              }
            }
          }}
          onScrollBeginDrag={(event) => {
            const { contentOffset } = event.nativeEvent;
            const scrollY = contentOffset.y;
            
            // Mark that user is actively dragging
            isDraggingRef.current = true;
            
            // Check if we're at the top when drag begins
            const isAtTop = scrollY >= 0 && scrollY <= 30; // Within 0-30px of top
            scrollAtTopRef.current = isAtTop;
            
            chatLogger.debug('onScrollBeginDrag', {
              scrollY,
              isAtTop,
              isNearBottom: isNearBottomRef.current,
              hasMoreMessages,
              isLoadingMore,
              loadingMoreRef: loadingMoreRef.current,
              justFinishedLoadingMore: justFinishedLoadingMoreRef.current
            });
          }}
          onScrollEndDrag={() => {
            // Reset drag flag when drag ends
            isDraggingRef.current = false;
            scrollAtTopRef.current = false;
          }}
          onScroll={(event) => {
            const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
            const scrollY = contentOffset.y;
            const contentHeight = contentSize.height;
            const viewportHeight = layoutMeasurement.height;
            
            // Update scroll position tracking
            const scrollDiff = scrollY - lastScrollYRef.current;
            lastScrollYRef.current = scrollY;
            
            // Detect scroll direction (scrolling UP = towards top, scrolling DOWN = towards bottom)
            // Use a small threshold to account for floating point precision and small movements
            const scrollThreshold = 2; // Minimum movement to consider as scrolling
            const isScrollingUp = scrollY < (previousScrollY - scrollThreshold);
            const isScrollingDown = scrollY > (previousScrollY + scrollThreshold);
            
            // Only update previousScrollY if there's meaningful movement
            // This prevents false triggers from tiny movements
            if (Math.abs(scrollY - previousScrollY) >= scrollThreshold) {
              setPreviousScrollY(scrollY);
            }
            
            // Update scroll position for smooth loading
            setScrollPosition(scrollY);
            
            // Check if content is scrollable (enough messages to scroll)
            const isScrollable = contentHeight > viewportHeight;
            setCanScroll(isScrollable);
            
            // Check if near bottom
            const isNearBottom = scrollY + viewportHeight >= contentHeight - 100;
            isNearBottomRef.current = isNearBottom; // Update ref for reliable access
            setIsScrolledUp(!isNearBottom);
            
            // Hide indicator when user scrolls near bottom
            if (isNearBottom && showNewMessageIndicator) {
              setShowNewMessageIndicator(false);
            }
            
            // Mark unread messages as read when user scrolls near bottom
            // This ensures messages at the bottom (even if hidden below input field) get marked as read
            if (isNearBottom && chatSocketService.isConnected() && userId && selectedChat && chatMessages.length > 0) {
              // Find unread messages where current user is the receiver and matches current chat
              const unreadMessagesToMark = chatMessages.filter(msg => {
                const matchesSessionId = msg.sessionId === selectedChat.sessionId;
                const matchesRoomCode = msg.roomCode === selectedChat.roomCode;
                const isFromCurrentUser = msg.sender && msg.sender.toString() === userId.toString();
                const isCurrentUserReceiver = msg.receiver && msg.receiver.toString() === userId.toString();
                return (matchesSessionId || matchesRoomCode) && !msg.read && isCurrentUserReceiver && !isFromCurrentUser && msg._id;
              });
              
              // Mark them as read (use a ref to prevent multiple calls)
              if (unreadMessagesToMark.length > 0 && !isMarkingMessagesAsReadRef.current) {
                isMarkingMessagesAsReadRef.current = true;
                unreadMessagesToMark.forEach(msg => {
                  if (msg._id) {
                    markMessageAsRead(msg._id).catch((error) => {
                      chatLogger.error('Failed to mark message as read when near bottom', {
                        component: 'ChatDetail',
                        action: 'onScroll',
                        messageId: msg._id,
                        error: error instanceof Error ? error.message : String(error)
                      });
                    });
                  }
                });
                // Reset flag after a delay
                setTimeout(() => {
                  isMarkingMessagesAsReadRef.current = false;
                }, 1000);
              }
            }
            
            // Check if at top
            const isNearTop = scrollY < 300; // Threshold: 300px from top
            const isAtTop = scrollY >= 0 && scrollY <= 30; // Within 0-30px of top
            scrollAtTopRef.current = isAtTop;
            
            // Detect drag down using scrollDiff (negative when moving toward/past top)
            const isDraggingDown = scrollDiff < -2;
            const isDraggingDownFromTop = isDraggingDown && (isNearTop || isAtTop);
            
            // Trigger load more if:
            // 1. Dragging down from top (when not exactly at 0), OR
            // 2. At top and actively dragging (handled by onScrollBeginDrag, but also check here as backup)
            if ((isDraggingDownFromTop || (isAtTop && isDraggingRef.current && isDraggingDown)) && isScrollable && hasMoreMessages && !isLoadingMore && canScroll && !loadingMoreRef.current && !justFinishedLoadingMoreRef.current) {
              // Store current scroll position and content height before loading
              previousScrollPositionRef.current = scrollY;
              // Get current content height if available
              if (contentHeight > 0) {
                previousContentHeightRef.current = contentHeight;
              }
              
              // Track drag start position for this load
              if (dragStartYRef.current === null) {
                dragStartYRef.current = scrollY;
              }
              loadMoreMessages();
            }
          }}
          scrollEventThrottle={16}
          onContentSizeChange={(contentWidth, contentHeight) => {
            // Update canScroll state based on content size
            // Check if content height exceeds viewport height (indicating scrollability)
            // Use a reasonable threshold - if content is taller than ~600px, it's likely scrollable
            const isScrollable = contentHeight > 600; // Approximate minimum scrollable height
            setCanScroll(isScrollable);
            
            // Handle auto-scroll based on context
            if (flatListRef.current) {
              // If we just finished loading more, don't do anything (position already maintained)
              if (justFinishedLoadingMoreRef.current) {
                chatLogger.log('Just finished loading more - skipping all scroll actions', {
                  component: 'ChatDetail',
                  action: 'onContentSizeChange'
                });
                // Update previous content height for next time
                previousContentHeightRef.current = contentHeight;
                return;
              }
              
              if (isLoadingMore) {
                // When loading more messages, scroll to top to show oldest/newly loaded messages
                // Only do this once when messages are actually added (content height increased)
                const contentHeightDiff = contentHeight - previousContentHeightRef.current;
                const messageCountDiff = transformedMessages.length - previousMessageCountRef.current;
                
                // Only scroll to top if:
                // 1. Content height actually increased (messages were added)
                // 2. Message count increased
                // 3. We haven't already scrolled for this load
                if (contentHeightDiff > 0 && messageCountDiff > 0 && !scrollPositionMaintainedRef.current) {
                  
                  scrollPositionMaintainedRef.current = true; // Mark as scrolled
                  
                  requestAnimationFrame(() => {
                    setTimeout(() => {
                      if (flatListRef.current && isLoadingMore) {
                        try {
                          // Scroll to top (index 0) to show the oldest/newly loaded messages
                          // Use viewOffset to account for date separator above the first message
                          // Date separator: marginVertical: 16*2 (32px) + paddingVertical: 4*2 (8px) + text height (~14px) = ~54px
                          // Using 60px to ensure full visibility with some padding
                          const dateSeparatorHeight = 60; // Height to show date separator above first message
                          
                          chatLogger.log('Scrolling to top to show oldest messages with date separator', {
                            component: 'ChatDetail',
                            action: 'onContentSizeChange',
                            messagesCount: transformedMessages.length,
                            dateSeparatorHeight
                          });
                          
                          // Scroll to the first message (oldest/newly loaded) with offset to show date separator
                          flatListRef.current.scrollToIndex({
                            index: 0,
                            animated: false,
                            viewPosition: 0, // Position at top of viewport
                            viewOffset: dateSeparatorHeight // Offset to show date separator above
                          });
                          
                          // Reset scroll tracking refs after programmatic scroll to allow drag detection
                          setTimeout(() => {
                            // Reset lastScrollYRef to current position to allow drag down detection
                            lastScrollYRef.current = dateSeparatorHeight;
                            // Reset previousScrollY to allow scroll direction detection
                            setPreviousScrollY(dateSeparatorHeight);
                            dragStartYRef.current = null; // Reset drag start
                            chatLogger.log('Reset scroll tracking refs after scrolling to top', {
                              component: 'ChatDetail',
                              action: 'onContentSizeChange',
                              lastScrollY: lastScrollYRef.current,
                              previousScrollY: dateSeparatorHeight,
                              scrollPosition: dateSeparatorHeight
                            });
                          }, 250);
                          
                          // Update previous content height
                          previousContentHeightRef.current = contentHeight;
                        } catch (e) {
                          // Fallback to scrollToOffset if scrollToIndex fails
                          chatLogger.log('scrollToIndex failed, using scrollToOffset fallback', {
                            component: 'ChatDetail',
                            action: 'onContentSizeChange',
                            error: e instanceof Error ? e.message : String(e)
                          });
                          
                          try {
                            // Scroll to a small offset to account for date separator
                            // Date separator height + some padding to ensure it's fully visible
                            // marginVertical: 16*2 (32px) + paddingVertical: 4*2 (8px) + text (~14px) + extra padding = ~70px
                            const dateSeparatorOffset = 70;
                            flatListRef.current.scrollToOffset({
                              offset: dateSeparatorOffset,
                              animated: false
                            });
                            previousContentHeightRef.current = contentHeight;
                            
                            // Reset scroll tracking refs after programmatic scroll to allow drag detection
                            setTimeout(() => {
                              // Reset lastScrollYRef to current position to allow drag down detection
                              lastScrollYRef.current = dateSeparatorOffset;
                              // Reset previousScrollY to allow scroll direction detection
                              setPreviousScrollY(dateSeparatorOffset);
                              dragStartYRef.current = null; // Reset drag start
                              chatLogger.log('Reset scroll tracking refs after scrolling to offset', {
                                component: 'ChatDetail',
                                action: 'onContentSizeChange',
                                lastScrollY: lastScrollYRef.current,
                                previousScrollY: dateSeparatorOffset,
                                scrollPosition: dateSeparatorOffset
                              });
                            }, 250);
                            
                            chatLogger.log('Scrolled to offset to show date separator', {
                              component: 'ChatDetail',
                              action: 'onContentSizeChange',
                              offset: dateSeparatorOffset
                            });
                          } catch (offsetError) {
                            chatLogger.error('Error scrolling to top', {
                              component: 'ChatDetail',
                              action: 'onContentSizeChange',
                              error: offsetError instanceof Error ? offsetError.message : String(offsetError)
                            });
                          }
                        }
                      }
                    }, 150);
                  });
                } else {
                  // Content height hasn't changed yet or already scrolled - just update ref
                  if (previousContentHeightRef.current === 0) {
                    previousContentHeightRef.current = contentHeight;
                  }
                }
              } else if (isInitialLoad && transformedMessages.length > 0 && !initialScrollDoneRef.current) {
                // First time load: scroll to bottom to show latest messages
                // Only scroll if we have messages and content height is reasonable
                
                // Use requestAnimationFrame for faster, smoother rendering
                // This ensures content is rendered before scrolling, but with minimal delay
                if (contentHeight > 100) {
                  // Double requestAnimationFrame ensures layout is complete
                  requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                      if (flatListRef.current && isInitialLoad && transformedMessages.length > 0 && !initialScrollDoneRef.current) {
                        chatLogger.log('Scrolling to bottom on initial load with animation', {
                          component: 'ChatDetail',
                          action: 'onContentSizeChange',
                          messagesCount: transformedMessages.length
                        });
                        initialScrollDoneRef.current = true; // Mark as done to prevent multiple scrolls
                        flatListRef.current.scrollToEnd({ animated: true }); // Use animated: true for smooth scroll
                        isNearBottomRef.current = true; // Update ref on initial scroll to bottom
                        setIsInitialLoad(false);
                        previousContentHeightRef.current = contentHeight;
                      }
                    });
                  });
                }
              } else {
                // New message received: auto-scroll if:
                // 1. It's from current user (always auto-scroll), OR
                // 2. It's from other user AND user is near bottom (no indicator showing)
                // This ensures we don't auto-scroll when loading more messages
                if (!justFinishedLoadingMoreRef.current) {
                  const currentMessagesCount = transformedMessages.length;
                  if (currentMessagesCount > 0) {
                    const lastMessage = transformedMessages[currentMessagesCount - 1];
                    if (lastMessage) {
                      const shouldAutoScroll = lastMessage.isMe || (isNearBottomRef.current && !showNewMessageIndicator);
                      
                      if (shouldAutoScroll) {
                        chatLogger.log('New message - auto-scrolling to bottom', {
                          component: 'ChatDetail',
                          action: 'onContentSizeChange',
                          messageId: lastMessage.id,
                          isMe: lastMessage.isMe,
                          isNearBottom: isNearBottomRef.current,
                          showNewMessageIndicator: showNewMessageIndicator
                        });
                        flatListRef.current.scrollToEnd({ animated: true });
                        isNearBottomRef.current = true; // Update ref when scrolling to bottom
                        setIsScrolledUp(false);
                        setShowNewMessageIndicator(false);
                      } else {
                        chatLogger.debug('New message but not auto-scrolling', {
                          messageId: lastMessage.id,
                          isMe: lastMessage.isMe,
                          isNearBottom: isNearBottomRef.current,
                          showNewMessageIndicator: showNewMessageIndicator,
                          messagesCount: currentMessagesCount
                        });
                      }
                    }
                  }
                  
                  // Mark unread messages as read when near bottom and new messages arrive
                  // This ensures messages at the bottom (even if hidden below input field) get marked as read
                  if (isNearBottomRef.current && chatSocketService.isConnected() && userId && selectedChat && chatMessages.length > 0) {
                    const unreadMessagesToMark = chatMessages.filter(msg => {
                      const matchesSessionId = msg.sessionId === selectedChat.sessionId;
                      const matchesRoomCode = msg.roomCode === selectedChat.roomCode;
                      const isFromCurrentUser = msg.sender && msg.sender.toString() === userId.toString();
                      const isCurrentUserReceiver = msg.receiver && msg.receiver.toString() === userId.toString();
                      return (matchesSessionId || matchesRoomCode) && !msg.read && isCurrentUserReceiver && !isFromCurrentUser && msg._id;
                    });
                    
                    // Mark them as read (use a ref to prevent multiple calls)
                    if (unreadMessagesToMark.length > 0 && !isMarkingMessagesAsReadRef.current) {
                      isMarkingMessagesAsReadRef.current = true;
                      unreadMessagesToMark.forEach(msg => {
                        if (msg._id) {
                          markMessageAsRead(msg._id).catch((error) => {
                            chatLogger.error('Failed to mark message as read when near bottom (content size change)', {
                              component: 'ChatDetail',
                              action: 'onContentSizeChange',
                              messageId: msg._id,
                              error: error instanceof Error ? error.message : String(error)
                            });
                          });
                        }
                      });
                      // Reset flag after a delay
                      setTimeout(() => {
                        isMarkingMessagesAsReadRef.current = false;
                      }, 1000);
                    }
                  }
                } else {
                  chatLogger.debug('Skipping auto-scroll - just finished loading more', {
                    component: 'ChatDetail',
                    action: 'onContentSizeChange'
                  });
                }
              }
            }
          }}
          onLayout={() => {
            // Auto-scroll when layout changes (initial load ONLY, never during pagination or after loading more)
            // This is a backup to onContentSizeChange, but should only trigger if onContentSizeChange didn't
            
            // ONLY scroll to bottom on initial load if not already done, never when loading more or just finished loading
            if (flatListRef.current && !isLoadingMore && isInitialLoad && transformedMessages.length > 0 && !justFinishedLoadingMoreRef.current && !initialScrollDoneRef.current) {
              // Use requestAnimationFrame for faster, smoother rendering
              // Double requestAnimationFrame ensures layout is complete
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  if (flatListRef.current && isInitialLoad && !isLoadingMore && transformedMessages.length > 0 && !justFinishedLoadingMoreRef.current && !initialScrollDoneRef.current) {
                    chatLogger.log('Scrolling to bottom on initial layout with animation (backup)', {
                      component: 'ChatDetail',
                      action: 'onLayout',
                      messagesCount: transformedMessages.length
                    });
                    initialScrollDoneRef.current = true; // Mark as done to prevent multiple scrolls
                    flatListRef.current.scrollToEnd({ animated: true }); // Use animated: true for smooth scroll
                    isNearBottomRef.current = true; // Update ref on initial scroll to bottom
                    setIsInitialLoad(false);
                  }
                });
              });
            } else {
              chatLogger.debug('Skipping scroll in onLayout', {
                component: 'ChatDetail',
                action: 'onLayout',
                reason: isLoadingMore ? 'isLoadingMore' : justFinishedLoadingMoreRef.current ? 'justFinishedLoadingMore' : !isInitialLoad ? 'notInitialLoad' : initialScrollDoneRef.current ? 'initialScrollDone' : 'noMessages'
              });
            }
          }}
          ListHeaderComponent={
            <>
              {/* Loading Indicator at Top */}
              {isLoadingMore && (
                <View style={styles.loadingMoreIndicator}>
                  <ActivityIndicator size="small" color={COLORS.textWhite} />
                </View>
              )}
            </>
          }
        />

        {/* New Message Indicator */}
        {showNewMessageIndicator && (
          <View style={styles.newMessageIndicator}>
            <TouchableOpacity
              style={styles.newMessageIndicatorButton}
              onPress={() => {
                if (flatListRef.current) {
                  flatListRef.current.scrollToEnd({ animated: true });
                  isNearBottomRef.current = true; // Update ref when user clicks to scroll to bottom
                  setShowNewMessageIndicator(false);
                  setIsScrolledUp(false);
                }
              }}
              activeOpacity={0.8}
            >
              <Icon name="chevron-down" size={16} color={COLORS.textWhite} />
              <Text style={styles.newMessageIndicatorText}>New Message</Text>
            </TouchableOpacity>
          </View>
        )}
        </View>

        {/* Input Area or CTA for past chat */}
        <View style={styles.inputCardContainer}>
          {isSessionPast ? (
            <View style={{ alignItems: 'center', gap: 10 }}>
              <Text style={styles.endedSessionText}>
                You haven&apos;t booked a chat session with this expert yet.{"\n"}
                To start a conversation, please book a session first.
              </Text>
              <TouchableOpacity
                style={styles.endedBookButton}
                onPress={handleBookSessionPress}
                disabled={loadingExpertRates}
              >
                {loadingExpertRates ? (
                  <ActivityIndicator size="small" color={COLORS.textWhite} />
                ) : (
                  <Text style={{ color: COLORS.textWhite, fontWeight: '600' }}>Book Chat Session</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {isEditMode && (
                <View style={styles.editModeHeader}>
                  <Text style={styles.editModeText}>Editing message</Text>
                  <TouchableOpacity onPress={cancelEditMode} style={styles.cancelEditButton}>
                    <Icon name="close" size={20} color={COLORS.textWhite} />
                  </TouchableOpacity>
                </View>
              )}

              {(selectedImages.length > 0 || selectedDocuments.length > 0 || selectedVoice) && (
                <View style={styles.mediaPreviewContainer}>
                  <View style={styles.mediaPreviewHeader}>
                    <Text style={styles.mediaPreviewTitle}>
                      Selected Media {isUploading && '(Uploading...)'}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setSelectedImages([]);
                        setSelectedDocuments([]);
                        setSelectedVoice(null);
                      }}
                      style={styles.clearMediaButton}
                      disabled={isUploading}
                    >
                      <Icon name="close" size={16} color={COLORS.textWhite} />
                    </TouchableOpacity>
                  </View>

                  {selectedImages.length > 0 && (
                    <View style={styles.imagesPreviewContainer}>
                      <Text style={styles.mediaPreviewSectionTitle}>Images ({selectedImages.length})</Text>
                      <View style={styles.imagesPreviewGrid}>
                        {selectedImages.map((image, index) => (
                          <View key={index} style={styles.imagePreviewItem}>
                            <Image source={{ uri: image.path }} style={styles.imagePreview} />
                            {isUploading && (
                              <View style={styles.uploadOverlay}>
                                <ActivityIndicator size="small" color={COLORS.textWhite} />
                              </View>
                            )}
                            <TouchableOpacity
                              style={styles.removeImageButton}
                              onPress={() => {
                                const newImages = selectedImages.filter((_, i) => i !== index);
                                setSelectedImages(newImages);
                              }}
                              disabled={isUploading}
                            >
                              <Icon name="close-circle" size={20} color="#FF6B6B" />
                            </TouchableOpacity>
                            <Text style={styles.imagePreviewName} numberOfLines={1}>
                              {image.name}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {selectedDocuments.length > 0 && (
                    <View style={styles.documentsPreviewContainer}>
                      <Text style={styles.mediaPreviewSectionTitle}>Documents ({selectedDocuments.length})</Text>
                      {selectedDocuments.map((doc, index) => (
                        <View key={index} style={styles.documentPreviewItem}>
                          <View style={styles.documentPreviewIcon}>
                            <Icon name="document" size={24} color={COLORS.textWhite} />
                          </View>
                          <View style={styles.documentPreviewInfo}>
                            <Text style={styles.documentPreviewName} numberOfLines={1}>
                              {doc.name}
                            </Text>
                            <Text style={styles.documentPreviewSize}>
                              Document • {formatFileSize(Math.round(Math.random() * 500 + 50) * 1024)}
                            </Text>
                          </View>
                          {isUploading && (
                            <View style={styles.uploadIndicator}>
                              <ActivityIndicator size="small" color={COLORS.textWhite} />
                            </View>
                          )}
                          <TouchableOpacity
                            style={styles.removeDocumentButton}
                            onPress={() => {
                              const newDocuments = selectedDocuments.filter((_, i) => i !== index);
                              setSelectedDocuments(newDocuments);
                            }}
                            disabled={isUploading}
                          >
                            <Icon name="close" size={16} color="#FF6B6B" />
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}

                  {selectedVoice && (
                    <View style={styles.voiceMessagePreviewContainer}>
                      <View style={styles.voiceMessagePreviewHeader}>
                        <Text style={styles.voiceMessagePreviewTitle}>Voice Message</Text>
                        <TouchableOpacity
                          onPress={() => setSelectedVoice(null)}
                          style={styles.clearMediaButton}
                          disabled={isUploading}
                        >
                          <Icon name="close" size={16} color={COLORS.textWhite} />
                        </TouchableOpacity>
                      </View>
                      <View style={styles.voiceMessagePreviewContent}>
                        <Text style={styles.voiceMessagePreviewName} numberOfLines={1}>
                          {selectedVoice.name}
                        </Text>
                        <Text style={styles.voiceMessagePreviewSize}>
            {formatFileSize(selectedVoice.file?.size || 0)}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              )}

              <View style={styles.inputCard}>
                <TouchableOpacity
                  style={styles.attachButton}
                  onPress={() => setMediaPickerVisible(true)}
                >
                  <Icon name="add" size={20} color={COLORS.supportText} />
                </TouchableOpacity>

                <View style={styles.inputWrapper}>
                  <TextInput
                    style={[styles.textInput, inputFocused && styles.textInputFocused]}
                    placeholder={isEditMode ? 'Edit your message...' : 'Type a message...'}
                    placeholderTextColor={COLORS.supportText}
                    value={message}
                    onChangeText={setMessage}
                    multiline
                    onFocus={() => setInputFocused(true)}
                    onBlur={() => setInputFocused(false)}
                    editable={!isRecording}
                  />
                  <TouchableOpacity
                    style={[styles.voiceButton, isRecording && styles.voiceButtonRecording]}
                    onPress={handleVoiceRecordToggle}
                    disabled={isEditMode}
                  >
                    <Image source={ChatMicImage} style={styles.chatMicIcon} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.sendButton}
                  onPress={isEditMode ? handleUpdateMessage : handleSend}
                  disabled={isEditMode ? !message.trim() : isUploading}
                >
                  {isUploading ? (
                    <ActivityIndicator size="small" color={COLORS.textWhite} />
                  ) : (
                    <Image source={SendImage} style={styles.sendIcon} />
                  )}
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>

        {/* Voice Recording UI */}
        <VoiceRecordingUI 
          isRecording={isRecording}
          duration={recordingDuration}
          onStop={handleVoiceStopRecording}
          onCancel={handleVoiceCancelRecording}
        />
      </KeyboardAvoidingView>

      {/* Message Action Modal */}
      <MessageActionModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        message={selectedMessage}
        onEdit={handleEditMessage}
        onDelete={handleDeleteMessage}
      />

      {/* Media Picker Overlay */}
      <MediaPickerOverlay
        visible={mediaPickerVisible}
        onClose={() => setMediaPickerVisible(false)}
        onSelectImages={handleSelectImages}
        onSelectDocuments={handleSelectDocuments}
        onSelectVoice={handleSelectVoice}
      />

      {/* FullScreenImageViewer Component */}
      <FullScreenImageViewer
        visible={fullScreenImageVisible}
        image={selectedImage}
        onClose={() => setFullScreenImageVisible(false)}
        onDownload={handleImageDownload}
        isDownloading={isDownloading}
      />

      {/* Options Menu Modal */}
      <Modal
        transparent
        visible={optionsMenuVisible}
        animationType="fade"
        onRequestClose={() => setOptionsMenuVisible(false)}
      >
        <TouchableOpacity 
          style={styles.menuOverlay} 
          activeOpacity={1} 
          onPress={() => setOptionsMenuVisible(false)}
        >
          <View style={styles.menuDropdown}>
            <TouchableOpacity style={styles.menuItem} onPress={handleReportPress}>
              <Text style={styles.menuText}>Report</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={handleBlockPress}>
              <Text style={styles.menuText}>Block</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Notice Modal */}
      <NoticeModal
        visible={noticeModalVisible}
        onClose={() => setNoticeModalVisible(false)}
        title={noticeTitle}
        message={noticeMessage}
        type={noticeType}
      />

      {/* Block User Confirmation Modal */}
      <BlockUserConfirmationModal
        visible={blockModalVisible}
        userName={selectedChat?.name || 'User'}
        onConfirm={handleBlockUser}
        onClose={() => setBlockModalVisible(false)}
        loading={isBlocking}
      />

      {/* Report User Modal */}
      <ReportUserModal
        visible={reportModalVisible}
        onClose={() => setReportModalVisible(false)}
        onSubmit={handleReportSubmit}
        loading={isReporting}
      />

      {/* Block/Report Notice Modal */}
      <NoticeModal
        visible={notice.visible}
        onClose={handleNoticeClose}
        title={notice.title}
        message={notice.message}
        type={notice.type}
      />

      {/* Book Session Modal */}
      <BookSessionModal
        visible={bookSessionModalVisible}
        onClose={() => setBookSessionModalVisible(false)}
        onVideoBooking={handleVideoBooking}
        onChatBooking={handleChatBooking}
        videoRate={expertRates.videoRate}
        chatRate={expertRates.chatRate}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  headerCard: {
    marginHorizontal: 24,
    marginTop: 20,
    borderRadius: 8,
    backgroundColor: COLORS.buttonBackground,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 14,
  },
  backButton: {
    marginRight: 6,
  },
  userInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerAvatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  headerOnlineIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#3BDB05',
    borderWidth: 2,
    borderColor: COLORS.buttonBackground,
  },
  headerVideoIcon: {
    width: 22,
    height: 22,
    tintColor: COLORS.textWhite,
  },
  headerOptionsIcon: {
    width: 22,
    height: 22,
    tintColor: COLORS.textWhite,
  },
  userDetails: {
    flex: 1,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  headerName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textWhite,
    marginRight: 6,
    flexShrink: 1,
  },
  headerBadge: {
    width: 16,
    height: 16,
    tintColor: COLORS.textWhite,
  },
  headerStatus: {
    fontSize: 10,
    color: COLORS.textWhite,
    opacity: 0.8,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 1,
  },
  headerButton: {
    padding: 4,
  },
  chatContainer: {
    flex: 1,
    paddingTop: 4,
  },
  messagesWrapper: {
    flex: 1,
    position: 'relative',
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    paddingVertical: 16,
  },
  dateSeparator: {
    alignItems: 'center',
    marginVertical: 16,
  },
  dateText: {
    fontSize: 12,
    color: COLORS.supportText,
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  messageContainer: {
    marginVertical: 2,
    paddingHorizontal: 24,
  },
  myMessageContainer: {
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  otherMessageContainer: {
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  messageBubble: {
    maxWidth: '80%',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  mediaMessageBubble: {
    maxWidth: '80%',
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  myMessage: {
    backgroundColor: COLORS.buttonBackground,
    borderBottomRightRadius: 4,

  },
  otherMessage: {
    backgroundColor: '#CBBEFF',
    borderBottomLeftRadius: 4,
  },
  myVoiceMessage: {
    backgroundColor: COLORS.buttonBackground,
    borderBottomRightRadius: 4,
    flexDirection: 'column',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  otherVoiceMessage: {
    backgroundColor: '#CBBEFF',
    borderBottomLeftRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 20,
  },
  mediaCaptionText: {
    marginTop: 10,
    marginBottom: 4,
  },
  myMessageText: {
    color: COLORS.textWhite,
  },
  otherMessageText: {
    color: '#1A1A1A',
  },
  messageFooterInside: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
    gap: 4,
  },
  messageTimeInside: {
    fontSize: 10,
  },
  myMessageTimeInside: {
    color: 'rgba(255,255,255,0.7)',
  },
  otherMessageTimeInside: {
    color: 'rgba(26,26,26,0.7)',
  },
  messageStatusInside: {
    marginLeft: 4,
  },
  messageFooterOutside: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
    gap: 4,
  },
  messageTimeOutside: {
    fontSize: 11,
    color: COLORS.supportText,
  },
  myMessageTimeOutside: {
    color: COLORS.supportText,
  },
  otherMessageTimeOutside: {
    color: COLORS.supportText,
  },
  messageStatusOutside: {
    marginLeft: 4,
  },
  playButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 2,
  },
  waveform: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1, // Take available space
    gap: 1.5, // Slightly reduced gap
    marginRight: 10, // More space before duration
    height: 40, // Sufficient height for 32px bars
    justifyContent: 'flex-end', // Align to start
    paddingVertical: 4, // Extra padding to prevent clipping
  },
  waveBar: {
    width: 2,
    borderRadius: 1,
    maxHeight: 32, // Match max bar height from code (8-32px range)
    alignSelf: 'center', // Center bars vertically
  },
  voiceDuration: {
    fontSize: 12,
    textAlign: 'right',
  },
  inputCardContainer: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: COLORS.background,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#241A52',
    borderRadius: 16,
    paddingHorizontal: 10,
    gap: 12,
    borderWidth: 0.5,
    borderColor: '#5539CC33',
  },
  attachButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    maxHeight: 100,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: COLORS.textValue,
    maxHeight: 80,
    paddingVertical: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  textInputFocused: {
    borderWidth: 0,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
  },
  voiceButton: {
    padding: 4,
    marginLeft: 8,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.buttonBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonActive: {
    backgroundColor: COLORS.buttonBackground,
  },
  endedSessionText: {
    color: COLORS.supportText,
    textAlign: 'center',
    fontSize: 12,
    marginBottom: 6,
  },
  endedBookButton: {
    backgroundColor: COLORS.buttonBackground,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  chatMicIcon: {
    width: 20,
    height: 24,
  },
  sendIcon: {
    width: 24,
    height: 24,
    tintColor: COLORS.textWhite,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 10,
    color: COLORS.textWhite,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    padding: 20,
  },
  errorText: {
    color: COLORS.textWhite,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: COLORS.buttonBackground,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  retryButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  mediaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 8,
  },
  mediaImage: {
    width: 40,
    height: 40,
    borderRadius: 8,
  },
  mediaName: {
    fontSize: 12,
    maxWidth: '70%',
    overflow: 'hidden',
  },
  systemMessageContainer: {
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 24,
  },
  systemMessageDate: {
    fontSize: 12,
    color: COLORS.supportText,
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 8,
  },
  systemMessageBubble: {
    maxWidth: '70%',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  systemMessageText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    lineHeight: 16,
    fontWeight: '400',
  },
  systemMessageTime: {
    fontSize: 9,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 2,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    padding: 20,
    width: '80%',
    alignItems: 'center',
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 10,
    width: '100%',
  },
  modalOptionText: {
    fontSize: 16,
    color: COLORS.textWhite,
    marginLeft: 12,
  },
  deleteOption: {
    backgroundColor: '#FF6B6B1A',
  },
  deleteText: {
    color: '#FF6B6B',
  },
  editModeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: COLORS.inputBackground,
    borderBottomWidth: 0.5,
    borderBottomColor: '#5539CC33',
  },
  editModeText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textWhite,
  },
  cancelEditButton: {
    padding: 4,
  },
  editedIndicator: {
    fontSize: 10,
    marginLeft: 4,
    fontStyle: 'italic',
  },
  myEditedIndicator: {
    color: 'rgba(255,255,255,0.6)',
  },
  otherEditedIndicator: {
    color: 'rgba(26,26,26,0.6)',
  },
  mediaModalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  mediaModalContent: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    padding: 20,
    width: '80%',
    alignItems: 'center',
  },
  mediaModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 15,
  },
  mediaModalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textWhite,
  },
  mediaModalCloseButton: {
    padding: 4,
  },
  mediaOptions: {
    width: '100%',
    alignItems: 'center',
  },
  mediaOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 12,
    borderRadius: 12,
    gap: 12,
  },
  mediaOptionIcon: {
    marginRight: 10,
  },
  mediaOptionText: {
    fontSize: 14,
    color: COLORS.textWhite,
    fontWeight: '500',
  },
  mediaOptionLoader: {
    marginLeft: 10,
  },
  imageMessageContainer: {
    marginTop: 4,
    marginBottom: 2,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  imageContainer: {
    position: 'relative',
  },
  imageMessage: {
    width: 280,
    height: 200,
    borderRadius: 12,
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  documentMessageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingVertical: 12,
    paddingLeft: 10,
    paddingRight: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    marginBottom: 4,
  },
  documentIconContainer: {
    marginRight: 8,
  },
  documentInfo: {
    // flex: 1,
    marginRight: 8,
    // justifyContent: 'center',
    // minWidth: 0,
    width: '60%',
  },
  documentName: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  documentDetails: {
    fontSize: 11,
    opacity: 0.8,
    lineHeight: 14,
  },
  mediaPreviewContainer: {
    marginBottom: 12,
    paddingHorizontal: 10,
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: '#5539CC33',
  },
  mediaPreviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  mediaPreviewTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textWhite,
  },
  clearMediaButton: {
    padding: 4,
  },
  imagesPreviewContainer: {
    paddingBottom: 10,
  },
  mediaPreviewSectionTitle: {
    fontSize: 12,
    color: COLORS.textWhite,
    marginBottom: 8,
    paddingHorizontal: 10,
  },
  imagesPreviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  imagePreviewItem: {
    width: '30%', // Adjust as needed for grid layout
    marginBottom: 8,
    position: 'relative',
  },
  imagePreview: {
    width: '100%',
    height: 80,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  removeImageButton: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePreviewName: {
    fontSize: 10,
    color: COLORS.textWhite,
    marginTop: 4,
    textAlign: 'center',
  },
  documentsPreviewContainer: {
    paddingBottom: 10,
  },
  documentPreviewItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  documentPreviewIcon: {
    marginRight: 12,
  },
  documentPreviewInfo: {
    flex: 1,
  },
  documentPreviewName: {
    fontSize: 12,
    color: COLORS.textWhite,
    fontWeight: '500',
    marginBottom: 2,
  },
  documentPreviewSize: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  removeDocumentButton: {
    padding: 4,
  },
  uploadOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageErrorText: {
    color: COLORS.textWhite,
    fontSize: 12,
    textAlign: 'center',
  },
  mediaOverlay: {
    position: 'absolute', // Use absolute for React Native
    left: 24,
    bottom: 80,
    zIndex: 1000,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  mediaOverlayContent: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 6,
  },
  // mediaSeparator: {
  //   height: 1,
  //   backgroundColor: 'rgba(255, 255, 255, 0.2)',
  //   marginVertical: 8,
  // },
  loadingMoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  loadingMoreText: {
    marginLeft: 8,
    color: COLORS.textWhite,
    fontSize: 14,
  },
  loadingMoreIndicator: {
    alignItems: 'center',
    paddingVertical: 12,
    justifyContent: 'center',
  },
  loadMoreButtonContainer: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  loadMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.buttonBackground,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  newMessageIndicator: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  newMessageIndicatorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.buttonBackground,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  newMessageIndicatorText: {
    color: COLORS.textWhite,
    fontSize: 12,
    fontWeight: '500',
  },
  loadMoreButtonText: {
    color: COLORS.textWhite,
    fontSize: 12,
    fontWeight: '500',
  },
  voiceMessageContainer: {
    marginTop: 8,
    borderRadius: 12,
    overflow: 'visible', // Changed from 'hidden' to show full waveform
    borderWidth: 1,
    minHeight: 50, // Increased to accommodate taller bars
    borderColor: 'transparent',
    width: '100%', // Ensure full width
  },
  voiceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 10,
    paddingRight: 0,
    paddingVertical: 12, // Increased padding for better spacing
    backgroundColor: '#FFFFFF33',
    minHeight: 50, // Increased to accommodate taller bars
    borderRadius: 8,
    width: '70%', // Use full width
  },
  voiceButtonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceMessagePreviewContainer: {
    marginTop: 8,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  voiceMessagePreviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  voiceMessagePreviewTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textWhite,
  },
  voiceMessagePreviewContent: {
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  voiceMessagePreviewName: {
    fontSize: 12,
    color: COLORS.textWhite,
    fontWeight: '500',
    marginBottom: 2,
  },
  voiceMessagePreviewSize: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  fullScreenOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
  },
  fullScreenHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 14,
    width: '100%',
  },
  fullScreenCloseButton: {
    padding: 4,
  },
  fullScreenDownloadButton: {
    padding: 4,
  },
  fullScreenImageContainer: {
    width: '80%',
    height: '80%',
    backgroundColor: 'white',
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullScreenImage: {
    width: '100%',
    height: '100%',
  },
  fullScreenFooter: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    textAlign: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 12,
    marginTop: 10,
    width: '100%',
  },
  fullScreenImageName: {
    fontSize: 12,
    color: COLORS.textWhite,
    fontWeight: '500',
    textAlign: 'center',
  },
  documentDownloadButton: {
    padding: 8,
    marginLeft: 8,
  },
  voiceButtonRecording: {
    backgroundColor: 'rgba(255, 107, 107, 0.2)',
    borderRadius: 20,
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
    marginTop: 70,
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
  mediaMenuDropdown: {
    backgroundColor: COLORS.modalBackground,
    position: 'absolute',
    left: 24,
    bottom: 80,
    zIndex: 1000,
    justifyContent: 'flex-end',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingVertical: 8,
    width: 120,
  },
  mediaMenuItem: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 16,
    gap: 8,
  },
  mediaSeparator: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginVertical: 4,
    width: '80%',
  },
  mediaMenuText: {
    color: COLORS.textWhite,
    fontSize: 14,
  },
}); 