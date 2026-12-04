// Builds public/cards/all-paid-v1.png, the APNG hero of the SUC-45 "all paid" card, from
// docs/design/cards/all-paid.html. Needs Google Chrome; run: node scripts/make-all-paid-apng.mjs
//
// LINE rules the file meets: APNG, 1:1, plays once (num_plays 1), at most 300 KB. Its default image
// (IDAT) is the finished, stamped frame and sits outside the animation, so a viewer that can't animate
// shows "done". Frames are palette-indexed and each holds only the area that changed since the last.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";
import sharp from "sharp";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SRC = pathToFileURL(resolve("docs/design/cards/all-paid.html")).href;
const OUT = resolve("public/cards/all-paid-v1.png");
const SIZE = 600;
const LIMIT = 300 * 1024;
/** Flat art: few colours keep every frame small; edge pixels snap to the nearest. */
const COLOURS = 40;
/** Frame times in ms. The animation ends on the last one, which is also the default image. */
const TIMES = [0, 90, 180, 270, 380, 500, 650, 720, 790, 860, 950, 1050, 1150, 1250, 1350, 1450, 1550, 1700, 1850, 2050, 2400];

const dir = mkdtempSync(join(tmpdir(), "all-paid-"));
const frames = [];
try {
  for (const t of TIMES) {
    const file = join(dir, `f${t}.png`);
    execFileSync(CHROME, [
      "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
      `--window-size=${SIZE},${SIZE}`, "--virtual-time-budget=4000", `--screenshot=${file}`, `${SRC}#t=${t}`,
    ], { stdio: "ignore" });
    const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.width !== SIZE || info.height !== SIZE) throw new Error(`frame ${t}: ${info.width}×${info.height}`);
    frames.push(data);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}

// One palette for every frame: the most used colours; any other pixel takes the nearest.
const counts = new Map();
for (const f of frames) for (let i = 0; i < f.length; i += 3) {
  const c = (f[i] << 16) | (f[i + 1] << 8) | f[i + 2];
  counts.set(c, (counts.get(c) ?? 0) + 1);
}
const palette = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, COLOURS).map(([c]) => c);
const lookup = new Map(palette.map((c, i) => [c, i]));
const nearest = (c) => {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const p = palette[i];
    const d = ((p >> 16) - (c >> 16)) ** 2 + (((p >> 8) & 255) - ((c >> 8) & 255)) ** 2 + ((p & 255) - (c & 255)) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  lookup.set(c, best);
  return best;
};
const indexed = frames.map((f) => {
  const out = new Uint8Array(SIZE * SIZE);
  for (let i = 0, j = 0; i < f.length; i += 3, j++) {
    const c = (f[i] << 16) | (f[i + 1] << 8) | f[i + 2];
    out[j] = lookup.get(c) ?? nearest(c);
  }
  return out;
});

// PNG chunks.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; };
const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n); return b; };
const chunk = (type, data) => {
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  return Buffer.concat([u32(data.length), td, u32(crc(td))]);
};
/** Rows of a region, each with filter byte 0, deflated. */
const pixels = (img, x, y, w, h) => {
  const raw = Buffer.alloc((w + 1) * h);
  for (let r = 0; r < h; r++) {
    raw[r * (w + 1)] = 0;
    raw.set(img.subarray((y + r) * SIZE + x, (y + r) * SIZE + x + w), r * (w + 1) + 1);
  }
  return deflateSync(raw, { level: 9 });
};
/** The smallest box holding every pixel that differs from the previous frame. */
const changed = (prev, next) => {
  let x0 = SIZE, y0 = SIZE, x1 = -1, y1 = -1;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (prev[y * SIZE + x] !== next[y * SIZE + x]) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? { x: 0, y: 0, w: 1, h: 1 } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
};

const plte = Buffer.alloc(palette.length * 3);
palette.forEach((c, i) => { plte[i * 3] = c >> 16; plte[i * 3 + 1] = (c >> 8) & 255; plte[i * 3 + 2] = c & 255; });

const parts = [
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", Buffer.concat([u32(SIZE), u32(SIZE), Buffer.from([8, 3, 0, 0, 0])])),
  chunk("acTL", Buffer.concat([u32(indexed.length), u32(1)])),
  chunk("PLTE", plte),
  // Default image: the finished frame, outside the animation (no fcTL before it).
  chunk("IDAT", pixels(indexed.at(-1), 0, 0, SIZE, SIZE)),
];
let seq = 0;
indexed.forEach((img, i) => {
  const box = i === 0 ? { x: 0, y: 0, w: SIZE, h: SIZE } : changed(indexed[i - 1], img);
  const delay = i + 1 < TIMES.length ? TIMES[i + 1] - TIMES[i] : 1000;
  parts.push(chunk("fcTL", Buffer.concat([
    u32(seq++), u32(box.w), u32(box.h), u32(box.x), u32(box.y), u16(delay), u16(1000), Buffer.from([0, 0]),
  ])));
  parts.push(chunk("fdAT", Buffer.concat([u32(seq++), pixels(img, box.x, box.y, box.w, box.h)])));
});
parts.push(chunk("IEND", Buffer.alloc(0)));

writeFileSync(OUT, Buffer.concat(parts));
const bytes = statSync(OUT).size;
console.log(`${OUT}: ${indexed.length} frames, ${palette.length} colours, ${(bytes / 1024).toFixed(1)} KB`);
if (bytes > LIMIT) {
  console.error(`Over LINE's ${LIMIT / 1024} KB limit for animated images.`);
  process.exitCode = 1;
}
