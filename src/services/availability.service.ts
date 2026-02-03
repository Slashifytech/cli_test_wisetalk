import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import { DeleteAvailabilityResponse, GetUserAvailabilitiesResponse, GetUserAvailabilityResponse, IAvailabilityService, SetAvailabilityResponse } from '../interfaces/availability.interface';

export class AvailabilityService implements IAvailabilityService {
  constructor(private apolloClient: ApolloClient<NormalizedCacheObject>) {}

  private getContext(accessToken: string) {
    return {
      headers: {
        Authorization: accessToken
      }
    };
  }

  async getUserAvailabilities(accessToken: string): Promise<GetUserAvailabilitiesResponse> {
    const { data } = await this.apolloClient.query({
      query: queries.GET_SCHEDULED_SLOTS,
      context: this.getContext(accessToken),
      fetchPolicy: 'network-only' // Ensure we get fresh data
    });
    return data;
  }

  async getUserAvailability(availabilityId: number, accessToken: string): Promise<GetUserAvailabilityResponse> {
    const { data } = await this.apolloClient.query({
      query: queries.GET_USER_AVAILABILITY,
      variables: {
        availabilityId
      },
      context: this.getContext(accessToken),
      fetchPolicy: 'network-only' // Ensure we get fresh data
    });
    return data;
  }

  async deleteAvailability(userAvailabilityId: number, accessToken: string): Promise<DeleteAvailabilityResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.DELETE_AVAILABILITY,
      variables: {
        userAvailabilityId
      },
      context: this.getContext(accessToken)
    });
    return data;
  }

  async setAvailability(startTime: string, endTime: string, deleteOverlaps: boolean, accessToken: string): Promise<SetAvailabilityResponse> {
    const { data } = await this.apolloClient.mutate({
      mutation: queries.SET_AVAILABILITY,
      variables: {
        startTime,
        endTime,
        deleteOverlaps
      },
      context: this.getContext(accessToken)
    });
    return data;
  }
}

const defaultExport = {
  name: 'availabilityService'
};

export default defaultExport; 