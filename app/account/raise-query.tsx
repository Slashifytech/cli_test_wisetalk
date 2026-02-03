import { useApolloClient } from '@apollo/client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DocumentPicker from 'react-native-document-picker';
import * as ImagePicker from 'react-native-image-picker';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackImage, UploadImage, WarningImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import TimeDropdown from '../../src/components/ui/dropdown/TimeDropdown';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import TicketSuccessModal from '../../src/components/ui/modal/TicketSuccessModal';
import UploadOptionsModal from '../../src/components/ui/modal/UploadOptionsModal';
import { COLORS } from '../../src/constants/Colors';
import { GET_SIGNED_UPLOAD_URL } from '../../src/graphql/queries';
import { NoticeState } from '../../src/interfaces/support.interface';
import { getSupportService } from '../../src/services';
import logger from '../../src/utils/logger';
import { sanitizeMultilineInput } from '../../src/utils/sanitize';

// Utility functions from chat implementation
const DESCRIPTION_CHAR_LIMIT = 500;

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
    case 'mp4':
    case 'mov':
    case 'avi':
      return `video/${extension}`;
    case 'mp3':
    case 'wav':
    case 'm4a':
      return `audio/${extension}`;
    default:
      return 'application/octet-stream';
  }
};

type SupportFile = {
  name: string;
  uri: string;
  file: File;
  size: number;
  type: 'image' | 'video' | 'document';
};

const uploadFileToS3 = async (file: File, uploadUrl: string, contentType: string): Promise<boolean> => {
  try {
    const myHeaders = new Headers();
    myHeaders.append("Content-Type", contentType);

    const requestOptions = {
      method: "PUT",
      headers: myHeaders,
      body: file,
      redirect: "follow" as const
    };

    const response = await fetch(uploadUrl, requestOptions);
    
    if (response.status === 200) {
      logger.log('File uploaded successfully to S3', {
        component: 'Account.raise-query',
        action: 'uploadFileToS3',
        fileName: file.name
      });
      return true;
    } else {
      logger.error('Failed to upload file to S3', {
        component: 'Account.raise-query',
        action: 'uploadFileToS3',
        fileName: file.name,
        status: response.status,
        statusText: response.statusText
      });
      return false;
    }
  } catch (error) {
    logger.error('Error uploading file to S3', {
      component: 'Account.raise-query',
      action: 'uploadFileToS3',
      fileName: file.name,
      error: error instanceof Error ? error.message : 'Unknown error',
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return false;
  }
};

const uploadFileWithSignedUrl = async (file: File, apolloClient: any): Promise<string | null> => {
  try {
    const contentType = getMimeType(file.name);
    logger.debug('Getting signed URL for file', {
      component: 'Account.raise-query',
      action: 'uploadFileWithSignedUrl',
      fileName: file.name,
      contentType: contentType
    });

    const { data } = await apolloClient.query({
      query: GET_SIGNED_UPLOAD_URL,
      variables: { contentMimeType: contentType },
      fetchPolicy: 'no-cache'
    });

    if (!data?.getSignedUploadUrl) {
      logger.error('No signed URL received', {
        component: 'Account.raise-query',
        action: 'uploadFileWithSignedUrl',
        fileName: file.name
      });
      return null;
    }

    const { uploadUrl, path } = data.getSignedUploadUrl;
    logger.debug('Got signed URL', {
      component: 'Account.raise-query',
      action: 'uploadFileWithSignedUrl',
      fileName: file.name,
      hasPath: !!path
    });

    const uploadSuccess = await uploadFileToS3(file, uploadUrl, contentType);
    
    if (uploadSuccess) {
      logger.log('File uploaded successfully, returning path', {
        component: 'Account.raise-query',
        action: 'uploadFileWithSignedUrl',
        fileName: file.name,
        path: path
      });
      return path;
    } else {
      logger.error('Failed to upload file to S3', {
        component: 'Account.raise-query',
        action: 'uploadFileWithSignedUrl',
        fileName: file.name
      });
      return null;
    }
  } catch (error) {
    logger.error('Error in uploadFileWithSignedUrl', {
      component: 'Account.raise-query',
      action: 'uploadFileWithSignedUrl',
      fileName: file.name,
      error: error instanceof Error ? error.message : 'Unknown error',
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return null;
  }
};

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

const getFileExtension = (fileName: string): string => {
  const extension = fileName.toLowerCase().split('.').pop();
  return extension ? extension.toUpperCase() : 'FILE';
};

export default function RaiseQuery() {
  const navigation = useNavigation();
  const apolloClient = useApolloClient();
  const supportService = getSupportService();
  
  const [selectedReason, setSelectedReason] = useState('');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<SupportFile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [notice, setNotice] = useState<NoticeState>({ visible: false, message: '' });
  const [successModal, setSuccessModal] = useState({ visible: false, ticketId: '' });
  const [descriptionError, setDescriptionError] = useState('');
  const [fileError, setFileError] = useState('');
  const [showUploadOptionsModal, setShowUploadOptionsModal] = useState(false);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const reasons = [
    'Technical Issue',
    'Account Problem',
    'Payment Issue',
    'General Query',
    'Feature Request',
    'Bug Report',
    'Other'
  ];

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
          component: 'Account.raise-query',
          action: 'fetchToken',
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
        showNotice('Error', 'Failed to fetch access token. Please try again.', 'error');
      }
    };
    fetchToken();
  }, []);

  const showNotice = (title: string, message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNotice({
      visible: true,
      message,
      type,
      title
    });
  };

  const getFileType = (fileName: string): 'image' | 'video' | 'document' => {
    const extension = fileName.toLowerCase().split('.').pop();
    if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(extension || '')) {
      return 'image';
    }
    if (['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(extension || '')) {
      return 'video';
    }
    return 'document';
  };

  const pickFileFromStorage = async (): Promise<SupportFile | null> => {
    try {
      const result = await DocumentPicker.pick({
        type: [DocumentPicker.types.allFiles],
        copyTo: 'cachesDirectory',
      });

      if (result && result.length > 0) {
        const doc = result[0];
        logger.debug('Document selected', {
          component: 'Account.raise-query',
          action: 'pickFileFromStorage',
          fileName: doc.name,
          fileSize: doc.size
        });

        // Check file size (25MB limit)
        if (doc.size && doc.size > 25 * 1024 * 1024) {
          showNotice('File Too Large', 'Please select a file smaller than 25MB', 'error');
          return null;
        }

        const response = await fetch(doc.uri);
        const blob = await response.blob();
        const fileName = doc.name || `document_${Date.now()}`;
        const file = new File([blob], fileName, { type: doc.type || 'application/octet-stream' });

        return {
          name: fileName,
          uri: doc.uri,
          file,
          size: doc.size || 0,
          type: getFileType(fileName)
        };
      }
      return null;
    } catch (error) {
      if (DocumentPicker.isCancel(error)) {
        logger.debug('User cancelled document picker', {
          component: 'Account.raise-query',
          action: 'pickFileFromStorage'
        });
        return null;
      }
      logger.error('Error picking file', {
        component: 'Account.raise-query',
        action: 'pickFileFromStorage',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showNotice('Error', 'Failed to pick file', 'error');
      return null;
    }
  };

  const pickImageFromGallery = async (): Promise<SupportFile | null> => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showNotice('Permission needed', 'Please grant camera roll permissions to select images', 'error');
        return null;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All, // This allows both images and videos
        quality: 0.8,
        allowsEditing: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        logger.debug('Media selected from gallery', {
          component: 'Account.raise-query',
          action: 'pickImageFromGallery',
          mediaType: asset.type,
          fileName: asset.fileName
        });
        
        const response = await fetch(asset.uri);
        const blob = await response.blob();
        
        // Check file size (25MB limit)
        if (blob.size > 25 * 1024 * 1024) {
          showNotice('File Too Large', 'Please select a file smaller than 25MB', 'error');
          return null;
        }

        const isVideo = asset.type === 'video';
        const fileName = asset.fileName || `${isVideo ? 'video' : 'image'}_${Date.now()}.${isVideo ? 'mp4' : 'jpg'}`;
        const mimeType = isVideo ? 'video/mp4' : 'image/jpeg';
        const file = new File([blob], fileName, { type: mimeType });

        return {
          name: fileName,
          uri: asset.uri,
          file,
          size: blob.size,
          type: isVideo ? 'video' : 'image'
        };
      }
      return null;
    } catch (error) {
      logger.error('Error picking media from gallery', {
        component: 'Account.raise-query',
        action: 'pickImageFromGallery',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showNotice('Error', 'Failed to pick media from gallery', 'error');
      return null;
    }
  };

const captureMediaFromCamera = async (mode: 'photo' | 'video'): Promise<SupportFile | null> => {
    try {
      const cameraPermission = await ImagePicker.requestCameraPermissionsAsync();
      if (cameraPermission.status !== 'granted') {
        showNotice('Permission needed', 'Please grant camera permissions to capture media', 'error');
        return null;
      }

    const launchOptions: ImagePicker.ImagePickerOptions = {
      mediaTypes:
        mode === 'video'
          ? ImagePicker.MediaTypeOptions.Videos
          : ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      allowsEditing: false,
    };

    if (mode === 'video') {
      launchOptions.videoQuality = ImagePicker.UIImagePickerControllerQualityType.Medium;
      launchOptions.videoMaxDuration = 60;
    }

    const result = await ImagePicker.launchCameraAsync(launchOptions);

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        logger.debug('Media captured from camera', {
          component: 'Account.raise-query',
          action: 'captureMediaFromCamera',
          mode: mode,
          mediaType: asset.type,
          fileName: asset.fileName
        });
        
        const response = await fetch(asset.uri);
        const blob = await response.blob();
        
        // Check file size (25MB limit)
        if (blob.size > 25 * 1024 * 1024) {
          showNotice('File Too Large', 'Please select a file smaller than 25MB', 'error');
          return null;
        }

      const isVideo = mode === 'video';
      const derivedMimeType = asset.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg');
      const extensionFromMime = derivedMimeType.split('/')[1] || (isVideo ? 'mp4' : 'jpg');
      const fileName =
        asset.fileName ||
        `camera_${isVideo ? 'video' : 'photo'}_${Date.now()}.${extensionFromMime}`;
      const file = new File([blob], fileName, { type: derivedMimeType });

        return {
          name: fileName,
          uri: asset.uri,
          file,
          size: blob.size,
          type: isVideo ? 'video' : 'image'
        };
      }
      return null;
    } catch (error) {
      logger.error('Error capturing media from camera', {
        component: 'Account.raise-query',
        action: 'captureMediaFromCamera',
        mode: mode,
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showNotice('Error', 'Failed to capture media from camera', 'error');
      return null;
    }
  };

  const handleFileUpload = () => {
    setShowUploadOptionsModal(true);
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    setFileError('');
  };

  const applySelectedFile = (file: SupportFile | null) => {
    if (file) {
      setSelectedFile(file);
      if (fileError) {
        setFileError('');
      }
    }
  };

  const handleFileSelection =
    (action: () => Promise<SupportFile | null>) => async () => {
      setShowUploadOptionsModal(false);
      const file = await action();
      applySelectedFile(file);
    };

  const hasUnsavedChanges = () => {
    return selectedReason.trim().length > 0 || 
           description.trim().length > 0 || 
           selectedFile !== null;
  };

  // Handle Android hardware back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackPress();
      return true;
    });

    return () => backHandler.remove();
  }, [selectedReason, description, selectedFile]);

  const handleBackPress = () => {
    if (hasUnsavedChanges()) {
      setShowDiscardModal(true);
    } else {
      navigation.goBack();
    }
  };

  const handleDiscardConfirm = () => {
    setShowDiscardModal(false);
    navigation.goBack();
  };

  const handleDiscardCancel = () => {
    setShowDiscardModal(false);
  };

  const handleSubmit = async () => {
    // Prevent duplicate submissions
    if (isSubmitting || isUploading) {
      return;
    }

    const hasReason = selectedReason.trim().length > 0;
    const trimmedDescription = description.trim();
    const hasDescription = trimmedDescription.length > 0;

    if (!hasReason) {
      showNotice('Error', 'Please choose a reason for your query.', 'error');
    }

    // Validate minimum length
    if (!hasDescription) {
      setDescriptionError('Description is required.');
    } else if (trimmedDescription.length < 10) {
      setDescriptionError('Description must be at least 10 characters.');
    }

    if (!selectedFile) {
      setFileError('Please upload a file.');
    }

    if (!hasReason || !hasDescription || !selectedFile || trimmedDescription.length < 10) {
      return;
    }

    // Validate description length
    if (trimmedDescription.length > DESCRIPTION_CHAR_LIMIT) {
      setDescriptionError(`Description must be ${DESCRIPTION_CHAR_LIMIT} characters or less.`);
      return;
    }

    if (!accessToken) {
      showNotice('Error', 'Authentication token not found. Please login again.', 'error');
      return;
    }

    setIsSubmitting(true);
    setIsUploading(true);

    try {
      let filePath = '';
      
      // Upload file if selected
      if (selectedFile) {
        logger.debug('Uploading file', {
          component: 'Account.raise-query',
          action: 'handleSubmit',
          fileName: selectedFile.name,
          fileType: selectedFile.type
        });
        const uploadedPath = await uploadFileWithSignedUrl(selectedFile.file, apolloClient);
        
        if (!uploadedPath) {
          showNotice('Upload Failed', 'Failed to upload file. Please try again.', 'error');
          setIsUploading(false);
          return;
        }
        
        filePath = uploadedPath;
        logger.log('File uploaded successfully', {
          component: 'Account.raise-query',
          action: 'handleSubmit',
          filePath: filePath
        });
      }

      // Sanitize inputs before submission
      const sanitizedReason = sanitizeMultilineInput(selectedReason);
      const sanitizedDescription = sanitizeMultilineInput(trimmedDescription);

      // Submit ticket with reason, description, and file path
      logger.log('Submitting ticket', {
        component: 'Account.raise-query',
        action: 'handleSubmit',
        selectedReason: sanitizedReason,
        hasFilePath: !!filePath,
        descriptionLength: sanitizedDescription.length
      });
      const ticketResponse = await supportService.addTicket(sanitizedReason, filePath, sanitizedDescription, accessToken);
      
      logger.debug('Ticket response received', {
        component: 'Account.raise-query',
        action: 'handleSubmit',
        hasTicketId: !!ticketResponse?.addTicket?.ticketId
      });
      if (ticketResponse?.addTicket?.ticketId) {
        logger.log('Ticket created successfully', {
          component: 'Account.raise-query',
          action: 'handleSubmit',
          ticketId: ticketResponse.addTicket.ticketId
        });
        
        // Show success modal
        setSuccessModal({
          visible: true,
          ticketId: ticketResponse.addTicket.ticketId
        });

        // Clear form
        setSelectedReason('');
        setDescription('');
        setSelectedFile(null);
        setDescriptionError('');
        setFileError('');
      } else {
        showNotice('Error', 'Failed to create ticket. Please try again.', 'error');
      }
    } catch (error) {
      logger.error('Error submitting ticket', {
        component: 'Account.raise-query',
        action: 'handleSubmit',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      
      // Handle different types of errors
      let errorMessage = 'Failed to submit ticket. Please try again.';
      if (error instanceof Error) {
        if (error.message.includes('Network')) {
          errorMessage = 'Network error. Please check your connection and try again.';
        } else if (error.message.includes('GraphQL')) {
          errorMessage = 'Server error. Please try again later.';
        }
      }
      
      showNotice('Error', errorMessage, 'error');
    } finally {
      setIsSubmitting(false);
      setIsUploading(false);
    }
  };

  const handleSuccessModalClose = () => {
    setSuccessModal({ visible: false, ticketId: '' });
    navigation.goBack();
  };

  const getFileTypeIcon = () => {
    if (!selectedFile) return UploadImage;
    
    switch (selectedFile.type) {
      case 'image':
        return UploadImage; // You could use a specific image icon
      case 'video':
        return UploadImage; // You could use a specific video icon
      default:
        return UploadImage;
    }
  };

  const getFileTypeText = () => {
    if (!selectedFile) return '';
    
    switch (selectedFile.type) {
      case 'image':
        return 'Image';
      case 'video':
        return 'Video';
      case 'document':
        return getFileExtension(selectedFile.name);
      default:
        return 'File';
    }
  };

  const isDescriptionValid =
    description.trim().length >= 10 && description.length <= DESCRIPTION_CHAR_LIMIT;
  const canSubmit =
    selectedReason.trim().length > 0 && isDescriptionValid && !!selectedFile && !isUploading;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
            <Image source={BackImage} style={styles.backIcon} />
            <Text style={styles.headerTitle}>Raise Your Query</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          {/* Choose Reason */}
          <View style={styles.inputSection}>
            <Text style={styles.label}>
              Choose Reason
              <Text style={styles.required}> *</Text>
            </Text>
            <TimeDropdown
              options={reasons}
              selectedValue={selectedReason}
              onValueChange={setSelectedReason}
              placeholder="Choose Reason"
              style={styles.dropdown}
            />
          </View>

          {/* Describe Issues */}
          <View style={styles.inputSection}>
            <Text style={styles.label}>
              Describe your issues here
              <Text style={styles.required}> *</Text>
            </Text>
            <TextInput
              style={styles.textArea}
              placeholder="Write Here......."
              placeholderTextColor={COLORS.supportText}
              multiline
              numberOfLines={6}
              value={description}
              onChangeText={(value) => {
                // Sanitize input to prevent XSS
                const sanitized = sanitizeMultilineInput(value);
                const limited =
                  sanitized.length > DESCRIPTION_CHAR_LIMIT
                    ? sanitized.slice(0, DESCRIPTION_CHAR_LIMIT)
                    : sanitized;
                setDescription(limited);
                if (limited.trim().length > 0 && descriptionError) {
                  setDescriptionError('');
                }
              }}
              textAlignVertical="top"
            />
            <View style={styles.helperRow}>
              <Text style={styles.helperText}>
                {description.length}/{DESCRIPTION_CHAR_LIMIT} characters
              </Text>
              {descriptionError ? <Text style={styles.errorText}>{descriptionError}</Text> : null}
            </View>
          </View>

          {/* Upload Section */}
          <View style={styles.inputSection}>
            <Text style={styles.label}>
              Share the Screenshot or Video here
              <Text style={styles.required}> *</Text>
            </Text>
            {selectedFile ? (
              <View style={styles.filePreviewContainer}>
                <View style={styles.filePreview}>
                  {selectedFile.type === 'image' ? (
                    <Image source={{ uri: selectedFile.uri }} style={styles.imagePreview} />
                  ) : (
                    <View style={styles.fileIcon}>
                      <Image source={getFileTypeIcon()} style={styles.uploadIconImage} />
                    </View>
                  )}
                  <View style={styles.fileInfo}>
                    <Text style={styles.fileName} numberOfLines={1}>
                      {selectedFile.name}
                    </Text>
                    <Text style={styles.fileDetails}>
                      {getFileTypeText()} • {formatFileSize(selectedFile.size)}
                    </Text>
                  </View>
                  <TouchableOpacity 
                    style={styles.removeButton}
                    onPress={removeSelectedFile}
                    disabled={isUploading}
                  >
                    <Text style={styles.removeButtonText}>×</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity style={styles.uploadArea} onPress={handleFileUpload} disabled={isUploading}>
                <View style={styles.uploadIcon}>
                  <Image source={UploadImage} style={styles.uploadIconImage} />
                </View>
                <Text style={styles.uploadText}>Click to Upload or drag and drop</Text>
                <Text style={styles.uploadSubtext}>(Max File size: 25 MB)</Text>
                <Text style={styles.uploadSubtext2}>Supports: Images, Videos, Documents</Text>
              </TouchableOpacity>
            )}
            {fileError ? <Text style={styles.errorText}>{fileError}</Text> : null}
          </View>
        </View>
      </ScrollView>

      {/* Submit Button */}
      <View style={styles.submitSection}>
        <FilledButton
          title={isUploading ? 'Submitting...' : 'Submit'}
          onPress={handleSubmit}
          style={styles.submitButton}
          disabled={isUploading}
        />
        {isUploading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={COLORS.buttonBackground} />
            <Text style={styles.loadingText}>
              {selectedFile ? 'Uploading file and creating ticket...' : 'Creating ticket...'}
            </Text>
          </View>
        )}
      </View>

      {/* Notice Modal */}
      <NoticeModal
        visible={notice.visible}
        onClose={() => setNotice({ visible: false, message: '' })}
        title={notice.title}
        message={notice.message}
        type={notice.type}
      />

      {/* Success Modal */}
      <TicketSuccessModal
        visible={successModal.visible}
        ticketId={successModal.ticketId}
        onClose={handleSuccessModalClose}
      />

      <UploadOptionsModal
        visible={showUploadOptionsModal}
        onPickGallery={handleFileSelection(pickImageFromGallery)}
        onCapturePhoto={handleFileSelection(() => captureMediaFromCamera('photo'))}
        onCaptureVideo={handleFileSelection(() => captureMediaFromCamera('video'))}
        onPickDocument={handleFileSelection(pickFileFromStorage)}
        onCancel={() => setShowUploadOptionsModal(false)}
      />

      {/* Discard Changes Modal */}
      {showDiscardModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.discardModal}>
            <View style={styles.discardModalHeader}>
              <Image source={WarningImage} style={styles.warningIcon} />
              <Text style={styles.discardModalTitle}>Discard Changes?</Text>
            </View>
            
            <View style={styles.discardModalContent}>
              <Text style={styles.discardModalDescription}>
                Your changes haven't been saved.{'\n'}Are you sure you want to exit without saving?
              </Text>
            </View>
            
            <TouchableOpacity 
              style={styles.discardConfirmButton}
              onPress={handleDiscardConfirm}
            >
              <Text style={styles.discardConfirmButtonText}>Exit Without Saving</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.discardCancelButton}
              onPress={handleDiscardCancel}
            >
              <Text style={styles.discardCancelButtonText}>Continue Editing</Text>
            </TouchableOpacity>
          </View>
        </View>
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
    letterSpacing: 0.5,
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
  content: {
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  inputSection: {
    marginBottom: 24,
  },
  label: {
    fontSize: 18,
    fontWeight: '400',
    color: COLORS.titleWhite,
    marginBottom: 12,
  },
  required: {
    color: COLORS.titleWhite,
    fontSize: 18,
  },
  dropdown: {
    backgroundColor: '#1F143B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 16,
  },
  textArea: {
    backgroundColor: '#1F143B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 140,
    color: COLORS.titleWhite,
    fontSize: 16,
    fontFamily: 'System',
  },
  helperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  helperText: {
    color: COLORS.supportText,
    fontSize: 12,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
  },
  uploadArea: {
    backgroundColor: '#1F143B',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    paddingVertical: 40,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 260,
  },
  uploadIcon: {
    width: 44,
    height: 44,
    backgroundColor: '#DBD3FF',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  uploadIconImage: {
    width: 20,
    height: 20,
  },
  uploadText: {
    color: COLORS.textValue,
    fontSize: 14,
    fontWeight: '400',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  uploadSubtext: {
    color: COLORS.supportText,
    fontSize: 14,
    fontWeight: '400',
  },
  uploadSubtext2: {
    color: COLORS.supportText,
    fontSize: 12,
    fontWeight: '400',
    marginTop: 4,
  },
  filePreviewContainer: {
    backgroundColor: '#1F143B',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  filePreview: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  imagePreview: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
  },
  fileIcon: {
    width: 44,
    height: 44,
    backgroundColor: '#DBD3FF',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    color: COLORS.titleWhite,
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  fileSize: {
    color: COLORS.supportText,
    fontSize: 12,
    fontWeight: '400',
  },
  fileDetails: {
    color: COLORS.supportText,
    fontSize: 12,
    fontWeight: '400',
  },
  removeButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FF6B6B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: 'bold',
  },
  submitSection: {
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  submitButton: {
    width: '100%',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  loadingText: {
    color: COLORS.supportText,
    fontSize: 14,
    marginLeft: 8,
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  discardModal: {
    backgroundColor: COLORS.modalBackground,
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 400,
    alignItems: 'center',
  },
  discardModalHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  warningIcon: {
    width: 48,
    height: 48,
    marginBottom: 12,
  },
  discardModalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.titleWhite,
    textAlign: 'center',
  },
  discardModalContent: {
    marginBottom: 24,
  },
  discardModalDescription: {
    fontSize: 16,
    color: COLORS.textWhite,
    textAlign: 'center',
    lineHeight: 22,
  },
  discardConfirmButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  discardConfirmButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  discardCancelButton: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  discardCancelButtonText: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '500',
  },
}); 