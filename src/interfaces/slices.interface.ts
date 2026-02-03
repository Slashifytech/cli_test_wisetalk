import { UserAvailability } from './availability.interface';
import { Expertise } from './profile.interface';

export interface AuthState {
  isAuthenticated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  loading: boolean;
  error: string | null;
  isCompletingLogin: boolean;
}

export interface UserState {
  userId?: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  isEmailVerified: boolean;
  bio?: string | null;
  cityId?: number | null;
  stateId?: number | null;
  countryId?: number | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  designation?: string | null;
  yearsOfExperience?: number | null;    
  currentOrganization?: string | null;
  expertise?: Expertise[] | null;
  linkedinLink?: string | null;
  websiteLink?: string | null;
  xLink?: string | null;
  youtubeLink?: string | null;
  instagramLink?: string | null;
  facebookLink?: string | null;
  chatRate?: number | null;
  videoRate?: number | null;
  totalReviews?: number | null;
  wisetalkVerified?: boolean | null;
  profileCompletion?: number | null;
  profilePicture?: {
    url: string;
    path: string;
  } | null;
  wallet?: {
    walletId: string;
    amount: number | null;
    currency: string;
    blockedAmount: number | null;
    withdrawalAmount: number | null;
  }[] | null;
}

export interface AvailabilityState {
  availabilities: UserAvailability[];
  loading: boolean;
  error: string | null;
  lastFetched: string | null;
}

export interface Credentials {
  accessToken: string;
  refreshToken: string;
}

const defaultExport = {
  name: 'slicesInterface'
};

export default defaultExport; 