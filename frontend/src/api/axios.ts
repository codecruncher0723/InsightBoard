import axios from "axios";

export const TOKEN_KEY = "insightboard_token";
export const USER_KEY = "insightboard_user";

export function getErrorMessage(err: unknown, fallbackMessage = "An unexpected error occurred."): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) {
      return "Cannot reach the server. Please try again.";
    }
    const data = err.response.data as any;
    if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
      const first = data.errors[0];
      return first.field ? `${first.field}: ${first.message}` : first.message;
    }
    if (data?.message) {
      return data.message;
    }
  }
  if (err instanceof Error) {
    return err.message;
  }
  return fallbackMessage;
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000"
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem(TOKEN_KEY);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  response => response,
  error => {
    const url: string = error.config?.url ?? "";
    const isAuthRequest = url.startsWith("/auth/login") || url.startsWith("/auth/signup");

    if (error.response?.status === 401 && !isAuthRequest) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = "/login";
    }

    return Promise.reject(error);
  }
);

export default api;