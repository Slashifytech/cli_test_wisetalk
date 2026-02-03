import { useDispatch, useSelector } from 'react-redux';
import { UserAvailability } from '../interfaces/availability.interface';
import {
    addAvailability,
    clearAvailabilities,
    removeAvailability,
    setAvailabilities,
    setError,
    setLoading,
} from '../store/slices/availabilitySlice';
import { RootState } from '../store/store';

/**
 * Custom hook for managing availability data in Redux store
 * Provides easy access to availability state and actions
 * 
 * @returns Object containing availability state, actions, and helper functions
 * 
 * @example
 * const { availabilities, availabilityIds, setAvailabilities } = useAvailability();
 * 
 * // Access all availability IDs
 * console.log('All availability IDs:', availabilityIds);
 * 
 * // Get specific availability by ID
 * const availability = getAvailabilityById(123);
 * 
 * // Add new availability
 * addAvailability(newAvailabilityData);
 */
export const useAvailability = () => {
  const dispatch = useDispatch();
  const availabilityState = useSelector((state: RootState) => state.availability);

  return {
    // State
    availabilities: availabilityState.availabilities,
    loading: availabilityState.loading,
    error: availabilityState.error,
    lastFetched: availabilityState.lastFetched,
    
    // Actions
    setAvailabilities: (availabilities: UserAvailability[]) => 
      dispatch(setAvailabilities(availabilities)),
    addAvailability: (availability: UserAvailability) => 
      dispatch(addAvailability(availability)),
    removeAvailability: (availabilityId: number) => 
      dispatch(removeAvailability(availabilityId)),
    setLoading: (loading: boolean) => 
      dispatch(setLoading(loading)),
    setError: (error: string) => 
      dispatch(setError(error)),
    clearAvailabilities: () => 
      dispatch(clearAvailabilities()),
    
    // Computed values
    availabilityIds: availabilityState.availabilities.map(a => a.userAvailabilityId),
    hasAvailabilities: availabilityState.availabilities.length > 0,
    
    // Helper functions
    getAvailabilityById: (id: number): UserAvailability | undefined => 
      availabilityState.availabilities.find(a => a.userAvailabilityId === id),
  };
};

export default useAvailability; 