import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL || "/api";
let csrfToken = null;
let csrfPromise = null;

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

const pendingGetRequests = new Map();
const axiosGet = api.get.bind(api);

api.get = (url, config) => {
  if (config?.signal) return axiosGet(url, config);

  const key = JSON.stringify([
    config?.baseURL || baseURL,
    url,
    config?.params || null,
    config?.responseType || null,
    config?.headers || null,
  ]);
  const pendingRequest = pendingGetRequests.get(key);
  if (pendingRequest) return pendingRequest;

  const request = axiosGet(url, config).finally(() => {
    if (pendingGetRequests.get(key) === request) pendingGetRequests.delete(key);
  });
  pendingGetRequests.set(key, request);
  return request;
};

const unsafeMethods = new Set(["post", "put", "patch", "delete"]);

export async function refreshCsrf() {
  if (!csrfPromise) {
    csrfPromise = api.get("/auth/csrf", { skipCsrf: true }).then((response) => {
      csrfToken = response.data.data.csrfToken;
      return csrfToken;
    });
  }
  try {
    return await csrfPromise;
  } finally {
    csrfPromise = null;
  }
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || "get").toLowerCase();
  if (unsafeMethods.has(method) && !config.skipCsrf) {
    if (!csrfToken) {
      await refreshCsrf();
    }
    config.headers["x-csrf-token"] = csrfToken;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 403 && /csrf/i.test(error.response.data?.message || "")) {
      csrfToken = null;
    }
    return Promise.reject(error);
  },
);

export function setCsrfToken(token) {
  csrfToken = token;
}

export function clearCsrfToken() {
  csrfToken = null;
  pendingGetRequests.clear();
}

export function apiErrorMessage(error) {
  return error.response?.data?.message || error.message || "Request failed";
}

export function unwrap(response) {
  return response.data?.data;
}
