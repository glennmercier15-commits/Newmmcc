const AUTH_TOKEN_STORAGE_KEY = "nexus_auth_token";

let memoryToken: string | null = null;

export function getAuthToken(): string | null {
  if (memoryToken) return memoryToken;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      memoryToken = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
      return memoryToken;
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return null;
}

export function setAuthToken(token: string | null): void {
  memoryToken = token;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      if (token) {
        window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getAuthToken();
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (token) {
    headers["X-Auth-Token"] = token;
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}
