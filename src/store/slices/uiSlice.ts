import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface UIState {
  // Theme
  theme: 'light' | 'dark' | 'high-contrast';

  // Layout
  sidebarCollapsed: boolean;
  rightPanelCollapsed: boolean;
  activeRightPanel: 'chat' | 'collaborators' | 'search' | 'terminal' | null;

  // Modals
  showProjectModal: boolean;
  showShareModal: boolean;
  showInviteModal: boolean;
  showSettingsModal: boolean;
  showProfileModal: boolean;

  // Loading states
  globalLoading: boolean;
  uploading: boolean;

  // Notifications
  notifications: Array<{
    id: string;
    type: 'success' | 'error' | 'warning' | 'info';
    title: string;
    message?: string;
    duration?: number;
    timestamp: number;
  }>;

  // Keyboard shortcuts
  showKeyboardShortcuts: boolean;

  // Search
  globalSearchOpen: boolean;
  globalSearchQuery: string;

  // Editor layout
  editorLayout: 'horizontal' | 'vertical' | 'tabs';

  // Panel sizes (for resizable panels)
  sidebarWidth: number;
  rightPanelWidth: number;
  terminalHeight: number;

  // Application state
  onlineStatus: boolean;
  lastSyncTime: number | null;

  // Error handling
  globalError: string | null;

  // Feature flags
  features: {
    aiAssistant: boolean;
    liveCollaboration: boolean;
    codeExecution: boolean;
    terminalAccess: boolean;
    gitIntegration: boolean;
  };
}

const initialState: UIState = {
  theme: 'dark',
  sidebarCollapsed: false,
  rightPanelCollapsed: true,
  activeRightPanel: null,
  showProjectModal: false,
  showShareModal: false,
  showInviteModal: false,
  showSettingsModal: false,
  showProfileModal: false,
  globalLoading: false,
  uploading: false,
  notifications: [],
  showKeyboardShortcuts: false,
  globalSearchOpen: false,
  globalSearchQuery: '',
  editorLayout: 'horizontal',
  sidebarWidth: 280,
  rightPanelWidth: 320,
  terminalHeight: 200,
  onlineStatus: navigator.onLine,
  lastSyncTime: null,
  globalError: null,
  features: {
    aiAssistant: true,
    liveCollaboration: true,
    codeExecution: true,
    terminalAccess: true,
    gitIntegration: true,
  },
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    // Theme
    setTheme: (state, action: PayloadAction<'light' | 'dark' | 'high-contrast'>) => {
      state.theme = action.payload;
    },
    toggleTheme: (state) => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
    },

    // Sidebar
    toggleSidebar: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setSidebarCollapsed: (state, action: PayloadAction<boolean>) => {
      state.sidebarCollapsed = action.payload;
    },
    setSidebarWidth: (state, action: PayloadAction<number>) => {
      state.sidebarWidth = Math.max(200, Math.min(400, action.payload));
    },

    // Right Panel
    toggleRightPanel: (state) => {
      state.rightPanelCollapsed = !state.rightPanelCollapsed;
    },
    setRightPanelCollapsed: (state, action: PayloadAction<boolean>) => {
      state.rightPanelCollapsed = action.payload;
    },
    setActiveRightPanel: (state, action: PayloadAction<'chat' | 'collaborators' | 'search' | 'terminal' | null>) => {
      state.activeRightPanel = action.payload;
      state.rightPanelCollapsed = action.payload === null;
    },
    setRightPanelWidth: (state, action: PayloadAction<number>) => {
      state.rightPanelWidth = Math.max(250, Math.min(500, action.payload));
    },

    // Modals
    openProjectModal: (state) => {
      state.showProjectModal = true;
    },
    closeProjectModal: (state) => {
      state.showProjectModal = false;
    },
    openShareModal: (state) => {
      state.showShareModal = true;
    },
    closeShareModal: (state) => {
      state.showShareModal = false;
    },
    openInviteModal: (state) => {
      state.showInviteModal = true;
    },
    closeInviteModal: (state) => {
      state.showInviteModal = false;
    },
    openSettingsModal: (state) => {
      state.showSettingsModal = true;
    },
    closeSettingsModal: (state) => {
      state.showSettingsModal = false;
    },
    openProfileModal: (state) => {
      state.showProfileModal = true;
    },
    closeProfileModal: (state) => {
      state.showProfileModal = false;
    },
    closeAllModals: (state) => {
      state.showProjectModal = false;
      state.showShareModal = false;
      state.showInviteModal = false;
      state.showSettingsModal = false;
      state.showProfileModal = false;
    },

    // Loading states
    setGlobalLoading: (state, action: PayloadAction<boolean>) => {
      state.globalLoading = action.payload;
    },
    setUploading: (state, action: PayloadAction<boolean>) => {
      state.uploading = action.payload;
    },

    // Notifications
    addNotification: (state, action: PayloadAction<Omit<UIState['notifications'][0], 'id' | 'timestamp'>>) => {
      const notification = {
        ...action.payload,
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        timestamp: Date.now(),
      };
      state.notifications.push(notification);
    },
    removeNotification: (state, action: PayloadAction<string>) => {
      state.notifications = state.notifications.filter(n => n.id !== action.payload);
    },
    clearNotifications: (state) => {
      state.notifications = [];
    },

    // Keyboard shortcuts
    toggleKeyboardShortcuts: (state) => {
      state.showKeyboardShortcuts = !state.showKeyboardShortcuts;
    },
    showKeyboardShortcuts: (state) => {
      state.showKeyboardShortcuts = true;
    },
    hideKeyboardShortcuts: (state) => {
      state.showKeyboardShortcuts = false;
    },

    // Global search
    openGlobalSearch: (state) => {
      state.globalSearchOpen = true;
    },
    closeGlobalSearch: (state) => {
      state.globalSearchOpen = false;
      state.globalSearchQuery = '';
    },
    setGlobalSearchQuery: (state, action: PayloadAction<string>) => {
      state.globalSearchQuery = action.payload;
    },

    // Editor layout
    setEditorLayout: (state, action: PayloadAction<'horizontal' | 'vertical' | 'tabs'>) => {
      state.editorLayout = action.payload;
    },

    // Terminal
    setTerminalHeight: (state, action: PayloadAction<number>) => {
      state.terminalHeight = Math.max(100, Math.min(500, action.payload));
    },

    // Online status
    setOnlineStatus: (state, action: PayloadAction<boolean>) => {
      state.onlineStatus = action.payload;
    },
    setLastSyncTime: (state, action: PayloadAction<number>) => {
      state.lastSyncTime = action.payload;
    },

    // Global error
    setGlobalError: (state, action: PayloadAction<string | null>) => {
      state.globalError = action.payload;
    },
    clearGlobalError: (state) => {
      state.globalError = null;
    },

    // Feature flags
    setFeatureEnabled: (state, action: PayloadAction<{ feature: keyof UIState['features']; enabled: boolean }>) => {
      const { feature, enabled } = action.payload;
      state.features[feature] = enabled;
    },
    updateFeatures: (state, action: PayloadAction<Partial<UIState['features']>>) => {
      state.features = { ...state.features, ...action.payload };
    },
  },
});

export const {
  setTheme,
  toggleTheme,
  toggleSidebar,
  setSidebarCollapsed,
  setSidebarWidth,
  toggleRightPanel,
  setRightPanelCollapsed,
  setActiveRightPanel,
  setRightPanelWidth,
  openProjectModal,
  closeProjectModal,
  openShareModal,
  closeShareModal,
  openInviteModal,
  closeInviteModal,
  openSettingsModal,
  closeSettingsModal,
  openProfileModal,
  closeProfileModal,
  closeAllModals,
  setGlobalLoading,
  setUploading,
  addNotification,
  removeNotification,
  clearNotifications,
  toggleKeyboardShortcuts,
  showKeyboardShortcuts,
  hideKeyboardShortcuts,
  openGlobalSearch,
  closeGlobalSearch,
  setGlobalSearchQuery,
  setEditorLayout,
  setTerminalHeight,
  setOnlineStatus,
  setLastSyncTime,
  setGlobalError,
  clearGlobalError,
  setFeatureEnabled,
  updateFeatures,
} = uiSlice.actions;

export default uiSlice.reducer;