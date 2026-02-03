export interface UserAvailability {
  endTime: string;
  startTime: string;
  userAvailabilityId: number;
  userId: number;
}

export interface ScheduledSlot {
  id: string;
  date: string;
  time: string;
  userAvailabilityId: number;
  modalDate: string;
}

export interface GetUserAvailabilitiesResponse {
  getUserAvailabilities: UserAvailability[];
}

export interface DeleteAvailabilityResponse {
  deleteAvailability: {
    userAvailabilityId: number;
  };
}

export interface SetAvailabilityResponse {
  setAvailability: {
    userId: number;
    startTime: string;
    endTime: string;
    userAvailabilityId: number;
  };
}

export interface BookedSession {
  scheduledEndsAt: string;
  scheduledStartsAt: string;
}

export interface GetUserAvailabilityResponse {
  getUserAvailability: {
    usesSession: BookedSession[];
  };
}

export interface IAvailabilityService {
  getUserAvailabilities(accessToken: string): Promise<GetUserAvailabilitiesResponse>;
  deleteAvailability(userAvailabilityId: number, accessToken: string): Promise<DeleteAvailabilityResponse>;
  setAvailability(startTime: string, endTime: string, deleteOverlaps: boolean, accessToken: string): Promise<SetAvailabilityResponse>;
  getUserAvailability(availabilityId: number, accessToken: string): Promise<GetUserAvailabilityResponse>;
}

const defaultExport = {
  name: 'availabilityInterface'
};

export default defaultExport; 