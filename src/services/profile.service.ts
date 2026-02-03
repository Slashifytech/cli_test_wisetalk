import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import { AllUserReviewsResponse, BlockedUsersListResponse, BlockUserResponse, EditProfilePayload, Expertise, FilterOptions, IProfileService, ReportUserResponse, UnblockUserResponse, UserDetailsResponse, UserProfile } from '../interfaces/profile.interface';
import logger from '../utils/logger';

export class ProfileService implements IProfileService {
  constructor(private apolloClient: ApolloClient<NormalizedCacheObject>) {}

  private getContext(accessToken: string) {
    return {
      headers: {
        Authorization: accessToken
      }
    };
  }

  async getUserProfile(accessToken: string): Promise<{ me?: UserProfile }> {
    const { data } = await this.apolloClient.query({
      query: queries.USER_PROFILE,
      context: this.getContext(accessToken)
    });
    return data;
  }

  async getUserList(accessToken: string, page: number = 1, pageSize: number = 10): Promise<{ getUserListing?: any }> {
    const { data } = await this.apolloClient.query({
      query: queries.GET_USER_LIST,
      variables: { page, pageSize },
      context: this.getContext(accessToken)
    });
    return data;
  }

  async getExpertList(accessToken: string, filters: FilterOptions): Promise<{ getExpertList?: UserProfile[] }> {
    const { data } = await this.apolloClient.query({
      query: queries.GET_EXPERT_LIST,
      context: this.getContext(accessToken),
      variables: {
        ageRange: filters.ageRange,
        priceRange: filters.priceRange,
        yearsOfExperienceRange: filters.yearsOfExperienceRange,
        wisetalkVerified: filters.wisetalkVerified,
        ...(filters.expertise.length > 0 && { expertise: filters.expertise }),
        ...(filters.sort && { sort: filters.sort }),
        pageSize: 30,
      }
    });
    return data;
  }

  async getScheduledSlots(accessToken: string, expertId?: string): Promise<{ getExpertAvailabilities?: any[] }> {
    
    const { data } = await this.apolloClient.query({
      query: queries.GET_SCHEDULED_SLOTS_BY_USER_ID,
      context: this.getContext(accessToken),
      variables: expertId ? { expertId: parseInt(expertId) } : {}
    });
    logger.debug('getScheduledSlots response', {
      component: 'services.profile',
      action: 'getScheduledSlots',
      expertId,
      hasData: !!data?.getExpertAvailabilities,
      slotsCount: data?.getExpertAvailabilities?.length || 0
    });
    return data;
  }

  async getExpertise(): Promise<{ getExpertise?: Expertise[] }> {
    const { data } = await this.apolloClient.query({
      query: queries.GET_EXPERTISE,
    });
    return data;
  }

  async updateUserInfo(payload: EditProfilePayload, accessToken: string): Promise<{ updateUserInfo: UserProfile }> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.EDIT_USER_INFO,
      variables: payload,
      context: this.getContext(accessToken)
    });
    return data;
  }

  async getUserDetails(userId: number, accessToken: string): Promise<UserDetailsResponse> {
    const { data } = await this.apolloClient.query({
      query: queries.GET_USER_DETAILS,
      variables: { userId },
      context: this.getContext(accessToken)
    });
    return data;
  }

  async blockUser(userId: number, accessToken: string): Promise<BlockUserResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.BLOCK_USER,
      variables: { userId },
      context: this.getContext(accessToken)
    });
    return data;
  }

  async getBlockedUsersList(accessToken: string): Promise<BlockedUsersListResponse> {
    const { data } = await this.apolloClient.query({
      query: queries.GET_BLOCKED_USERS_LIST,
      context: this.getContext(accessToken),
      fetchPolicy: 'no-cache' // Ensure we get fresh data
    });
    return data;
  }

  async unblockUser(userId: number, accessToken: string): Promise<UnblockUserResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.UNBLOCK_USER,
      variables: { userId },
      context: this.getContext(accessToken)
    });
    return data;
  }

  async reportUser(reason: string, reportedUserId: number, accessToken: string): Promise<ReportUserResponse> {
    try {
      logger.log('Reporting user', {
        component: 'services.profile',
        action: 'reportUser',
        reason,
        reportedUserId
      });
      
      const { data } = await this.apolloClient.mutate({
        mutation: queries.REPORT_USER,
        variables: { reason, reportedUserId },
        context: this.getContext(accessToken)
      });
      
      logger.debug('Report user response', {
        component: 'services.profile',
        action: 'reportUser',
        hasData: !!data
      });
      
      if (!data) {
        throw new Error('No data received from server');
      }
      
      return data;
    } catch (error) {
      logger.error('GraphQL mutation error', {
        component: 'services.profile',
        action: 'reportUser',
        reportedUserId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  async getAllUserReviews(userId: number, accessToken: string): Promise<AllUserReviewsResponse> {
    const { data } = await this.apolloClient.query({
      query: queries.GET_ALL_USER_REVIEW,
      variables: { userId },
      context: this.getContext(accessToken),
      fetchPolicy: 'no-cache'
    });
    
    if (!data) {
      throw new Error('No data received from server');
    }
    
    return data;
  }
}

const defaultExport = {
  name: 'profileService'
};

export default defaultExport;