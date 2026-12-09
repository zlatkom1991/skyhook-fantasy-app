import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

// The signed-in device's token: undefined until it is read from the
// keychain at start, null when signed out.
type SessionState = { token: string | null | undefined };

const initialState: SessionState = { token: undefined };

export const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    tokenChanged(state, action: PayloadAction<string | null>) {
      state.token = action.payload;
    },
  },
});

export const { tokenChanged } = sessionSlice.actions;
