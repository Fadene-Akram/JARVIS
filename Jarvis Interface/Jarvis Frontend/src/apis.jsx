const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";
const KEY = "jarvis_token";

// sessionStorage: the session ends when the tab is closed
export const getToken = () => sessionStorage.getItem(KEY);
export const setToken = (t) =>
  t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY);

export async function apiFetch(path, options = {}) {
  const url = /^https?:\/\//.test(path) ? path : `${API_BASE}${path}`;
  const token = getToken();
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Token ${token}` } : {}),
    },
  });
  if (res.status === 401 && token) {
    // token rejected: drop it and send the user back to the login screen
    setToken(null);
    window.dispatchEvent(new Event("jarvis:unauthorized"));
  }
  return res;
}

// JSON helper: api("/api/x/", { method: "POST", body: {...} })
export async function api(path, { body, ...options } = {}) {
  const res = await apiFetch(path, {
    ...options,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return res.status === 204 ? null : res.json();
}

// ------------------------------------------------------------------ auth
export async function login(username, password) {
  const data = await api("/api/auth/login/", {
    method: "POST",
    body: { username, password },
  });
  setToken(data.token);
  return data; // { token, username }
}

// Sends one camera frame (JPEG blob) for face verification.
// Backend answers { authorized: bool, name, confidence, error? }
export async function verifyFace(imageBlob) {
  const form = new FormData();
  form.append("image", imageBlob, "face.jpg");
  const res = await apiFetch("/api/face/verify/", {
    method: "POST",
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// ------------------------------------------------------------------ chat
// Streams newline-delimited JSON events:
// {type:"tool_start"|"tool_end"|"final"|"error", ...}
export async function streamAssistant(conversationId, text, onEvent, signal) {
  const res = await apiFetch(`/api/conversations/${conversationId}/stream/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) onEvent(JSON.parse(line));
    }
  }
}
