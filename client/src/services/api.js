
const configuredApiUrl = import.meta.env.VITE_API_URL;

const API_BASE_URL = (
  configuredApiUrl || "http://localhost:5000/api"
).replace(/\/+$/, "");

if (import.meta.env.PROD) {
  let apiUrl;

  try {
    apiUrl = new URL(API_BASE_URL);
  } catch {
    throw new Error("VITE_API_URL must be an absolute HTTPS URL in production.");
  }

  const apiPath = apiUrl.pathname.replace(/\/+$/, "");
  const isLocalApi = ["localhost", "127.0.0.1", "[::1]"].includes(apiUrl.hostname);
  if (!apiPath.toLowerCase().endsWith("/api")) {
    throw new Error("VITE_API_URL must end in /api.");
  }

  if (apiUrl.protocol !== "https:" && !isLocalApi) {
    throw new Error("VITE_API_URL must use HTTPS in production.");
  }
}

export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/i, "");

const api = {
  async request(endpoint, options = {}) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      credentials: "include",
      headers: {
        ...(options.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...options.headers,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const error = new Error(
        data.message || "Something went wrong."
      );
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  },

  get(endpoint) {
    return this.request(endpoint);
  },

  post(endpoint, body) {
    return this.request(endpoint, {
      method: "POST",
      body: body instanceof FormData ? body : JSON.stringify(body),
    });
  },

  put(endpoint, body) {
    return this.request(endpoint, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },

  patch(endpoint, body) {
    return this.request(endpoint, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  },

  delete(endpoint) {
    return this.request(endpoint, {
      method: "DELETE",
    });
  },
};

let currentUserRequest;

export function getCurrentUser() {
  if (!currentUserRequest) {
    currentUserRequest = api.get("/auth/me").finally(() => {
      currentUserRequest = null;
    });
  }

  return currentUserRequest;
}

export default api;
