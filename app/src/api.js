import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// On web, default to the same origin that served the app (the backend hosts it in production).
const sameOrigin = Platform.OS === 'web' ? globalThis.location?.origin : undefined;
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || sameOrigin || 'http://localhost:4000').replace(/\/$/, '');
export const WS_URL = API_URL.replace(/^http/, 'ws') + '/ws';

const TOKEN_KEY = 'vibe_token';

// expo-secure-store has no web implementation, so fall back to localStorage there.
export const tokenStore = {
  async get() {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(TOKEN_KEY) ?? null;
    return SecureStore.getItemAsync(TOKEN_KEY);
  },
  async set(v) {
    if (Platform.OS === 'web') return globalThis.localStorage?.setItem(TOKEN_KEY, v);
    return SecureStore.setItemAsync(TOKEN_KEY, v);
  },
  async clear() {
    if (Platform.OS === 'web') return globalThis.localStorage?.removeItem(TOKEN_KEY);
    return SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

let token = null;
let onUnauthorized = () => {};
export const setToken = (t) => { token = t; };
export const getToken = () => token;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

async function request(method, path, body) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) payload = body; // let fetch set the multipart boundary
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(API_URL + path, { method, headers, body: payload });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

async function upload(path, fields, file) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields || {})) if (v != null && v !== '') form.append(k, String(v));
  const name = file.fileName || file.uri.split('/').pop() || 'upload';
  const type = file.mimeType || (file.type === 'video' ? 'video/mp4' : 'image/jpeg');
  if (Platform.OS === 'web') {
    const blob = await (await fetch(file.uri)).blob();
    form.append('file', blob, name);
  } else {
    form.append('file', { uri: file.uri, name, type });
  }
  return request('POST', path, form);
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b = {}) => request('POST', p, b),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
  upload,
};
