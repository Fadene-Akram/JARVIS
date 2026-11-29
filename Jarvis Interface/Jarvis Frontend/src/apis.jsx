// const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";
// const KEY = "jarvis_token";

// // sessionStorage: the session ends when the tab is closed
// export const getToken = () => sessionStorage.getItem(KEY);
// export const setToken = (t) =>
//   t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY);

// export async function apiFetch(path, options = {}) {
//   const url = /^https?:\/\//.test(path) ? path : `${API_BASE}${path}`;
//   const token = getToken();
//   const res = await fetch(url, {
//     ...options,
//     headers: {
//       ...(options.headers || {}),
//       ...(token ? { Authorization: `Token ${token}` } : {}),
//     },
//   });
//   if (res.status === 401 && token) {
//     // token rejected: drop it and send the user back to the login screen
//     setToken(null);
//     window.dispatchEvent(new Event("jarvis:unauthorized"));
//   }
//   return res;
// }

// // JSON helper: api("/api/x/", { method: "POST", body: {...} })
// export async function api(path, { body, ...options } = {}) {
//   const res = await apiFetch(path, {
//     ...options,
//     headers: body ? { "Content-Type": "application/json" } : {},
//     body: body ? JSON.stringify(body) : undefined,
//   });
//   if (!res.ok) {
//     const data = await res.json().catch(() => ({}));
//     throw new Error(data.error || `HTTP ${res.status}`);
//   }
//   return res.status === 204 ? null : res.json();
// }

// // ------------------------------------------------------------------ auth
// export async function login(username, password) {
//   const data = await api("/api/auth/login/", {
//     method: "POST",
//     body: { username, password },
//   });
//   setToken(data.token);
//   return data; // { token, username }
// }

// // Sends one camera frame (JPEG blob) for face verification.
// // Backend answers { authorized: bool, name, confidence, error? }
// export async function verifyFace(imageBlob) {
//   const form = new FormData();
//   form.append("image", imageBlob, "face.jpg");
//   const res = await apiFetch("/api/face/verify/", {
//     method: "POST",
//     body: form,
//   });
//   const data = await res.json().catch(() => ({}));
//   if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
//   return data;
// }

// // ------------------------------------------------------------------ chat
// // Streams newline-delimited JSON events:
// // {type:"tool_start"|"tool_end"|"final"|"error", ...}
// export async function streamAssistant(conversationId, text, onEvent, signal) {
//   const res = await apiFetch(`/api/conversations/${conversationId}/stream/`, {
//     method: "POST",
//     headers: { "Content-Type": "application/json" },
//     body: JSON.stringify({ text }),
//     signal,
//   });
//   if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

//   const reader = res.body.getReader();
//   const decoder = new TextDecoder();
//   let buffer = "";
//   for (;;) {
//     const { done, value } = await reader.read();
//     if (done) break;
//     buffer += decoder.decode(value, { stream: true });
//     let nl;
//     while ((nl = buffer.indexOf("\n")) >= 0) {
//       const line = buffer.slice(0, nl).trim();
//       buffer = buffer.slice(nl + 1);
//       if (line) onEvent(JSON.parse(line));
//     }
//   }
// }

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
  if (res.status === 403) {
    // the token is valid but has not passed the face check (yet / any more)
    const data = await res
      .clone()
      .json()
      .catch(() => ({}));
    if (data.code === "face_required")
      window.dispatchEvent(new Event("jarvis:face-required"));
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

// Registers the user's face from several JPEG frames (3 to 10).
// Replacing an existing face also needs the account password.
export async function enrollFace(blobs, password) {
  const form = new FormData();
  blobs.forEach((b, i) => form.append("images", b, `face${i}.jpg`));
  if (password) form.append("password", password);
  const res = await apiFetch("/api/face/enroll/", {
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
