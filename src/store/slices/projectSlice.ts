import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface FileItem {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  content?: string;
  size?: number;
  language?: string;
  parentId: string | null;
  children?: FileItem[];
  lastModified?: string;
  isOpen?: boolean;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  owner: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  collaborators: Array<{
    user: {
      id: string;
      name: string;
      email: string;
      avatar?: string;
    };
    role: 'owner' | 'editor' | 'commenter' | 'viewer';
    lastActive: string;
  }>;
  files: FileItem[];
  settings: {
    isPublic: boolean;
    allowAnonymousView: boolean;
    enableLivePreview: boolean;
    defaultLanguage: string;
    autoSave: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ProjectState {
  // Current project
  currentProject: Project | null;
  loading: boolean;
  error: string | null;

  // File system
  files: FileItem[];
  selectedFiles: string[];
  expandedFolders: Set<string>;

  // File operations
  creatingFile: boolean;
  creatingFolder: boolean;
  uploadingFiles: boolean;
  deletingFiles: boolean;

  // Search
  searchQuery: string;
  searchResults: FileItem[];

  // Templates
  availableTemplates: Array<{
    id: string;
    name: string;
    description: string;
    category: string;
    thumbnail?: string;
  }>;

  // Recent projects
  recentProjects: Project[];
}

const initialState: ProjectState = {
  currentProject: null,
  loading: false,
  error: null,
  files: [],
  selectedFiles: [],
  expandedFolders: new Set(),
  creatingFile: false,
  creatingFolder: false,
  uploadingFiles: false,
  deletingFiles: false,
  searchQuery: '',
  searchResults: [],
  availableTemplates: [],
  recentProjects: [],
};

const projectSlice = createSlice({
  name: 'project',
  initialState,
  reducers: {
    // Project management
    setCurrentProject: (state, action: PayloadAction<Project>) => {
      state.currentProject = action.payload;
      state.files = action.payload.files || [];
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },

    // File system
    setFiles: (state, action: PayloadAction<FileItem[]>) => {
      state.files = action.payload;
    },
    addFile: (state, action: PayloadAction<FileItem>) => {
      state.files.push(action.payload);
    },
    updateFile: (state, action: PayloadAction<{ id: string; updates: Partial<FileItem> }>) => {
      const { id, updates } = action.payload;
      const fileIndex = state.files.findIndex(file => file.id === id);
      if (fileIndex !== -1) {
        state.files[fileIndex] = { ...state.files[fileIndex], ...updates };
      }
    },
    removeFile: (state, action: PayloadAction<string>) => {
      state.files = state.files.filter(file => file.id !== action.payload);
    },
    moveFile: (state, action: PayloadAction<{ id: string; newParentId: string | null }>) => {
      const { id, newParentId } = action.payload;
      const file = state.files.find(f => f.id === id);
      if (file) {
        file.parentId = newParentId;
      }
    },

    // File selection
    selectFile: (state, action: PayloadAction<string>) => {
      const fileId = action.payload;
      if (!state.selectedFiles.includes(fileId)) {
        state.selectedFiles.push(fileId);
      }
    },
    deselectFile: (state, action: PayloadAction<string>) => {
      state.selectedFiles = state.selectedFiles.filter(id => id !== action.payload);
    },
    selectAllFiles: (state) => {
      state.selectedFiles = state.files.map(file => file.id);
    },
    clearFileSelection: (state) => {
      state.selectedFiles = [];
    },
    toggleFileSelection: (state, action: PayloadAction<string>) => {
      const fileId = action.payload;
      const index = state.selectedFiles.indexOf(fileId);
      if (index > -1) {
        state.selectedFiles.splice(index, 1);
      } else {
        state.selectedFiles.push(fileId);
      }
    },

    // Folder expansion
    expandFolder: (state, action: PayloadAction<string>) => {
      state.expandedFolders.add(action.payload);
    },
    collapseFolder: (state, action: PayloadAction<string>) => {
      state.expandedFolders.delete(action.payload);
    },
    toggleFolderExpansion: (state, action: PayloadAction<string>) => {
      const folderId = action.payload;
      if (state.expandedFolders.has(folderId)) {
        state.expandedFolders.delete(folderId);
      } else {
        state.expandedFolders.add(folderId);
      }
    },
    expandAllFolders: (state) => {
      state.files.filter(file => file.type === 'folder').forEach(folder => {
        state.expandedFolders.add(folder.id);
      });
    },
    collapseAllFolders: (state) => {
      state.expandedFolders.clear();
    },

    // File operations
    setCreatingFile: (state, action: PayloadAction<boolean>) => {
      state.creatingFile = action.payload;
    },
    setCreatingFolder: (state, action: PayloadAction<boolean>) => {
      state.creatingFolder = action.payload;
    },
    setUploadingFiles: (state, action: PayloadAction<boolean>) => {
      state.uploadingFiles = action.payload;
    },
    setDeletingFiles: (state, action: PayloadAction<boolean>) => {
      state.deletingFiles = action.payload;
    },

    // Search
    setSearchQuery: (state, action: PayloadAction<string>) => {
      state.searchQuery = action.payload;
    },
    setSearchResults: (state, action: PayloadAction<FileItem[]>) => {
      state.searchResults = action.payload;
    },

    // Templates
    setAvailableTemplates: (state, action: PayloadAction<ProjectState['availableTemplates']>) => {
      state.availableTemplates = action.payload;
    },

    // Recent projects
    setRecentProjects: (state, action: PayloadAction<Project[]>) => {
      state.recentProjects = action.payload;
    },
    addRecentProject: (state, action: PayloadAction<Project>) => {
      const exists = state.recentProjects.find(p => p.id === action.payload.id);
      if (!exists) {
        state.recentProjects.unshift(action.payload);
        // Keep only last 10 projects
        state.recentProjects = state.recentProjects.slice(0, 10);
      } else {
        // Move to top
        state.recentProjects = state.recentProjects.filter(p => p.id !== action.payload.id);
        state.recentProjects.unshift(action.payload);
      }
    },
    removeRecentProject: (state, action: PayloadAction<string>) => {
      state.recentProjects = state.recentProjects.filter(p => p.id !== action.payload);
    },

    // Reset state
    resetProjectState: (state) => {
      Object.assign(state, initialState);
    },
  },
});

export const {
  setCurrentProject,
  setLoading,
  setError,
  setFiles,
  addFile,
  updateFile,
  removeFile,
  moveFile,
  selectFile,
  deselectFile,
  selectAllFiles,
  clearFileSelection,
  toggleFileSelection,
  expandFolder,
  collapseFolder,
  toggleFolderExpansion,
  expandAllFolders,
  collapseAllFolders,
  setCreatingFile,
  setCreatingFolder,
  setUploadingFiles,
  setDeletingFiles,
  setSearchQuery,
  setSearchResults,
  setAvailableTemplates,
  setRecentProjects,
  addRecentProject,
  removeRecentProject,
  resetProjectState,
} = projectSlice.actions;

export default projectSlice.reducer;