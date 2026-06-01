const fs = require('fs');
const path = require('path');
const { decodeCsvBuffer, parseCsvText } = require('./csvService');
const { listVendingsFiles, listPolygonFiles, readPolygon, pointInPolygonGeometry } = require('./heatmapService');
const { getPool } = require('./db');

const DEFAULT_DATA_DIR = path.join(__dirname, '../data');
const DEFAULT_POLYGONS_DIR = path.join(DEFAULT_DATA_DIR, 'polygons');
const DEFAULT_HISTORY_PATH = path.join(DEFAULT_DATA_DIR, 'polygon-stats-history.json');
const EXCLUDED_MACHINE_PREFIXES = ['ldx', 'nas_rus'];
const EXCLUDED_MACHINE_PREFIX_LABEL = 'ldx/LDX/nas_rus';
const EXCLUDED_VENDING_TYPES = ['ldx', 'nas_rus'];
const EXCLUDED_TAXI_KEYWORDS = ['такси', 'taxi'];

function normalizeText(value) {
  return String(value || '').trim();
}

function normalizeNumber(value) {
  const parsed = Number(String(value || '').trim().replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function percent(part, total) {
  if (!total) return 0;
  return Number(((Number(part || 0) / total) * 100).toFixed(2));
}

function normalizePercent(value) {
  const raw = String(value ?? '').trim().replace('%', '').replace(',', '.');
  if (!raw) return Number.NaN;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return Number.NaN;
  return Math.max(0, Math.min(100, Number(parsed.toFixed(2))));
}

function calculateDustPercent(totalCells, freeCells, explicitValue = '') {
  const explicit = normalizePercent(explicitValue);
  if (Number.isFinite(explicit)) return explicit;
  if (!Number.isFinite(totalCells) || !Number.isFinite(freeCells) || totalCells <= 0) return Number.NaN;
  return percent(Math.max(0, totalCells - freeCells), totalCells);
}

function pickVendingsFile(dataDir = DEFAULT_DATA_DIR) {
  const files = listVendingsFiles(dataDir);
  if (!files.length) return null;
  return { name: files[0], fullPath: path.join(dataDir, files[0]) };
}

function findHeaderIndex(headers, patterns, fallback = -1) {
  const normalized = (headers || []).map((value) => normalizeText(value).toLowerCase());
  const idx = normalized.findIndex((value) => patterns.some((pattern) => pattern.test(value)));
  return idx >= 0 ? idx : fallback;
}

function normalizeMachinePrefix(value) {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[\s.()[\]{}\-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function hasExcludedMachinePrefix(value) {
  const normalized = normalizeMachinePrefix(value);
  return normalized.startsWith('ldx') || normalized.startsWith('nas_rus') || normalized.startsWith('nasrus');
}

function normalizeVendingType(value) {
  return normalizeMachinePrefix(value);
}

function isExcludedVendingType(value) {
  const normalized = normalizeVendingType(value);
  return normalized === 'ldx' || normalized === 'nas_rus' || normalized === 'nasrus';
}

function isExcludedStatus(value) {
  return normalizeText(value).toLowerCase() === 'not_responding';
}

function hasTaxiKeyword(value) {
  const normalized = normalizeText(value).toLowerCase();
  return EXCLUDED_TAXI_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

function isTaxiMachine(machine) {
  if (machine && typeof machine === 'object') {
    return [machine.displayNumber, machine.placeName, machine.address, machine.name, machine.vendingType, machine.rawText].some(hasTaxiKeyword);
  }
  return hasTaxiKeyword(machine);
}

function isExcludedMachine(machine) {
  if (machine && typeof machine === 'object') {
    return [machine.displayNumber, machine.placeName, machine.address, machine.name].some(hasExcludedMachinePrefix);
  }
  return hasExcludedMachinePrefix(machine);
}

function isHiddenLocation(placeName) {
  return normalizeText(placeName).startsWith('@');
}

function parseVendingsForPolygonStats(filePath) {
  const text = decodeCsvBuffer(fs.readFileSync(filePath));
  const parsed = parseCsvText(text, { headers: true });
  const headers = parsed.headers || [];
  const rows = parsed.rows || [];
  const displayIdx = findHeaderIndex(headers, [/displaynumber/, /display_number/, /номер.*аппарат/, /^id.*вендинг/, /^machine/], 2);
  const placeIdx = findHeaderIndex(headers, [/^placename$/, /place_name/, /location.*name/, /локац/, /назван/], 1);
  const addressIdx = findHeaderIndex(headers, [/^address$/, /адрес/, /location.*address/], -1);
  const nameIdx = findHeaderIndex(headers, [/^name$/, /^title$/, /display.*name/, /machine.*name/, /название/], -1);
  const vendingTypeIdx = findHeaderIndex(headers, [/^vendingtype$/, /vending_type/, /тип.*вендинг/, /тип.*аппарат/], -1);
  const statusIdx = findHeaderIndex(headers, [/^status$/, /статус/], 8);
  const latIdx = findHeaderIndex(headers, [/locationlatitude/, /latitude/, /широт/], 20);
  const lonIdx = findHeaderIndex(headers, [/locationlongitude/, /longitude/, /долгот/], 21);
  const totalIdx = findHeaderIndex(headers, [/cellstotal/, /cells total/, /всего.*ячеек/, /total.*cell/], 4);
  const freeIdx = findHeaderIndex(headers, [/freecellscount/, /free cells count/, /пуст.*ячеек/, /свободн.*ячеек/, /free.*cell/], 5);
  const dustIdx = findHeaderIndex(headers, [/запыл/, /dust/, /fill.*percent/, /filled.*percent/, /occupancy.*percent/, /процент.*заполн/], -1);

  return rows.map((row) => {
    const cells = row.values || [];
    const totalCells = normalizeNumber(cells[totalIdx]);
    const freeCells = normalizeNumber(cells[freeIdx]);
    const dustPercent = calculateDustPercent(totalCells, freeCells, dustIdx >= 0 ? cells[dustIdx] : '');
    return {
      rawText: cells.map(normalizeText).join(' '),
      displayNumber: normalizeText(cells[displayIdx]),
      placeName: normalizeText(cells[placeIdx]),
      address: addressIdx >= 0 ? normalizeText(cells[addressIdx]) : '',
      name: nameIdx >= 0 && nameIdx !== placeIdx ? normalizeText(cells[nameIdx]) : '',
      vendingType: vendingTypeIdx >= 0 ? normalizeText(cells[vendingTypeIdx]) : '',
      status: normalizeText(cells[statusIdx]).toLowerCase(),
      lat: normalizeNumber(cells[latIdx]),
      lon: normalizeNumber(cells[lonIdx]),
      totalCells,
      freeCells,
      dustPercent: Number.isFinite(dustPercent) ? dustPercent : null,
      isEmpty: Number.isFinite(dustPercent) && dustPercent === 0,
      isFull: Number.isFinite(dustPercent) && dustPercent === 100
    };
  });
}

function buildPolygonStats({ polygon = '', dataDir = DEFAULT_DATA_DIR, polygonsDir = DEFAULT_POLYGONS_DIR, includeMachines = true } = {}) {
  const vendings = pickVendingsFile(dataDir);
  if (!vendings || !fs.existsSync(vendings.fullPath)) throw new Error('Файл vendings*.csv не найден в /data');
  const selectedPolygon = readPolygon(polygon, polygonsDir);
  if (polygon && !selectedPolygon) throw new Error('Полигон не найден');
  const rows = parseVendingsForPolygonStats(vendings.fullPath);
  const excluded = { vendingType: 0, machinePrefix: 0, taxi: 0, notResponding: 0, hiddenLocation: 0, invalidCoordinates: 0, outsidePolygon: 0 };
  const availabilityMachines = [];
  const machines = [];

  rows.forEach((row) => {
    if (!row.displayNumber) return;
    if (isExcludedVendingType(row.vendingType)) { excluded.vendingType += 1; return; }
    if (isExcludedMachine(row)) { excluded.machinePrefix += 1; return; }
    if (isTaxiMachine(row)) { excluded.taxi += 1; return; }
    if (isHiddenLocation(row.placeName)) { excluded.hiddenLocation += 1; return; }
    if (!Number.isFinite(row.lat) || !Number.isFinite(row.lon)) { excluded.invalidCoordinates += 1; return; }
    if (selectedPolygon && !pointInPolygonGeometry(row.lon, row.lat, selectedPolygon.geometry)) { excluded.outsidePolygon += 1; return; }
    availabilityMachines.push(row);
    if (isExcludedStatus(row.status)) { excluded.notResponding += 1; return; }
    machines.push(row);
  });

  const total = machines.length;
  const availabilityTotal = availabilityMachines.length;
  const online = availabilityMachines.filter((row) => row.status === 'ok').length;
  const notResponding = availabilityMachines.filter((row) => row.status === 'not_responding').length;
  const empty = machines.filter((row) => row.isEmpty).length;
  const full = machines.filter((row) => row.isFull).length;
  const hasSelectedPolygon = Boolean(selectedPolygon);
  const machineListLimit = hasSelectedPolygon ? machines.length : 500;
  const responseMachines = hasSelectedPolygon ? machines : machines.slice(0, machineListLimit);
  const result = {
    vendingsFile: vendings.name,
    selectedPolygon: selectedPolygon?.name || '',
    polygons: listPolygonFiles(polygonsDir),
    generatedAt: new Date().toISOString(),
    listLimit: {
      applied: !hasSelectedPolygon && machines.length > machineListLimit,
      limit: machineListLimit,
      returned: responseMachines.length,
      total
    },
    stats: {
      total,
      online,
      notResponding,
      availabilityTotal,
      availabilityPercent: percent(online, availabilityTotal),
      empty,
      emptyPercent: percent(empty, total),
      full,
      fullPercent: percent(full, total),
      excluded
    }
  };
  if (!includeMachines) return result;
  result.machines = responseMachines.map((row) => ({
      displayNumber: row.displayNumber,
      placeName: row.placeName,
      address: row.address,
      name: row.name,
      vendingType: row.vendingType,
      status: row.status,
      totalCells: Number.isFinite(row.totalCells) ? row.totalCells : null,
      freeCells: Number.isFinite(row.freeCells) ? row.freeCells : null,
      dustPercent: Number.isFinite(row.dustPercent) ? row.dustPercent : null,
      isEmpty: row.isEmpty,
      isFull: row.isFull,
      lat: row.lat,
      lon: row.lon
    }));
  return result;
}


function dateKey(date = new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  return value.toISOString().slice(0, 10);
}

function cloneStatsOnly(stats) {
  const source = stats || {};
  const excluded = source.excluded || {};
  return {
    total: Number(source.total || 0),
    online: Number(source.online || 0),
    notResponding: Number(source.notResponding || 0),
    availabilityTotal: Number(source.availabilityTotal || 0),
    availabilityPercent: Number(source.availabilityPercent || 0),
    empty: Number(source.empty || 0),
    emptyPercent: Number(source.emptyPercent || 0),
    full: Number(source.full || 0),
    fullPercent: Number(source.fullPercent || 0),
    excluded: {
      vendingType: Number(excluded.vendingType || 0),
      machinePrefix: Number(excluded.machinePrefix || 0),
      taxi: Number(excluded.taxi || 0),
      notResponding: Number(excluded.notResponding || 0),
      hiddenLocation: Number(excluded.hiddenLocation || 0),
      invalidCoordinates: Number(excluded.invalidCoordinates || 0),
      outsidePolygon: Number(excluded.outsidePolygon || 0)
    }
  };
}

function buildPolygonStatsSnapshot({ dataDir = DEFAULT_DATA_DIR, polygonsDir = DEFAULT_POLYGONS_DIR, capturedAt = new Date() } = {}) {
  const captureDate = capturedAt instanceof Date ? capturedAt : new Date(capturedAt);
  const polygonFiles = listPolygonFiles(polygonsDir);
  const aggregate = buildPolygonStats({ dataDir, polygonsDir, includeMachines: false });
  const polygons = [{ polygon: '', label: 'Все полигоны', stats: cloneStatsOnly(aggregate.stats) }];
  polygonFiles.forEach((polygon) => {
    const data = buildPolygonStats({ polygon, dataDir, polygonsDir, includeMachines: false });
    polygons.push({ polygon, label: polygon, stats: cloneStatsOnly(data.stats) });
  });
  return {
    snapshotDate: dateKey(captureDate),
    capturedAt: captureDate.toISOString(),
    vendingsFile: aggregate.vendingsFile,
    polygons
  };
}

function readPolygonStatsHistory(historyPath = DEFAULT_HISTORY_PATH) {
  if (!fs.existsSync(historyPath)) return { version: 1, updatedAt: null, snapshots: [] };
  const raw = fs.readFileSync(historyPath, 'utf8');
  const parsed = raw ? JSON.parse(raw) : {};
  const snapshots = Array.isArray(parsed.snapshots) ? parsed.snapshots : [];
  snapshots.sort((a, b) => String(a.snapshotDate || '').localeCompare(String(b.snapshotDate || '')));
  return { version: 1, updatedAt: parsed.updatedAt || null, snapshots };
}

function writePolygonStatsHistory(history, historyPath = DEFAULT_HISTORY_PATH) {
  fs.mkdirSync(path.dirname(historyPath), { recursive: true });
  const normalized = {
    version: 1,
    updatedAt: new Date().toISOString(),
    snapshots: Array.isArray(history.snapshots) ? history.snapshots : []
  };
  normalized.snapshots.sort((a, b) => String(a.snapshotDate || '').localeCompare(String(b.snapshotDate || '')));
  const tmpPath = `${historyPath}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(normalized, null, 2)}\n`);
  fs.renameSync(tmpPath, historyPath);
  return normalized;
}

function recordPolygonStatsSnapshot(options = {}) {
  const historyPath = options.historyPath || DEFAULT_HISTORY_PATH;
  const snapshot = options.snapshot || buildPolygonStatsSnapshot(options);
  const history = readPolygonStatsHistory(historyPath);
  const nextSnapshots = history.snapshots.filter((item) => item.snapshotDate !== snapshot.snapshotDate);
  nextSnapshots.push(snapshot);
  const saved = writePolygonStatsHistory({ ...history, snapshots: nextSnapshots }, historyPath);
  return { snapshot, history: saved };
}

function buildPolygonStatsHistoryView({ polygon = '', historyPath = DEFAULT_HISTORY_PATH, limit = 30 } = {}) {
  const history = readPolygonStatsHistory(historyPath);
  const rows = [];
  history.snapshots.forEach((snapshot) => {
    const item = (snapshot.polygons || []).find((entry) => String(entry.polygon || '') === String(polygon || ''));
    if (!item) return;
    rows.push({
      snapshotDate: snapshot.snapshotDate,
      capturedAt: snapshot.capturedAt,
      vendingsFile: snapshot.vendingsFile,
      polygon: item.polygon || '',
      label: item.label || item.polygon || 'Все полигоны',
      stats: cloneStatsOnly(item.stats)
    });
  });
  rows.sort((a, b) => String(a.snapshotDate || '').localeCompare(String(b.snapshotDate || '')));
  const safeLimit = Math.max(1, Math.min(365, Number(limit) || 30));
  return { updatedAt: history.updatedAt, history: rows.slice(-safeLimit) };
}


async function ensurePolygonStatsSnapshotsTable(pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS polygon_stats_snapshots (
    id INT AUTO_INCREMENT PRIMARY KEY,
    snapshot_date VARCHAR(10) NOT NULL,
    polygon VARCHAR(255) NOT NULL DEFAULT '',
    label VARCHAR(255) NOT NULL DEFAULT '',
    captured_at VARCHAR(64) NOT NULL,
    vendings_file VARCHAR(255) NOT NULL DEFAULT '',
    stats_json JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uniq_polygon_stats_snapshot (snapshot_date, polygon),
    INDEX idx_polygon_stats_polygon_date (polygon, snapshot_date)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);
}

async function writePolygonStatsSnapshotToDb(snapshot) {
  const pool = await getPool();
  if (!pool) return false;
  await ensurePolygonStatsSnapshotsTable(pool);
  const rows = Array.isArray(snapshot.polygons) ? snapshot.polygons : [];
  for (const item of rows) {
    await pool.query(`INSERT INTO polygon_stats_snapshots
      (snapshot_date, polygon, label, captured_at, vendings_file, stats_json)
      VALUES (?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        label = VALUES(label),
        captured_at = VALUES(captured_at),
        vendings_file = VALUES(vendings_file),
        stats_json = VALUES(stats_json)`, [
      snapshot.snapshotDate,
      item.polygon || '',
      item.label || item.polygon || 'Все полигоны',
      snapshot.capturedAt,
      snapshot.vendingsFile || '',
      JSON.stringify(cloneStatsOnly(item.stats))
    ]);
  }
  return true;
}

async function readPolygonStatsHistoryFromDb({ polygon = '', limit = 30 } = {}) {
  const pool = await getPool();
  if (!pool) return null;
  await ensurePolygonStatsSnapshotsTable(pool);
  const safeLimit = Math.max(1, Math.min(365, Number(limit) || 30));
  const [rows] = await pool.query(`SELECT snapshot_date, polygon, label, captured_at, vendings_file, stats_json
    FROM polygon_stats_snapshots
    WHERE polygon = ?
    ORDER BY snapshot_date DESC
    LIMIT ?`, [String(polygon || ''), safeLimit]);
  const history = rows.reverse().map((row) => ({
    snapshotDate: row.snapshot_date,
    capturedAt: row.captured_at,
    vendingsFile: row.vendings_file,
    polygon: row.polygon || '',
    label: row.label || row.polygon || 'Все полигоны',
    stats: cloneStatsOnly(typeof row.stats_json === 'string' ? JSON.parse(row.stats_json) : row.stats_json)
  }));
  return { updatedAt: history.at(-1)?.capturedAt || null, history, storage: 'db' };
}

async function recordPolygonStatsSnapshotAsync(options = {}) {
  const result = recordPolygonStatsSnapshot(options);
  try {
    const dbSaved = await writePolygonStatsSnapshotToDb(result.snapshot);
    return { ...result, storage: dbSaved ? 'db+json' : 'json' };
  } catch (error) {
    console.error('Polygon stats DB snapshot write failed:', error.message);
    return { ...result, storage: 'json', dbError: error.message };
  }
}

async function buildPolygonStatsHistoryViewAsync(options = {}) {
  try {
    const dbHistory = await readPolygonStatsHistoryFromDb(options);
    if (dbHistory) return dbHistory;
  } catch (error) {
    console.error('Polygon stats DB history read failed:', error.message);
  }
  return { ...buildPolygonStatsHistoryView(options), storage: 'json' };
}

module.exports = {
  EXCLUDED_MACHINE_PREFIXES,
  EXCLUDED_MACHINE_PREFIX_LABEL,
  EXCLUDED_VENDING_TYPES,
  EXCLUDED_TAXI_KEYWORDS,
  buildPolygonStats,
  buildPolygonStatsSnapshot,
  buildPolygonStatsHistoryView,
  recordPolygonStatsSnapshot,
  recordPolygonStatsSnapshotAsync,
  buildPolygonStatsHistoryViewAsync,
  readPolygonStatsHistory,
  readPolygonStatsHistoryFromDb,
  writePolygonStatsSnapshotToDb,

  parseVendingsForPolygonStats,
  listPolygonFiles: (polygonsDir = DEFAULT_POLYGONS_DIR) => listPolygonFiles(polygonsDir)
};
