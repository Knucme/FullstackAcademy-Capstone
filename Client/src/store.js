/**
 * Redux store with persistence so the user stays logged in across reloads.
 * The previous implementation lost the JWT on every refresh.
 *
 * Notes:
 *  - We persist the auth slice to localStorage. Storing JWTs in localStorage
 *    is acceptable for this scale; production apps would prefer httpOnly
 *    cookies, but that requires same-site backend hosting which is out of
 *    scope for a portfolio demo.
 *  - Persist actions are filtered out of the serializability middleware.
 */

import { configureStore } from "@reduxjs/toolkit";
import {
  persistStore,
  persistReducer,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from "redux-persist";
import storage from "redux-persist/lib/storage";

import authReducer from "./features/auth/authSlice";

const authPersistConfig = {
  key: "g4e-auth",
  storage,
  whitelist: ["token", "user"],
  version: 1,
};

export const store = configureStore({
  reducer: {
    auth: persistReducer(authPersistConfig, authReducer),
  },
  middleware: (getDefault) =>
    getDefault({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

export const persistor = persistStore(store);
