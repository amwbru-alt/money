const express = require('express');
const { getPool } = require('../services/db');

const router = express.Router();

const REASONS = ['NRP', 'Почасовая оплата', 'Проблемы', 'QR', 'Добавление ПБ'];
const SPECIALIZATIONS = ['Мувер МСК', 'Инженер МСК', 'Инженер IOT', 'Курьер'];

function normalizeDate(value) {
  const raw = (value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return '';
  return raw;
}

function normalizeName(value) {
  return (value || '').trim().replace(/\s+/g, ' ');
}

function normalizeMoney(value) {
  const num = Number(String(value || '').replace(',', '.'));
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : NaN;
}

async function ensureCompensationsTable() {
  const pool = await getPool();
  if (!pool) throw new Error('DB not connected');

  await pool.query(`CREATE TABLE IF NOT EXISTS compensations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    compensation_date DATE NOT NULL,
    fio VARCHAR(255) NOT NULL,
    reason VARCHAR(128) NOT NULL,
    specialization VARCHAR(128) NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_compensations_date (compensation_date),
    INDEX idx_compensations_fio (fio)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);

  return pool;
}

function mapRecord(row) {
  return {
    id: row.id,
    date: row.compensation_date instanceof Date
      ? row.compensation_date.toISOString().slice(0, 10)
      : String(row.compensation_date).slice(0, 10),
    fio: row.fio,
    reason: row.reason,
    specialization: row.specialization,
    amount: Number(row.amount || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

router.get('/meta', (req, res) => {
  res.json({ reasons: REASONS, specializations: SPECIALIZATIONS });
});

router.get('/people', async (req, res) => {
  try {
    const pool = await ensureCompensationsTable();
    const query = `%${normalizeName(req.query.q || '')}%`;
    const [rows] = await pool.query(
      `SELECT fio, specialization, SUM(amount) AS total_amount, MAX(compensation_date) AS last_date
       FROM compensations
       WHERE fio LIKE ?
       GROUP BY fio, specialization
       ORDER BY last_date DESC, fio ASC
       LIMIT 20`,
      [query]
    );
    res.json(rows.map(row => ({
      fio: row.fio,
      specialization: row.specialization,
      totalAmount: Number(row.total_amount || 0),
      lastDate: row.last_date instanceof Date ? row.last_date.toISOString().slice(0, 10) : String(row.last_date).slice(0, 10)
    })));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const from = normalizeDate(req.query.from) || normalizeDate(req.query.date);
    const to = normalizeDate(req.query.to) || from;
    if (!from || !to) return res.status(400).json({ error: 'Дата обязательна' });

    const pool = await ensureCompensationsTable();
    const [rows] = await pool.query(
      `SELECT id, compensation_date, fio, reason, specialization, amount, created_at, updated_at
       FROM compensations
       WHERE compensation_date BETWEEN ? AND ?
       ORDER BY compensation_date DESC, created_at DESC, id DESC`,
      [from, to]
    );

    const records = rows.map(mapRecord);
    const daysMap = new Map();
    const employeesMap = new Map();
    const reasonMap = new Map();

    for (const record of records) {
      if (!daysMap.has(record.date)) {
        daysMap.set(record.date, { date: record.date, totalAmount: 0, count: 0, records: [] });
      }
      const day = daysMap.get(record.date);
      day.totalAmount += record.amount;
      day.count += 1;
      day.records.push(record);

      const employeeKey = `${record.fio}|||${record.specialization}`;
      if (!employeesMap.has(employeeKey)) {
        employeesMap.set(employeeKey, { fio: record.fio, specialization: record.specialization, totalAmount: 0, count: 0 });
      }
      const employee = employeesMap.get(employeeKey);
      employee.totalAmount += record.amount;
      employee.count += 1;

      if (!reasonMap.has(record.reason)) {
        reasonMap.set(record.reason, { reason: record.reason, totalAmount: 0, count: 0 });
      }
      const reason = reasonMap.get(record.reason);
      reason.totalAmount += record.amount;
      reason.count += 1;
    }

    const days = Array.from(daysMap.values()).sort((a, b) => b.date.localeCompare(a.date));
    const employees = Array.from(employeesMap.values()).sort((a, b) => b.totalAmount - a.totalAmount || a.fio.localeCompare(b.fio));
    const reasons = Array.from(reasonMap.values()).sort((a, b) => b.totalAmount - a.totalAmount || a.reason.localeCompare(b.reason));

    res.json({
      success: true,
      range: { from, to },
      stats: {
        totalAmount: records.reduce((sum, item) => sum + item.amount, 0),
        totalRecords: records.length,
        totalEmployees: employees.length,
        totalDays: days.length
      },
      days,
      employees,
      reasons
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const payload = req.body || {};
    const date = normalizeDate(payload.date);
    const fio = normalizeName(payload.fio);
    const reason = (payload.reason || '').trim();
    const specialization = (payload.specialization || '').trim();
    const amount = normalizeMoney(payload.amount);

    if (!date || !fio || !reason || !specialization || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Дата, ФИО, сумма, причина и специализация обязательны' });
    }
    if (!REASONS.includes(reason)) return res.status(400).json({ error: 'Некорректная причина компенсации' });
    if (!SPECIALIZATIONS.includes(specialization)) return res.status(400).json({ error: 'Некорректная специализация' });

    const pool = await ensureCompensationsTable();
    const [result] = await pool.query(
      'INSERT INTO compensations (compensation_date, fio, reason, specialization, amount) VALUES (?, ?, ?, ?, ?)',
      [date, fio, reason, specialization, amount]
    );

    const [rows] = await pool.query(
      'SELECT id, compensation_date, fio, reason, specialization, amount, created_at, updated_at FROM compensations WHERE id = ?',
      [result.insertId]
    );

    res.json({ success: true, record: mapRecord(rows[0]) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'id обязателен' });
    const pool = await ensureCompensationsTable();
    await pool.query('DELETE FROM compensations WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
