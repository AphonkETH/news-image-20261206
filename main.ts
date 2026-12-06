// news-image-20261206 — "The World in One Day — Sunday 6 December 2026".
// The finished front page ships beside this file as entry.png (JPEG bytes in a
// .png name; the gate tells PNG from JPEG by the first bytes, and the name
// stays entry.png either way). This program copies it to the output directory
// so the judge sees exactly those bytes. Node 22, standard library only, no
// network, no randomness: every run writes the same bytes.
//
// Local check, mirroring the kit's command:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MAX_BYTES = 1048576;
const MAX_SIDE = 1024;

const sourcePath = new URL('./entry.png', import.meta.url);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const data = readFileSync(sourcePath);

// Warn on stderr when the picture is past the gate's limits, so a local run
// shows it before submission. The gate itself decides; the copy happens
// either way, exactly like the kit's starter.
for (const problem of checkPicture(data)) console.error(problem);

mkdirSync(outDir, { recursive: true });
copyFileSync(sourcePath, join(outDir, 'entry.png'));

// Read the copy back and fail loudly if it is not byte-identical to the
// source, so a truncated write is caught here instead of at the gate.
const written = readFileSync(join(outDir, 'entry.png'));
if (!written.equals(data)) throw new Error('output copy differs from entry.png');

// Reads the pixel size out of a PNG IHDR chunk or a JPEG frame header, and
// reports every gate limit the bytes are past. Returns [] when within them.
function checkPicture(buf: Buffer): string[] {
  const problems: string[] = [];
  if (buf.length > MAX_BYTES) {
    problems.push(`picture cap: ${buf.length.toLocaleString('en-US')} bytes > ${MAX_BYTES.toLocaleString('en-US')}`);
  }
  const size = pictureSize(buf);
  if (size === null) {
    problems.push('picture: neither a PNG nor a JPEG');
  } else if (size.width > MAX_SIDE || size.height > MAX_SIDE) {
    problems.push(`picture: ${size.width}x${size.height} > ${MAX_SIDE}x${MAX_SIDE}`);
  }
  return problems;
}

function pictureSize(buf: Buffer): { width: number; height: number } | null {
  // PNG: 8-byte signature, then the IHDR chunk (width/height, big-endian).
  if (buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 && buf.readUInt32BE(4) === 0x0d0a1a0a) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // JPEG: walk the markers until a start-of-frame block gives the size.
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) break;
      const marker = buf[i + 1];
      if (marker === 0xd9 || marker === 0xda) break; // end of image / start of scan
      const segmentLength = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + segmentLength;
    }
  }
  return null;
}
