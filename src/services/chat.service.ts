import { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import queries from '../graphql/queries';
import {
    GetChatListResponse,
    GetChatsFromSessionResponse,
    IChatService
} from '../interfaces/chat.interface';
import logger from '../utils/logger';

export class ChatService implements IChatService {
  constructor(private apolloClient: ApolloClient<NormalizedCacheObject>) {}

  private getContext(accessToken: string) {
    return {
      headers: {
        Authorization: accessToken
      }
    };
  }

  async getChatList(accessToken: string, active?: boolean, page: number = 1, pageSize: number = 10): Promise<GetChatListResponse> {
    logger.log('ChatService.getChatList called', {
      component: 'services.chat',
      action: 'getChatList',
      active,
      page,
      pageSize,
      hasAccessToken: !!accessToken
    });
    
    const { data } = await this.apolloClient.query({
      query: queries.GET_CHAT_LIST,
      variables: { active, page, pageSize },
      context: this.getContext(accessToken)
    });
    
    // logger.debug('GraphQL Response received', {
    //   component: 'services.chat',
    //   action: 'getChatList',
    //   hasData: !!data?.getChatList,
    //   chatsCount: data?.getChatList?.chats?.length || 0
    // });
    return data;
  }

  async getChatsFromSession(sessionId: number, accessToken: string, lastMessageId?: string): Promise<GetChatsFromSessionResponse> {
    const variables: { sessionId: number; lastMessageId?: string } = { sessionId };
    if (lastMessageId) {
      variables.lastMessageId = lastMessageId;
    }
    
    const { data } = await this.apolloClient.query({
      query: queries.GET_CHATS_FROM_SESSION,
      variables,
      context: this.getContext(accessToken)
    });
    return data;
  }
}

const defaultExport = {
  name: 'chatService'
};

export default defaultExport; 