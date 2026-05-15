const {
  readNrpRecords,
  getNrpStorageStatus,
  sortNrpRecords,
  normalizeRecord
} = require('./nrpService');

async function listRecords({ includeDeleted = false, sorted = true } = {}) {
  const records = (await readNrpRecords({ includeDeleted })).map(normalizeRecord);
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
  const records = await listActiveRecords({ sorted: false });
  return records.find((record) => record.displayNumber === normalizedDisplayNumber) || null;
}

async function getStorageStatus() {
  return getNrpStorageStatus();
}

module.exports = {
  listRecords,
  listActiveRecords,
  listAllRecords,
  findActiveByDisplayNumber,
  getStorageStatus
};
