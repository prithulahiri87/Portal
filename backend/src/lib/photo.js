import { HttpError } from './http.js';

const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function readPhoto(body) {
  const encoded = body?.photoBase64;
  if (!encoded) return null;
  const type = String(body.photoContentType || '');
  if (!PHOTO_TYPES.has(type)) throw new HttpError(400, 'Picture must be a JPEG, PNG, or WebP image');
  let bytes;
  try {
    bytes = Buffer.from(String(encoded), 'base64');
  } catch {
    throw new HttpError(400, 'Picture could not be read');
  }
  if (bytes.length < 1 || bytes.length > 100000) throw new HttpError(400, 'Picture must be under 100 KB');
  const jpeg = type === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8;
  const png = type === 'image/png' && bytes[0] === 0x89 && bytes[1] === 0x50;
  const webp = type === 'image/webp' && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!jpeg && !png && !webp) throw new HttpError(400, 'Picture could not be read');
  return { bytes, type };
}
