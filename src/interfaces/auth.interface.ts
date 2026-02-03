export interface NoticeState {
  visible: boolean;
  message: string;
  type?: 'error' | 'success' | 'info';
  title?: string;
}

export interface OtpResponse {
  getOtpOnContactNumber?: {
    contactNumber: string;
  };
}

export interface VerifyOtpResponse {
  verifyMobileOtp?: {
    accessToken: string;
    refreshToken: string;
  };
}

export interface UserInfo {
  firstName: string;
  lastName: string;
  email: string;
  dateOfBirth?: string;
  gender?: 'male' | 'female' | 'other' | null;
  countryId?: number;
  stateId?: number;
  cityId?: number;
  city?: string;
  state?: string;
  country?: string;
  isEmailVerified?: boolean;
  profilePicture?: string;
  profileCompletion?: number;
}

export interface UpdateUserInfoResponse {
  updateUserInfo?: UserInfo;
}

export interface EmailOtpResponse {
  getOtpOnEmail?: {
    email: string;
  };
}

export interface VerifyEmailOtpResponse {
  verifyEmailOtp?: {
    email: string;
  };
}

export interface TokenResponse {
  rotateToken?: {
    accessToken: string;
    refreshToken: string;
  };
}

export interface DeleteUserRequest {
  reason: string;
}

export interface DeleteUserResponse {
  deleteUser?: {
    email: string;
  };
}

export interface AuthService {
  getOtp: (contactNumber: string, isWhatsapp: boolean) => Promise<OtpResponse>;
  verifyOtp: (otp: string, contactNumber: string) => Promise<VerifyOtpResponse>;
  updateUserInfo: (userInfo: UserInfo, accessToken: string) => Promise<UpdateUserInfoResponse>;
  getEmailOtp: (email: string, accessToken: string) => Promise<EmailOtpResponse>;
  verifyEmailOtp: (otp: string, email: string) => Promise<VerifyEmailOtpResponse>;
  rotateToken: (refreshToken: string) => Promise<TokenResponse>;
  deleteUser: (reason: string, accessToken: string) => Promise<DeleteUserResponse>;
}

const defaultExport = {
  name: 'authInterface'
};

export default defaultExport; 