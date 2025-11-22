import { configureStore } from '@reduxjs/toolkit';
import { persistStore, persistReducer } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import { combineReducers } from '@reduxjs/toolkit';

// Import slices
import authSlice from './slices/authSlice';
import editorSlice from './slices/editorSlice';
import projectSlice from './slices/projectSlice';
import collaborationSlice from './slices/collaborationSlice';
import executionSlice from './slices/executionSlice';
import terminalSlice from './slices/terminalSlice';
import chatSlice from './slices/chatSlice';
import notificationSlice from './slices/notificationSlice';
import uiSlice from './slices/uiSlice';

// Persist configuration
const persistConfig = {
  key: 'root',
  storage,
  whitelist: ['auth', 'ui'], // Only persist auth and ui states
  blacklist: ['editor', 'project', 'collaboration', 'execution', 'terminal', 'chat', 'notification'], // Don't persist these states
};

// Auth-specific persist configuration
const authPersistConfig = {
  key: 'auth',
  storage,
  whitelist: ['user', 'accessToken', 'refreshToken', 'isAuthenticated'], // Only persist essential auth data
};

// Combine reducers
const rootReducer = combineReducers({
  auth: persistReducer(authPersistConfig, authSlice),
  editor: editorSlice,
  project: projectSlice,
  collaboration: collaborationSlice,
  execution: executionSlice,
  terminal: terminalSlice,
  chat: chatSlice,
  notification: notificationSlice,
  ui: uiSlice,
});

// Create persisted reducer
const persistedReducer = persistReducer(persistConfig, rootReducer);

// Configure store
export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [
          'persist/PERSIST',
          'persist/REHYDRATE',
          'persist/PAUSE',
          'persist/PURGE',
          'persist/REGISTER',
        ],
        ignoredPaths: ['register'],
      },
    }),
  devTools: process.env.NODE_ENV !== 'production',
});

// Create persistor
export const persistor = persistStore(store);

// Export types
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Export for TypeScript support
export default store;