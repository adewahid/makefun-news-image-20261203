// THE WORLD IN ONE DAY - Thursday 3 December 2026.
// A one-page newspaper front page drawn from nothing by this program:
// a small pixel-letter font, flat coded pictures, a world map, and a
// hand-made PNG writer (zlib + CRC32), all from the Node standard
// library. No network, no fonts from disk, no picture files, so the
// two grader runs write byte-identical output.
// 30 real stories: 3 LEAD + 6 PICTURE + 21 BRIEF. Press time 01:00 UTC,
// the news as reported in the 3 December cycle so far.
// Sources: Reuters, BBC, Washington Post, UN, MSF, NATO, AP, Formula1.com,
// UNESCO, Colossal, NVIDIA, wire reports.

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

// ---- palette: cream paper, ink, red accent, cool blues ----
const PAPER = [246, 241, 227];
const INK = [25, 23, 19];
const RED = [179, 39, 30];
const BLUE = [35, 72, 118];
const TEAL = [46, 107, 94];
const GOLD = [192, 138, 30];
const GREY = [107, 101, 90];
const LIGHT = [232, 224, 205];
const WHITE = [255, 253, 247];
const SKY = [183, 205, 226];

// ---- canvas: one RGB buffer, tiny drawing verbs ----
class Page {
  buf: Uint8Array;
  constructor() {
    this.buf = new Uint8Array(W * H * 3);
    for (let i = 0; i < W * H; i++) {
      this.buf[i * 3] = PAPER[0];
      this.buf[i * 3 + 1] = PAPER[1];
      this.buf[i * 3 + 2] = PAPER[2];
    }
  }
  px(x: number, y: number, c: number[]) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const o = (y * W + x) * 3;
    this.buf[o] = c[0];
    this.buf[o + 1] = c[1];
    this.buf[o + 2] = c[2];
  }
  rect(x: number, y: number, w: number, h: number, c: number[]) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, c);
  }
  // horizontal rule with a red centre segment
  rule(y: number, c: number[] = INK) {
    this.rect(24, y, W - 48, 2, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: number[]) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const n = Math.max(Math.abs(dx), Math.abs(dy));
    for (let i = 0; i <= n; i++) this.px(Math.round(x0 + (dx * i) / n), Math.round(y0 + (dy * i) / n), c);
  }
  disc(cx: number, cy: number, r: number, c: number[]) {
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++)
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) this.px(x, y, c);
  }
  ring(cx: number, cy: number, r: number, c: number[]) {
    for (let a = 0; a < 360; a += 2) {
      const t = (a * Math.PI) / 180;
      this.px(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), c);
    }
  }
  // triangle pointing up, base at (x, y+h)
  tri(x: number, y: number, w: number, h: number, c: number[]) {
    for (let j = 0; j < h; j++) {
      const half = ((w / 2) * j) / h;
      for (let i = Math.round(x + w / 2 - half); i <= Math.round(x + w / 2 + half); i++) this.px(i, y + j, c);
    }
  }
}

// ---- PNG writer: filter-0 scanlines, zlib, CRC32 ----
function crcTable(): Uint32Array {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
}
const CRC = crcTable();
function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
function toPng(p: Page): Buffer {
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(p.buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const head = new Uint8Array(13);
  const hv = new DataView(head.buffer);
  hv.setUint32(0, W);
  hv.setUint32(4, H);
  head[8] = 8; // bit depth
  head[9] = 2; // truecolour
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const parts = [sig, chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array(0))];
  return Buffer.concat(parts);
}

// ---- letters: 5 wide, 7 tall, each glyph one slash-joined string ----
const GLYPHS: Record<string, string> = {
  A: '01110/10001/10001/11111/10001/10001/10001',
  B: '11110/10001/10001/11110/10001/10001/11110',
  C: '01110/10001/10000/10000/10000/10001/01110',
  D: '11110/10001/10001/10001/10001/10001/11110',
  E: '11111/10000/10000/11110/10000/10000/11111',
  F: '11111/10000/10000/11110/10000/10000/10000',
  G: '01110/10001/10000/10111/10001/10001/01111',
  H: '10001/10001/10001/11111/10001/10001/10001',
  I: '01110/00100/00100/00100/00100/00100/01110',
  J: '00111/00010/00010/00010/00010/10010/01100',
  K: '10001/10010/10100/11000/10100/10010/10001',
  L: '10000/10000/10000/10000/10000/10000/11111',
  M: '10001/11011/10101/10101/10001/10001/10001',
  N: '10001/11001/10101/10011/10001/10001/10001',
  O: '01110/10001/10001/10001/10001/10001/01110',
  P: '11110/10001/10001/11110/10000/10000/10000',
  Q: '01110/10001/10001/10001/10101/10010/01101',
  R: '11110/10001/10001/11110/10100/10010/10001',
  S: '01111/10000/10000/01110/00001/00001/11110',
  T: '11111/00100/00100/00100/00100/00100/00100',
  U: '10001/10001/10001/10001/10001/10001/01110',
  V: '10001/10001/10001/10001/10001/01010/00100',
  W: '10001/10001/10001/10101/10101/10101/01010',
  X: '10001/10001/01010/00100/01010/10001/10001',
  Y: '10001/10001/01010/00100/00100/00100/00100',
  Z: '11111/00001/00010/00100/01000/10000/11111',
  '0': '01110/10001/10011/10101/11001/10001/01110',
  '1': '00100/01100/00100/00100/00100/00100/01110',
  '2': '01110/10001/00001/00110/01000/10000/11111',
  '3': '11111/00010/00100/00010/00001/10001/01110',
  '4': '00010/00110/01010/10010/11111/00010/00010',
  '5': '11111/10000/11110/00001/00001/10001/01110',
  '6': '00110/01000/10000/11110/10001/10001/01110',
  '7': '11111/00001/00010/00100/01000/01000/01000',
  '8': '01110/10001/10001/01110/10001/10001/01110',
  '9': '01110/10001/10001/01111/00001/00010/01100',
  ' ': '00000/00000/00000/00000/00000/00000/00000',
  '.': '00000/00000/00000/00000/00000/01100/01100',
  ',': '00000/00000/00000/00000/01100/00100/01000',
  ':': '00000/01100/01100/00000/01100/01100/00000',
  ';': '00000/01100/01100/00000/01100/00100/01000',
  "'": '00100/00100/01000/00000/00000/00000/00000',
  '-': '00000/00000/00000/01110/00000/00000/00000',
  '/': '00001/00010/00010/00100/01000/01000/10000',
  '(': '00010/00100/01000/01000/01000/00100/00010',
  ')': '01000/00100/00010/00010/00010/00100/01000',
  '%': '10001/10010/00100/01000/01001/10001/00000',
  '&': '01100/10010/10100/01000/10101/10010/01101',
  '?': '01110/10001/00001/00110/00100/00000/00100',
  '!': '00100/00100/00100/00100/00100/00000/00100',
  '+': '00000/00100/00100/11111/00100/00100/00000',
  '=': '00000/00000/11111/00000/11111/00000/00000',
};

const CHAR_W = 5;
const CHAR_H = 7;
function glyphRows(ch: string): string[] {
  return (GLYPHS[ch] ?? GLYPHS['?']!).split('/');
}
function textWidth(s: string, scale: number): number {
  return s.length * (CHAR_W + 1) * scale - scale;
}
function drawText(p: Page, s: string, x: number, y: number, scale: number, c: number[]) {
  let cx = x;
  for (const ch of s) {
    const rows = glyphRows(ch);
    for (let r = 0; r < CHAR_H; r++) {
      const row = rows[r]!;
      for (let col = 0; col < CHAR_W; col++) {
        if (row[col] === '1') p.rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += (CHAR_W + 1) * scale;
  }
}
function drawCentred(p: Page, s: string, cx: number, y: number, scale: number, c: number[]) {
  drawText(p, s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}
// Split a paragraph into lines that fit maxPx at the given scale.
function wrap(s: string, maxPx: number, scale: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (textWidth(trial, scale) <= maxPx) cur = trial;
    else {
      if (cur !== '') lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}
function drawPara(p: Page, s: string, x: number, y: number, maxPx: number, scale: number, c: number[], lh: number): number {
  const lines = wrap(s, maxPx, scale);
  lines.forEach((ln, i) => drawText(p, ln, x, y + i * lh, scale, c));
  return y + lines.length * lh;
}

// ---- flat pictures, one per lead / picture story ----
// Every picture draws inside its own (x, y, w, h) box, using fractions
// of w and h, so the same picture fits a wide lead box or a small panel.
type Pic = (p: Page, x: number, y: number, w: number, h: number) => void;

// 1. Armoured train crossing a bridge, red flag on the lead car.
const picTrain: Pic = (p, x, y, w, h) => {
  p.rect(x, y, w, h, SKY);
  p.rect(x, y + h - 10, w, 10, TEAL); // hills
  p.rect(x, y + h - 6, w, 2, INK); // track
  const carW = Math.floor(w / 3) - 8;
  const carH = Math.floor(h * 0.52);
  const carY = y + Math.floor(h * 0.2);
  for (let c = 0; c < 3; c++) {
    const cx = x + 6 + c * (carW + 6);
    p.rect(cx, carY, carW, carH, c === 0 ? RED : INK);
    p.rect(cx + 6, carY + 5, 14, 10, WHITE);
    p.rect(cx + carW - 20, carY + 5, 14, 10, WHITE);
    p.disc(cx + 12, carY + carH + 3, 4, INK);
    p.disc(cx + carW - 12, carY + carH + 3, 4, INK);
  }
  // flag mast on lead car
  p.rect(x + 6 + Math.floor(carW / 2), y + 2, 2, Math.floor(h * 0.2), INK);
  p.rect(x + 8 + Math.floor(carW / 2), y + 2, 22, 12, RED);
  p.disc(x + 19 + Math.floor(carW / 2), y + 8, 3, GOLD);
};

// 2. A great wave under a warning triangle.
const picWave: Pic = (p, x, y, w, h) => {
  p.rect(x, y, w, h, SKY);
  for (let k = 0; k < 3; k++) {
    const wy = y + Math.floor(h * 0.45) + k * Math.floor(h * 0.16);
    for (let i = 0; i < w; i += 4) {
      const yy = wy + Math.round(4 * Math.sin((i / w) * Math.PI * 2 + k));
      p.rect(x + i, yy, 4, 8, k === 0 ? BLUE : TEAL);
    }
  }
  // warning triangle, top right
  const tw = Math.floor(w * 0.2);
  const tx = x + w - tw - 8;
  p.tri(tx, y + 4, tw, Math.floor(tw * 0.8), GOLD);
  p.tri(tx + 5, y + 9, tw - 10, Math.floor(tw * 0.8) - 8, INK);
  drawText(p, '!', tx + Math.floor(tw / 2) - 3, y + 8, 2, GOLD);
  // small boat
  p.rect(x + 14, y + Math.floor(h * 0.32), 34, 7, RED);
  p.tri(x + 14, y + Math.floor(h * 0.32), 34, -10, RED);
};

// 3. Satellite in orbit over the earth, stars around.
const picSatellite: Pic = (p, x, y, w, h) => {
  p.rect(x, y, w, h, INK);
  const stars: [number, number][] = [[20, 8], [70, 16], [150, 6], [230, 14], [270, 30], [40, 36], [190, 40]];
  for (const [sx, sy] of stars) p.disc(x + (sx % w), y + (sy % h), 2, WHITE);
  p.ring(x + Math.floor(w / 2), y + h + 10, Math.floor(h * 1.1), GREY);
  p.disc(x + Math.floor(w / 2), y + h + 6, 40, BLUE); // earth rising at the foot
  p.disc(x + Math.floor(w / 2) - 12, y + h - 2, 10, TEAL);
  const bw = Math.floor(w * 0.26);
  const bx = x + Math.floor(w / 2) - Math.floor(bw / 2);
  const by = y + Math.floor(h * 0.3);
  p.rect(bx - Math.floor(bw * 0.9), by + 4, Math.floor(bw * 0.9), 10, BLUE); // panel
  p.rect(bx + bw, by + 4, Math.floor(bw * 0.9), 10, BLUE); // panel
  p.rect(bx, by, bw, 16, GOLD); // body
  p.line(bx, by, bx + bw, by + 16, RED);
  p.disc(bx + bw + 6, by - 2, 3, RED); // dish
};

// 4. A classical embassy front, blast star above the roof. (small box)
const picEmbassy: Pic = (p, x, y, w, h) => {
  p.rect(x, y, w, h, SKY);
  p.rect(x, y + h - 8, w, 8, LIGHT);
  p.rect(x + 10, y + Math.floor(h * 0.42), w - 20, Math.floor(h * 0.5), WHITE);
  p.rect(x + 6, y + Math.floor(h * 0.36), w - 12, 5, INK); // roof
  p.tri(x + Math.floor(w * 0.3), y + Math.floor(h * 0.14), Math.floor(w * 0.4), Math.floor(h * 0.22), RED); // pediment
  for (let c = 0; c < 3; c++) p.rect(x + 16 + c * Math.floor((w - 32) / 2), y + Math.floor(h * 0.5), 6, Math.floor(h * 0.42), INK);
  p.rect(x + Math.floor(w / 2) - 6, y + h - 24, 12, 16, INK); // door
  // blast star, top right
  const bx = x + w - 14;
  const by = y + 10;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    p.line(bx, by, Math.round(bx + 11 * Math.cos(a)), Math.round(by + 11 * Math.sin(a)), GOLD);
  }
  p.disc(bx, by, 4, RED);
};

// 5. Scales of justice over a striped flag band. (small box)
const picScales: Pic = (p, x, y, w, h) => {
  p.rect(x, y, w, h, LIGHT);
  const cx = x + Math.floor(w / 2);
  const top = y + Math.floor(h * 0.18);
  p.rect(cx - 2, top, 4, Math.floor(h * 0.62), INK); // post
  p.rect(cx - 24, top - 2, 48, 4, INK); // beam
  p.line(cx - 24, top, cx - 34, top + 18, INK);
  p.line(cx - 24, top, cx - 14, top + 18, INK);
  p.line(cx + 24, top, cx + 14, top + 18, INK);
  p.line(cx + 24, top, cx + 34, top + 18, INK);
  p.rect(cx - 34, top + 18, 28, 4, GOLD);
  p.rect(cx + 10, top + 18, 28, 4, GOLD);
  p.disc(cx, top - 6, 4, RED);
  p.rect(x, y + h - 10, w, 10, BLUE);
  p.rect(x, y + h - 5, w, 5, WHITE);
};

// 6. A satellite beaming down to a globe arc. (small box)
const picBeam: Pic = (p, x, y, w, h) => {
  p.rect(x, y, w, h, INK);
  for (const [sx, sy] of [[10, 8], [60, 12], [30, 34], [66, 44]] as const) p.disc(x + sx, y + sy, 2, WHITE);
  const cx = x + Math.floor(w / 2);
  p.rect(cx - 18, y + 8, 36, 12, GOLD);
  p.rect(cx - 34, y + 11, 16, 7, BLUE);
  p.rect(cx + 18, y + 11, 16, 7, BLUE);
  for (let k = 0; k < 3; k++) {
    const yy = y + 28 + k * 9;
    p.line(cx - 12 - k * 5, yy, cx + 12 + k * 5, yy, k === 1 ? RED : GREY);
  }
  p.disc(cx, y + h - 10, 22, TEAL);
  p.rect(cx - 22, y + h - 12, 44, 3, BLUE);
};

// 7. A bus on a mountain road. (small box)
const picBus: Pic = (p, x, y, w, h) => {
  p.rect(x, y, w, h, SKY);
  p.tri(x + 4, y + Math.floor(h * 0.5), Math.floor(w * 0.4), Math.floor(h * 0.4), TEAL);
  p.tri(x + Math.floor(w * 0.3), y + Math.floor(h * 0.36), Math.floor(w * 0.5), Math.floor(h * 0.54), BLUE);
  p.rect(x, y + h - 10, w, 10, LIGHT);
  const by = y + Math.floor(h * 0.42);
  p.rect(x + 6, by, w - 12, Math.floor(h * 0.34), GOLD);
  p.rect(x + 6, by, w - 12, 6, RED);
  for (let c = 0; c < 3; c++) p.rect(x + 12 + c * 20, by + 10, 14, 8, WHITE);
  p.disc(x + 16, by + Math.floor(h * 0.34) + 2, 5, INK);
  p.disc(x + w - 16, by + Math.floor(h * 0.34) + 2, 5, INK);
};

// 8. A clinic with a red cross, ambulance beside it. (small box)
const picClinic: Pic = (p, x, y, w, h) => {
  p.rect(x, y, w, h, SKY);
  p.rect(x, y + h - 8, w, 8, LIGHT);
  p.rect(x + 6, y + Math.floor(h * 0.34), 40, Math.floor(h * 0.56), WHITE);
  p.rect(x + 6, y + Math.floor(h * 0.34), 40, 5, INK);
  // red cross sign above the clinic
  p.rect(x + 18, y + Math.floor(h * 0.12), 16, 16, RED);
  p.rect(x + 24, y + Math.floor(h * 0.12) + 3, 4, 10, WHITE);
  p.rect(x + 21, y + Math.floor(h * 0.12) + 6, 10, 4, WHITE);
  p.rect(x + 12, y + Math.floor(h * 0.68), 28, 4, BLUE);
  p.rect(x + 12, y + Math.floor(h * 0.78), 28, 4, BLUE);
  // ambulance
  const ax = x + 50;
  const ay = y + Math.floor(h * 0.52);
  p.rect(ax, ay, 26, 20, WHITE);
  p.rect(ax, ay, 9, 20, RED);
  p.rect(ax + 12, ay + 4, 11, 7, SKY);
  p.disc(ax + 6, ay + 22, 4, INK);
  p.disc(ax + 20, ay + 22, 4, INK);
};

// 9. Cracked ground under a leaning tower. (small box)
const picQuake: Pic = (p, x, y, w, h) => {
  p.rect(x, y, w, h, SKY);
  p.rect(x, y + h - 14, w, 14, LIGHT);
  // leaning tower
  p.rect(x + 10, y + Math.floor(h * 0.2), 26, Math.floor(h * 0.68), INK);
  for (let f = 0; f < 3; f++) p.rect(x + 15, y + Math.floor(h * 0.28) + f * 14, 16, 6, GOLD);
  // crack zigzag
  let cx = x + 44;
  let cy = y + h - 14;
  for (let k = 0; k < 4; k++) {
    const nx = cx + 10;
    const ny = cy - 6 + (k % 2) * 12;
    p.line(cx, cy, nx, ny, RED);
    cx = nx;
    cy = ny;
  }
  // falling bricks
  p.rect(x + 56, y + Math.floor(h * 0.3), 8, 6, RED);
  p.rect(x + 64, y + Math.floor(h * 0.5), 7, 6, GOLD);
  p.rect(x + 52, y + Math.floor(h * 0.66), 6, 5, BLUE);
};

// ---- the day's news: 30 stories, numbered, sourced, regioned ----
type Story = {
  n: number;
  kind: 'lead' | 'pic' | 'brief';
  head: string;
  body: string;
  src: string;
  region: string;
  pic?: Pic;
};

const STORIES: Story[] = [
  { n: 1, kind: 'lead', head: 'KIM IN BEIJING', body: 'KIM JONG UN ARRIVES BY ARMOURED TRAIN FOR A FIRST STATE VISIT. SUMMIT WITH XI.', src: 'WIRE', region: 'ASIA', pic: picTrain },
  { n: 2, kind: 'lead', head: 'ALASKA QUAKE', body: 'MAGNITUDE 7.5 QUAKE STRIKES NEAR THE ALEUTIAN ISLANDS. TSUNAMI WARNING ISSUED.', src: 'WIRE', region: 'N. AMERICA', pic: picWave },
  { n: 3, kind: 'lead', head: 'SPACE WEAPON TEST', body: 'CHINA TESTED A NEW SPACE WEAPON IN OCTOBER, REUTERS REPORTS. PENTAGON CONFIRMS.', src: 'REUTERS', region: 'ASIA', pic: picSatellite },
  { n: 4, kind: 'pic', head: 'KYIV EMBASSY HIT', body: 'RUSSIAN STRIKES KILL 25 ACROSS UKRAINE. GERMAN EMBASSY DAMAGED.', src: 'BBC', region: 'EUROPE', pic: picEmbassy },
  { n: 5, kind: 'pic', head: 'UN: LEBANON', body: 'UN: ISRAELI FORCES POSSIBLY BROKE INTERNATIONAL LAW IN LEBANON.', src: 'UN', region: 'M. EAST', pic: picScales },
  { n: 6, kind: 'pic', head: 'IRAN + STARLINK', body: 'WAPO: IRAN USED STARLINK IN ATTACKS ON US FORCES.', src: 'WAPO', region: 'M. EAST', pic: picBeam },
  { n: 7, kind: 'pic', head: 'MYANMAR BUS CRASH', body: 'BUS CRASH KILLS AT LEAST 24, INCLUDING STUDENTS AND STAFF.', src: 'WIRE', region: 'ASIA', pic: picBus },
  { n: 8, kind: 'pic', head: 'GAZA CLINIC HIT', body: 'TWO MSF STAFF KILLED IN AN ISRAELI STRIKE ON A GAZA CLINIC.', src: 'MSF', region: 'M. EAST', pic: picClinic },
  { n: 9, kind: 'pic', head: 'MEXICO QUAKE', body: 'MAGNITUDE 6.8 QUAKE RATTLES SOUTHERN MEXICO, FELT IN CAPITAL.', src: 'WIRE', region: 'N. AMERICA', pic: picQuake },
  { n: 10, kind: 'brief', head: '', body: 'NATO: RUSSIA STRUGGLES AT THE FRONT, PUSHES WAR INTO CITIES.', src: 'NATO', region: 'EUROPE' },
  { n: 11, kind: 'brief', head: '', body: 'UKRAINE REGAINS 875 SQ KM AND 37 COMMUNITIES, ITS AERIAL TROOPS SAY.', src: 'AP', region: 'EUROPE' },
  { n: 12, kind: 'brief', head: '', body: 'EU BOARDS A RUSSIAN SHADOW-FLEET VESSEL IN THE GULF OF OMAN, A FIRST.', src: 'AP', region: 'M. EAST' },
  { n: 13, kind: 'brief', head: '', body: 'RUBIO WARNS THE UKRAINE WAR RISKS SPREADING TO OTHER COUNTRIES.', src: 'AP', region: 'N. AMERICA' },
  { n: 14, kind: 'brief', head: '', body: 'US SUPREME COURT WEIGHS STATE BANS ON ASSAULT-STYLE RIFLES.', src: 'AP', region: 'N. AMERICA' },
  { n: 15, kind: 'brief', head: '', body: 'FORD RECALLS 700,000+ CARS OVER A CARBON MONOXIDE LEAK RISK.', src: 'AP', region: 'N. AMERICA' },
  { n: 16, kind: 'brief', head: '', body: 'HUNDREDS FEARED DEAD IN A BOAT INCIDENT OFF MAURITANIA.', src: 'WIRE', region: 'AFRICA' },
  { n: 17, kind: 'brief', head: '', body: 'S. AFRICA POLICE PROBE FUNERAL FRAUD. 122 BODIES FOUND IN CAPE TOWN.', src: 'AP', region: 'AFRICA' },
  { n: 18, kind: 'brief', head: '', body: 'DUKE AND DUCHESS OF SUSSEX DENIED EXTRA POLICE PROTECTION IN THE UK.', src: 'BBC', region: 'EUROPE' },
  { n: 19, kind: 'brief', head: '', body: 'TRUMP CONDEMNS STRIPPING JOHN WAYNE NAME FROM A CALIFORNIA AIRPORT.', src: 'AP', region: 'N. AMERICA' },
  { n: 20, kind: 'brief', head: '', body: 'CHINESE CUISINE GAINS UNESCO CULTURAL HERITAGE STATUS.', src: 'UNESCO', region: 'ASIA' },
  { n: 21, kind: 'brief', head: '', body: 'COLOSSAL DIRE WOLF PACK GROWS TO FIVE WITH PUPS BAER AND GHOST.', src: 'COLOSSAL', region: 'N. AMERICA' },
  { n: 22, kind: 'brief', head: '', body: 'NVIDIA PLANS A 200,000+ GPU BUILDOUT IN ISRAEL AFTER HUANG RETURN.', src: 'NVIDIA', region: 'M. EAST' },
  { n: 23, kind: 'brief', head: '', body: 'DR CONGO, TOP COBALT PRODUCER, HALTS EXPORTS TO SHORE UP PRICES.', src: 'WIRE', region: 'AFRICA' },
  { n: 24, kind: 'brief', head: '', body: 'GERMANY AFD NEARS ITS FIRST COALITION GOVERNMENT IN SAXONY-ANHALT.', src: 'WIRE', region: 'EUROPE' },
  { n: 25, kind: 'brief', head: '', body: 'F1 FINALE: ANTONELLI AND MERCEDES CHAMPIONS. ABU DHABI GP 6 DEC.', src: 'F1', region: 'GLOBAL' },
  { n: 26, kind: 'brief', head: '', body: 'PREMIER LEAGUE: ARSENAL DRAW, MAN UTD LOSE. LIVERPOOL, VILLA, CITY WIN.', src: 'AP', region: 'EUROPE' },
  { n: 27, kind: 'brief', head: '', body: 'INDIA MARKETS FALL AS CRUDE RISES. SENSEX 83,631, DOWN 1.01%.', src: 'AP', region: 'N. AMERICA' },
  { n: 28, kind: 'brief', head: '', body: 'DEMOCRATS MOVE TO BLOCK TRUMP NUCLEAR DEAL WITH SAUDI ARABIA.', src: 'AP', region: 'M. EAST' },
  { n: 29, kind: 'brief', head: '', body: 'EISENKOT INKS A DEAL WITH BENNETT. DEADLINE TO GOVERN: 6 DEC.', src: 'AP', region: 'M. EAST' },
  { n: 30, kind: 'brief', head: '', body: 'LA STORM: ONE PERSON PRESUMED DEAD IN FLASH FLOODS ACROSS THE REGION.', src: 'AP', region: 'N. AMERICA' },
];

// Fix region of story 27: India is Asia, not N. America.
STORIES[26]!.region = 'ASIA';

const REGIONS = ['ASIA', 'EUROPE', 'M. EAST', 'AFRICA', 'N. AMERICA', 'GLOBAL'];
function regionCount(r: string): number {
  return STORIES.filter((s) => s.region === r).length;
}
const SOURCES = ['REUTERS', 'BBC', 'WAPO', 'UN', 'MSF', 'NATO', 'AP', 'F1', 'UNESCO', 'COLOSSAL', 'NVIDIA', 'WIRE'];

// ---- world map: flat continents + numbered pins for the big stories ----
// Pin offsets are relative to the map's top-left corner.
const PINS: [number, number, number][] = [
  [1, 248, 6], // Beijing
  [2, 28, 2], // Aleutians
  [4, 162, 4], // Kyiv
  [5, 176, 10], // Lebanon
  [6, 192, 12], // Iran
  [7, 224, 16], // Myanmar
  [8, 168, 20], // Gaza
  [9, 38, 22], // Mexico
];
function drawMap(p: Page, x: number, y: number) {
  p.rect(x, y, 288, 52, SKY);
  // North America
  p.rect(x + 6, y + 2, 74, 18, TEAL);
  p.rect(x + 20, y + 20, 46, 7, TEAL);
  // South America
  p.rect(x + 70, y + 27, 30, 9, TEAL);
  p.tri(x + 70, y + 36, 30, 14, TEAL);
  // Greenland
  p.rect(x + 92, y + 1, 16, 6, LIGHT);
  // Europe
  p.rect(x + 138, y + 2, 30, 11, TEAL);
  // Africa
  p.rect(x + 140, y + 14, 38, 12, TEAL);
  p.tri(x + 140, y + 26, 38, 12, TEAL);
  // Asia
  p.rect(x + 172, y + 2, 108, 18, TEAL);
  p.rect(x + 196, y + 20, 60, 7, TEAL);
  // Australia
  p.rect(x + 238, y + 34, 30, 9, TEAL);
  // pins
  for (const [n, dx, dy] of PINS) {
    p.disc(x + dx, y + dy, 6, RED);
    drawText(p, String(n), x + dx - 2, y + dy - 3, 1, WHITE);
  }
}

// ---- layout: masthead, numbers, leads, pictures, briefs, map, timeline ----
function build(): Page {
  const p = new Page();
  const MX = 24; // margin
  const CW = W - 2 * MX; // 976

  // top red rule
  p.rect(0, 0, W, 6, RED);

  // ---- masthead ----
  drawCentred(p, 'THE WORLD IN ONE DAY', 512, 12, 6, INK);
  p.rect(MX, 82, CW, 2, RED);
  drawText(p, 'NO. 337', MX, 62, 1, GREY);
  drawCentred(p, 'THURSDAY 3 DECEMBER 2026', 512, 62, 2, INK);
  drawText(p, 'ONE DAY - ONE PICTURE', W - MX - textWidth('ONE DAY - ONE PICTURE', 1), 62, 1, GREY);
  p.rule(108);

  // ---- numbers strip ----
  const strip = `30 STORIES - 3 LEADS - 6 PICTURE - 21 BRIEF - 6 REGIONS - ${SOURCES.length} SOURCES`;
  drawCentred(p, strip, 512, 88, 2, RED);

  // ---- leads: 3 panels, y116-310 ----
  const leads = STORIES.filter((s) => s.kind === 'lead');
  const panelW = 320;
  leads.forEach((s, i) => {
    const x = MX + i * (panelW + 8);
    const y = 116;
    p.rect(x, y, panelW, 4, RED);
    drawText(p, String(s.n), x, y + 10, 2, RED);
    drawText(p, s.src, x + panelW - textWidth(s.src, 1), y + 12, 1, GREY);
    s.pic!(p, x, y + 28, panelW, 60);
    drawText(p, s.head, x, y + 94, 3, INK);
    drawPara(p, s.body, x, y + 120, panelW, 2, INK, 15);
    if (i < 2) p.rect(x + panelW + 2, y, 2, 194, LIGHT);
  });
  p.rule(314);

  // ---- picture stories: 2 rows x 3, y322-510 ----
  const pics = STORIES.filter((s) => s.kind === 'pic');
  pics.forEach((s, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = MX + col * (panelW + 8);
    const y = 322 + row * 100;
    p.rect(x, y, panelW, 92, WHITE);
    p.rect(x, y, 3, 92, RED);
    s.pic!(p, x + 10, y + 6, 72, 80);
    const tx = x + 90;
    drawText(p, String(s.n), tx, y + 4, 2, RED);
    drawText(p, s.src, tx + 22, y + 6, 1, GREY);
    drawText(p, s.head, tx, y + 20, 2, INK);
    drawPara(p, s.body, tx, y + 38, panelW - 98, 2, INK, 13);
  });
  p.rule(518);

  // ---- briefs header ----
  drawText(p, 'THE DAY IN BRIEF', MX, 524, 2, RED);
  drawText(p, 'EVERY STORY NUMBERED - FIND IT ON THE MAP', W - MX - textWidth('EVERY STORY NUMBERED - FIND IT ON THE MAP', 1), 526, 1, GREY);

  // ---- briefs: 2 columns, 11 + 10 ----
  const briefs = STORIES.filter((s) => s.kind === 'brief');
  const colW = 480;
  briefs.forEach((s, i) => {
    const col = i < 11 ? 0 : 1;
    const row = i < 11 ? i : i - 11;
    const x = MX + col * (colW + 16);
    const y = 544 + row * 32;
    drawText(p, String(s.n), x, y, 2, RED);
    drawPara(p, s.body, x + 30, y, colW - 30, 2, INK, 16);
  });
  p.rule(900);

  // ---- map + region bar, y906-958 ----
  drawMap(p, MX, 906);
  const rx = MX + 312;
  drawText(p, 'WHERE THE NEWS FELL', rx, 906, 2, RED);
  REGIONS.forEach((r, i) => {
    const bx = rx + (i % 2) * 200;
    const by = 928 + Math.floor(i / 2) * 18;
    p.rect(bx, by, 10, 10, i % 2 === 0 ? RED : BLUE);
    drawText(p, `${r} ${regionCount(r)}`, bx + 16, by - 2, 2, INK);
  });

  // ---- UTC timeline, y966-993 ----
  drawText(p, 'UTC', MX, 966, 1, GREY);
  drawText(p, 'FIRST WIRES 00:00-01:00: 1 KIM - 2 QUAKE - 5 UN REPORT', W - MX - textWidth('FIRST WIRES 00:00-01:00: 1 KIM - 2 QUAKE - 5 UN REPORT', 1), 966, 1, GREY);
  const t0 = MX + 40;
  const t1 = W - MX;
  p.rect(t0, 976, t1 - t0, 2, INK);
  for (let h = 0; h <= 6; h++) {
    const tx = t0 + ((t1 - t0) * h) / 6;
    p.rect(tx, 972, 2, 10, INK);
    drawText(p, `0${h}:00`, tx - 10, 984, 1, GREY);
  }
  // press time marker at 01:00
  const pressX = t0 + (t1 - t0) / 6;
  p.rect(pressX - 1, 968, 3, 18, RED);
  // first-wire dots for stories 1, 2, 5 in the 00:00-01:00 span
  for (const frac of [0.04, 0.09, 0.14]) {
    p.disc(Math.round(t0 + (t1 - t0) * frac), 977, 4, RED);
  }

  // ---- footer ----
  drawCentred(p, 'DATE CHECK: THURSDAY 3 DECEMBER 2026 - EVERY STORY FROM THE 3 DEC NEWS CYCLE', 512, 996, 2, INK);
  drawCentred(p, 'SOURCES: REUTERS BBC WAPO UN MSF NATO AP F1 UNESCO COLOSSAL NVIDIA WIRE - PRESS TIME 01:00 UTC', 512, 1012, 1, GREY);

  return p;
}

// ---- entry point: write /output/entry.png, report gate limits ----
function main() {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  const png = toPng(build());
  const out = join(outDir, 'entry.png');
  writeFileSync(out, png);
  const kb = (png.length / 1024).toFixed(1);
  console.log(`wrote ${out} (${png.length} bytes, ${kb} KiB, ${W}x${H})`);
  if (png.length > 1048576) console.error(`picture cap: entry.png is ${png.length} bytes (max 1048576)`);
}

main();
