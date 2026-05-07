const fs = require('fs');
const { normalizeZone, isAllowedZone, getShortZoneName } = require('../config/zones');
const {
  parseCsvFile,
  parseCsvBuffer,
  parseCsvText,
  buildCsv,
  csvEscape,
  csvTemplate,
  createImportError,
  validateRequiredColumns
} = require('./csvService');

// Чтение CSV/TSV файла с бронированиями через общий CSV-сервис.
async function readBookings(csvPath, options = {}) {
  if (!fs.existsSync(csvPath)) {
    console.log('❌ CSV файл не найден:', csvPath);
    return [];
  }

  const parsed = parseCsvFile(csvPath, { headers: false, delimiter: '\t' });
  const allowedZones = Array.isArray(options.allowedZones) ? new Set(options.allowedZones.map(normalizeZone)) : null;
  const selectedDates = options.dates ? new Set(Array.from(options.dates).map((date) => String(date || '').trim()).filter(Boolean)) : null;
  const isZoneAllowed = (zone) => allowedZones ? allowedZones.has(normalizeZone(zone)) : isAllowedZone(zone);
  const bookings = [];

  for (const row of parsed.rows) {
    const values = row.values;
    if (values.length < 11) continue;

    const fullname = values[2] ? values[2].trim() : '';
    const status = values[3] ? values[3].trim() : '';
    const zone = values[5] ? values[5].trim() : '';
    const date = values[10] ? values[10].trim() : '';
    const startTime = values[11] ? values[11].trim() : '';
    const endDate = values[12] ? values[12].trim() : '';
    const endTime = values[13] ? values[13].trim() : '';
    const role = values[6] ? values[6].trim() : '';

    if (!fullname || !zone || !date) continue;
    if (selectedDates && !selectedDates.has(date)) continue;
    if (status === 'Отменён') continue;

    if (isZoneAllowed(zone)) {
      const normalizedZone = normalizeZone(zone);
      const shortZone = getShortZoneName(normalizedZone);
      bookings.push({ fullname, zone: shortZone, zoneFull: normalizedZone, date, startTime, endDate, endTime, status, role });
    }
  }

  console.log(`📊 Загружено ${bookings.length} активных бронирований`);
  return bookings;
}

module.exports = {
  readBookings,
  parseCsvFile,
  parseCsvBuffer,
  parseCsvText,
  buildCsv,
  csvEscape,
  csvTemplate,
  createImportError,
  validateRequiredColumns
};
