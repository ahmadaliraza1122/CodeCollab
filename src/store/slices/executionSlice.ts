import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface ExecutionState {
  isExecuting: boolean;
  output: string;
  error: string | null;
  language: string;
  executionTime: number;
  memoryUsage: number;
  history: Array<{
    id: string;
    code: string;
    language: string;
    output: string;
    error: string | null;
    executionTime: number;
    timestamp: string;
  }>;
}

const initialState: ExecutionState = {
  isExecuting: false,
  output: '',
  error: null,
  language: 'javascript',
  executionTime: 0,
  memoryUsage: 0,
  history: [],
};

const executionSlice = createSlice({
  name: 'execution',
  initialState,
  reducers: {
    setExecuting: (state, action: PayloadAction<boolean>) => {
      state.isExecuting = action.payload;
    },
    setOutput: (state, action: PayloadAction<string>) => {
      state.output = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    setLanguage: (state, action: PayloadAction<string>) => {
      state.language = action.payload;
    },
    setExecutionTime: (state, action: PayloadAction<number>) => {
      state.executionTime = action.payload;
    },
    setMemoryUsage: (state, action: PayloadAction<number>) => {
      state.memoryUsage = action.payload;
    },
    addToHistory: (state, action: PayloadAction<any>) => {
      state.history.unshift(action.payload);
      // Keep only last 50 executions
      state.history = state.history.slice(0, 50);
    },
    clearOutput: (state) => {
      state.output = '';
      state.error = null;
    },
    clearHistory: (state) => {
      state.history = [];
    },
  },
});

export default executionSlice.reducer;