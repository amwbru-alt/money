const fs = require('fs');
const path = require('path');
const { getPool } = require('./db');

const AUDIT_FILE = path.join(__dirname, '../data/audit_logs.json');

function readAuditFile() {
  try {
    if (!fs.existsSync(AUDIT_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(AUDIT_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('❌ Error reading audit fallback:', error.message);
    return [];
  }
}

function writeAuditFile(records) {
  fs.mkdirSync(path.dirname(AUDIT_FILE), { recursive: true });
  fs.writeFileSync(AUDIT_FILE, JSON.stringify(records, null, 2), 'utf8');
}

async function ensureAuditTable() {
  const pool = await getPool();
  if (!pool) return null;
  await pool.query(`CREATE TABLE IF NOT EXISTS audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(128),
    action VARCHAR(64) NOT NULL,
    created_by VARCHAR(128),
    before_json JSON NULL,
    after_json JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_entity (entity_type, entity_id),
    INDEX idx_audit_created_at (created_at),
    INDEX idx_audit_created_by (created_by)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);
  return pool;
}

function safeJson(value) {
  if (value === undefined) return null;
  return JSON.stringify(value ?? null);
}

async function logAudit({ entityType, entityId = '', action, createdBy = '', before = null, after = null }) {
  if (!entityType || !action) return false;
  const record = {
    id: Date.now(),
    entityType,
    entityId: String(entityId || ''),
    action,
    createdBy: String(createdBy || ''),
    before,
    after,
    createdAt: new Date().toISOString()
  };

  try {
    const pool = await ensureAuditTable();
    if (!pool) {
      const records = readAuditFile();
      records.unshift(record);
      writeAuditFile(records.slice(0, 1000));
      return true;
    }
    await pool.query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, created_by, before_json, after_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [record.entityType, record.entityId, record.action, record.createdBy, safeJson(before), safeJson(after)]
    );
    return true;
  } catch (error) {
    console.error('❌ Error writing audit log:', error.message);
    const records = readAuditFile();
    records.unshift(record);
    writeAuditFile(records.slice(0, 1000));
    return false;
  }
}

async function listAuditLogs(limit = 100) {
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
  try {
    const pool = await ensureAuditTable();
    if (!pool) return readAuditFile().slice(0, safeLimit);
    const [rows] = await pool.query(
      `SELECT id, entity_type, entity_id, action, created_by, before_json, after_json, created_at
       FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT ?`,
      [safeLimit]
    );
    return rows.map((row) => ({
      id: row.id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      action: row.action,
      createdBy: row.created_by,
      before: row.before_json,
      after: row.after_json,
      createdAt: row.created_at
    }));
  } catch (error) {
    console.error('❌ Error listing audit logs:', error.message);
    return readAuditFile().slice(0, safeLimit);
  }
}

module.exports = { ensureAuditTable, logAudit, listAuditLogs };
