// Gomoku Master icon generator (warm cedar board grid + Black & White stones + subtle gold master ring).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}
function blend(bg, fg, a) {
  const br = (bg >> 16) & 255, bgG = (bg >> 8) & 255, bb = bg & 255;
  const fr = (fg >> 16) & 255, fgG = (fg >> 8) & 255, fb = fg & 255;
  const r = Math.round(br * (1 - a) + fr * a);
  const g = Math.round(bgG * (1 - a) + fgG * a);
  const b = Math.round(bb * (1 - a) + fb * a);
  return (r << 16) | (g << 8) | b;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const g1 = n * 0.34, g2 = n * 0.66;
  const lineW = Math.max(1.5, n * 0.016);
  const stoneR = n * 0.175;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      // Deep pine green outer frame + warm wood inner board
      const margin = n * 0.08;
      let col = 0x2f4d40;
      if (x >= margin && x <= n - margin && y >= margin && y <= n - margin) {
        col = 0xe3be7b;
        // Subtle gold master inner border
        const border = n * 0.032;
        if (x < margin + border || x > n - margin - border || y < margin + border || y > n - margin - border) {
          col = 0xc9963e;
        } else {
          // 2x2 grid lines
          if (Math.abs(x - g1) < lineW || Math.abs(x - g2) < lineW ||
              Math.abs(y - g1) < lineW || Math.abs(y - g2) < lineW) {
            col = 0x5c4223;
          }
        }
      }
      // Black stone at top-left (g1, g1) and bottom-right (g2, g2)
      for (const [sx, sy, isBlack] of [[g1, g1, true], [g2, g2, true], [g2, g1, false], [g1, g2, false]]) {
        const dx = x - sx, dy = y - sy;
        const dist = Math.hypot(dx, dy);
        if (dist <= stoneR + 1.5) {
          const edge = Math.max(0, Math.min(1, stoneR + 1 - dist));
          const hi = Math.hypot(dx + stoneR * 0.32, dy + stoneR * 0.32) / (stoneR * 1.4);
          let sc;
          if (isBlack) {
            const v = Math.round(Math.max(16, Math.min(92, 92 - hi * 76)));
            sc = (v << 16) | (v << 8) | (v + 4);
          } else {
            const v = Math.round(Math.max(205, Math.min(255, 255 - hi * 46)));
            sc = (v << 16) | (Math.max(0, v - 3) << 8) | Math.max(0, v - 10);
          }
          col = blend(col, sc, edge);
        }
      }
      data.writeUIntBE(col, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
