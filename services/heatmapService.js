const fs = require('fs');
const path = require('path');
const { decodeCsvBuffer, parseCsvText } = require('./csvService');

const DATA_DIR = path.join(__dirname, '../data');

function findLatestOperationsFile() {
  if (!fs.existsSync(DATA_DIR)) return null;
  const files = fs.readdirSync(DATA_DIR)
    .filter((name) => /^operations_export_.*\.csv$/i.test(name))
    .map((name) => ({ name, fullPath: path.join(DATA_DIR, name), mtime: fs.statSync(path.join(DATA_DIR, name)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  return files[0] || null;
}

function parseRows(filePath) {
  const text = decodeCsvBuffer(fs.readFileSync(filePath));
  return parseCsvText(text, { headers: false }).rows.map((row) => row.values || []);
}

function normalizeNum(value) {
  return String(value || '').trim().replace(',', '.');
}

function buildOperationsHeatmap() {
  const operationsFile = findLatestOperationsFile();
  const vendingsFile = path.join(DATA_DIR, 'vendings.csv');
  if (!operationsFile) throw new Error('Файл operations_export_*.csv не найден в /data');
  if (!fs.existsSync(vendingsFile)) throw new Error('Файл vendings.csv не найден в /data');

  const operationsRows = parseRows(operationsFile.fullPath);
  const vendingRows = parseRows(vendingsFile);

  const counts = new Map();
  operationsRows.forEach((cells) => {
    const displayNumber = String(cells[6] || '').trim(); // G
    if (!displayNumber || /номер|аппарат/i.test(displayNumber)) return;
    counts.set(displayNumber, (counts.get(displayNumber) || 0) + 1);
  });

  const coords = new Map();
  vendingRows.forEach((cells) => {
    const displayNumber = String(cells[2] || '').trim(); // C
    const lat = Number(normalizeNum(cells[20])); // U
    const lon = Number(normalizeNum(cells[21])); // V
    if (!displayNumber || Number.isNaN(lat) || Number.isNaN(lon)) return;
    coords.set(displayNumber, { lat, lon });
  });

  const points = [];
  counts.forEach((count, displayNumber) => {
    const c = coords.get(displayNumber);
    if (!c) return;
    points.push({ displayNumber, count, lat: c.lat, lon: c.lon, weight: Math.min(1, 0.2 + (count / 20)) });
  });

  return {
    operationsFile: operationsFile.name,
    vendingsFile: 'vendings.csv',
    totalOperations: Array.from(counts.values()).reduce((a, b) => a + b, 0),
    matchedPoints: points.length,
    points
  };
}

module.exports = { buildOperationsHeatmap };
