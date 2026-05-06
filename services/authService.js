const crypto = require('crypto');
const { getPool } = require('./db');
const CONFIG_AUTH_USERS = require('../config/authUsers');

const PBKDF2_ITERATIONS = 120000;
const KEY_LENGTH = 64;
const DIGEST = 'sha512';
const ROLES = ['admin', 'manager', 'viewer'];

let authTablePromise = null;
let authUsersSeedPromise = null;

function normalizeLogin(login) {
  return String(login || '').trim();
}

function normalizePassword(password) {
  return String(password || '');
}

function normalizeRole(role) {
  return ROLES.includes(role) ? role : 'viewer';
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.pbkdf2Sync(normalizePassword(password), salt, PBKDF2_ITERATIONS, KEY_LENGTH, DIGEST).toString('hex');
  return { salt, hash };
}

function safeEqualHex(a, b) {
  const left = Buffer.from(String(a || ''), 'hex');
  const right = Buffer.from(String(b || ''), 'hex');
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function getSeedUsers() {
  return CONFIG_AUTH_USERS
    .map((user) => ({
      login: normalizeLogin(user.login),
      password: normalizePassword(user.password),
      role: normalizeRole(user.role || 'admin')
    }))
    .filter((user) => user.login && user.password);
}

async function ensureAuthTable() {
  const pool = await getPool();
  if (!pool) throw new Error('DB not connected');

  if (!authTablePromise) {
    authTablePromise = (async () => {
      await pool.query(`CREATE TABLE IF NOT EXISTS app_users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        login VARCHAR(128) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        password_salt VARCHAR(64) NOT NULL,
        role VARCHAR(32) NOT NULL DEFAULT 'viewer',
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_app_users_login_active (login, is_active),
        INDEX idx_app_users_role (role)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);

      const [roleColumns] = await pool.query("SHOW COLUMNS FROM app_users LIKE 'role'");
      if (!roleColumns.length) {
        await pool.query("ALTER TABLE app_users ADD COLUMN role VARCHAR(32) NOT NULL DEFAULT 'viewer' AFTER password_salt");
      }
    })().catch((error) => {
      authTablePromise = null;
      throw error;
    });
  }

  await authTablePromise;
  return pool;
}

async function seedAuthUsersFromConfig() {
  const pool = await ensureAuthTable();

  if (!authUsersSeedPromise) {
    authUsersSeedPromise = (async () => {
      const [[{ count }]] = await pool.query('SELECT COUNT(*) AS count FROM app_users');
      if (Number(count) > 0) return;

      for (const user of getSeedUsers()) {
        const { salt, hash } = hashPassword(user.password);
        await pool.query(
          `INSERT INTO app_users (login, password_hash, password_salt, role, is_active)
           VALUES (?, ?, ?, ?, 1)`,
          [user.login, hash, salt, user.role]
        );
      }
    })().catch((error) => {
      authUsersSeedPromise = null;
      throw error;
    });
  }

  await authUsersSeedPromise;
}

function rowToSafeUser(row) {
  return {
    id: row.id,
    login: row.login,
    role: normalizeRole(row.role),
    isActive: Boolean(row.is_active)
  };
}

async function findActiveUser(login) {
  const normalizedLogin = normalizeLogin(login);
  if (!normalizedLogin) return null;

  const pool = await ensureAuthTable();
  const [rows] = await pool.query(
    'SELECT id, login, role, is_active FROM app_users WHERE login = ? AND is_active = 1 LIMIT 1',
    [normalizedLogin]
  );

  if (!rows.length) return null;
  return rowToSafeUser(rows[0]);
}

async function verifyCredentials(login, password) {
  const normalizedLogin = normalizeLogin(login);
  const normalizedPassword = normalizePassword(password);
  if (!normalizedLogin || !normalizedPassword) return null;

  const pool = await ensureAuthTable();
  const [rows] = await pool.query(
    'SELECT id, login, role, is_active, password_hash, password_salt FROM app_users WHERE login = ? AND is_active = 1 LIMIT 1',
    [normalizedLogin]
  );

  if (!rows.length) return null;

  const row = rows[0];
  const { hash } = hashPassword(normalizedPassword, row.password_salt);
  if (!safeEqualHex(hash, row.password_hash)) return null;

  return rowToSafeUser(row);
}

async function listUsers() {
  const pool = await ensureAuthTable();
  const [rows] = await pool.query('SELECT id, login, role, is_active FROM app_users ORDER BY login ASC');
  return rows.map(rowToSafeUser);
}

async function createUser({ login, password, role }) {
  const normalizedLogin = normalizeLogin(login);
  const normalizedPassword = normalizePassword(password);
  const normalizedRole = normalizeRole(role);
  if (!normalizedLogin) throw new Error('Логин обязателен');
  if (normalizedPassword.length < 4) throw new Error('Пароль должен быть не короче 4 символов');

  const pool = await ensureAuthTable();
  const { salt, hash } = hashPassword(normalizedPassword);
  await pool.query(
    `INSERT INTO app_users (login, password_hash, password_salt, role, is_active)
     VALUES (?, ?, ?, ?, 1)`,
    [normalizedLogin, hash, salt, normalizedRole]
  );
  return findActiveUser(normalizedLogin);
}

async function updateUser(id, { password, role, isActive }, actorUser = null) {
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) throw new Error('Некорректный пользователь');

  const pool = await ensureAuthTable();
  const [currentRows] = await pool.query('SELECT id, login, role, is_active FROM app_users WHERE id = ? LIMIT 1', [userId]);
  if (!currentRows.length) throw new Error('Пользователь не найден');
  const currentUser = rowToSafeUser(currentRows[0]);

  const nextRole = role ? normalizeRole(role) : currentUser.role;
  const nextIsActive = typeof isActive === 'boolean' ? isActive : currentUser.isActive;
  if (actorUser?.id === userId && (!nextIsActive || nextRole !== 'admin')) {
    throw new Error('Нельзя снять права администратора или отключить самого себя');
  }
  if (currentUser.role === 'admin' && currentUser.isActive && (nextRole !== 'admin' || !nextIsActive)) {
    const [[{ count }]] = await pool.query("SELECT COUNT(*) AS count FROM app_users WHERE role = 'admin' AND is_active = 1 AND id <> ?", [userId]);
    if (Number(count) === 0) throw new Error('Нельзя убрать последнего активного администратора');
  }

  const updates = [];
  const values = [];
  if (role) {
    updates.push('role = ?');
    values.push(nextRole);
  }
  if (typeof isActive === 'boolean') {
    updates.push('is_active = ?');
    values.push(Number(nextIsActive));
  }
  if (password) {
    const normalizedPassword = normalizePassword(password);
    if (normalizedPassword.length < 4) throw new Error('Пароль должен быть не короче 4 символов');
    const { salt, hash } = hashPassword(normalizedPassword);
    updates.push('password_hash = ?', 'password_salt = ?');
    values.push(hash, salt);
  }
  if (!updates.length) throw new Error('Нет изменений');

  values.push(userId);
  await pool.query(`UPDATE app_users SET ${updates.join(', ')} WHERE id = ?`, values);

  const [rows] = await pool.query('SELECT id, login, role, is_active FROM app_users WHERE id = ? LIMIT 1', [userId]);
  if (!rows.length) throw new Error('Пользователь не найден');
  return rowToSafeUser(rows[0]);
}

function canManageUsers(user) {
  return user?.role === 'admin';
}

function canMutateData(user) {
  return user?.role === 'admin' || user?.role === 'manager';
}

module.exports = {
  ensureAuthTable,
  seedAuthUsersFromConfig,
  findActiveUser,
  verifyCredentials,
  hashPassword,
  listUsers,
  createUser,
  updateUser,
  canManageUsers,
  canMutateData,
  ROLES
};
