export interface AppDetailsInput {
  platform: string;
}

export interface AppDetails {
  appDetailsId: number;
  version: string;
  platform: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface AppDetailsResponse {
  getAppDetails: AppDetails;
}

export interface VersionCheckResult {
  updateRequired: boolean;
  appDetails: AppDetails | null;
}

const defaultExport = {
  name: 'appInterface'
};

export default defaultExport;
