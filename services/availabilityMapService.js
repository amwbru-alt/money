const { parseCsvBuffer } = require('./csvService');
const { cityKey } = require('./cityDirectory');
const { readPolygon, pointInPolygonGeometry } = require('./heatmapService');

const SLA_RULES = [
  { totalCells: 48, refillEmpty: 10, roundedSlaAtRule: 80 },
  { totalCells: 24, refillEmpty: 4, roundedSlaAtRule: 85 },
  { totalCells: 18, refillEmpty: 4, roundedSlaAtRule: 80 },
  { totalCells: 16, refillEmpty: 4, roundedSlaAtRule: 75 },
  { totalCells: 12, refillEmpty: 4, roundedSlaAtRule: 70 },
  { totalCells: 8, refillEmpty: 2, roundedSlaAtRule: 75 },
  { totalCells: 6, refillEmpty: 2, roundedSlaAtRule: 70 },
].map((rule) => ({
  ...rule,
  occupiedAtRule: rule.totalCells - rule.refillEmpty,
  actualSlaAtRule: Number((((rule.totalCells - rule.refillEmpty) / rule.totalCells) * 100).toFixed(2)),
}));

function roundSla(value) {
  const number = Number(value || 0);
  if (!Number.isFinite(number) || number <= 0) return 0;
  return Math.floor(number / 5) * 5;
}

function normalizeHeader(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[.,№#()\[\]{}]/g, ' ')
    .replace(/\s+/g, ' ');
}

function findColumn(headers, patterns, fallback = -1) {
  const normalized = headers.map(normalizeHeader);
  const index = normalized.findIndex((header) => patterns.some((pattern) => pattern.test(header)));
  return index >= 0 ? index : fallback;
}

function findOptionalColumns(headers, patterns, limit = 3) {
  const normalized = headers.map(normalizeHeader);
  return normalized
    .map((header, index) => ({ header, index }))
    .filter(({ header }) => patterns.some((pattern) => pattern.test(header)))
    .map(({ index }) => index)
    .slice(0, limit);
}

function parseNumber(value) {
  const raw = String(value ?? '').trim().replace(/\s+/g, '').replace(',', '.');
  if (!raw) return NaN;
  const number = Number(raw);
  return Number.isFinite(number) ? number : NaN;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function statusFor({ totalCells, emptyCells, occupiedCells }) {
  const rule = SLA_RULES.find((item) => item.totalCells === totalCells);
  if (!rule) return { status: 'red', label: 'Нет правила', reason: `Нет SLA-правила для ${totalCells} ячеек` };
  if (emptyCells <= 0) return { status: 'green', label: 'Полный', reason: 'Пустых ячеек нет' };
  if (emptyCells >= rule.refillEmpty) return { status: 'blue', label: 'Требует пополнения', reason: `Пустых ${emptyCells} из ${rule.refillEmpty}+ по правилу` };
  if (occupiedCells <= 0) return { status: 'red', label: 'Критично пустой', reason: 'Нет занятых ячеек' };
  return { status: 'yellow', label: 'Норма', reason: `Пустых ${emptyCells}, порог пополнения ${rule.refillEmpty}` };
}

function colorForStatus(status) {
  return ({ red: '#ef4444', green: '#22c55e', yellow: '#facc15', blue: '#2563eb' })[status] || '#64748b';
}

function buildAvailabilityMapFromBuffer(buffer, options = {}) {
  const parsed = parseCsvBuffer(buffer, { headers: true });
  const headers = parsed.headers || [];
  const latIdx = findColumn(headers, [/^lat$/, /^latitude$/, /широт/, /координат.*lat/, /координат.*шир/]);
  const lonIdx = findColumn(headers, [/^lon$/, /^lng$/, /^longitude$/, /долгот/, /координат.*lon/, /координат.*lng/, /координат.*дол/]);
  const totalIdx = findColumn(headers, [/аппарат.*яч/, /яч.*аппарат/, /всего.*яч/, /кол.*яч/, /total.*cell/, /cells.*total/, /^ячейки$/, /^cell/]);
  const emptyIdx = findColumn(headers, [/^пуст/, /пуст.*яч/, /empty/, /free/]);
  const occupiedIdx = findColumn(headers, [/^занят/, /занят.*яч/, /occupied/, /busy/, /пол.*яч/]);
  const cityIdx = findColumn(headers, [/город/, /city/, /регион/]);
  const titleIdx = findColumn(headers, [/адрес/, /локац/, /точк/, /place/, /address/, /^name$/, /назван/]);
  const displayColumnIndexes = findOptionalColumns(headers, [/адрес/, /локац/, /точк/, /place/, /address/, /^name$/, /назван/, /район/, /кластер/], 4);
  const polygon = readPolygon(String(options.polygon || ''), options.polygonsDir);
  const selectedPolygon = polygon?.name || '';
  const selectedPolygonGeometry = polygon?.geometry || null;

  const missingColumns = [];
  if (latIdx < 0) missingColumns.push('координата: широта / lat');
  if (lonIdx < 0) missingColumns.push('координата: долгота / lon');
  if (totalIdx < 0 && (emptyIdx < 0 || occupiedIdx < 0)) missingColumns.push('всего ячеек или пара пустых+занятых');
  if (emptyIdx < 0) missingColumns.push('пустых ячеек');

  const allowedCities = Array.isArray(options.allowedCities) ? options.allowedCities.map((city) => String(city || '').trim()).filter(Boolean) : [];
  const allowedCitySet = allowedCities.length && cityIdx >= 0 ? new Set(allowedCities.map(cityKey)) : null;
  const cityStats = { filteredByCity: 0, unknownCity: 0 };
  const errors = [];
  const points = [];

  if (!missingColumns.length) {
    parsed.rows.forEach((row) => {
      const values = row.values || [];
      const city = cityIdx >= 0 ? String(values[cityIdx] || '').trim() : '';
      if (city) {
        // город известен, статистика не нужна
      } else if (cityIdx >= 0) {
        cityStats.unknownCity += 1;
      }
      if (allowedCitySet && !allowedCitySet.has(cityKey(city))) {
        cityStats.filteredByCity += 1;
        return;
      }

      const lat = parseNumber(values[latIdx]);
      const lon = parseNumber(values[lonIdx]);
      const emptyCells = Math.max(0, Math.round(parseNumber(values[emptyIdx])));
      const parsedTotal = totalIdx >= 0 ? Math.round(parseNumber(values[totalIdx])) : NaN;
      const parsedOccupied = occupiedIdx >= 0 ? Math.round(parseNumber(values[occupiedIdx])) : NaN;
      const totalCells = Number.isFinite(parsedTotal) && parsedTotal > 0 ? parsedTotal : emptyCells + (Number.isFinite(parsedOccupied) ? parsedOccupied : 0);
      const occupiedCells = Number.isFinite(parsedOccupied) && parsedOccupied >= 0 ? parsedOccupied : Math.max(0, totalCells - emptyCells);

      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        errors.push({ row: row.rowNumber, reason: 'Некорректные координаты' });
        return;
      }
      if (!Number.isFinite(totalCells) || totalCells <= 0 || !Number.isFinite(emptyCells)) {
        errors.push({ row: row.rowNumber, reason: 'Некорректные ячейки' });
        return;
      }

      const safeEmpty = clamp(emptyCells, 0, totalCells);
      const safeOccupied = clamp(occupiedCells, 0, totalCells);
      const actualSla = totalCells ? (safeOccupied / totalCells) * 100 : 0;
      const roundedSla = roundSla(actualSla);
      if (!pointInPolygonGeometry(lon, lat, selectedPolygonGeometry)) return;

      const status = statusFor({ totalCells, emptyCells: safeEmpty, occupiedCells: safeOccupied });
      const rule = SLA_RULES.find((item) => item.totalCells === totalCells) || null;
      const displayFields = displayColumnIndexes.map((index) => ({ name: headers[index], value: String(values[index] || '').trim() })).filter((item) => item.value);

      points.push({
        row: row.rowNumber,
        title: titleIdx >= 0 ? String(values[titleIdx] || '').trim() : '',
        city,
        lat,
        lon,
        totalCells,
        emptyCells: safeEmpty,
        occupiedCells: safeOccupied,
        actualSla: Number(actualSla.toFixed(2)),
        roundedSla: rule?.roundedSlaAtRule ?? roundedSla,
        displayFields,
        ruleEmpty: rule?.refillEmpty ?? null,
        ruleRoundedSla: rule?.roundedSlaAtRule ?? null,
        status: status.status,
        label: status.label,
        reason: status.reason,
        color: colorForStatus(status.status),
      });
    });
  }

  const stats = points.reduce((acc, point) => {
    acc.total += 1;
    acc.emptyCells += point.emptyCells;
    acc.occupiedCells += point.occupiedCells;
    acc.totalCells += point.totalCells;
    acc[point.status] = (acc[point.status] || 0) + 1;
    return acc;
  }, { total: 0, totalCells: 0, emptyCells: 0, occupiedCells: 0, red: 0, green: 0, yellow: 0, blue: 0 });
  stats.actualSla = stats.totalCells ? Number(((stats.occupiedCells / stats.totalCells) * 100).toFixed(2)) : 0;
  stats.roundedSla = roundSla(stats.actualSla);

  return {
    success: !missingColumns.length && points.length > 0,
    delimiter: parsed.delimiter,
    headers,
    missingColumns,
    uploadedRows: parsed.rows.length,
    parsedPoints: points.length,
    skippedRows: errors.length,
    errors: errors.slice(0, 50),
    points,
    stats,
    rules: SLA_RULES,
    selectedPolygon,
    selectedPolygonGeometry,
    cityScope: allowedCities,
    cityStats,
  };
}

module.exports = {
  SLA_RULES,
  roundSla,
  buildAvailabilityMapFromBuffer,
  statusFor,
};
