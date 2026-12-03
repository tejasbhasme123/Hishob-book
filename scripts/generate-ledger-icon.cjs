const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const size = 1024;
const green = [20, 73, 56, 255];
const gold = [224, 172, 76, 255];
const paper = [255, 248, 231, 255];
const rule = [177, 198, 180, 255];

function paint(background) {
  const png = new PNG({ width: size, height: size, colorType: 6 });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) setPixel(png, x, y, background);
  }
  roundedRect(png, 226, 176, 572, 672, 76, gold);
  roundedRect(png, 250, 200, 524, 624, 54, paper);
  roundedRect(png, 497, 218, 30, 588, 12, green);

  for (const y of [318, 394, 470, 546]) {
    line(png, 300, y, 452, y, 12, rule);
    line(png, 572, y, 724, y, 12, rule);
  }
  line(png, 592, 658, 636, 704, 26, gold);
  line(png, 636, 704, 710, 616, 26, gold);
  return PNG.sync.write(png);
}

function setPixel(png, x, y, color) {
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  const i = (Math.floor(y) * size + Math.floor(x)) * 4;
  png.data[i] = color[0];
  png.data[i + 1] = color[1];
  png.data[i + 2] = color[2];
  png.data[i + 3] = color[3];
}

function roundedRect(png, x, y, width, height, radius, color) {
  for (let py = y; py < y + height; py++) {
    for (let px = x; px < x + width; px++) {
      const cx = Math.max(x + radius, Math.min(px, x + width - radius));
      const cy = Math.max(y + radius, Math.min(py, y + height - radius));
      if ((px - cx) ** 2 + (py - cy) ** 2 <= radius ** 2) setPixel(png, px, py, color);
    }
  }
}

function line(png, x1, y1, x2, y2, width, color) {
  const radius = width / 2;
  const minX = Math.floor(Math.min(x1, x2) - radius);
  const maxX = Math.ceil(Math.max(x1, x2) + radius);
  const minY = Math.floor(Math.min(y1, y2) - radius);
  const maxY = Math.ceil(Math.max(y1, y2) + radius);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared));
      const nearestX = x1 + t * dx;
      const nearestY = y1 + t * dy;
      if ((x - nearestX) ** 2 + (y - nearestY) ** 2 <= radius ** 2) setPixel(png, x, y, color);
    }
  }
}

const assets = path.join(__dirname, '..', 'assets');
fs.mkdirSync(assets, { recursive: true });
fs.writeFileSync(path.join(assets, 'app-icon.png'), paint(green));
fs.writeFileSync(path.join(assets, 'adaptive-icon.png'), paint([0, 0, 0, 0]));
