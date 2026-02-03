import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';

interface UploadOptionsModalProps {
  visible: boolean;
  onPickGallery: () => void;
  onCapturePhoto: () => void;
  onCaptureVideo: () => void;
  onPickDocument: () => void;
  onCancel: () => void;
  title?: string;
  subtitle?: string;
}

const UploadOptionsModal: React.FC<UploadOptionsModalProps> = ({
  visible,
  onPickGallery,
  onCapturePhoto,
  onCaptureVideo,
  onPickDocument,
  onCancel,
  title = 'Select File',
  subtitle = 'Choose how you want to add a file',
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          <TouchableOpacity style={styles.button} onPress={onPickGallery}>
            <Text style={styles.buttonText}>Gallery (Photo/Video)</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={onCapturePhoto}>
            <Text style={styles.buttonText}>Camera (Photo)</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={onCaptureVideo}>
            <Text style={styles.buttonText}>Camera (Video)</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={onPickDocument}>
            <Text style={styles.buttonText}>Documents</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.button, styles.cancelButton]} onPress={onCancel}>
            <Text style={styles.buttonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: '80%',
    backgroundColor: COLORS.modalBackground,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  title: {
    color: COLORS.textWhite,
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    color: COLORS.textWhite,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  button: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    width: '100%',
    marginTop: 12,
  },
  buttonText: {
    color: COLORS.textWhite,
    fontWeight: '600',
    fontSize: 18,
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});

export default UploadOptionsModal;


