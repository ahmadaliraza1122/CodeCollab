import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface Message {
  id: string;
  author: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  content: string;
  type: 'text' | 'code' | 'file' | 'system';
  timestamp: string;
  edited: boolean;
  reactions: Array<{
    emoji: string;
    users: string[];
    count: number;
  }>;
  mentions: string[];
}

export interface ChatState {
  messages: Message[];
  isConnected: boolean;
  isTyping: string[];
  unreadCount: number;
  searchTerm: string;
  isLoading: boolean;
}

const initialState: ChatState = {
  messages: [],
  isConnected: false,
  isTyping: [],
  unreadCount: 0,
  searchTerm: '',
  isLoading: false,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setConnected: (state, action: PayloadAction<boolean>) => {
      state.isConnected = action.payload;
    },
    addMessage: (state, action: PayloadAction<Message>) => {
      state.messages.push(action.payload);
      state.unreadCount++;
    },
    updateMessage: (state, action: PayloadAction<{ id: string; content: string }>) => {
      const message = state.messages.find(m => m.id === action.payload.id);
      if (message) {
        message.content = action.payload.content;
        message.edited = true;
      }
    },
    removeMessage: (state, action: PayloadAction<string>) => {
      state.messages = state.messages.filter(m => m.id !== action.payload);
    },
    setTyping: (state, action: PayloadAction<string[]>) => {
      state.isTyping = action.payload;
    },
    markAsRead: (state) => {
      state.unreadCount = 0;
    },
    setSearchTerm: (state, action: PayloadAction<string>) => {
      state.searchTerm = action.payload;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    clearMessages: (state) => {
      state.messages = [];
      state.unreadCount = 0;
    },
  },
});

export default chatSlice.reducer;