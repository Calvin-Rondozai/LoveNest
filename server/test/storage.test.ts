import { describe, expect, it } from 'vitest';
import { validateImage } from '../src/lib/storage.js';

// Real 2x2 PNG and JPEG pictures used to exercise upload validation.
const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAQSURBVBhXY3ikbP+fARkAACLnAkSUfiv7AAAAAElFTkSuQmCC';
const JPEG_BASE64 =
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8rri4lu7iWeeV5p5WLySyMWZ2JySSeSSe9FFFTHZHRiP40/V/mf/Z';

const png = () => new Uint8Array(Buffer.from(PNG_BASE64, 'base64'));
const jpeg = () => new Uint8Array(Buffer.from(JPEG_BASE64, 'base64'));
const ascii = (text: string) => new TextEncoder().encode(text);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (bytes: Uint8Array) => {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const pngChunk = (type: string, data: Uint8Array) => {
  const out = new Uint8Array(12 + data.byteLength);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.byteLength);
  out.set(ascii(type), 4);
  out.set(data, 8);
  view.setUint32(8 + data.byteLength, crc32(out.subarray(4, 8 + data.byteLength)));
  return out;
};

/** Insert a chunk after IHDR so the PNG stays structurally valid. */
const insertPngChunk = (source: Uint8Array, type: string, data: Uint8Array) => {
  const chunk = pngChunk(type, data);
  const afterIhdr = 8 + 12 + 13;
  const out = new Uint8Array(source.byteLength + chunk.byteLength);
  out.set(source.subarray(0, afterIhdr), 0);
  out.set(chunk, afterIhdr);
  out.set(source.subarray(afterIhdr), afterIhdr + chunk.byteLength);
  return out;
};

/** Minimal lossless WebP container with a 1x1 VP8L header. */
const webp = () => {
  const vp8l = new Uint8Array([0x2f, 0, 0, 0, 0, 0]);
  const chunk = new Uint8Array(8 + vp8l.byteLength);
  const view = new DataView(chunk.buffer);
  chunk.set(ascii('VP8L'), 0);
  view.setUint32(4, 5, true);
  chunk.set(vp8l, 8);
  const body = new Uint8Array(4 + chunk.byteLength);
  body.set(ascii('WEBP'), 0);
  body.set(chunk, 4);
  const out = new Uint8Array(8 + body.byteLength);
  const outView = new DataView(out.buffer);
  out.set(ascii('RIFF'), 0);
  outView.setUint32(4, body.byteLength, true);
  out.set(body, 8);
  return out;
};

describe('image upload validation', () => {
  it('accepts complete JPEG, PNG and WebP pictures and reports their real format', () => {
    expect(validateImage(png())).toMatchObject({ type: 'image/png', width: 2, height: 2 });
    expect(validateImage(jpeg())).toMatchObject({ type: 'image/jpeg', width: 2, height: 2 });
    expect(validateImage(webp())).toMatchObject({ type: 'image/webp', width: 1, height: 1 });
  });

  it('rejects text, scripts, SVG and GIF renamed as images', () => {
    expect(validateImage(ascii('<script>alert(1)</script>'))).toBeNull();
    expect(validateImage(ascii('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'))).toBeNull();
    expect(validateImage(ascii('GIF89a'))).toBeNull();
    const fakePng = new Uint8Array([...png().subarray(0, 8), ...ascii('<script>alert(1)</script>')]);
    expect(validateImage(fakePng)).toBeNull();
  });

  it('rejects truncated files, corrupted checksums and hidden trailing payloads', () => {
    expect(validateImage(png().subarray(0, png().byteLength - 4))).toBeNull();
    const badCrc = png();
    badCrc[badCrc.byteLength - 1] = (badCrc[badCrc.byteLength - 1]! ^ 0xff);
    expect(validateImage(badCrc)).toBeNull();
    expect(validateImage(new Uint8Array([...png(), ...ascii('<script>alert(1)</script>')]))).toBeNull();
    expect(validateImage(new Uint8Array([...jpeg(), ...ascii('<script>alert(1)</script>')]))).toBeNull();
    expect(validateImage(new Uint8Array([...webp(), ...ascii('<script>alert(1)</script>')]))).toBeNull();
    expect(validateImage(jpeg().subarray(0, jpeg().byteLength - 2))).toBeNull();
  });

  it('rejects unknown critical PNG chunks, including uppercase names at the end of the alphabet', () => {
    expect(validateImage(insertPngChunk(png(), 'ABCD', new Uint8Array([1, 2, 3])))).toBeNull();
    expect(validateImage(insertPngChunk(png(), 'Zzzz', new Uint8Array([1, 2, 3])))).toBeNull();
  });

  it('strips PNG metadata chunks before storing', () => {
    const hidden = ascii('Comment\0<script>alert(1)</script>');
    const dirty = insertPngChunk(png(), 'tEXt', hidden);
    // tEXt is an ancillary chunk, so the picture stays valid but the metadata must not be stored.
    const result = validateImage(dirty);
    expect(result).not.toBeNull();
    expect(new Uint8Array(result!.bytes)).toEqual(png());
    expect(Buffer.from(result!.bytes).includes('script')).toBe(false);
  });

  it('rejects files over the 5 MB limit', () => {
    const huge = new Uint8Array(5 * 1024 * 1024 + 1);
    huge.set(png());
    expect(validateImage(huge)).toBeNull();
  });
});
