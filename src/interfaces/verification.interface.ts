export interface UploadIdentityProofResponse {
  uploadIdentityProof: {
    wisetalkVerified: boolean;
    email?: string;
  };
}

export interface DocumentInfo {
  path: string;
  url: string;
}

export interface GetIdentityProofResponse {
  getIdentityProof: {
    aadharCard: DocumentInfo | null;
    panCard: DocumentInfo | null;
  };
}

export interface IVerificationService {
  uploadIdentityProof: (panCard: string | null, aadharCard: string | null, accessToken: string) => Promise<UploadIdentityProofResponse>;
  getIdentityProof: (accessToken: string) => Promise<GetIdentityProofResponse>;
} 