import { inflateSync } from 'node:zlib';
import { eq } from 'drizzle-orm';
import { v2 as cloudinary } from 'cloudinary';
import { db } from '../db/client.js';
import { image } from '../db/schema.js';
import { env } from '../env.js';

// Product photo and payment screenshot storage.
//
// Default: photos live in the LoveNest database (Turso) and are served by this API at
// /images/:id. Cloudinary is not available in Zimbabwe, so this needs no extra account.
// The admin dashboard shrinks photos to about 1600px JPEG before upload, so each is ~200-400 KB.
//
// Optional: if Cloudinary keys are set, photos go to Cloudinary instead.

/** Largest photo accepted for upload. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Largest photo stored in the database (the dashboard compresses well below this). */
export const MAX_DB_IMAGE_BYTES = 2 * 1024 * 1024;

type AllowedImageType = 'image/jpeg' | 'image/png' | 'image/webp';

/** Reject decompression bombs and impossible phone/camera dimensions. */
const MAX_IMAGE_PIXELS = 25_000_000;
const MAX_PNG_RAW_BYTES = 64 * 1024 * 1024;

const useCloudinary = Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
if (useCloudinary) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export const imageStorageMode = useCloudinary ? 'cloudinary' : 'database';

export type StoredImage = { url: string; publicId: string };
export type ValidatedImage = { type: AllowedImageType; width: number; height: number; bytes: Uint8Array };

export class ImageTooLargeError extends Error {}
export class InvalidImageError extends Error {}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ALLOWED_PNG_CHUNKS = new Set(['IHDR', 'PLTE', 'tRNS', 'sRGB', 'gAMA', 'cHRM', 'pHYs', 'IDAT', 'IEND']);
const PNG_PASSES = [
  { x: 0, y: 0, dx: 8, dy: 8 },
  { x: 4, y: 0, dx: 8, dy: 8 },
  { x: 0, y: 4, dx: 4, dy: 8 },
  { x: 2, y: 0, dx: 4, dy: 4 },
  { x: 0, y: 2, dx: 2, dy: 4 },
  { x: 1, y: 0, dx: 2, dy: 2 },
  { x: 0, y: 1, dx: 1, dy: 2 },
];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (bytes: Uint8Array, start: number, end: number) => {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const ascii = (bytes: Uint8Array, start: number, length: number) => {
  let out = '';
  for (let i = 0; i < length; i++) out += String.fromCharCode(bytes[start + i]!);
  return out;
};

const readU16BE = (bytes: Uint8Array, offset: number) => (bytes[offset]! << 8) | bytes[offset + 1]!;
const readU16LE = (bytes: Uint8Array, offset: number) => bytes[offset]! | (bytes[offset + 1]! << 8);
const readU32BE = (bytes: Uint8Array, offset: number) =>
  ((bytes[offset]! << 24) | (bytes[offset + 1]! << 16) | (bytes[offset + 2]! << 8) | bytes[offset + 3]!) >>> 0;
const readU32LE = (bytes: Uint8Array, offset: number) =>
  (bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16) | (bytes[offset + 3]! << 24)) >>> 0;

const concatBytes = (parts: Uint8Array[]) => {
  const total = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
};

type PngHeader = {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  interlace: number;
  channels: number;
};

const pngRowBytes = (width: number, header: PngHeader) =>
  Math.ceil((width * header.channels * header.bitDepth) / 8);

const pngExpectedSize = (header: PngHeader) => {
  if (header.interlace === 0) return header.height * (1 + pngRowBytes(header.width, header));
  let total = 0;
  for (const pass of PNG_PASSES) {
    const passWidth =
      header.width <= pass.x ? 0 : Math.ceil((header.width - pass.x) / pass.dx);
    const passHeight =
      header.height <= pass.y ? 0 : Math.ceil((header.height - pass.y) / pass.dy);
    if (passWidth > 0 && passHeight > 0) total += passHeight * (1 + pngRowBytes(passWidth, header));
  }
  return total;
};

const pngFiltersAreValid = (raw: Uint8Array, header: PngHeader) => {
  if (header.interlace === 0) {
    const stride = 1 + pngRowBytes(header.width, header);
    for (let y = 0; y < header.height; y++) {
      const filter = raw[y * stride];
      if (filter === undefined || filter > 4) return false;
    }
    return true;
  }
  let offset = 0;
  for (const pass of PNG_PASSES) {
    const passWidth =
      header.width <= pass.x ? 0 : Math.ceil((header.width - pass.x) / pass.dx);
    const passHeight =
      header.height <= pass.y ? 0 : Math.ceil((header.height - pass.y) / pass.dy);
    if (!passWidth || !passHeight) continue;
    const stride = 1 + pngRowBytes(passWidth, header);
    for (let y = 0; y < passHeight; y++) {
      const filter = raw[offset + y * stride];
      if (filter === undefined || filter > 4) return false;
    }
    offset += passHeight * stride;
  }
  return offset === raw.byteLength;
};

/** Validates the full PNG container, CRCs and zlib pixel stream, and drops metadata chunks. */
const validatePng = (bytes: Uint8Array): { width: number; height: number; bytes: Uint8Array } | null => {
  for (let i = 0; i < PNG_SIGNATURE.length; i++) if (bytes[i] !== PNG_SIGNATURE[i]) return null;

  let offset = PNG_SIGNATURE.length;
  let header: PngHeader | undefined;
  let hasPalette = false;
  let hasData = false;
  let dataClosed = false;
  let ended = false;
  const idatParts: Uint8Array[] = [];
  const keptParts: Uint8Array[] = [bytes.subarray(0, PNG_SIGNATURE.length)];
  let chunks = 0;

  while (offset < bytes.byteLength) {
    if (++chunks > 10_000) return null;
    if (offset + 12 > bytes.byteLength) return null;
    const length = readU32BE(bytes, offset);
    if (length > 0x7fffffff) return null;
    const typeStart = offset + 4;
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const chunkEnd = dataEnd + 4;
    if (chunkEnd > bytes.byteLength) return null;
    const type = ascii(bytes, typeStart, 4);
    if (!/^[A-Za-z]{4}$/.test(type)) return null;
    if (crc32(bytes, typeStart, dataEnd) !== readU32BE(bytes, dataEnd)) return null;

    if (!header && (type !== 'IHDR' || length !== 13)) return null;

    if (type === 'IHDR') {
      if (header) return null;
      const width = readU32BE(bytes, dataStart);
      const height = readU32BE(bytes, dataStart + 4);
      const bitDepth = bytes[dataStart + 8]!;
      const colorType = bytes[dataStart + 9]!;
      const compression = bytes[dataStart + 10]!;
      const filter = bytes[dataStart + 11]!;
      const interlace = bytes[dataStart + 12]!;
      const channelsByType: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
      const depthsByType: Record<number, number[]> = {
        0: [1, 2, 4, 8, 16],
        2: [8, 16],
        3: [1, 2, 4, 8],
        4: [8, 16],
        6: [8, 16],
      };
      const channels = channelsByType[colorType];
      if (!width || !height || !channels) return null;
      if (!depthsByType[colorType]?.includes(bitDepth)) return null;
      if (compression !== 0 || filter !== 0 || interlace > 1) return null;
      header = { width, height, bitDepth, colorType, interlace, channels };
      keptParts.push(bytes.subarray(offset, chunkEnd));
    } else if (type === 'PLTE') {
      if (hasPalette || hasData || length === 0 || length % 3 !== 0 || length > 768) return null;
      if (header?.colorType === 3 && length > 3 * (1 << header.bitDepth)) return null;
      hasPalette = true;
      keptParts.push(bytes.subarray(offset, chunkEnd));
    } else if (type === 'IDAT') {
      if (!header || dataClosed) return null;
      hasData = true;
      idatParts.push(bytes.subarray(dataStart, dataEnd));
      keptParts.push(bytes.subarray(offset, chunkEnd));
    } else if (type === 'IEND') {
      if (length !== 0 || !header || !hasData || chunkEnd !== bytes.byteLength) return null;
      keptParts.push(bytes.subarray(offset, chunkEnd));
      offset = chunkEnd;
      ended = true;
      break;
    } else {
      if (hasData) dataClosed = true;
      if (!header) return null;
      const critical = type.charCodeAt(0) >= 65 && type.charCodeAt(0) <= 90;
      if (critical) return null;
      if (type === 'acTL' || type === 'fcTL' || type === 'fdAT') return null;
      if (type === 'tRNS') {
        if (hasData) return null;
        if (header.colorType === 3) {
          if (!hasPalette || length > 256) return null;
        } else if (header.colorType === 0) {
          if (length !== 2) return null;
        } else if (header.colorType === 2) {
          if (length !== 6) return null;
        } else {
          return null;
        }
      }
      if (ALLOWED_PNG_CHUNKS.has(type)) keptParts.push(bytes.subarray(offset, chunkEnd));
    }

    offset = chunkEnd;
  }

  if (!ended || !header || !hasData) return null;
  if (header.colorType === 3 && !hasPalette) return null;
  if ((header.colorType === 0 || header.colorType === 4) && hasPalette) return null;
  if (header.width * header.height > MAX_IMAGE_PIXELS) return null;

  const expected = pngExpectedSize(header);
  if (expected <= 0 || expected > MAX_PNG_RAW_BYTES) return null;
  let pixels: Buffer;
  try {
    pixels = inflateSync(Buffer.concat(idatParts), { maxOutputLength: expected });
  } catch {
    return null;
  }
  if (pixels.byteLength !== expected || !pngFiltersAreValid(pixels, header)) return null;

  return { width: header.width, height: header.height, bytes: concatBytes(keptParts) };
};

const isJpegSof = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;

/** Walks the JPEG marker structure, checks dimensions and rejects bytes appended after EOI. */
const validateJpeg = (bytes: Uint8Array): { width: number; height: number } | null => {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  let i = 2;
  let width = 0;
  let height = 0;
  let hasFrame = false;
  let hasScan = false;
  let hasEnd = false;

  while (i < bytes.byteLength) {
    if (bytes[i] !== 0xff) return null;
    while (i < bytes.byteLength && bytes[i] === 0xff) i++;
    if (i >= bytes.byteLength) return null;
    const marker = bytes[i++]!;
    if (marker === 0xd9) {
      if (i !== bytes.byteLength) return null;
      hasEnd = true;
      break;
    }
    if (marker === 0x00 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) return null;
    if (marker === 0x01) continue;
    if (i + 2 > bytes.byteLength) return null;
    const length = readU16BE(bytes, i);
    if (length < 2 || i + length > bytes.byteLength) return null;
    const dataStart = i + 2;
    const segmentEnd = i + length;

    if (isJpegSof(marker)) {
      if (hasFrame || length < 8) return null;
      const precision = bytes[dataStart]!;
      const components = bytes[dataStart + 5]!;
      height = readU16BE(bytes, dataStart + 1);
      width = readU16BE(bytes, dataStart + 3);
      if (precision !== 8 && precision !== 12) return null;
      if (components < 1 || components > 4 || length !== 8 + components * 3) return null;
      hasFrame = true;
    } else if (marker === 0xda) {
      if (!hasFrame || length < 6) return null;
      const components = bytes[dataStart]!;
      if (components < 1 || components > 4 || length !== 6 + components * 2) return null;
      hasScan = true;
      i = segmentEnd;
      while (i < bytes.byteLength) {
        if (bytes[i] !== 0xff) {
          i++;
          continue;
        }
        let j = i + 1;
        while (j < bytes.byteLength && bytes[j] === 0xff) j++;
        if (j >= bytes.byteLength) return null;
        const next = bytes[j]!;
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
          i = j + 1;
          continue;
        }
        i = j - 1;
        break;
      }
      if (i >= bytes.byteLength) return null;
      continue;
    }

    i = segmentEnd;
  }

  if (!hasFrame || !hasScan || !hasEnd) return null;
  if (!width || !height || width * height > MAX_IMAGE_PIXELS) return null;
  return { width, height };
};

/** Validates the WebP RIFF container and still-image bitstream headers, rejecting extra chunks. */
const validateWebp = (bytes: Uint8Array): { width: number; height: number } | null => {
  if (bytes.byteLength < 20) return null;
  if (ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') return null;
  if (readU32LE(bytes, 4) + 8 !== bytes.byteLength) return null;

  let offset = 12;
  let width = 0;
  let height = 0;
  let hasCanvas = false;
  let hasImage = false;
  let chunkCount = 0;

  while (offset < bytes.byteLength) {
    if (++chunkCount > 8 || offset + 8 > bytes.byteLength) return null;
    const type = ascii(bytes, offset, 4);
    const size = readU32LE(bytes, offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + size;
    const paddedEnd = dataEnd + (size & 1);
    if (paddedEnd > bytes.byteLength) return null;
    if ((size & 1) !== 0 && bytes[dataEnd] !== 0) return null;

    if (type === 'VP8X') {
      if (offset !== 12 || size !== 10) return null;
      const flags = bytes[dataStart]!;
      if ((flags & ~0x30) !== 0) return null;
      width = 1 + (bytes[dataStart + 4]! | (bytes[dataStart + 5]! << 8) | (bytes[dataStart + 6]! << 16));
      height = 1 + (bytes[dataStart + 7]! | (bytes[dataStart + 8]! << 8) | (bytes[dataStart + 9]! << 16));
      hasCanvas = true;
    } else if (type === 'VP8 ') {
      if (hasImage || size < 10) return null;
      if ((bytes[dataStart]! & 1) !== 0) return null;
      if (bytes[dataStart + 3] !== 0x9d || bytes[dataStart + 4] !== 0x01 || bytes[dataStart + 5] !== 0x2a) return null;
      const frameWidth = readU16LE(bytes, dataStart + 6) & 0x3fff;
      const frameHeight = readU16LE(bytes, dataStart + 8) & 0x3fff;
      if (!frameWidth || !frameHeight) return null;
      if (hasCanvas && (frameWidth !== width || frameHeight !== height)) return null;
      if (!hasCanvas) {
        width = frameWidth;
        height = frameHeight;
      }
      hasImage = true;
    } else if (type === 'VP8L') {
      if (hasImage || size < 5 || bytes[dataStart] !== 0x2f) return null;
      const bits = readU32LE(bytes, dataStart + 1);
      const frameWidth = (bits & 0x3fff) + 1;
      const frameHeight = ((bits >>> 14) & 0x3fff) + 1;
      if (hasCanvas && (frameWidth !== width || frameHeight !== height)) return null;
      if (!hasCanvas) {
        width = frameWidth;
        height = frameHeight;
      }
      hasImage = true;
    } else if (type === 'ALPH') {
      if (!hasCanvas || hasImage || size === 0) return null;
    } else if (type === 'ICCP') {
      if (hasImage || size === 0) return null;
    } else {
      return null;
    }

    offset = paddedEnd;
  }

  if (offset !== bytes.byteLength || !hasImage) return null;
  if (!width || !height || width * height > MAX_IMAGE_PIXELS) return null;
  return { width, height };
};

/**
 * Validates an upload as a real JPEG, PNG or WebP picture: checks the file signature,
 * complete container structure, dimensions and image data, and rejects trailing or
 * disguised payloads. PNG metadata chunks are removed from the returned bytes.
 */
export function validateImage(bytes: Uint8Array): ValidatedImage | null {
  if (bytes.byteLength < 12 || bytes.byteLength > MAX_IMAGE_BYTES) return null;
  if (PNG_SIGNATURE.every((value, i) => bytes[i] === value)) {
    const png = validatePng(bytes);
    return png ? { type: 'image/png', ...png } : null;
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const jpeg = validateJpeg(bytes);
    return jpeg ? { type: 'image/jpeg', ...jpeg, bytes } : null;
  }
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    const webp = validateWebp(bytes);
    return webp ? { type: 'image/webp', ...webp, bytes } : null;
  }
  return null;
}

/**
 * Stores an already validated photo in the same place as product pictures (Cloudinary if
 * configured, otherwise the LoveNest database). Relative URLs (/images/<id>) are resolved
 * against the API URL. The stored type and bytes come from validation, never from the
 * upload's declared type.
 */
export async function storeValidatedImage(validated: ValidatedImage, folder = 'lovenest/products'): Promise<StoredImage> {
  if (useCloudinary) {
    const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: 'image', transformation: [{ width: 1280, height: 1280, crop: 'limit' }] },
        (error, res) => (error || !res ? reject(error ?? new Error('Upload failed')) : resolve(res)),
      );
      stream.end(Buffer.from(validated.bytes));
    });
    return { url: result.secure_url.replace('/image/upload/', '/image/upload/f_auto,q_auto/'), publicId: result.public_id };
  }

  if (validated.bytes.byteLength > MAX_DB_IMAGE_BYTES) throw new ImageTooLargeError('This photo is larger than 2 MB. Use a smaller photo.');
  const [row] = await db
    .insert(image)
    .values({ contentType: validated.type, size: validated.bytes.byteLength, data: Buffer.from(validated.bytes) })
    .returning({ id: image.id });
  return { url: `/images/${row!.id}`, publicId: `db:${row!.id}` };
}

/**
 * Validates and stores an uploaded photo. Used by the app and by older admin image endpoints.
 */
export async function storeProductImage(bytes: Uint8Array, folder = 'lovenest/products'): Promise<StoredImage> {
  const validated = validateImage(bytes);
  if (!validated) throw new InvalidImageError('Choose a JPG, PNG or WebP image.');
  return storeValidatedImage(validated, folder);
}

export async function deleteProductImage(publicId: string | null | undefined) {
  if (!publicId) return;
  try {
    if (publicId.startsWith('db:')) {
      await db.delete(image).where(eq(image.id, publicId.slice(3)));
    } else if (useCloudinary) {
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    }
  } catch {
    // A missing old photo must never block saving or deleting a product.
  }
}

export async function loadImage(id: string) {
  const [row] = await db.select().from(image).where(eq(image.id, id));
  return row ?? null;
}
