export interface AddTicketResponse {
  addTicket: {
    ticketId: string;
  };
}

export interface GetTicketsResponse {
  getTickets: {
    tickets: Ticket[];
  };
}

export interface GetBugsResponse {
  getBugs: {
    bugs: Bug[];
  };
}

export interface Bug {
  bugId: string;
  description: string;
  reason: string;
  userId: string;
  media: {
    path: string;
    url: string;
  } | null;
  createdAt: string;
  status: string;
  resolutionDescription: string;
}

export interface Ticket {
  ticketId: string;
  description: string;
  resolutionDescription: string;
  reason: string;
  userId: string;
  media: {
    path: string;
    url: string;
  } | null;
  status: string;
  createdAt: string;
}

export interface AddBugResponse {
  addBug: {
    bugId: string;
    userId: string;
  };
}

export interface CreateRefundRequestResponse {
  createRefundRequest: {
    success: boolean;
    message: string;
  };
}

export interface CreateRefundRequestVariables {
  comment: string;
  sessionId: number;
}

export interface ISupportService {
  addTicket: (reason: string, path: string, description: string, accessToken: string) => Promise<AddTicketResponse>;
  getTickets: (pageSize: number, page: number, accessToken: string) => Promise<GetTicketsResponse>;
  getBugs: (pageSize: number, page: number, accessToken: string) => Promise<GetBugsResponse>;
  addBug: (path: string, description: string, accessToken: string) => Promise<AddBugResponse>;
  createRefundRequest: (variables: CreateRefundRequestVariables, accessToken: string) => Promise<CreateRefundRequestResponse>;
}

export interface NoticeState {
  visible: boolean;
  message: string;
  type?: 'success' | 'error' | 'info';
  title?: string;
} 