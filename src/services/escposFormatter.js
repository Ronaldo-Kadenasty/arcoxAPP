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
        bytes.push(0x3f); // '?'
      }
    }
  }

  return bytes;
};

export const buildEscPosBytes = (plainText, options = {}) => {
  const { feedLines = 4, cut = true } = options;
  const bytes = [
    ESC,
    0x40, // ESC @ : inicializar impresora
    ESC,
    0x74,
    0x02, // ESC t 2 : seleccionar página de códigos PC850
    ESC,
    0x61,
    0x00, // ESC a 0 : alineación izquierda
  ];

  const bodyBytes = encodeCp850Bytes(plainText);
  for (let i = 0; i < bodyBytes.length; i++) {
    bytes.push(bodyBytes[i]);
  }

  for (let i = 0; i < feedLines; i++) {
    bytes.push(0x0a);
  }

  if (cut) {
    // GS V 66 0 : corte parcial (las impresoras 58mm sin cortador simplemente lo ignoran)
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

export const extractPlainTextFromTicketUrl = (ticketUrl) => {
  if (!ticketUrl) return '';
  const trimmed = String(ticketUrl).trimStart();
  const body = trimmed.toLowerCase().startsWith('rawbt:')
    ? trimmed.slice(6)
    : trimmed;

  if (/%[0-9A-Fa-f]{2}/.test(body)) {
    try {
      return decodeURIComponent(body);
    } catch (e) {
      return body;
    }
  }

  return body;
};
