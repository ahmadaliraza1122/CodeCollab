import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface Collaborator {
  id: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  color: string;
  cursor: {
    line: number;
    column: number;
  };
  selection: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  } | null;
  isActive: boolean;
  lastSeen: string;
  role: 'owner' | 'editor' | 'commenter' | 'viewer';
}

export interface CollaborationState {
  isConnected: boolean;
  isConnectedToProject: boolean;
  collaborators: Collaborator[];
  localUser: {
    color: string;
    cursor: { line: number; column: number };
  };
  operations: Array<{
    id: string;
    type: 'insert' | 'delete' | 'retain';
    position: number;
    content?: string;
    length?: number;
    authorId: string;
    timestamp: number;
  }>;
  conflictResolution: Array<{
    id: string;
    description: string;
    timestamp: number;
    resolved: boolean;
  }>;
}

const initialState: CollaborationState = {
  isConnected: false,
  isConnectedToProject: false,
  collaborators: [],
  localUser: {
    color: '#007ACC',
    cursor: { line: 1, column: 1 },
  },
  operations: [],
  conflictResolution: [],
};

const collaborationSlice = createSlice({
  name: 'collaboration',
  initialState,
  reducers: {
    setConnected: (state, action: PayloadAction<boolean>) => {
      state.isConnected = action.payload;
    },
    setConnectedToProject: (state, action: PayloadAction<boolean>) => {
      state.isConnectedToProject = action.payload;
    },
    setCollaborators: (state, action: PayloadAction<Collaborator[]>) => {
      state.collaborators = action.payload;
    },
    addCollaborator: (state, action: PayloadAction<Collaborator>) => {
      const existingIndex = state.collaborators.findIndex(c => c.id === action.payload.id);
      if (existingIndex >= 0) {
        state.collaborators[existingIndex] = action.payload;
      } else {
        state.collaborators.push(action.payload);
      }
    },
    removeCollaborator: (state, action: PayloadAction<string>) => {
      state.collaborators = state.collaborators.filter(c => c.id !== action.payload);
    },
    updateCollaboratorCursor: (state, action: PayloadAction<{ id: string; cursor: { line: number; column: number } }>) => {
      const { id, cursor } = action.payload;
      const collaborator = state.collaborators.find(c => c.id === id);
      if (collaborator) {
        collaborator.cursor = cursor;
        collaborator.isActive = true;
      }
    },
    updateCollaboratorSelection: (state, action: PayloadAction<{ id: string; selection: any }>) => {
      const { id, selection } = action.payload;
      const collaborator = state.collaborators.find(c => c.id === id);
      if (collaborator) {
        collaborator.selection = selection;
      }
    },
    setLocalUserColor: (state, action: PayloadAction<string>) => {
      state.localUser.color = action.payload;
    },
    setLocalUserCursor: (state, action: PayloadAction<{ line: number; column: number }>) => {
      state.localUser.cursor = action.payload;
    },
    addOperation: (state, action: PayloadAction<any>) => {
      state.operations.push(action.payload);
    },
    clearOperations: (state) => {
      state.operations = [];
    },
    addConflictResolution: (state, action: PayloadAction<any>) => {
      state.conflictResolution.push(action.payload);
    },
    resolveConflict: (state, action: PayloadAction<string>) => {
      const conflict = state.conflictResolution.find(c => c.id === action.payload);
      if (conflict) {
        conflict.resolved = true;
      }
    },
  },
});

export default collaborationSlice.reducer;