import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  token: null,
  user: {},
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setToken: (state, action) => {
      state.token = action.payload;
    },
    setUser: (state, action) => {
      state.user = action.payload || {};
    },
    setSession: (state, action) => {
      state.token = action.payload?.token || null;
      state.user = action.payload?.user || {};
    },
    clearToken: (state) => {
      state.token = null;
      state.user = {};
    },
  },
});

export const { setToken, setUser, setSession, clearToken } = authSlice.actions;
export default authSlice.reducer;
