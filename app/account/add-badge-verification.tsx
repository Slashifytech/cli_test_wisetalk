import { useApolloClient } from '@apollo/client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DocumentPicker from 'react-native-document-picker';
import * as ImagePicker from 'react-native-image-picker';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'react-native';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    BackHandler,
    Image,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { BackImage, UploadImage } from '../../src/assets/icons';
import FilledButton from '../../src/components/ui/buttons/FilledButton';
import NoticeModal from '../../src/components/ui/modal/NoticeModal';
import { COLORS } from '../../src/constants/Colors';
import { GET_SIGNED_UPLOAD_URL } from '../../src/graphql/queries';
import { NoticeState } from '../../src/interfaces/support.interface';
import { DocumentInfo } from '../../src/interfaces/verification.interface';
import { getVerificationService } from '../../src/services';
import { setUserData } from '../../src/store/slices/userSlice';
import logger from '../../src/utils/logger';

// Utility functions from chat implementation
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
    default:
      return 'application/octet-stream';
  }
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
        component: 'Account.add-badge-verification',
        action: 'uploadFileToS3',
        fileName: file.name
      });
      return true;
    } else {
      logger.error('Failed to upload file to S3', {
        component: 'Account.add-badge-verification',
        action: 'uploadFileToS3',
        fileName: file.name,
        status: response.status,
        statusText: response.statusText
      });
      return false;
    }
  } catch (error) {
    logger.error('Error uploading file to S3', {
      component: 'Account.add-badge-verification',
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
    // console.log('📤 Getting signed URL for:', file.name, 'with type:', contentType);

    const { data } = await apolloClient.query({
      query: GET_SIGNED_UPLOAD_URL,
      variables: { contentMimeType: contentType },
      fetchPolicy: 'no-cache'
    });

    if (!data?.getSignedUploadUrl) {
      logger.error('No signed URL received', {
        component: 'Account.add-badge-verification',
        action: 'uploadFileWithSignedUrl',
        fileName: file.name
      });
      return null;
    }

    const { uploadUrl, path } = data.getSignedUploadUrl;

    const uploadSuccess = await uploadFileToS3(file, uploadUrl, contentType);
    
    if (uploadSuccess) {
      logger.log('File uploaded successfully, returning path', {
        component: 'Account.add-badge-verification',
        action: 'uploadFileWithSignedUrl',
        fileName: file.name,
        path: path
      });
      return path;
    } else {
      logger.error('Failed to upload file to S3', {
        component: 'Account.add-badge-verification',
        action: 'uploadFileWithSignedUrl',
        fileName: file.name
      });
      return null;
    }
  } catch (error) {
    logger.error('Error in uploadFileWithSignedUrl', {
      component: 'Account.add-badge-verification',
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

export default function AddBadgeVerification() {
  const navigation = useNavigation();
  const apolloClient = useApolloClient();
  const dispatch = useDispatch();
  const verificationService = getVerificationService();
  
  const [aadharFile, setAadharFile] = useState<{ 
    name: string; 
    uri: string; 
    file: File; 
    size: number; 
    type: 'image' | 'document';
  } | null>(null);
  
  const [panFile, setPanFile] = useState<{ 
    name: string; 
    uri: string; 
    file: File; 
    size: number; 
    type: 'image' | 'document';
  } | null>(null);
  
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [notice, setNotice] = useState<NoticeState>({ visible: false, message: '' });

  // New state for existing documents
  const [existingAadhar, setExistingAadhar] = useState<DocumentInfo | null>(null);
  const [existingPan, setExistingPan] = useState<DocumentInfo | null>(null);
  const [isCheckingExistingDocs, setIsCheckingExistingDocs] = useState(false);
  const [hasExistingDocuments, setHasExistingDocuments] = useState(false);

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
        
        // Check for existing documents after getting token
        await checkExistingDocuments(token);
      } catch (error) {
        logger.error('Error fetching access token', {
          component: 'Account.add-badge-verification',
          action: 'fetchToken',
          error: error instanceof Error ? error.message : 'Unknown error',
          errorStack: error instanceof Error ? error.stack : undefined
        });
        showNotice('Error', 'Failed to fetch access token. Please try again.', 'error');
      }
    };
    fetchToken();
  }, []);

  // Function to check if documents are already uploaded
  const checkExistingDocuments = async (token: string) => {
    try {
      setIsCheckingExistingDocs(true);
      logger.debug('Checking for existing documents', {
        component: 'Account.add-badge-verification',
        action: 'checkExistingDocuments'
      });
      
      const response = await verificationService.getIdentityProof(token);
      
      if (response?.getIdentityProof) {
        const { aadharCard, panCard } = response.getIdentityProof;
        
        if (aadharCard || panCard) {
          // console.log('📄 Found existing documents:', { aadharCard, panCard });
          setExistingAadhar(aadharCard);
          setExistingPan(panCard);
          setHasExistingDocuments(true);
        } else {
          logger.debug('No existing documents found', {
            component: 'Account.add-badge-verification',
            action: 'checkExistingDocuments'
          });
          setHasExistingDocuments(false);
        }
      }
    } catch (error) {
      logger.error('Error checking existing documents', {
        component: 'Account.add-badge-verification',
        action: 'checkExistingDocuments',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      // Don't show error to user as this is not critical
      setHasExistingDocuments(false);
    } finally {
      setIsCheckingExistingDocs(false);
    }
  };

  const showNotice = (title: string, message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNotice({
      visible: true,
      message,
      type,
      title
    });
  };

  const getFileType = (fileName: string): 'image' | 'document' => {
    const extension = fileName.toLowerCase().split('.').pop();
    if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(extension || '')) {
      return 'image';
    }
    return 'document';
  };

  const pickFileFromStorage = async (): Promise<{ name: string; uri: string; file: File; size: number; type: 'image' | 'document' } | null> => {
    try {
      const result = await DocumentPicker.pick({
        type: [DocumentPicker.types.allFiles],
        copyTo: 'cachesDirectory',
      });

      if (result && result.length > 0) {
        const doc = result[0];
        logger.debug('Document selected', {
          component: 'Account.add-badge-verification',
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
          component: 'Account.add-badge-verification',
          action: 'pickFileFromStorage'
        });
        return null;
      }
      logger.error('Error picking file', {
        component: 'Account.add-badge-verification',
        action: 'pickFileFromStorage',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showNotice('Error', 'Failed to pick file', 'error');
      return null;
    }
  };

  const pickImageFromGallery = async (): Promise<{ name: string; uri: string; file: File; size: number; type: 'image' | 'document' } | null> => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showNotice('Permission needed', 'Please grant camera roll permissions to select images', 'error');
        return null;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsEditing: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        logger.debug('Image selected from gallery', {
          component: 'Account.add-badge-verification',
          action: 'pickImageFromGallery',
          fileName: asset.fileName
        });
        
        const response = await fetch(asset.uri);
        const blob = await response.blob();
        
        // Check file size (25MB limit)
        if (blob.size > 25 * 1024 * 1024) {
          showNotice('File Too Large', 'Please select a file smaller than 25MB', 'error');
          return null;
        }

        const fileName = asset.fileName || `image_${Date.now()}.jpg`;
        const file = new File([blob], fileName, { type: 'image/jpeg' });

        return {
          name: fileName,
          uri: asset.uri,
          file,
          size: blob.size,
          type: 'image'
        };
      }
      return null;
    } catch (error) {
      logger.error('Error picking image from gallery', {
        component: 'Account.add-badge-verification',
        action: 'pickImageFromGallery',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showNotice('Error', 'Failed to pick image from gallery', 'error');
      return null;
    }
  };

  const pickImageFromCamera = async (): Promise<{ name: string; uri: string; file: File; size: number; type: 'image' | 'document' } | null> => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        showNotice('Permission needed', 'Please grant camera permissions to take photos', 'error');
        return null;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsEditing: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        logger.debug('Image captured from camera', {
          component: 'Account.add-badge-verification',
          action: 'pickImageFromCamera',
          fileName: asset.fileName
        });
        
        const response = await fetch(asset.uri);
        const blob = await response.blob();
        
        // Check file size (25MB limit)
        if (blob.size > 25 * 1024 * 1024) {
          showNotice('File Too Large', 'Please select a file smaller than 25MB', 'error');
          return null;
        }

        const fileName = asset.fileName || `camera_photo_${Date.now()}.jpg`;
        const file = new File([blob], fileName, { type: 'image/jpeg' });

        return {
          name: fileName,
          uri: asset.uri,
          file,
          size: blob.size,
          type: 'image'
        };
      }
      return null;
    } catch (error) {
      logger.error('Error capturing image from camera', {
        component: 'Account.add-badge-verification',
        action: 'pickImageFromCamera',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      showNotice('Error', 'Failed to capture image from camera', 'error');
      return null;
    }
  };

  const handleFileUpload = async (cardType: 'aadhar' | 'pan') => {
    Alert.alert(
      'Select File',
      'Choose how you want to add your document',
      [
        {
          text: 'Gallery',
          onPress: async () => {
            const file = await pickImageFromGallery();
            if (file) {
              if (cardType === 'aadhar') {
                setAadharFile(file);
              } else {
                setPanFile(file);
              }
            }
          }
        },
        {
          text: 'Camera',
          onPress: async () => {
            const file = await pickImageFromCamera();
            if (file) {
              if (cardType === 'aadhar') {
                setAadharFile(file);
              } else {
                setPanFile(file);
              }
            }
          }
        },
        {
          text: 'Documents',
          onPress: async () => {
            const file = await pickFileFromStorage();
            if (file) {
              if (cardType === 'aadhar') {
                setAadharFile(file);
              } else {
                setPanFile(file);
              }
            }
          }
        },
        {
          text: 'Cancel',
          style: 'cancel'
        }
      ]
    );
  };

  const removeFile = (cardType: 'aadhar' | 'pan') => {
    if (cardType === 'aadhar') {
      setAadharFile(null);
    } else {
      setPanFile(null);
    }
  };

  const handleSubmit = async () => {
    if (!aadharFile || !panFile) {
      showNotice('Missing Documents', 'Please upload both Aadhar Card and Pan Card to proceed.', 'error');
      return;
    }

    if (!accessToken) {
      showNotice('Error', 'Authentication token not found. Please login again.', 'error');
      return;
    }

    setIsUploading(true);

    try {
      let aadharPath: string | null = null;
      let panPath: string | null = null;
      
      // Upload Aadhar card
      logger.debug('Uploading Aadhar card', {
        component: 'Account.add-badge-verification',
        action: 'handleSubmit',
        fileName: aadharFile.name
      });
      aadharPath = await uploadFileWithSignedUrl(aadharFile.file, apolloClient);
      
      if (!aadharPath) {
        showNotice('Upload Failed', 'Failed to upload Aadhar card. Please try again.', 'error');
        setIsUploading(false);
        return;
      }
      
      logger.log('Aadhar card uploaded successfully', {
        component: 'Account.add-badge-verification',
        action: 'handleSubmit',
        path: aadharPath
      });

      // Upload Pan card
      logger.debug('Uploading Pan card', {
        component: 'Account.add-badge-verification',
        action: 'handleSubmit',
        fileName: panFile.name
      });
      panPath = await uploadFileWithSignedUrl(panFile.file, apolloClient);
      
      if (!panPath) {
        showNotice('Upload Failed', 'Failed to upload Pan card. Please try again.', 'error');
        setIsUploading(false);
        return;
      }
      
      logger.log('Pan card uploaded successfully', {
        component: 'Account.add-badge-verification',
        action: 'handleSubmit',
        path: panPath
      });

      // Submit identity proof with both paths
      logger.log('Submitting identity proof', {
        component: 'Account.add-badge-verification',
        action: 'handleSubmit',
        hasAadharPath: !!aadharPath,
        hasPanPath: !!panPath
      });
      const verificationResponse = await verificationService.uploadIdentityProof(panPath, aadharPath, accessToken);
      
      logger.debug('Verification response received', {
        component: 'Account.add-badge-verification',
        action: 'handleSubmit',
        hasEmail: !!verificationResponse?.uploadIdentityProof?.email,
        wisetalkVerified: verificationResponse?.uploadIdentityProof?.wisetalkVerified || false
      });
      if (verificationResponse?.uploadIdentityProof?.email) {
        logger.log('Identity proof submitted successfully', {
          component: 'Account.add-badge-verification',
          action: 'handleSubmit',
          email: verificationResponse.uploadIdentityProof.email,
          wisetalkVerified: verificationResponse.uploadIdentityProof.wisetalkVerified
        });
        
        // Update user verification status in Redux store
        dispatch(setUserData({
          wisetalkVerified: verificationResponse.uploadIdentityProof.wisetalkVerified,
          wallet: null, // Keep existing wallet data
        }));
        
        showNotice(
          'Success', 
          'Your verification documents have been submitted successfully. We will review them and update your verification status within 2-3 business days.', 
          'success'
        );

        // Clear form
        setAadharFile(null);
        setPanFile(null);
        
        // Navigate back to account page after showing success
        setTimeout(() => {
          navigation.goBack();
        }, 3000);
      } else {
        showNotice('Error', 'Failed to submit verification documents. Please try again.', 'error');
      }
    } catch (error) {
      logger.error('Error submitting verification', {
        component: 'Account.add-badge-verification',
        action: 'handleSubmit',
        error: error instanceof Error ? error.message : 'Unknown error',
        errorStack: error instanceof Error ? error.stack : undefined
      });
      
      // Handle different types of errors
      let errorMessage = 'Failed to submit verification documents. Please try again.';
      if (error instanceof Error) {
        if (error.message.includes('Network')) {
          errorMessage = 'Network error. Please check your connection and try again.';
        } else if (error.message.includes('GraphQL')) {
          errorMessage = 'Server error. Please try again later.';
        }
      }
      
      showNotice('Error', errorMessage, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const renderUploadSection = (
    title: string,
    file: typeof aadharFile,
    onUpload: () => void,
    onRemove: () => void
  ) => (
    <View style={styles.uploadSection}>
      <Text style={styles.uploadTitle}>{title}</Text>
      
      {file ? (
        <View style={styles.filePreviewContainer}>
          <View style={styles.filePreview}>
            {file.type === 'image' ? (
              <Image source={{ uri: file.uri }} style={styles.imagePreview} />
            ) : (
              <View style={styles.fileIcon}>
                <Image source={UploadImage} style={styles.uploadIconImage} />
              </View>
            )}
            <View style={styles.fileInfo}>
              <Text style={styles.fileName} numberOfLines={1}>
                {file.name}
              </Text>
              <Text style={styles.fileDetails}>
                {file.type === 'image' ? 'Image' : 'Document'} • {formatFileSize(file.size)}
              </Text>
            </View>
            <TouchableOpacity 
              style={styles.removeButton}
              onPress={onRemove}
              disabled={isUploading}
            >
              <Text style={styles.removeButtonText}>×</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity 
          style={styles.uploadArea} 
          onPress={onUpload} 
          disabled={isUploading}
        >
          <View style={styles.uploadIcon}>
            <Image source={UploadImage} style={styles.uploadIconImage} />
          </View>
          <Text style={styles.uploadText}>Click to Upload or drag and drop</Text>
          <Text style={styles.uploadSubtext}>(Max File size: 25 MB)</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderExistingDocument = (title: string, document: DocumentInfo | null) => (
    <View style={styles.uploadSection}>
      <Text style={styles.uploadTitle}>{title}</Text>
      {document ? (
        <View style={styles.existingDocumentContainer}>
          <View style={styles.existingDocumentPreview}>
            <Image source={{ uri: document.url }} style={styles.existingDocumentImage} />
            <View style={styles.existingDocumentInfo}>
              <Text style={styles.existingDocumentStatus}>✅ Uploaded & Under Review</Text>
              <Text style={styles.existingDocumentText}>
                Your document has been submitted successfully and is currently under review by our team.
              </Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.noDocumentContainer}>
          <Text style={styles.noDocumentText}>No document uploaded yet</Text>
        </View>
      )}
    </View>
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
    logger.log('Navigating back from add badge verification page', {
      component: 'Account.add-badge-verification',
      action: 'handleBackPress'
    });
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBackPress} style={styles.backButton}>
          <Image source={BackImage} style={styles.backIcon} />
          <Text style={styles.headerTitle}>Add Details For Badge Verification</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollView}>
        {/* Note Section */}
        <View style={styles.noteContainer}>
          <Text style={styles.noteLabel}>Note:</Text>
          <Text style={styles.noteText}>
            Before Filling for verification. Please first complete your Profile 100%
          </Text>
        </View>

        {/* Loading State */}
        {isCheckingExistingDocs && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.buttonBackground} />
            <Text style={styles.loadingText}>Checking existing documents...</Text>
          </View>
        )}

        {/* Existing Documents or Upload Sections */}
        {!isCheckingExistingDocs && (
          <>
            {hasExistingDocuments ? (
              <>
                {/* Show existing documents */}
                {renderExistingDocument('Aadhar Card Status', existingAadhar)}
                {renderExistingDocument('Pan Card Status', existingPan)}
                
                {/* Information message */}
                <View style={styles.waitingMessageContainer}>
                  <Text style={styles.waitingMessageTitle}>Documents Under Review</Text>
                  <Text style={styles.waitingMessageText}>
                    Your verification documents have been submitted and are currently being reviewed by our team. 
                    You will be notified once the verification process is complete. This usually takes 2-3 business days.
                  </Text>
                </View>
              </>
            ) : (
              <>
                {/* Show upload sections */}
                {renderUploadSection(
                  'Upload Aadhar Card',
                  aadharFile,
                  () => handleFileUpload('aadhar'),
                  () => removeFile('aadhar')
                )}

                {renderUploadSection(
                  'Upload Pan Card',
                  panFile,
                  () => handleFileUpload('pan'),
                  () => removeFile('pan')
                )}
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Submit Button */}
      {!isCheckingExistingDocs && !hasExistingDocuments && (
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
                {aadharFile && panFile ? 'Uploading documents and submitting verification...' : 'Submitting verification...'}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Notice Modal */}
      <NoticeModal
        visible={notice.visible}
        onClose={() => setNotice({ visible: false, message: '' })}
        title={notice.title}
        message={notice.message}
        type={notice.type}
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
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 12,
  },
  backButton: {
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backIcon: {
    width: 12,
    height: 20,
    tintColor: COLORS.textWhite,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '500',
    color: COLORS.textWhite,
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  noteContainer: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
  },
  noteLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textWhite,
    marginRight: 8,
  },
  noteText: {
    fontSize: 14,
    color: COLORS.supportText,
    flex: 1,
    lineHeight: 20,
  },
  uploadSection: {
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  uploadTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.textWhite,
    marginBottom: 16,
  },
  uploadArea: {
    backgroundColor: '#1F143B',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    paddingVertical: 48,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 160,
  },
  uploadIcon: {
    width: 48,
    height: 48,
    backgroundColor: '#DBD3FF',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  uploadIconImage: {
    width: 24,
    height: 24,
  },
  uploadText: {
    color: COLORS.textValue,
    fontSize: 14,
    fontWeight: '400',
    marginBottom: 4,
    textAlign: 'center',
  },
  uploadSubtext: {
    color: COLORS.supportText,
    fontSize: 12,
    fontWeight: '400',
    textAlign: 'center',
  },
  filePreviewContainer: {
    backgroundColor: '#1F143B',
    borderRadius: 16,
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
    width: 48,
    height: 48,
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
    color: COLORS.textWhite,
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  fileDetails: {
    color: COLORS.supportText,
    fontSize: 12,
    fontWeight: '400',
  },
  removeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FF6B6B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeButtonText: {
    color: COLORS.textWhite,
    fontSize: 18,
    fontWeight: 'bold',
    lineHeight: 18,
  },
  submitSection: {
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(85, 57, 204, 0.2)',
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
  existingDocumentContainer: {
    backgroundColor: '#1F143B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  existingDocumentPreview: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  existingDocumentImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
  },
  existingDocumentInfo: {
    flex: 1,
  },
  existingDocumentStatus: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  existingDocumentText: {
    color: COLORS.supportText,
    fontSize: 14,
    lineHeight: 20,
  },
  noDocumentContainer: {
    backgroundColor: '#1F143B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 160,
  },
  noDocumentText: {
    color: COLORS.supportText,
    fontSize: 14,
    textAlign: 'center',
  },
  waitingMessageContainer: {
    backgroundColor: '#1F143B',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginTop: 24,
  },
  waitingMessageTitle: {
    color: COLORS.textWhite,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  waitingMessageText: {
    color: COLORS.supportText,
    fontSize: 14,
    lineHeight: 20,
  },
}); 