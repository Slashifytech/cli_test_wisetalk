import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import { City, Country, GetCitiesResponse, GetCountriesResponse, GetStatesResponse, ILocationService, State } from '../interfaces/location.interface';
import logger from '../utils/logger';

export class LocationService implements ILocationService {
  constructor(private apolloClient: ApolloClient<NormalizedCacheObject>) {}

  async getCountries(): Promise<GetCountriesResponse> {
    logger.log('Fetching countries', {
      component: 'services.location',
      action: 'getCountries'
    });
    const { data } = await this.apolloClient.query({
      query: queries.GET_COUNTRIES,
      fetchPolicy: 'cache-first' // Cache countries since they don't change often
    });
    return data;
  }

  async getStates(countryId: string): Promise<GetStatesResponse> {
    logger.debug('Fetching states', {
      component: 'services.location',
      action: 'getStates',
      countryId
    });
    const { data } = await this.apolloClient.query({
      query: queries.GET_STATES,
      variables: {
        countryId: parseFloat(countryId)
      },
      fetchPolicy: 'network-only' // Always fetch fresh data for states with search
    });
    return data;
  }

  async getCities(stateId: string): Promise<GetCitiesResponse> {
    logger.debug('Fetching cities', {
      component: 'services.location',
      action: 'getCities',
      stateId
    });
    const { data } = await this.apolloClient.query({
      query: queries.GET_CITIES,
      variables: {
        stateId: parseFloat(stateId)
      },
      fetchPolicy: 'cache-first'
    });
    return data;
  }

  // New methods to fetch location data by IDs for prefilling
  async getCountryById(countryId: number): Promise<Country | null> {
    try {
      const { data } = await this.apolloClient.query({
        query: queries.GET_COUNTRIES,
        fetchPolicy: 'cache-first'
      });
      
      const country = data.getCountries.find((c: Country) => c.countryId === countryId);
      return country || null;
    } catch (error) {
      logger.error('Error fetching country by ID', {
        component: 'services.location',
        action: 'getCountryById',
        countryId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return null;
    }
  }

  async getStateById(stateId: number): Promise<State | null> {
    try {
      // First get all countries to find the country ID
      const { data: countriesData } = await this.apolloClient.query({
        query: queries.GET_COUNTRIES,
        fetchPolicy: 'cache-first'
      });
      
      // Then get states for each country to find the matching state
      for (const country of countriesData.getCountries) {
        try {
          const { data: statesData } = await this.apolloClient.query({
            query: queries.GET_STATES,
            variables: { countryId: country.countryId },
            fetchPolicy: 'cache-first'
          });
          
          const state = statesData.getStates.find((s: State) => s.stateId === stateId);
          if (state) {
            return state;
          }
        } catch (error) {
          logger.error('Error fetching states for country', {
            component: 'services.location',
            action: 'getStateById',
            countryId: country.countryId,
            stateId,
            error: error instanceof Error ? error.message : String(error),
            errorStack: error instanceof Error ? error.stack : undefined
          });
        }
      }
      
      return null;
    } catch (error) {
      logger.error('Error fetching state by ID', {
        component: 'services.location',
        action: 'getStateById',
        stateId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return null;
    }
  }

  async getCityById(cityId: number): Promise<City | null> {
    try {
      // First get all countries
      const { data: countriesData } = await this.apolloClient.query({
        query: queries.GET_COUNTRIES,
        fetchPolicy: 'cache-first'
      });
      
      // Then get states for each country
      for (const country of countriesData.getCountries) {
        try {
          const { data: statesData } = await this.apolloClient.query({
            query: queries.GET_STATES,
            variables: { countryId: country.countryId },
            fetchPolicy: 'cache-first'
          });
          
          // Then get cities for each state
          for (const state of statesData.getStates) {
            try {
              const { data: citiesData } = await this.apolloClient.query({
                query: queries.GET_CITIES,
                variables: { stateId: state.stateId },
                fetchPolicy: 'cache-first'
              });
              
              const city = citiesData.getCities.find((c: City) => c.cityId === cityId);
              if (city) {
                return city;
              }
            } catch (error) {
              logger.error('Error fetching cities for state', {
                component: 'services.location',
                action: 'getCityById',
                stateId: state.stateId,
                cityId,
                error: error instanceof Error ? error.message : String(error),
                errorStack: error instanceof Error ? error.stack : undefined
              });
            }
          }
        } catch (error) {
          logger.error('Error fetching states for country', {
            component: 'services.location',
            action: 'getCityById',
            countryId: country.countryId,
            cityId,
            error: error instanceof Error ? error.message : String(error),
            errorStack: error instanceof Error ? error.stack : undefined
          });
        }
      }
      
      return null;
    } catch (error) {
      logger.error('Error fetching city by ID', {
        component: 'services.location',
        action: 'getCityById',
        cityId,
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return null;
    }
  }
}

const defaultExport = {
  name: 'locationService'
};

export default defaultExport; 