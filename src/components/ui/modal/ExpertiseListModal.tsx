import React from 'react';
import { FlatList, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { Expertise } from '../../../interfaces/profile.interface';
import Chip from '../chips/Chip';

interface ExpertiseListModalProps {
  visible: boolean;
  onClose: () => void;
  expertiseList: Expertise[];
  selectedExpertise?: number[];
  onExpertiseClick?: (expertiseId: number) => void;
}

const ExpertiseListModal: React.FC<ExpertiseListModalProps> = ({
  visible,
  onClose,
  expertiseList,
  selectedExpertise = [],
  onExpertiseClick,
}) => {
  const renderExpertiseItem = ({ item }: { item: Expertise }) => {
    const isSelected = selectedExpertise.includes(item.expertiseId);
    
    return (
      <View style={styles.expertiseItem}>
        <TouchableOpacity
          onPress={() => onExpertiseClick?.(item.expertiseId)}
          disabled={!onExpertiseClick}
        >
          <Chip
            label={item.name}
            style={isSelected ? [styles.expertiseChip, styles.selectedExpertiseChip] : styles.expertiseChip}
            textStyle={isSelected ? [styles.expertiseText, styles.selectedExpertiseText] : styles.expertiseText}
          />
        </TouchableOpacity>
      </View>
    );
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
            <Text style={styles.modalTitle}>All Expertise Categories</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>
          
          <FlatList
            data={expertiseList}
            renderItem={renderExpertiseItem}
            keyExtractor={(item) => `expertise-${item.expertiseId}`}
            contentContainerStyle={styles.listContainer}
            showsVerticalScrollIndicator={false}
            numColumns={2}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No expertise categories available</Text>
              </View>
            }
          />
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
    maxHeight: '80%',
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
  closeButtonText: {
    color: COLORS.titleWhite,
    fontSize: 20,
    fontWeight: '600',
  },
  listContainer: {
    padding: 20,
  },
  expertiseItem: {
    flex: 1,
    margin: 4,
  },
  expertiseChip: {
    backgroundColor: 'transparent',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  selectedExpertiseChip: {
    backgroundColor: COLORS.buttonBackground,
    borderColor: COLORS.buttonBackground,
  },
  expertiseText: {
    color: COLORS.textValue,
    fontSize: 14,
    fontWeight: '500',
  },
  selectedExpertiseText: {
    color: COLORS.textWhite,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: COLORS.supportText,
    fontSize: 16,
    textAlign: 'center',
  },
});

export default ExpertiseListModal;
