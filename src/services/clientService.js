import api, { authHeaders } from './api';
import { replaceClients, getClients } from '../db/database';

export const syncClients = async (token) => {
  const response = await api.get('/clients', {
    headers: authHeaders(token),
  });
  const remoteClients = response.data?.data || [];
  await replaceClients(remoteClients);
  return getClients();
};

export const parseClientIdFromQr = (rawData) => {
  if (rawData == null) return null;
  const trimmed = String(rawData).trim();
  if (!trimmed) return null;

  // Formato directo generado por QRController: el ID del cliente (ej. "13")
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }

  // Respaldo: URL del tipo https://distribuidoraarcox.com/qrcode/13
  const urlMatch = trimmed.match(/\/qrcode\/(\d+)\/?$/i);
  if (urlMatch) {
    return Number(urlMatch[1]);
  }

  // Respaldo: JSON con { id } o { client_id }
  try {
    const parsed = JSON.parse(trimmed);
    const candidate = parsed?.id ?? parsed?.client_id;
    if (candidate != null && /^\d+$/.test(String(candidate))) {
      return Number(candidate);
    }
  } catch (e) {
    // No es JSON
  }

  return null;
};

export const formatClientLabel = (client) => {
  if (!client) return 'Venta anónima (Público general)';
  const business = (client.business || client.bussiness || '').trim();
  const name = (client.name || '').trim();
  if (business && name) return `${business} — ${name}`;
  return business || name || `Cliente #${client.id}`;
};

export const matchesClientQuery = (client, rawQuery) => {
  const query = (rawQuery || '').trim().toLowerCase();
  if (!query) return true;

  const fields = [
    String(client.id ?? ''),
    client.name || '',
    client.business || client.bussiness || '',
    client.phone || '',
    client.address || '',
    client.email || '',
  ];

  return fields.some((field) => field.toLowerCase().includes(query));
};
