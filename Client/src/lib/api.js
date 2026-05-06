/**
 * Thin axios wrapper used by every component.
 *
 * - Single source of truth for the API base URL (VITE_API_URL).
 * - Auto-attaches the JWT from the Redux store on every request.
 * - Normalises error messages so components can render `err.message`
 *   without sniffing axios internals.
 */

import axios from "axios";
import { store } from "../store";
import { clearToken } from "../features/auth/authSlice";

// Normalise base URL: ensure no trailing slash so callers can use leading
// slashes consistently (e.g. api.get("/events")).
const RAW_BASE = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
export const API_BASE = RAW_BASE.replace(/\/+$/, "");

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = store.getState()?.auth?.token;
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (resp) => resp,
  (error) => {
    // If our token is bad/expired, drop it from state so the UI shows the
    // login form instead of looping on 401s.
    if (error?.response?.status === 401) {
      try { store.dispatch(clearToken()); } catch (_e) { /* noop */ }
    }
    const data = error?.response?.data;
    const message =
      (data && (data.error || data.message)) ||
      error.message ||
      "Network error";
    error.userMessage = message;
    return Promise.reject(error);
  }
);

export default api;
