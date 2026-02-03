export interface Country {
  countryId: number;
  countryName: string;
  countryCode: string;
}

export interface State {
  stateId: number;
  countryId: number;
  stateName: string;
  stateCode: string;
}

export interface City {
  cityId: number;
  countryId: number;
  stateId: number;
  cityName: string;
  cityCode: string;
}

export interface GetCountriesResponse {
  getCountries: Country[];
}

export interface GetStatesResponse {
  getStates: State[];
}

export interface GetCitiesResponse {
  getCities: City[];
}

export interface ILocationService {
  getCountries(): Promise<GetCountriesResponse>;
  getStates(countryCode: string): Promise<GetStatesResponse>;
  getCities(stateCode: string): Promise<GetCitiesResponse>;
  getCountryById(countryId: number): Promise<Country | null>;
  getStateById(stateId: number): Promise<State | null>;
  getCityById(cityId: number): Promise<City | null>;
}

const defaultExport = {
  name: 'locationInterface'
};

export default defaultExport;