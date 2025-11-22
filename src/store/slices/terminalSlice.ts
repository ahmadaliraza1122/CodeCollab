import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface TerminalState {
  terminals: Array<{
    id: string;
    name: string;
    isActive: boolean;
    history: string[];
    currentCommand: string;
    cursorPosition: number;
    cwd: string;
  }>;
  activeTerminalId: string | null;
  isTerminalConnected: boolean;
  fontSize: number;
  theme: string;
}

const initialState: TerminalState = {
  terminals: [],
  activeTerminalId: null,
  isTerminalConnected: false,
  fontSize: 14,
  theme: 'dark',
};

const terminalSlice = createSlice({
  name: 'terminal',
  initialState,
  reducers: {
    addTerminal: (state, action: PayloadAction<{ id: string; name: string }>) => {
      const { id, name } = action.payload;
      state.terminals.push({
        id,
        name,
        isActive: true,
        history: [],
        currentCommand: '',
        cursorPosition: 0,
        cwd: '/workspace',
      });
      state.activeTerminalId = id;
    },
    removeTerminal: (state, action: PayloadAction<string>) => {
      const id = action.payload;
      state.terminals = state.terminals.filter(t => t.id !== id);
      if (state.activeTerminalId === id) {
        state.activeTerminalId = state.terminals.length > 0 ? state.terminals[0].id : null;
      }
    },
    setActiveTerminal: (state, action: PayloadAction<string>) => {
      const id = action.payload;
      state.activeTerminalId = id;
      state.terminals.forEach(t => {
        t.isActive = t.id === id;
      });
    },
    setTerminalConnected: (state, action: PayloadAction<boolean>) => {
      state.isTerminalConnected = action.payload;
    },
    addToTerminalHistory: (state, action: PayloadAction<{ terminalId: string; output: string }>) => {
      const { terminalId, output } = action.payload;
      const terminal = state.terminals.find(t => t.id === terminalId);
      if (terminal) {
        terminal.history.push(output);
      }
    },
    setCurrentCommand: (state, action: PayloadAction<{ terminalId: string; command: string }>) => {
      const { terminalId, command } = action.payload;
      const terminal = state.terminals.find(t => t.id === terminalId);
      if (terminal) {
        terminal.currentCommand = command;
        terminal.cursorPosition = command.length;
      }
    },
    setCursor: (state, action: PayloadAction<{ terminalId: string; position: number }>) => {
      const { terminalId, position } = action.payload;
      const terminal = state.terminals.find(t => t.id === terminalId);
      if (terminal) {
        terminal.cursorPosition = Math.max(0, Math.min(position, terminal.currentCommand.length));
      }
    },
    setWorkingDirectory: (state, action: PayloadAction<{ terminalId: string; cwd: string }>) => {
      const { terminalId, cwd } = action.payload;
      const terminal = state.terminals.find(t => t.id === terminalId);
      if (terminal) {
        terminal.cwd = cwd;
      }
    },
    setFontSize: (state, action: PayloadAction<number>) => {
      state.fontSize = Math.max(10, Math.min(24, action.payload));
    },
    setTheme: (state, action: PayloadAction<string>) => {
      state.theme = action.payload;
    },
  },
});

export default terminalSlice.reducer;