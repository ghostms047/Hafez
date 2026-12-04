/**
 * Generates the Hafez application icons (PNG) without external tooling.
 * Run with `npm run icons` before packaging.
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

const crc32 = (buffer) => {
  let crc = -1;
  for (let i = 0; i < buffer.length; i += 1) crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
};

const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
};

const encodePng = (width, height, pixels) => {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

const roundedRect = (x, y, width, height, radius, px, py) => {
  if (px < x || py < y || px >= x + width || py >= y + height) return false;
  const r = Math.min(radius, width / 2, height / 2);
  const dx = Math.min(Math.max(px - x, r), width - r);
  const dy = Math.min(Math.max(py - y, r), height - r);
  return (px - (x + dx)) ** 2 + (py - (y + dy)) ** 2 <= r * r;
};

const accent = [0x36, 0x6a, 0x5d];
const cream = [0xf6, 0xfb, 0xf8];

const buildIcon = (size) => {
  const pixels = Buffer.alloc(size * size * 4);
  const pad = size * 0.06;
  const radius = size * 0.22;
  const barWidth = size * 0.085;
  const left = size * 0.31;
  const right = size * 0.61;
  const top = size * 0.28;
  const bottom = size * 0.72;
  const crossTop = size * 0.46;
  const crossBottom = size * 0.54;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      if (roundedRect(pad, pad, size - pad * 2, size - pad * 2, radius, x + 0.5, y + 0.5)) {
        r = accent[0];
        g = accent[1];
        b = accent[2];
        a = 255;
        const inLeft = x >= left && x < left + barWidth && y >= top && y <= bottom;
        const inRight = x >= right && x < right + barWidth && y >= top && y <= bottom;
        const inCross = y >= crossTop && y <= crossBottom && x > left && x < right + barWidth;
        if (inLeft || inRight || inCross) {
          r = cream[0];
          g = cream[1];
          b = cream[2];
        }
        // subtle page-curl corner
        if (roundedRect(size * 0.63, size * 0.66, size * 0.16, size * 0.16, size * 0.03, x, y)) {
          r = 0x2c;
          g = 0x5a;
          b = 0x4f;
        }
      }
      pixels[index] = r;
      pixels[index + 1] = g;
      pixels[index + 2] = b;
      pixels[index + 3] = a;
    }
  }
  return encodePng(size, size, pixels);
};

const outDir = path.join(process.cwd(), 'build');
mkdirSync(outDir, { recursive: true });
writeFileSync(path.join(outDir, 'icon.png'), buildIcon(512));
writeFileSync(path.join(outDir, 'tray.png'), buildIcon(32));
console.log('Wrote build/icon.png and build/tray.png');
