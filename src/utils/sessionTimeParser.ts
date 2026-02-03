/**
 * Parses session time and date strings to calculate session start/end times and duration
 * 
 * @param timeString - Time string in format "11:00 AM - 11:15 AM"
 * @param dateString - Date string in format "December 21 2025 ( Sun )"
 * @returns Object containing startDate, endDate, and durationInMinutes, or null if parsing fails
 */
export interface ParsedSessionTime {
  startDate: Date;
  endDate: Date;
  durationInMinutes: number;
}

export const parseSessionTime = (
  timeString: string,
  dateString: string
): ParsedSessionTime | null => {
  try {
    // Parse time string: "11:00 AM - 11:15 AM"
    const timeMatch = timeString.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))\s*-\s*(\d{1,2}:\d{2}\s*(?:AM|PM))/);
    
    if (!timeMatch) {
      return null;
    }
    
    const startTimeStr = timeMatch[1].trim(); // "11:00 AM"
    const endTimeStr = timeMatch[2].trim();   // "11:15 AM"
    
    // Parse date string: "December 21 2025 ( Sun )"
    const dateMatch = dateString.match(/(\w+)\s+(\d+)\s+(\d+)/);
    
    if (!dateMatch) {
      return null;
    }
    
    const monthName = dateMatch[1]; // "December"
    const day = parseInt(dateMatch[2]); // 21
    const year = parseInt(dateMatch[3]); // 2025
    
    // Convert month name to number
    const monthMap: { [key: string]: number } = {
      'January': 0, 'February': 1, 'March': 2, 'April': 3,
      'May': 4, 'June': 5, 'July': 6, 'August': 7,
      'September': 8, 'October': 9, 'November': 10, 'December': 11
    };
    const month = monthMap[monthName] ?? 0;
    
    // Parse start time
    const startTimeParts = startTimeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/);
    if (!startTimeParts) {
      return null;
    }
    
    let startHours = parseInt(startTimeParts[1]);
    const startMinutes = parseInt(startTimeParts[2]);
    const startPeriod = startTimeParts[3];
    
    if (startPeriod === 'PM' && startHours !== 12) {
      startHours += 12;
    } else if (startPeriod === 'AM' && startHours === 12) {
      startHours = 0;
    }
    
    // Parse end time
    const endTimeParts = endTimeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/);
    if (!endTimeParts) {
      return null;
    }
    
    let endHours = parseInt(endTimeParts[1]);
    const endMinutes = parseInt(endTimeParts[2]);
    const endPeriod = endTimeParts[3];
    
    if (endPeriod === 'PM' && endHours !== 12) {
      endHours += 12;
    } else if (endPeriod === 'AM' && endHours === 12) {
      endHours = 0;
    }
    
    // Create Date objects
    const startDate = new Date(year, month, day, startHours, startMinutes);
    const endDate = new Date(year, month, day, endHours, endMinutes);
    
    // Calculate duration in minutes
    const diffMs = endDate.getTime() - startDate.getTime();
    const durationInMinutes = Math.round(diffMs / (1000 * 60));
    
    return {
      startDate,
      endDate,
      durationInMinutes
    };
  } catch (error) {
    console.log('Error parsing session time', {
      component: 'sessionTimeParser',
      action: 'parseSessionTime',
      error: error instanceof Error ? error.message : 'Unknown error',
      errorStack: error instanceof Error ? error.stack : undefined
    });
    return null;
  }
};

