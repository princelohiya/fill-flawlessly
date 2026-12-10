/* Generates icon PNGs without any dependencies (Node's zlib only). */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const OUT = path.join(__dirname, "..", "icons");
const SIZES = [16, 32, 48, 128];
const SS = 4; // supersampling per axis

/* ------------------------------- geometry ------------------------------- */

// Rounded square coverage test.
function inRoundedSquare(x, y, r) {
  if (x < 0 || y < 0 || x > 1 || y > 1) return false;
  const cx = Math.min(Math.max(x, r), 1 - r);
  const cy = Math.min(Math.max(y, r), 1 - r);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

const BOLT = [
  [0.565, 0.135],
  [0.3, 0.56],
  [0.468, 0.56],
  [0.415, 0.875],
  [0.72, 0.45],
  [0.532, 0.45],
];

function inPolygon(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const lerp = (a, b, t) => a + (b - a) * t;
const TOP_COLOR = [0x6b, 0x6d, 0xf2];
const BOTTOM_COLOR = [0x43, 0x38, 0xca];

function render(size) {
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let tile = 0;
      let bolt = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const u = (x + (sx + 0.5) / SS) / size;
          const v = (y + (sy + 0.5) / SS) / size;
          if (inRoundedSquare(u, v, size <= 24 ? 0.16 : 0.24)) tile++;
          if (inPolygon(u, v, BOLT)) bolt++;
        }
      }
      const n = SS * SS;
      const tileA = tile / n;
      const boltA = Math.min(1, bolt / n) * tileA;
      const t = y / (size - 1);
      const r = lerp(TOP_COLOR[0], BOTTOM_COLOR[0], t);
      const g = lerp(TOP_COLOR[1], BOTTOM_COLOR[1], t);
      const b = lerp(TOP_COLOR[2], BOTTOM_COLOR[2], t);
      const i = (y * size + x) * 4;
      px[i] = Math.round(lerp(r, 255, boltA));
      px[i + 1] = Math.round(lerp(g, 255, boltA));
      px[i + 2] = Math.round(lerp(b, 255, boltA));
      px[i + 3] = Math.round(tileA * 255);
    }
  }
  return px;
}

/* --------------------------------- PNG ---------------------------------- */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

fs.mkdirSync(OUT, { recursive: true });
for (const size of SIZES) {
  const file = path.join(OUT, `icon${size}.png`);
  fs.writeFileSync(file, encodePng(size, render(size)));
  console.log(`${file} — ${fs.statSync(file).size} bytes`);
}
