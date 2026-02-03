import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CalenderImage, TimeImage } from '../../assets/icons';
import { COLORS } from '../../constants/Colors';
import TimeDropdown from '../ui/dropdown/TimeDropdown';

export interface DateData {
  date: number;
  day: string;
  isSelected: boolean;
}

interface DateTimeSelectorProps {
  selectedDate: number;
  onDateSelect: (date: number) => void;
  startTime: string;
  endTime: string;
  onStartTimeChange: (time: string) => void;
  onEndTimeChange: (time: string) => void;
  dates: DateData[];
  startTimeOptions: string[];
  endTimeOptions: string[];
  monthText?: string;
  resetKey?: number;
}

const DateTimeSelector: React.FC<DateTimeSelectorProps> = ({
  selectedDate,
  onDateSelect,
  startTime,
  endTime,
  onStartTimeChange,
  onEndTimeChange,
  dates,
  startTimeOptions,
  endTimeOptions,
  monthText = 'June 2025',
  resetKey = 0,
}) => {
  return (
    <View style={styles.container}>
      {/* Choose Date Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Choose Date</Text>
          <Image source={CalenderImage} style={styles.calendarIcon} />
        </View>
        
        <Text style={styles.monthText}>{monthText}</Text>
        
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dateScrollContainer}
          style={styles.dateContainer}
        >
          {dates.map((dateItem) => (
            <View key={dateItem.date} style={styles.dateItemContainer}>
              <TouchableOpacity
                style={[
                  styles.dateButton,
                  selectedDate === dateItem.date && styles.selectedDateButton,
                ]}
                onPress={() => onDateSelect(dateItem.date)}
              >
                <Text
                  style={[
                    styles.dateText,
                    selectedDate === dateItem.date && styles.selectedDateText,
                  ]}
                >
                  {dateItem.date}
                </Text>
              </TouchableOpacity>
              <Text
                style={[
                  styles.dayText,
                  selectedDate === dateItem.date && styles.selectedDayText,
                ]}
              >
                {dateItem.day}
              </Text>
            </View>
          ))}
        </ScrollView>
      </View>

      {/* Choose Time Section */}
      <View style={styles.timeSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Choose Time</Text>
          <Image source={TimeImage} style={styles.timeIcon} />
        </View>
        
        <View style={styles.timeContainer}>
          <View style={styles.timeInputContainer}>
            <Text style={styles.timeLabel}>Start Time</Text>
            <TimeDropdown
              placeholder="Select time"
              selectedValue={startTime}
              onValueChange={onStartTimeChange}
              options={startTimeOptions}
              resetKey={resetKey}
            />
          </View>
          
          <View style={styles.timeInputContainer}>
            <Text style={styles.timeLabel}>End Time</Text>
            <TimeDropdown
              placeholder="Select time"
              selectedValue={endTime}
              onValueChange={onEndTimeChange}
              options={endTimeOptions}
              disabled={!startTime}
              resetKey={resetKey}
            />
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  section: {
    marginBottom: 32,
  },
  timeSection: {
    marginBottom: 32,
    zIndex: 1000,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    color: COLORS.titleWhite,
    fontSize: 18,
    fontWeight: '400',
    marginRight: 18,
  },
  calendarIcon: {
    width: 24,
    height: 24,
    tintColor: COLORS.titleWhite,
  },
  timeIcon: {
    width: 24,
    height: 24,
    tintColor: COLORS.titleWhite,
  },
  monthText: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
    marginBottom: 16,
  },
  dateContainer: {
    flexDirection: 'row',
  },
  dateScrollContainer: {
    flexDirection: 'row',
    paddingHorizontal: 0,
    gap: 10,
  },
  dateItemContainer: {
    alignItems: 'center',
    gap: 8,
  },
  dateButton: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#9790B2',
  },
  selectedDateButton: {
    backgroundColor: COLORS.buttonBackground,
  },
  dateText: {
    color: '#000000',
    fontSize: 22,
    fontWeight: '500',
  },
  selectedDateText: {
    color: COLORS.titleWhite,
  },
  dayText: {
    color: COLORS.supportText,
    fontSize: 12,
    fontWeight: '400',
  },
  selectedDayText: {
    color: COLORS.titleWhite,
  },
  timeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
    zIndex: 999,
  },
  timeInputContainer: {
    flex: 1,
    zIndex: 998,
  },
  timeLabel: {
    color: COLORS.titleWhite,
    fontSize: 16,
    fontWeight: '400',
    marginBottom: 8,
  },
});

export default DateTimeSelector; 