import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../constants/Colors';
import { City, Country, State } from '../../../interfaces/location.interface';
import { getLocationService } from '../../../services';
import logger from '../../../utils/logger';

interface LocationPickerModalProps {
  visible: boolean;
  onClose: () => void;
  type: 'country' | 'state' | 'city';
  title: string;
  onSelect: (item: Country | State | City) => void;
  countryId?: string; // Required for state selection
  stateId?: string; // Required for city selection
}

const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  visible,
  onClose,
  type,
  title,
  onSelect,
  countryId,
  stateId,
}) => {
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<(Country | State | City)[]>([]);
  const [filteredItems, setFilteredItems] = useState<(Country | State | City)[]>([]);
  const [error, setError] = useState<string | null>(null);

  const locationService = getLocationService();

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      logger.debug(`Fetching ${type}s`, {
        component: 'components.ui.modal.LocationPickerModal',
        action: 'fetchData',
        type,
        countryId,
        stateId
      });
      
      let response;
      
      switch (type) {
        case 'country':
          logger.debug('Fetching countries', {
            component: 'components.ui.modal.LocationPickerModal',
            action: 'fetchData'
          });
          response = await locationService.getCountries();
          setItems(response.getCountries);
          setFilteredItems(response.getCountries);
          logger.log('Countries fetched', {
            component: 'components.ui.modal.LocationPickerModal',
            action: 'fetchData',
            count: response.getCountries.length
          });
          break;
          
        case 'state':
          if (!countryId) {
            throw new Error('Country code is required for state selection');
          }
          logger.debug('Fetching states for country', {
            component: 'components.ui.modal.LocationPickerModal',
            action: 'fetchData',
            countryId
          });
          response = await locationService.getStates(countryId);
          setItems(response.getStates);
          setFilteredItems(response.getStates);
          logger.log('States fetched', {
            component: 'components.ui.modal.LocationPickerModal',
            action: 'fetchData',
            countryId,
            count: response.getStates.length
          });
          break;
          
        case 'city':
          if (!stateId) {
            throw new Error('State code is required for city selection');
          }
          logger.debug('Fetching cities for state', {
            component: 'components.ui.modal.LocationPickerModal',
            action: 'fetchData',
            stateId
          });
          response = await locationService.getCities(stateId);
          setItems(response.getCities);
          setFilteredItems(response.getCities);
          logger.log('Cities fetched', {
            component: 'components.ui.modal.LocationPickerModal',
            action: 'fetchData',
            stateId,
            count: response.getCities.length
          });
          break;
      }
    } catch (err) {
      logger.error(`Error fetching ${type}s`, {
        component: 'components.ui.modal.LocationPickerModal',
        action: 'fetchData',
        type,
        countryId,
        stateId,
        error: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : undefined
      });
      setError(`Failed to load ${type}s. Please try again.`);
    } finally {
      setLoading(false);
    }
  }, [type, countryId, stateId, locationService]);

  const handleSearch = useCallback((text: string) => {
    logger.debug('Search text changed', {
      component: 'components.ui.modal.LocationPickerModal',
      action: 'handleSearch',
      text,
      type
    });
    setSearchText(text);
    
    // Use client-side filtering for all types
    if (!text.trim()) {
      setFilteredItems(items);
      return;
    }
    
    const filtered = items.filter(item => {
      const name = 'countryName' in item ? item.countryName : 
                  'stateName' in item ? item.stateName : 
                  'cityName' in item ? item.cityName : '';
      return name.toLowerCase().includes(text.toLowerCase());
    });
    
    logger.debug(`Client-side filtered ${type}s`, {
      component: 'components.ui.modal.LocationPickerModal',
      action: 'handleSearch',
      type,
      filteredCount: filtered.length,
      totalCount: items.length
    });
    setFilteredItems(filtered);
  }, [items, type]);

  // Reset and fetch data when modal becomes visible or dependencies change
  useEffect(() => {
    if (visible) {
      setSearchText('');
      setItems([]);
      setFilteredItems([]);
      setError(null);
      fetchData();
    }
  }, [visible, type, countryId, stateId]);

  const handleItemPress = (item: Country | State | City) => {
    onSelect(item);
    onClose();
  };

  const renderItem = ({ item }: { item: Country | State | City }) => {
    const name = 'countryName' in item ? item.countryName : 
                'stateName' in item ? item.stateName : 
                'cityName' in item ? item.cityName : '';
    
    const code = 'countryCode' in item ? ` (${item.countryCode})` : 
                 'stateCode' in item ? ` (${item.stateCode})` :
                 'cityCode' in item ? ` (${item.cityCode})` : '';

    return (
      <TouchableOpacity 
        style={styles.listItem}
        onPress={() => handleItemPress(item)}
      >
        <Text style={styles.listItemText}>{name}{code}</Text>
      </TouchableOpacity>
    );
  };

  const renderEmptyComponent = () => {
    if (loading) {
      return (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.buttonBackground} />
          <Text style={styles.loadingText}>Loading {type}s...</Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchData}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}>
          {searchText ? `No ${type}s found for "${searchText}"` : `No ${type}s available`}
        </Text>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder={`Search ${type}s...`}
              placeholderTextColor={COLORS.placeholder}
              value={searchText}
              onChangeText={handleSearch}
              autoCorrect={false}
            />
          </View>

          {/* List */}
          <FlatList
            data={filteredItems}
            keyExtractor={(item, index) => {
              // Use type prefix + id + index to ensure uniqueness
              if ('countryId' in item) return `country-${(item as Country).countryId}-${index}`;
              if ('stateId' in item) return `state-${(item as State).stateId}-${index}`;
              if ('cityId' in item) return `city-${(item as City).cityId}-${index}`;
              return `unknown-${index}`;
            }}
            renderItem={renderItem}
            style={styles.list}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={renderEmptyComponent}
            keyboardShouldPersistTaps="handled"
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 11, 37, 0.95)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: '#170E3B',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    minHeight: '60%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '500',
  },
  closeButton: {
    padding: 4,
  },
  closeButtonText: {
    color: COLORS.titleWhite,
    fontSize: 20,
    fontWeight: 'bold',
  },
  searchContainer: {
    padding: 20,
    paddingBottom: 10,
  },
  searchInput: {
    backgroundColor: COLORS.inputBackground,
    color: COLORS.textWhite,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    fontSize: 16,
  },
  list: {
    flex: 1,
    paddingHorizontal: 20,
  },
  listItem: {
    paddingVertical: 16,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  listItemText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    color: COLORS.supportText,
    fontSize: 16,
    marginTop: 12,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: COLORS.buttonBackground,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: COLORS.buttonTextWhite,
    fontSize: 14,
    fontWeight: '500',
  },
  emptyText: {
    color: COLORS.supportText,
    fontSize: 16,
    textAlign: 'center',
  },
});

export default LocationPickerModal; 