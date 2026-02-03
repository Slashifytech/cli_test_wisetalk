import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useAudioRecording } from '../../hooks/useAudioRecording';
import { VoiceRecordingUI } from '../ui/VoiceRecordingUI';
import { COLORS } from '../../constants/Colors';
import Icon from 'react-native-vector-icons/Ionicons';

/**
 * Audio Recording Demo Component
 * 
 * This component demonstrates the new audio recording functionality.
 * It shows how to use the useAudioRecording hook and VoiceRecordingUI component.
 * 
 * Features demonstrated:
 * 1. Tap once to start recording
 * 2. Tap stop button to save recording
 * 3. Tap cancel button to discard recording
 * 4. Visual feedback with timer and waveform
 */
export const AudioRecordingDemo: React.FC = () => {
  const {
    isRecording,
    duration,
    startRecording,
    stopRecording,
    cancelRecording,
  } = useAudioRecording();

  const [recordedFiles, setRecordedFiles] = React.useState<string[]>([]);

  const handleToggleRecording = async () => {
    if (!isRecording) {
      await startRecording();
    } else {
      const result = await stopRecording();
      
      if (result) {
        Alert.alert(
          'Recording Saved',
          `File: ${result.name}\nDuration: ${result.duration}s\nSize: ${result.file.size} bytes`,
          [{ text: 'OK' }]
        );
        setRecordedFiles(prev => [...prev, result.name]);
      }
    }
  };

  const handleStopRecording = async () => {
    const result = await stopRecording();
    
    if (result) {
      Alert.alert(
        'Recording Saved',
        `File: ${result.name}\nDuration: ${result.duration}s\nSize: ${result.file.size} bytes`,
        [{ text: 'OK' }]
      );
      setRecordedFiles(prev => [...prev, result.name]);
    }
  };

  const handleCancel = async () => {
    await cancelRecording();
    Alert.alert('Recording Cancelled', 'The recording was not saved.');
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Audio Recording Demo</Text>
        <Text style={styles.subtitle}>
          Tap the microphone to start/stop recording
        </Text>
      </View>

      <View style={styles.instructionsCard}>
        <View style={styles.instructionRow}>
          <Icon name="mic" size={24} color={COLORS.buttonBackground} />
          <Text style={styles.instructionText}>
            <Text style={styles.bold}>Tap Once</Text> - Start recording
          </Text>
        </View>
        <View style={styles.instructionRow}>
          <Icon name="stop" size={24} color={COLORS.buttonBackground} />
          <Text style={styles.instructionText}>
            <Text style={styles.bold}>Tap Stop</Text> - Save recording
          </Text>
        </View>
        <View style={styles.instructionRow}>
          <Icon name="close" size={24} color="#FF6B6B" />
          <Text style={styles.instructionText}>
            <Text style={styles.bold}>Tap Cancel</Text> - Discard recording
          </Text>
        </View>
      </View>

      <View style={styles.recordingArea}>
        <TouchableOpacity
          style={[styles.micButton, isRecording && styles.micButtonRecording]}
          onPress={handleToggleRecording}
        >
          <Icon 
            name={isRecording ? "stop" : "mic"} 
            size={32} 
            color={isRecording ? '#FF6B6B' : COLORS.textWhite} 
          />
        </TouchableOpacity>
        
        {isRecording && (
          <Text style={styles.recordingText}>Recording... Tap to stop</Text>
        )}
      </View>

      {recordedFiles.length > 0 && (
        <View style={styles.historyCard}>
          <Text style={styles.historyTitle}>
            Recorded Files ({recordedFiles.length})
          </Text>
          {recordedFiles.slice(-5).map((file, index) => (
            <View key={index} style={styles.historyItem}>
              <Icon name="musical-note" size={16} color={COLORS.supportText} />
              <Text style={styles.historyItemText} numberOfLines={1}>
                {file}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Voice Recording UI Overlay */}
      <VoiceRecordingUI
        isRecording={isRecording}
        duration={duration}
        onStop={handleStopRecording}
        onCancel={handleCancel}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 24,
  },
  header: {
    marginBottom: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textWhite,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.supportText,
  },
  instructionsCard: {
    backgroundColor: '#241A52',
    borderRadius: 16,
    padding: 20,
    marginBottom: 32,
    gap: 16,
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  instructionText: {
    fontSize: 14,
    color: COLORS.textValue,
    flex: 1,
  },
  bold: {
    fontWeight: '700',
    color: COLORS.textWhite,
  },
  recordingArea: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  micButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.buttonBackground,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  micButtonRecording: {
    backgroundColor: '#FF6B6B',
    transform: [{ scale: 1.1 }],
  },
  recordingText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '600',
    color: '#FF6B6B',
  },
  historyCard: {
    backgroundColor: '#241A52',
    borderRadius: 16,
    padding: 20,
    marginTop: 32,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textWhite,
    marginBottom: 12,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  historyItemText: {
    fontSize: 14,
    color: COLORS.textValue,
    flex: 1,
  },
});

