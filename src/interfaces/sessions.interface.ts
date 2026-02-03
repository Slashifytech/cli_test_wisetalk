export interface ApiSession {
  firstName: string;
  isExpert: boolean;
  lastName: string;
  scheduledEndsAt: string;
  scheduledStartsAt: string;
  sessionType: string;
  status: string;
  userSessionId: number;
  clientId: number;
  expertId: number;
  wisetalkVerified: boolean;
  totalReviews: number;
  avatar?: {
    path: string;
    url: string;
  };
  paymentTxn?: {
    paymentTxnId: number;
    amount: number;
    platformFee: number;
    paymentTitle: string;
    currency: string;
    paymentStatus: string;
    createdAt: string;
    updatedAt: string;
    paymentMethod: string;
    uniqueTxnId: string;
  };
  refundTxn?: {
    paymentTxnId: number;
    amount: number;
    platformFee: number;
    paymentTitle: string;
    currency: string;
    paymentStatus: string;
    createdAt: string;
    updatedAt: string;
    paymentMethod: string;
    uniqueTxnId: string;
  };
}

export interface SessionMetaData {
  id: string;
  name: string;
  avatar: string;
  date: string;
  time: string;
  type: string;
  sessionId: string;
  rating: number;
  status: 'upcoming' | 'past';
  sessionStatus?: string; // The actual session status from API (completed, cancelled, etc.)
  myId?: number; //the one started the call
  otherUserId?: number; //the one getting or connecting to the caller
  clientId: number;
  expertId: number;
  durationInMins?: number;
}

export interface SessionSliceData {
  sessions : SessionMetaData[];
  currentSession : SessionMetaData | undefined;
}

export interface GetAllUserSessionsResponse {
  getAllUserSessions: {
    page: number;
    pageSize: number;
    total: number;
    sessions: ApiSession[];
  };
}

export interface PaymentTxn {
  paymentStatus: string;
  paymentMethod: string;
  currency: string;
  amount: number;
  platformFee: number;
  uniqueTxnId: string | null;
  createdAt: string;
}

export interface SessionDetails {
  userSessionId: number;
  clientId: number;
  expertId: number;
  sessionType: string;
  status: string;
  scheduledStartsAt: string;
  scheduledEndsAt: string;
  firstName: string;
  lastName: string;
  totalReviews: number;
  isExpert: boolean;
  wisetalkVerified: boolean;
  avatar?: {
    path: string;
    url: string;
  };
  paymentTxn: PaymentTxn;
  refundTxn?: PaymentTxn;
}

export interface GetSessionResponse {
  getSession: SessionDetails;
}

export interface Session {
  id: string;
  name: string;
  avatar: string;
  date: string;
  time: string;
  type: string;
  sessionId: string;
  rating: number;
  status: 'upcoming' | 'past';
}

export interface CreateUserSessionResponse {
  createUserSession: {
    expertId: number;
    firstName: string;
    lastName: string;
    sessionType: string;
    status: string;
    userSessionId: number;
  };
}

export interface CreateUserSessionVariables {
  sessionType: 'Video' | 'Text';
  startsAt?: string;
  durationInMins?: number;
  expertId: number;
}

export interface CancelSessionResponse {
  cancelSession: {
    userSessionId: number;
  };
}

export interface UpdateSessionResponse {
  updateSession: {
    userSessionId: number;
    scheduledStartsAt: string;
  };
}

export interface ISessionsService {
  getAllUserSessions: (accessToken: string, upcoming?: boolean, page?: number, pageSize?: number) => Promise<GetAllUserSessionsResponse>;
  getSession: (sessionId: number, accessToken: string) => Promise<GetSessionResponse>;
  createUserSession: (variables: CreateUserSessionVariables, accessToken: string) => Promise<CreateUserSessionResponse>;
  cancelSession: (sessionId: number, accessToken: string) => Promise<CancelSessionResponse>;
  updateSession: (sessionId: number, startsAt: string, accessToken: string) => Promise<UpdateSessionResponse>;
}

const defaultExport = {
  name: 'sessionsInterface'
};

export default defaultExport; 