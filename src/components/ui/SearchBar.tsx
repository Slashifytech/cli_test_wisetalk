import React from 'react';
import { Image, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { FilterImage } from '../../assets/icons';
import { COLORS } from '../../constants/Colors';

interface SearchBarProps {
  placeholder?: string;
  onFilterPress?: () => void;
  value?: string;
  onChangeText?: (text: string) => void;
  showFilter?: boolean;
}

const SearchBar: React.FC<SearchBarProps> = ({
  placeholder = "Search by expertise, name, etc.",
  onFilterPress,
  value,
  onChangeText,
  showFilter = true
}) => {
  return (
    <View style={styles.searchBar}>
      <TextInput
        style={styles.searchInput}
        placeholder={placeholder}
        placeholderTextColor={COLORS.placeholder}
        value={value}
        onChangeText={onChangeText}
      />
      {showFilter && (
        <TouchableOpacity style={styles.filterButton} onPress={onFilterPress}>
          <Image 
            source={FilterImage} 
            style={{ 
              width: 22, 
              height: 22, 
              tintColor: COLORS.placeholder, 
              transform: [{ rotate: '270deg' }] 
            }} 
          />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#231C3F',
    borderRadius: 16,
    paddingVertical: 4,
    marginBottom: 6,
  },
  searchInput: {
    flex: 1,
    color: COLORS.supportText,
    fontSize: 16,
    marginLeft: 8,
  },
  filterButton: {
    backgroundColor: 'transparent',
    borderRadius: 10,
    padding: 6,
    marginRight: 8,
    marginLeft: 4,
    transform: [{ rotate: '90deg' }],
  },
});

export default SearchBar; 