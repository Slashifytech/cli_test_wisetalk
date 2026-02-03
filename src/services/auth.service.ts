import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import {
    DeleteUserResponse,
    EmailOtpResponse,
    AuthService as IAuthService,
    OtpResponse,
    TokenResponse,
    UpdateUserInfoResponse,
    UserInfo,
    VerifyEmailOtpResponse,
    VerifyOtpResponse
} from '../interfaces/auth.interface';

export class AuthService implements IAuthService {
  private apolloClient: ApolloClient<NormalizedCacheObject>;

  constructor(apolloClient: ApolloClient<NormalizedCacheObject>) {
    this.apolloClient = apolloClient;
  }

  async getOtp(contactNumber: string, isWhatsapp: boolean): Promise<OtpResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.GET_OTP,
      variables: {
        contactNumber,
        isWhatsapp,
      }
    });
    return data;
  }

  async verifyOtp(otp: string, contactNumber: string): Promise<VerifyOtpResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.VERIFY_OTP,
      variables: {
        otp,
        contactNumber
      }
    });
    return data;
  }

  async updateUserInfo(userInfo: UserInfo, accessToken: string): Promise<UpdateUserInfoResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.UPDATE_USER_INFO,
      variables: userInfo,
      context: {
        headers: {
          Authorization: accessToken
        }
      }
    });
    return data;
  }

  async getEmailOtp(email: string, accessToken: string): Promise<EmailOtpResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.GET_OTP_ON_EMAIL,
      variables: { email },
      context: {
        headers: {
          Authorization: accessToken
        }
      }
    });
    return data;
  }

  async verifyEmailOtp(otp: string, email: string): Promise<VerifyEmailOtpResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.VERIFY_EMAIL_OTP,
      variables: { otp, email }
    });
    return data;
  }

  async rotateToken(refreshToken: string): Promise<TokenResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.ROTATE_TOKEN,
      context: {
        headers: {
          'Refresh-Token': refreshToken
        }
      }
    });
    return data;
  }

  async deleteUser(reason: string, accessToken: string): Promise<DeleteUserResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.DELETE_USER,
      variables: {
        reason
      },
      context: {
        headers: {
          Authorization: accessToken
        }
      }
    });
    return data;
  }
}

const defaultExport = {
  name: 'authService'
};

export default defaultExport; 