import Icon from 'react-native-vector-icons/Ionicons';
import MultiSlider from '@ptomasroos/react-native-multi-slider';
import Slider from '@react-native-community/slider';
import React, { useState } from 'react';
import { Animated, Dimensions, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BackImage } from '../../../assets/icons';
import { COLORS } from '../../../constants/Colors';
import SmFilledButton from '../buttons/SmFilledButton';

const { width } = Dimensions.get('window');

const AGE_MIN = 12;
const PRICE_MIN = 0;
const PRICE_MAX = 5000;
const EXPERIENCE_MIN = 0;

type VerifiedOption = 'all' | 'yes' | 'no';

interface FilterModalProps {
  visible: boolean;
  onClose: () => void;
  expertiseList: Array<{ expertiseId: number; name: string }>;
  filters: {
    ageRange: { min: number; max: number };
    priceRange: { min: number; max: number };
    yearsOfExperienceRange: { min: number; max: number };
    wisetalkVerified: boolean | undefined;
    expertise: number[];
    sort: 'PriceHighToLow' | 'PriceLowToHigh' | 'MostReviewed' | 'AvailabilityEarliestFirst' | 'NewestExperts' | 'MostBooked' | undefined;
  };
  onFilterChange: (filters: FilterModalProps['filters']) => void;
  onReset: () => void;
}

const sortOptions = [
  { display: 'Price : Low to High', value: 'PriceLowToHigh' },
  { display: 'Price : High to Low', value: 'PriceHighToLow' },
  { display: 'Most Booked', value: 'MostBooked' },
  { display: 'Newest Expert', value: 'NewestExperts' },
  { display: 'Most Reviewed', value: 'MostReviewed' },
  { display: 'Availability: Earliest First', value: 'AvailabilityEarliestFirst' },
];

const FilterModal = ({ visible, onClose, expertiseList, filters, onFilterChange, onReset }: FilterModalProps) => {
  const [activeSections, setActiveSections] = useState<string[]>([]);
  const [age, setAge] = useState(Math.max(filters.ageRange.min, AGE_MIN));
  const [experience, setExperience] = useState(Math.max(filters.yearsOfExperienceRange.min, EXPERIENCE_MIN));
  const [price, setPrice] = useState<[number, number]>([
    Math.max(filters.priceRange.min, PRICE_MIN),
    Math.min(filters.priceRange.max, PRICE_MAX),
  ]);
  const [verified, setVerified] = useState<VerifiedOption>(
    filters.wisetalkVerified === undefined ? 'all' : (filters.wisetalkVerified ? 'yes' : 'no')
  );
  const [sort, setSort] = useState<FilterModalProps['filters']['sort']>(filters.sort);
  const [selectedExpertise, setSelectedExpertise] = useState<number[]>(filters.expertise.length ? [...filters.expertise] : []);

  const toggleSection = (section: string) => {
    setActiveSections(prev =>
      prev.includes(section)
        ? prev.filter(s => s !== section)
        : [...prev, section]
    );
  };

  // Animation for sliding in
  const [slideAnim] = useState(new Animated.Value(width));

  const syncWithFilters = React.useCallback(() => {
    setAge(Math.max(filters.ageRange.min, AGE_MIN));
    setExperience(Math.max(filters.yearsOfExperienceRange.min, EXPERIENCE_MIN));
    setPrice([
      Math.max(filters.priceRange.min, PRICE_MIN),
      Math.min(filters.priceRange.max, PRICE_MAX),
    ]);
    setVerified(filters.wisetalkVerified === undefined ? 'all' : (filters.wisetalkVerified ? 'yes' : 'no'));
    setSort(filters.sort);
    setSelectedExpertise(filters.expertise.length ? [...filters.expertise] : []);
  }, [
    filters.ageRange.min,
    filters.priceRange.min,
    filters.priceRange.max,
    filters.wisetalkVerified,
    filters.sort,
    filters.expertise,
    filters.yearsOfExperienceRange.min,
  ]);

  React.useEffect(() => {
    if (visible) {
      setActiveSections([]);
      syncWithFilters();
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 350,
        useNativeDriver: false,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: width,
        duration: 350,
        useNativeDriver: false,
      }).start();
    }
  }, [visible, slideAnim, syncWithFilters]);

  const priceRangeChanged = (values: number[]) => {
    if (!values.length) {
      return;
    }
    setPrice([
      Math.max(values[0] ?? PRICE_MIN, PRICE_MIN),
      Math.min(values[1] ?? PRICE_MAX, PRICE_MAX),
    ]);
  };

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} onPress={onClose} />
        <Animated.View style={[styles.container, { right: slideAnim }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose}>
              <Image source={BackImage} style={{ width: 12, height: 20, tintColor: COLORS.titleWhite }} />
            </TouchableOpacity>
            <Text style={styles.headerText}>Filter & Sorting</Text>
          </View>
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
            {/* Expertise */}
            <AccordionSection
              title="Expertise at"
              expanded={activeSections.includes('expertise')}
              onPress={() => toggleSection('expertise')}
            >
              <View style={styles.sectionContent}>
                {expertiseList.map((item) => (
                  <TouchableOpacity
                    key={item.expertiseId}
                    style={[
                      styles.expertiseTag,
                      selectedExpertise.includes(item.expertiseId) && styles.expertiseTagSelected
                    ]}
                    onPress={() => {
                      setSelectedExpertise(prev => 
                        prev.includes(item.expertiseId)
                          ? prev.filter(id => id !== item.expertiseId)
                          : [...prev, item.expertiseId]
                      );
                    }}
                  >
                    <Text style={[
                      styles.expertiseTagText,
                      selectedExpertise.includes(item.expertiseId) && styles.expertiseTagTextSelected
                    ]}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </AccordionSection>

            {/* Age Range */}
            <AccordionSection
              title="Age Range (yrs.)"
              expanded={activeSections.includes('age')}
              onPress={() => toggleSection('age')}
            >
              <View style={styles.sectionContentColumn}>
                <Text style={styles.sliderValue}>{age}</Text>
                <Slider
                  style={{ width: '100%' }}
                  minimumValue={AGE_MIN}
                  maximumValue={60}
                  step={1}
                  value={age}
                  minimumTrackTintColor={COLORS.buttonBackground}
                  maximumTrackTintColor="#51438A"
                  thumbTintColor={COLORS.buttonTextWhite}
                  onValueChange={setAge}
                />
              </View>
            </AccordionSection>

            {/* Experience Range */}
            <AccordionSection
              title="Experience Range (yrs.)"
              expanded={activeSections.includes('experience')}
              onPress={() => toggleSection('experience')}
            >
              <View style={styles.sectionContentColumn}>
                <Text style={styles.sliderValue}>{experience}</Text>
                <Slider
                  style={{ width: '100%' }}
                  minimumValue={0}
                  maximumValue={40}
                  step={1}
                  value={experience}
                  minimumTrackTintColor={COLORS.buttonBackground}
                  maximumTrackTintColor="#51438A"
                  thumbTintColor={COLORS.buttonTextWhite}
                  onValueChange={setExperience}
                />
              </View>
            </AccordionSection>

            {/* Price Range */}
            <AccordionSection
              title="Price Range"
              expanded={activeSections.includes('price')}
              onPress={() => toggleSection('price')}
            >
              <View style={styles.sectionContentColumn}>
                <View style={styles.priceRangeContainer}>
                  <MultiSlider
                    values={price}
                    sliderLength={width - 60}
                    onValuesChange={priceRangeChanged}
                    min={0}
                    max={5000}
                    step={50}
                    allowOverlap={false}
                    snapped
                    selectedStyle={{
                      backgroundColor: COLORS.buttonBackground,
                    }}
                    unselectedStyle={{
                      backgroundColor: '#51438A',
                    }}
                    containerStyle={{
                      height: 40,
                    }}
                    trackStyle={{
                      height: 2,
                      backgroundColor: COLORS.buttonBackground,
                    }}
                    markerStyle={{
                      height: 18,
                      width: 18,
                      backgroundColor: COLORS.buttonTextWhite,
                      borderWidth: 2,
                      borderColor: COLORS.background,
                    }}
                    pressedMarkerStyle={{
                      height: 16,
                      width: 16,
                    }}
                  />
                </View>
                <View style={styles.priceBoxContainer}>
                  <View style={styles.priceBox}>
                    <Text style={styles.priceLabel}>Min</Text>
                    <Text style={styles.priceValue}>₹ {price[0]}</Text>
                  </View>
                  <View style={styles.priceBox}>
                    <Text style={styles.priceLabel}>Max</Text>
                    <Text style={styles.priceValue}>₹ {price[1]}</Text>
                  </View>
                </View>
              </View>
            </AccordionSection>

            {/* Verified Badge */}
            <AccordionSection
              title="Verified Badge"
              expanded={activeSections.includes('badge')}
                onPress={() => toggleSection('badge')}
            >
              <View style={styles.sectionContentRow}>
                <Text style={styles.radioLabel}>All</Text>
                <TouchableOpacity
                  style={styles.radioCircle}
                onPress={() => setVerified('all')}
                >
                  {verified === 'all' && <View style={styles.selectedRb} />}
                </TouchableOpacity>
                <Text style={[styles.radioLabel, { marginLeft: 12 }]}>Yes</Text>
                <TouchableOpacity
                  style={styles.radioCircle}
                onPress={() => setVerified('yes')}
                >
                  {verified === 'yes' && <View style={styles.selectedRb} />}
                </TouchableOpacity>
                <Text style={[styles.radioLabel, { marginLeft: 12 }]}>No</Text>
                <TouchableOpacity
                  style={styles.radioCircle}
                onPress={() => setVerified('no')}
                >
                  {verified === 'no' && <View style={styles.selectedRb} />}
                </TouchableOpacity>
              </View>
            </AccordionSection>

            {/* Sort By */}
            <AccordionSection
              title="Sort By"
              expanded={activeSections.includes('sort')}
              onPress={() => toggleSection('sort')}
            >
              <View style={styles.sectionContentColumn}>
                {sortOptions.map((option, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.sortOptionRow}
                    onPress={() => setSort(option.value as any)}
                  >
                    <View style={styles.radioCircle}>
                      {sort === option.value && <View style={styles.selectedRb} />}
                    </View>
                    <Text style={styles.sortOptionText}>{option.display}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </AccordionSection>
          </ScrollView>
          <View style={styles.footer}>
            <TouchableOpacity 
              style={styles.resetBtn} 
              onPress={() => {
                setActiveSections([]);
                setAge(AGE_MIN);
                setExperience(EXPERIENCE_MIN);
                setPrice([PRICE_MIN, PRICE_MAX]);
                setVerified('all');
                setSelectedExpertise([]);
                setSort(undefined);
                onReset();
                onClose();
              }}
            >
              <Text style={styles.resetBtnText}>Reset</Text>
            </TouchableOpacity>
            <SmFilledButton
              title="Submit"
              onPress={() => {
                onFilterChange({
                  ageRange: { min: age, max: 80 },
                  priceRange: { min: price[0], max: price[1] },
                  yearsOfExperienceRange: { min: experience, max: 50 },
                  wisetalkVerified: verified === 'all' ? undefined : verified === 'yes',
                  expertise: selectedExpertise,
                  sort: sort,
                });
                onClose();
              }}
              style={styles.submitBtnContainer}
              textStyle={{ fontSize: 18, fontWeight: '500' }}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const AccordionSection = ({ title, expanded, onPress, children }: { title: string, expanded: boolean, onPress: () => void, children: React.ReactNode }) => (
  <View>
    <TouchableOpacity style={styles.accordionHeader} onPress={onPress}>
      <Text style={styles.accordionTitle}>{title}</Text>
      <Icon
        name={expanded ? 'chevron-up' : 'chevron-down'}
        size={20}
        color={COLORS.titleWhite}
      />
    </TouchableOpacity>
    {expanded && <View>{children}</View>}
  </View>
);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16,11,37,0.7)',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  container: {
    width: width,
    backgroundColor: COLORS.background,
    height: '100%',
    position: 'absolute',
    top: 0,
    bottom: 0,
    zIndex: 10,
    paddingTop: 36,
    paddingHorizontal: 24,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 18,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.supportText,
    marginBottom: 12,
  },
  headerText: {
    color: COLORS.buttonTextWhite,
    fontSize: 18,
    fontWeight: '500',
    marginLeft: 12,
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  accordionTitle: {
    color: COLORS.buttonTextWhite,
    fontSize: 16,
    fontWeight: '400',
  },
  sectionContent: {
    paddingVertical: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  expertiseTag: {
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 7,
    marginRight: 10,
    // marginTop: 8,
    backgroundColor: 'transparent',
    minWidth: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expertiseTagText: {
    color: COLORS.titleWhite,
    fontSize: 12,
    fontWeight: '500',
  },
  sectionContentColumn: {
    paddingVertical: 6,
    flexDirection: 'column',
    gap: 6,
  },
  sectionContentRow: {
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  sliderValue: {
    color: COLORS.titleWhite,
    fontSize: 18,
    alignSelf: 'center',
    marginBottom: 8,
  },
  priceRangeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  priceBoxContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    width: '100%',
    paddingHorizontal: 5,
    marginTop: 10,
    gap: 10,
  },
  priceBox: {
    borderWidth: 1,
    borderColor: COLORS.placeholder,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minWidth: 100,
    alignItems: 'flex-start',
    backgroundColor: 'transparent',
  },
  priceLabel: {
    color: COLORS.titleWhite,
    fontSize: 12,
    marginBottom: 2,
  },
  priceValue: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '600',
  },
  radioCircle: {
    height: 22,
    width: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: COLORS.buttonBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedRb: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.buttonBackground,
  },
  radioLabel: {
    color: COLORS.titleWhite,
    fontSize: 16,
  },
  sortOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  sortOptionText: {
    color: COLORS.titleWhite,
    fontSize: 15,
    marginLeft: 8,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 18,
    paddingHorizontal: 0,
    backgroundColor: COLORS.background,
  },
  resetBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.titleWhite,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginRight: 10,
  },
  resetBtnText: {
    color: COLORS.titleWhite,
    fontWeight: '500',
    fontSize: 18,
  },
  submitBtnContainer: {
    flex: 0.3,
    marginLeft: 10,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
  expertiseTagSelected: {
    backgroundColor: COLORS.buttonBackground,
    borderColor: COLORS.buttonBackground,
  },
  expertiseTagTextSelected: {
    color: COLORS.buttonTextWhite,
  },
});

export default FilterModal;
