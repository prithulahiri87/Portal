import { HttpError } from './http.js';

const MAX_BYTES = 1_500_000;

export function detectImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new HttpError(400, 'Image file is empty');
  }
  if (buffer.length > MAX_BYTES) throw new HttpError(400, 'Image must be 1.5 MB or smaller');
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  const head = buffer.subarray(0, 6).toString('ascii');
  if (head === 'GIF87a' || head === 'GIF89a') return 'image/gif';
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  throw new HttpError(400, 'Use a PNG, JPEG, WEBP, or GIF image');
}

export function safeFileName(name, contentType) {
  const extension = contentType === 'image/png'
    ? 'png'
    : contentType === 'image/jpeg'
      ? 'jpg'
      : contentType === 'image/webp'
        ? 'webp'
        : 'gif';
  const base = String(name || 'image')
    .replace(/[/\\]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 60);
  return `${base || 'image'}.${extension}`;
}

export function decodeImagePayload(body) {
  const raw = String(body?.dataBase64 || '');
  if (!/^[A-Za-z0-9+/=\s]+$/.test(raw) || raw.length > 2_100_000) {
    throw new HttpError(400, 'Image payload is invalid');
  }
  const buffer = Buffer.from(raw.replace(/\s/g, ''), 'base64');
  const contentType = detectImage(buffer);
  return {
    bytes: buffer,
    contentType,
    fileName: safeFileName(body?.fileName, contentType),
  };
}
