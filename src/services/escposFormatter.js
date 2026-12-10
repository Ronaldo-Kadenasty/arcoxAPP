import { PRINTER_LOGO } from '../assets/printerLogo';

const ESC = 0x1b;
const GS = 0x1d;

// Mapa CP850 (PC850 Multilingual) para caracteres en español
const CP850_MAP = {
  á: 0xa0,
  é: 0x82,
  í: 0xa1,
  ó: 0xa2,
  ú: 0xa3,
  ñ: 0xa4,
  Ñ: 0xa5,
  Á: 0xb5,
  É: 0x90,
  Í: 0xd6,
  Ó: 0xe0,
  Ú: 0xe9,
  ü: 0x81,
  Ü: 0x9a,
  '¡': 0xad,
  '¿': 0xa8,
  '°': 0xf8,
  'º': 0xa7,
  'ª': 0xa6,
};

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export const getLineWidth = (paperWidth = 58, fontSize = 'compact') => {
  if (paperWidth === 80) {
    return fontSize === 'compact' ? 56 : 48;
  }
  // 58mm (384 dots): Font B (9x17) cabe 42 columnas; Font A (12x24) cabe 32 columnas
  return fontSize === 'compact' ? 42 : 32;
};

export const bytesToBase64 = (bytes) => {
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;

    const triplet = (b0 << 16) | (b1 << 8) | b2;
    output += BASE64_CHARS[(triplet >> 18) & 0x3f];
    output += BASE64_CHARS[(triplet >> 12) & 0x3f];
    output += hasB1 ? BASE64_CHARS[(triplet >> 6) & 0x3f] : '=';
    output += hasB2 ? BASE64_CHARS[triplet & 0x3f] : '=';
  }
  return output;
};

export const base64ToBytes = (base64) => {
  const clean = String(base64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
  const bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = BASE64_CHARS.indexOf(clean[i]);
    const c1 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c2 = clean[i + 2] === '=' ? -1 : BASE64_CHARS.indexOf(clean[i + 2]);
    const c3 = clean[i + 3] === '=' ? -1 : BASE64_CHARS.indexOf(clean[i + 3]);

    const triplet =
      (c0 << 18) | (c1 << 12) | ((c2 >= 0 ? c2 : 0) << 6) | (c3 >= 0 ? c3 : 0);

    bytes.push((triplet >> 16) & 0xff);
    if (c2 >= 0) bytes.push((triplet >> 8) & 0xff);
    if (c3 >= 0) bytes.push(triplet & 0xff);
  }
  return bytes;
};

export const encodeCp850Bytes = (text) => {
  const bytes = [];
  const normalized = String(text ?? '').replace(/\r\n/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const code = ch.charCodeAt(0);

    if (code === 0x0a) {
      bytes.push(0x0a);
    } else if (code >= 0x20 && code <= 0x7e) {
      bytes.push(code);
    } else if (CP850_MAP[ch] !== undefined) {
      bytes.push(CP850_MAP[ch]);
    } else {
      const asciiFallback = ch
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      if (asciiFallback.length > 0 && asciiFallback.charCodeAt(0) <= 0x7e) {
        bytes.push(asciiFallback.charCodeAt(0));
      } else {
        bytes.push(0x3f);
      }
    }
  }

  return bytes;
};

export const buildLogoBytes = () => {
  const { widthBytes, height, dataBase64 } = PRINTER_LOGO;
  const bitmap = base64ToBytes(dataBase64);
  const xL = widthBytes & 0xff;
  const xH = (widthBytes >> 8) & 0xff;
  const yL = height & 0xff;
  const yH = (height >> 8) & 0xff;

  const bytes = [
    ESC,
    0x61,
    0x01, // ESC a 1 : centrar
    GS,
    0x76,
    0x30,
    0x00, // GS v 0 m=0 : raster bit image normal
    xL,
    xH,
    yL,
    yH,
  ];

  for (let i = 0; i < bitmap.length; i++) {
    bytes.push(bitmap[i]);
  }

  bytes.push(0x0a);
  bytes.push(ESC, 0x61, 0x00); // ESC a 0 : volver a izquierda
  return bytes;
};

export const buildQrCodeBytes = (qrText, qrLabel = '', moduleSize = 5) => {
  const trimmed = String(qrText || '').trim();
  if (!trimmed) return [];

  const dataBytes = encodeCp850Bytes(trimmed);
  const storeLen = dataBytes.length + 3;
  const pL = storeLen & 0xff;
  const pH = (storeLen >> 8) & 0xff;
  const clampedSize = Math.max(3, Math.min(8, Number(moduleSize) || 5));

  const bytes = [
    0x0a,
    ESC,
    0x61,
    0x01, // Centrar
    // 1) Seleccionar modelo QR 2
    GS,
    0x28,
    0x6b,
    0x04,
    0x00,
    0x31,
    0x41,
    0x32,
    0x00,
    // 2) Tamaño de módulo
    GS,
    0x28,
    0x6b,
    0x03,
    0x00,
    0x31,
    0x43,
    clampedSize,
    // 3) Nivel de corrección de error M (49)
    GS,
    0x28,
    0x6b,
    0x03,
    0x00,
    0x31,
    0x45,
    0x31,
    // 4) Almacenar datos del QR
    GS,
    0x28,
    0x6b,
    pL,
    pH,
    0x31,
    0x50,
    0x30,
  ];

  for (let i = 0; i < dataBytes.length; i++) {
    bytes.push(dataBytes[i]);
  }

  // 5) Imprimir el QR almacenado
  bytes.push(GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30, 0x0a);

  const label = String(qrLabel || '').trim();
  if (label) {
    const labelBytes = encodeCp850Bytes(label);
    for (let i = 0; i < labelBytes.length; i++) {
      bytes.push(labelBytes[i]);
    }
    bytes.push(0x0a);
  }

  bytes.push(ESC, 0x61, 0x00); // Volver a izquierda
  return bytes;
};

export const buildEscPosBytes = (plainText, options = {}) => {
  const {
    fontSize = 'compact',
    includeLogo = true,
    qrText = '',
    qrLabel = '',
    qrModuleSize = 5,
    feedLines = 4,
    cut = true,
  } = options;

  const bytes = [
    ESC,
    0x40, // ESC @ : inicializar impresora
    ESC,
    0x74,
    0x02, // ESC t 2 : seleccionar página de códigos PC850
    ESC,
    0x4d,
    fontSize === 'compact' ? 0x01 : 0x00, // ESC M 1 = Font B (compacta), 0 = Font A (normal)
  ];

  if (includeLogo) {
    const logoBytes = buildLogoBytes();
    for (let i = 0; i < logoBytes.length; i++) {
      bytes.push(logoBytes[i]);
    }
  }

  bytes.push(ESC, 0x61, 0x00); // Alineación izquierda

  const bodyBytes = encodeCp850Bytes(plainText);
  for (let i = 0; i < bodyBytes.length; i++) {
    bytes.push(bodyBytes[i]);
  }

  if (qrText && String(qrText).trim()) {
    const qrBytes = buildQrCodeBytes(qrText, qrLabel, qrModuleSize);
    for (let i = 0; i < qrBytes.length; i++) {
      bytes.push(qrBytes[i]);
    }
  }

  for (let i = 0; i < feedLines; i++) {
    bytes.push(0x0a);
  }

  if (cut) {
    // GS V 66 0 : corte parcial (las 58mm sin cortador lo ignoran)
    bytes.push(GS, 0x56, 0x42, 0x00);
  }

  return bytes;
};

export const buildEscPosBase64Chunks = (
  plainText,
  options = {},
  chunkSize = 256
) => {
  const bytes = buildEscPosBytes(plainText, options);
  const chunks = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(bytesToBase64(bytes.slice(i, i + chunkSize)));
  }
  return chunks;
};
