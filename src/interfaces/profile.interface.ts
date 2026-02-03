export interface NoticeState {
  visible: boolean;
  message: string;
  type?: 'success' | 'error' | 'info';
  title?: string;
}

export interface Expertise {
  expertiseId: number;
  name: string;
}

export interface Wallet {
  walletId: string;
  amount: number | null;
  currency: string;
  blockedAmount: number | null;
  withdrawalAmount: number | null;
}

export interface UserProfile {
  userId?: string | null;
  firstName: string | null;
  lastName: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  email: string | null;
  isEmailVerified?: boolean;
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
  completeProfilePath?: string | null;
  profilePicture?: {
    url: string;
    path: string;
  } | null;
  wallet?: Wallet[] | null;
}

export interface UserProfileResponse {
  me?: UserProfile;
}

export interface UserDetails {
  userId: number;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  email: string;
  contactNumber: string;
  countryCode: string;
  profileCompletion: number;
  bio: string;
  cityId: number;
  city: string;
  stateId: number;
  state: string;
  countryId: number;
  country: string;
  designation: string;
  yearsOfExperience: number;
  currentOrganization: string;
  expertise: Expertise[];
  linkedinLink: string;
  websiteLink: string;
  xLink: string;
  youtubeLink: string;
  instagramLink: string;
  facebookLink: string;
  chatRate: number;
  videoRate: number;
  wisetalkVerified: boolean;
  totalReviews: number;
  profilePicture?: {
    url: string;
    path: string;
  } | null;
}

export interface UserDetailsResponse {
  getUserDetails: UserDetails;
}

export interface BlockUserResponse {
  blockUser: {
    userId: number;
  };
}

export interface BlockedUser {
  firstName: string;
  lastName: string;
  expertise: Expertise[];
  rating: number;
  userId: number;
  wisetalkVerified: boolean;
  yearsOfExperience: number;
  city: string;
  state: string;
  cityId: number;
  countryId: number;
  stateId: number;
  profilePicture?: {
    url: string;
    path: string;
  } | null;
}

export interface BlockedUsersListResponse {
  getBlockedUsers: {
    users: BlockedUser[];
  };
}

export interface UnblockUserResponse {
  unblockUser: {
    userId: number;
  };
}

export interface ReportUserResponse {
  reportUser: {
    success: boolean;
  };
}

export interface UserReview {
  userReviewId: number;
  review: string;
  stars: number;
  createdAt: string;
  sessionId: number;
  posterId: number;
  firstName: string;
  lastName: string;
  wisetalkVerified: boolean;
  avatar?: {
    url: string;
    path: string;
  } | null;
}

export interface AllUserReviewsResponse {
  getAllUserReview: UserReview[];
}

export interface Expert {
  id: number;
  name: string;
  avatar: string;
  rating: number;
  title: string;
  location: string;
  expertise: string;
  wisetalkVerified: boolean;
}

export interface FilterOptions {
  ageRange: { min: number; max: number };
  priceRange: { min: number; max: number };
  yearsOfExperienceRange: { min: number; max: number };
  wisetalkVerified: boolean | undefined;
  expertise: number[];
  sort: 'PriceHighToLow' | 'PriceLowToHigh' | 'MostReviewed' | 'AvailabilityEarliestFirst' | 'NewestExperts' | 'MostBooked' | undefined;
}

export interface UserListResponse {
  getUserList?: Expert[];
}

export interface ExpertListResponse {
  getExpertList?: Expert[];
}

export interface IProfileService {
  getUserProfile: (accessToken: string) => Promise<{ me?: UserProfile }>;
  getUserList: (accessToken: string, page?: number, pageSize?: number) => Promise<{ getUserListing?: any }>;
  getExpertList: (accessToken: string, filters: FilterOptions) => Promise<{ getExpertList?: UserProfile[] }>;
  getScheduledSlots: (accessToken: string, expertId?: string) => Promise<{ getExpertAvailabilities?: any[] }>;
  getExpertise: () => Promise<{ getExpertise?: Expertise[] }>;
  updateUserInfo: (payload: EditProfilePayload, accessToken: string) => Promise<{ updateUserInfo: UserProfile }>;
  getUserDetails: (userId: number, accessToken: string) => Promise<UserDetailsResponse>;
  blockUser: (userId: number, accessToken: string) => Promise<BlockUserResponse>;
  getBlockedUsersList: (accessToken: string) => Promise<BlockedUsersListResponse>;
  unblockUser: (userId: number, accessToken: string) => Promise<UnblockUserResponse>;
  reportUser: (reason: string, reportedUserId: number, accessToken: string) => Promise<ReportUserResponse>;
  getAllUserReviews: (userId: number, accessToken: string) => Promise<AllUserReviewsResponse>;
}

export interface EditProfilePayload {
  firstName: string;
  lastName: string;
  gender: string;
  email: string;
  dateOfBirth?: string;
  bio?: string;
  cityId?: number;
  stateId?: number;
  countryId?: number;
  designation?: string;
  yearsOfExperience?: number;
  currentOrganization?: string;
  expertise: number[]; // Array of expertise IDs
  linkedinLink?: string;
  xLink?: string;
  youtubeLink?: string;
  instagramLink?: string;
  facebookLink?: string;
  chatRate?: number;
  videoRate?: number;
  profilePicture?: string;
  contactNumber?: string;
  otherLink?: string;
} 

const defaultExport = {
  name: 'profileInterface'
};

export default defaultExport;