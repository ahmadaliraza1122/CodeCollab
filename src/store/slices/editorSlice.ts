import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface EditorState {
  // Current file
  currentFileId: string | null;
  currentFileContent: string;
  currentFilePath: string;
  currentLanguage: string;

  // Editor state
  isDirty: boolean;
  lastSavedContent: string;
  autoSaveEnabled: boolean;
  autoSaveInterval: number;

  // Editor settings
  fontSize: number;
  tabSize: number;
  wordWrap: boolean;
  minimap: boolean;
  lineNumbers: boolean;
  theme: string;

  // Cursor position
  cursorPosition: {
    line: number;
    column: number;
  };

  // Selection
  selection: {
    start: {
      line: number;
      column: number;
    };
    end: {
      line: number;
      column: number;
    };
  } | null;

  // Find/Replace
  findQuery: string;
  replaceQuery: string;
  findCaseSensitive: boolean;
  findWholeWord: boolean;
  findRegex: boolean;

  // Split view
  isSplitView: boolean;
  splitOrientation: 'horizontal' | 'vertical';
  secondEditorContent: string;

  // History
  undoStack: string[];
  redoStack: string[];
  currentIndex: number;

  // Loading state
  loading: boolean;
  error: string | null;

  // Performance
  performanceMetrics: {
    renderTime: number;
    lineHeight: number;
    charWidth: number;
  };
}

const initialState: EditorState = {
  currentFileId: null,
  currentFileContent: '',
  currentFilePath: '',
  currentLanguage: 'javascript',
  isDirty: false,
  lastSavedContent: '',
  autoSaveEnabled: true,
  autoSaveInterval: 5000,
  fontSize: 14,
  tabSize: 4,
  wordWrap: true,
  minimap: true,
  lineNumbers: true,
  theme: 'vs-dark',
  cursorPosition: {
    line: 1,
    column: 1,
  },
  selection: null,
  findQuery: '',
  replaceQuery: '',
  findCaseSensitive: false,
  findWholeWord: false,
  findRegex: false,
  isSplitView: false,
  splitOrientation: 'horizontal',
  secondEditorContent: '',
  undoStack: [],
  redoStack: [],
  currentIndex: -1,
  loading: false,
  error: null,
  performanceMetrics: {
    renderTime: 0,
    lineHeight: 0,
    charWidth: 0,
  },
};

const editorSlice = createSlice({
  name: 'editor',
  initialState,
  reducers: {
    // File operations
    setCurrentFile: (state, action: PayloadAction<{
      id: string;
      content: string;
      path: string;
      language: string;
    }>) => {
      const { id, content, path, language } = action.payload;
      state.currentFileId = id;
      state.currentFileContent = content;
      state.currentFilePath = path;
      state.currentLanguage = language;
      state.lastSavedContent = content;
      state.isDirty = false;
      state.undoStack = [content];
      state.redoStack = [];
      state.currentIndex = 0;
    },

    updateFileContent: (state, action: PayloadAction<string>) => {
      const newContent = action.payload;

      // Add to undo stack
      if (state.currentIndex < state.undoStack.length - 1) {
        state.undoStack = state.undoStack.slice(0, state.currentIndex + 1);
      }
      state.undoStack.push(newContent);
      state.currentIndex++;

      // Clear redo stack
      state.redoStack = [];

      state.currentFileContent = newContent;
      state.isDirty = newContent !== state.lastSavedContent;
    },

    saveFile: (state) => {
      state.lastSavedContent = state.currentFileContent;
      state.isDirty = false;
    },

    // Editor settings
    setFontSize: (state, action: PayloadAction<number>) => {
      state.fontSize = Math.max(12, Math.min(24, action.payload));
    },
    setTabSize: (state, action: PayloadAction<number>) => {
      state.tabSize = Math.max(2, Math.min(8, action.payload));
    },
    setWordWrap: (state, action: PayloadAction<boolean>) => {
      state.wordWrap = action.payload;
    },
    setMinimap: (state, action: PayloadAction<boolean>) => {
      state.minimap = action.payload;
    },
    setLineNumbers: (state, action: PayloadAction<boolean>) => {
      state.lineNumbers = action.payload;
    },
    setTheme: (state, action: PayloadAction<string>) => {
      state.theme = action.payload;
    },

    // Auto-save
    setAutoSaveEnabled: (state, action: PayloadAction<boolean>) => {
      state.autoSaveEnabled = action.payload;
    },
    setAutoSaveInterval: (state, action: PayloadAction<number>) => {
      state.autoSaveInterval = Math.max(1000, Math.min(60000, action.payload));
    },

    // Cursor and selection
    setCursorPosition: (state, action: PayloadAction<{ line: number; column: number }>) => {
      state.cursorPosition = action.payload;
    },
    setSelection: (state, action: PayloadAction<{
      start: { line: number; column: number };
      end: { line: number; column: number };
    } | null>) => {
      state.selection = action.payload;
    },

    // Find/Replace
    setFindQuery: (state, action: PayloadAction<string>) => {
      state.findQuery = action.payload;
    },
    setReplaceQuery: (state, action: PayloadAction<string>) => {
      state.replaceQuery = action.payload;
    },
    toggleFindCaseSensitive: (state) => {
      state.findCaseSensitive = !state.findCaseSensitive;
    },
    toggleFindWholeWord: (state) => {
      state.findWholeWord = !state.findWholeWord;
    },
    toggleFindRegex: (state) => {
      state.findRegex = !state.findRegex;
    },

    // Split view
    toggleSplitView: (state) => {
      state.isSplitView = !state.isSplitView;
    },
    setSplitOrientation: (state, action: PayloadAction<'horizontal' | 'vertical'>) => {
      state.splitOrientation = action.payload;
    },
    setSecondEditorContent: (state, action: PayloadAction<string>) => {
      state.secondEditorContent = action.payload;
    },

    // History operations
    undo: (state) => {
      if (state.currentIndex > 0) {
        const currentContent = state.undoStack[state.currentIndex];
        state.redoStack.push(currentContent);
        state.currentIndex--;
        state.currentFileContent = state.undoStack[state.currentIndex];
        state.isDirty = state.currentFileContent !== state.lastSavedContent;
      }
    },
    redo: (state) => {
      if (state.redoStack.length > 0) {
        const redoContent = state.redoStack.pop()!;
        state.undoStack.push(state.currentFileContent);
        state.currentIndex++;
        state.currentFileContent = redoContent;
        state.isDirty = state.currentFileContent !== state.lastSavedContent;
      }
    },

    // Loading and error states
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },

    // Performance metrics
    updatePerformanceMetrics: (state, action: PayloadAction<Partial<EditorState['performanceMetrics']>>) => {
      state.performanceMetrics = { ...state.performanceMetrics, ...action.payload };
    },

    // Reset editor state
    resetEditor: (state) => {
      Object.assign(state, initialState);
    },
  },
});

export const {
  setCurrentFile,
  updateFileContent,
  saveFile,
  setFontSize,
  setTabSize,
  setWordWrap,
  setMinimap,
  setLineNumbers,
  setTheme,
  setAutoSaveEnabled,
  setAutoSaveInterval,
  setCursorPosition,
  setSelection,
  setFindQuery,
  setReplaceQuery,
  toggleFindCaseSensitive,
  toggleFindWholeWord,
  toggleFindRegex,
  toggleSplitView,
  setSplitOrientation,
  setSecondEditorContent,
  undo,
  redo,
  setLoading,
  setError,
  updatePerformanceMetrics,
  resetEditor,
} = editorSlice.actions;

export default editorSlice.reducer;