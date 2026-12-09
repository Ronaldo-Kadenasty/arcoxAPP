import axios from 'axios';

export const API_HOST =
  process.env.EXPO_PUBLIC_API_HOST || 'http://www.distribuidoraarcox.com';

export const API_BASE_URL = `${API_HOST}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

export const authHeaders = (token) =>
  token ? { Authorization: `Bearer ${token}` } : {};

export const getAssetUrl = (relativePath) => {
  if (!relativePath) {
    return null;
  }
  if (/^https?:\/\//i.test(relativePath)) {
    return relativePath;
  }
  const cleanPath = String(relativePath).replace(/^\/+/, '');
  return `${API_HOST}/${cleanPath}`;
};

export default api;
