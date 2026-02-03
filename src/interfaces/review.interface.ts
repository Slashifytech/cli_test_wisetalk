export interface AddReviewResponse {
  addReviewToSession: {
    firstName: string;
    lastName: string;
    sessionId: number;
    review: string;
    userReviewId: number;
    stars: number;
  };
}

export interface IReviewService {
  addReview: (sessionId: number, stars: number, review: string, userId: number, accessToken: string) => Promise<AddReviewResponse>;
  getReviewForSession: (variables: GetReviewForSessionVariables, accessToken: string) => Promise<GetReviewForSessionResponse>;
}

export interface SessionReview {
  review: string;
  sessionId: number;
  userReviewId: number;
  createdAt: string;
}

export interface GetReviewForSessionResponse {
  getReviewForSession: SessionReview | null;
}

export interface GetReviewForSessionVariables {
  sessionId: number;
} 