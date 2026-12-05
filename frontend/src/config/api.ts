const localApiUrl = "http://localhost:5111/api";

export const API_BASE_URL = (import.meta.env.DEV
  ? localApiUrl
  : import.meta.env.VITE_API_URL || localApiUrl).replace(/\/+$/, "");
