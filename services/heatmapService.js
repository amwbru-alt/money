const fs = require('fs');
const path = require('path');
const { decodeCsvBuffer, parseCsvText } = require('./csvService');
const DATA_DIR = path.join(__dirname, '../data');
let cache = { key: '', data: null, ts: 0 };

function listOperationsFiles() {
  if (!fs.existsSync(DATA_DIR)) return [];
  return fs.readdirSync(DATA_DIR).filter((name) => /^operations_export_.*\.csv$/i.test(name)).sort().reverse();
}
function pickOperationsFile(fileName = '') {
  const files = listOperationsFiles();
  if (!files.length) return null;
  if (fileName && files.includes(fileName)) return { name: fileName, fullPath: path.join(DATA_DIR, fileName) };
  return { name: files[0], fullPath: path.join(DATA_DIR, files[0]) };
}
function parseRows(filePath) { const text = decodeCsvBuffer(fs.readFileSync(filePath)); return parseCsvText(text, { headers: false }).rows.map((r) => r.values || []); }
function normalizeNum(v) { return String(v || '').trim().replace(',', '.'); }

function buildOperationsHeatmap(fileName = '') {
  const selected = pickOperationsFile(fileName);
  const vendingsFile = path.join(DATA_DIR, 'vendings.csv');
  if (!selected) throw new Error('Файл operations_export_*.csv не найден в /data');
  if (!fs.existsSync(vendingsFile)) throw new Error('Файл vendings.csv не найден в /data');
  const cacheKey = `${selected.name}:${fs.statSync(selected.fullPath).mtimeMs}:${fs.statSync(vendingsFile).mtimeMs}`;
  if (cache.data && cache.key === cacheKey && Date.now() - cache.ts < 60_000) return cache.data;

  const operationsRows = parseRows(selected.fullPath);
  const vendingRows = parseRows(vendingsFile);
  const counts = new Map();
  operationsRows.forEach((cells) => { const n = String(cells[6] || '').trim(); if (!n || /номер|аппарат/i.test(n)) return; counts.set(n, (counts.get(n) || 0) + 1); });
  const coords = new Map();
  vendingRows.forEach((cells) => { const n = String(cells[2] || '').trim(); const lat = Number(normalizeNum(cells[20])); const lon = Number(normalizeNum(cells[21])); if (!n || Number.isNaN(lat) || Number.isNaN(lon)) return; coords.set(n, { lat, lon }); });
  const points = [];
  counts.forEach((count, displayNumber) => { const c = coords.get(displayNumber); if (!c) return; points.push({ displayNumber, count, lat: c.lat, lon: c.lon }); });
  const data = { operationsFile: selected.name, files: listOperationsFiles(), vendingsFile: 'vendings.csv', totalOperations: Array.from(counts.values()).reduce((a,b)=>a+b,0), matchedPoints: points.length, points };
  cache = { key: cacheKey, data, ts: Date.now() };
  return data;
}
module.exports = { buildOperationsHeatmap, listOperationsFiles };
