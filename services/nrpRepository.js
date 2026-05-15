const { getPool, isDevFallbackEnabled } = require('./db');
const {
  readNrpRecords,
  saveNrpRecords,
  sortNrpRecords,
  normalizeRecord,
  appendNewByDisplayNumber
} = require('./nrpService');

const NRP_COLUMNS = [
  'display_number', 'place_name', 'address', 'vending_type', 'cells_total',
  'last_disconnection', 'days_offline', 'franchisee_name', 'b2b', 'reason',
  'tracker', 'status', 'processing_status', 'report_date', 'is_new',
  'is_important', 'is_tracker_task', 'is_observed', 'created_by', 'deleted_at', 'deleted_by'
];

class NrpConflictError extends Error {
  constructor(message = 'Конфликт версии записи') {
    super(message);
    this.status = 409;
    this.code = 'NRP_VERSION_CONFLICT';
  }
}

function formatDbDate(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function recordVersion(record) {
  return formatDbDate(record?.updatedAt || record?.updated_at || record?.updatedAtRaw);
}

function rowToRecord(row = {}) {
  const normalized = normalizeRecord({
    placeName: row.place_name,
    address: row.address,
    displayNumber: row.display_number,
    vendingType: row.vending_type,
    cellsTotal: row.cells_total,
    lastDisconnection: row.last_disconnection,
    daysOffline: row.days_offline,
    franchiseeName: row.franchisee_name,
    b2b: row.b2b,
    reason: row.reason,
    tracker: row.tracker,
    status: row.status,
    processingStatus: row.processing_status,
    reportDate: row.report_date,
    isNew: row.is_new,
    isImportant: row.is_important,
    isTrackerTask: row.is_tracker_task,
    isObserved: row.is_observed,
    createdBy: row.created_by,
    deletedAt: row.deleted_at,
    deletedBy: row.deleted_by
  });
  const updatedAt = formatDbDate(row.updated_at);
  return { ...normalized, createdAt: formatDbDate(row.created_at), updatedAt, version: updatedAt };
}

function recordValues(record) {
  const r = normalizeRecord(record);
  return [
    r.displayNumber,
    r.placeName || '',
    r.address || '',
    r.vendingType || '',
    r.cellsTotal || '',
    r.lastDisconnection || '',
    r.daysOffline || '',
    r.franchiseeName || '',
    r.b2b || '',
    r.reason || '',
    r.tracker || '',
    r.status || '',
    r.processingStatus || 'new',
    r.reportDate || '',
    Number(Boolean(r.isNew)),
    Number(Boolean(r.isImportant)),
    Number(Boolean(r.isTrackerTask)),
    Number(Boolean(r.isObserved)),
    r.createdBy || '',
    r.deletedAt || null,
    r.deletedBy || null
  ];
}

async function getRepositoryPool() {
  const pool = await getPool();
  if (!pool && !isDevFallbackEnabled()) throw new Error('DB not connected; JSON fallback disabled outside dev mode');
  return pool;
}

async function queryActive(pool, displayNumber) {
  const [rows] = await pool.query('SELECT * FROM nrp_records WHERE display_number = ? AND deleted_at IS NULL LIMIT 1', [displayNumber]);
  return rows[0] ? rowToRecord(rows[0]) : null;
}

async function queryAny(pool, displayNumber) {
  const [rows] = await pool.query('SELECT * FROM nrp_records WHERE display_number = ? LIMIT 1', [displayNumber]);
  return rows[0] ? rowToRecord(rows[0]) : null;
}

async function listRecords({ includeDeleted = false, sorted = true } = {}) {
  const pool = await getRepositoryPool();
  if (!pool) {
    const records = (await readNrpRecords({ includeDeleted })).map((record) => {
      const normalized = normalizeRecord(record);
      const updatedAt = record.updatedAt || record.version || '';
      return { ...normalized, updatedAt, version: updatedAt };
    });
    return sorted ? sortNrpRecords(records) : records;
  }
  const sql = includeDeleted ? 'SELECT * FROM nrp_records ORDER BY created_at DESC' : 'SELECT * FROM nrp_records WHERE deleted_at IS NULL ORDER BY created_at DESC';
  const [rows] = await pool.query(sql);
  const records = rows.map(rowToRecord);
  return sorted ? sortNrpRecords(records) : records;
}

async function listActiveRecords(options = {}) {
  return listRecords({ ...options, includeDeleted: false });
}

async function listAllRecords(options = {}) {
  return listRecords({ ...options, includeDeleted: true });
}

async function findActiveByDisplayNumber(displayNumber) {
  const normalizedDisplayNumber = String(displayNumber || '').trim();
  if (!normalizedDisplayNumber) return null;
  const pool = await getRepositoryPool();
  if (!pool) return (await listActiveRecords({ sorted: false })).find((record) => record.displayNumber === normalizedDisplayNumber) || null;
  return queryActive(pool, normalizedDisplayNumber);
}

async function createRecord(input) {
  const record = normalizeRecord(input);
  const pool = await getRepositoryPool();
  if (!pool) {
    const records = await readNrpRecords({ includeDeleted: true });
    if (records.some((item) => item.displayNumber === record.displayNumber && !item.deletedAt)) {
      const error = new Error(`Аппарат ${record.displayNumber} уже есть в базе`);
      error.status = 409;
      throw error;
    }
    const now = new Date().toISOString();
    const next = { ...record, updatedAt: now, version: now };
    await saveNrpRecords([next, ...records.filter((item) => item.displayNumber !== record.displayNumber)]);
    return next;
  }
  const existing = await queryAny(pool, record.displayNumber);
  if (existing && !existing.deletedAt) {
    const error = new Error(`Аппарат ${record.displayNumber} уже есть в базе`);
    error.status = 409;
    throw error;
  }
  if (existing?.deletedAt) {
    await updateRecord(record.displayNumber, { ...record, deletedAt: '', deletedBy: '' }, { includeDeleted: true });
    return findActiveByDisplayNumber(record.displayNumber);
  }
  await pool.query(`INSERT INTO nrp_records (${NRP_COLUMNS.join(', ')}) VALUES (${NRP_COLUMNS.map(() => '?').join(', ')})`, recordValues(record));
  return findActiveByDisplayNumber(record.displayNumber);
}

function assertExpectedVersion(current, expectedVersion) {
  const expected = String(expectedVersion || '').replace(/^W\//, '').replace(/^"|"$/g, '').trim();
  if (expected && expected !== recordVersion(current)) throw new NrpConflictError('Запись была изменена другим пользователем. Обновите данные и повторите действие.');
}

async function updateRecord(displayNumber, patch, { expectedVersion = '', includeDeleted = false } = {}) {
  const normalizedDisplayNumber = String(displayNumber || '').trim();
  const pool = await getRepositoryPool();
  if (!pool) {
    const records = await readNrpRecords({ includeDeleted: true });
    const idx = records.findIndex((record) => record.displayNumber === normalizedDisplayNumber && (includeDeleted || !record.deletedAt));
    if (idx === -1) return null;
    const current = records[idx];
    assertExpectedVersion(current, expectedVersion);
    const updatedAt = new Date().toISOString();
    const updated = { ...normalizeRecord({ ...current, ...patch, displayNumber: normalizedDisplayNumber }), updatedAt, version: updatedAt };
    records[idx] = updated;
    await saveNrpRecords(records);
    return updated;
  }
  const current = includeDeleted ? await queryAny(pool, normalizedDisplayNumber) : await queryActive(pool, normalizedDisplayNumber);
  if (!current) return null;
  assertExpectedVersion(current, expectedVersion);
  const updated = normalizeRecord({ ...current, ...patch, displayNumber: normalizedDisplayNumber });
  const assignments = NRP_COLUMNS.slice(1).map((column) => `${column} = ?`).join(', ');
  const expected = String(expectedVersion || '').replace(/^W\//, '').replace(/^"|"$/g, '').trim();
  const whereVersion = expected ? ' AND updated_at = ?' : '';
  const params = [...recordValues(updated).slice(1), normalizedDisplayNumber, ...(expected ? [expected] : [])];
  const [result] = await pool.query(`UPDATE nrp_records SET ${assignments} WHERE display_number = ?${whereVersion}`, params);
  if (expected && result?.affectedRows === 0) throw new NrpConflictError('Запись была изменена другим пользователем. Обновите данные и повторите действие.');
  return includeDeleted ? queryAny(pool, normalizedDisplayNumber) : queryActive(pool, normalizedDisplayNumber);
}

async function softDeleteRecord(displayNumber, deletedBy) {
  const current = await findActiveByDisplayNumber(displayNumber);
  if (!current) return null;
  return updateRecord(displayNumber, { deletedAt: new Date().toISOString(), deletedBy }, { includeDeleted: true });
}

async function restoreRecord(displayNumber) {
  return updateRecord(displayNumber, { deletedAt: '', deletedBy: '' }, { includeDeleted: true });
}

async function appendNewRecords(incomingRecords, createdBy) {
  const pool = await getRepositoryPool();
  if (!pool) {
    const existing = await readNrpRecords({ includeDeleted: true });
    const result = appendNewByDisplayNumber(existing, incomingRecords, createdBy);
    await saveNrpRecords(result.records);
    return { ...result, total: result.records.length, existing };
  }
  const connection = typeof pool.getConnection === 'function' ? await pool.getConnection() : pool;
  const run = (sql, params) => connection.query(sql, params);
  try {
    if (connection.beginTransaction) await connection.beginTransaction();
    const [rows] = await run('SELECT display_number FROM nrp_records', []);
    const seen = new Set(rows.map((row) => String(row.display_number || '').trim()).filter(Boolean));
    const added = [];
    let duplicateCount = 0;
    incomingRecords.map(normalizeRecord).forEach((incoming) => {
      if (!incoming.displayNumber) return;
      if (seen.has(incoming.displayNumber)) {
        duplicateCount += 1;
        return;
      }
      seen.add(incoming.displayNumber);
      added.push(normalizeRecord({ ...incoming, processingStatus: incoming.tracker ? 'tracker' : 'new', createdBy }));
    });
    if (added.length) {
      await run(`INSERT INTO nrp_records (${NRP_COLUMNS.join(', ')}) VALUES ?`, [added.map(recordValues)]);
    }
    if (connection.commit) await connection.commit();
    return { addedCount: added.length, duplicateCount, total: seen.size };
  } catch (error) {
    if (connection.rollback) await connection.rollback();
    throw error;
  } finally {
    if (connection !== pool && connection.release) connection.release();
  }
}

async function getStorageStatus() {
  const { getNrpStorageStatus } = require('./nrpService');
  return getNrpStorageStatus();
}

module.exports = {
  NrpConflictError,
  rowToRecord,
  recordValues,
  listRecords,
  listActiveRecords,
  listAllRecords,
  findActiveByDisplayNumber,
  createRecord,
  updateRecord,
  softDeleteRecord,
  restoreRecord,
  appendNewRecords,
  getStorageStatus
};
