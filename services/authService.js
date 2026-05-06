const crypto = require('crypto');
const CONFIG_AUTH_USERS = require('../config/authUsers');

function normalizeLogin(login) {
  return String(login || '').trim();
}

function getConfiguredUsers() {
  return CONFIG_AUTH_USERS
    .map((user) => ({
      login: normalizeLogin(user.login),
      password: String(user.password || '')
    }))
    .filter((user) => user.login && user.password);
}

function safeEqualText(a, b) {
  const left = Buffer.from(String(a || ''), 'utf8');
  const right = Buffer.from(String(b || ''), 'utf8');
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function findActiveUser(login) {
  const normalizedLogin = normalizeLogin(login);
  if (!normalizedLogin) return null;

  const user = getConfiguredUsers().find((item) => item.login === normalizedLogin);
  return user ? { login: user.login } : null;
}

function verifyCredentials(login, password) {
  const normalizedLogin = normalizeLogin(login);
  if (!normalizedLogin || !password) return null;

  const user = getConfiguredUsers().find((item) => item.login === normalizedLogin);
  if (!user || !safeEqualText(password, user.password)) return null;
  return { login: user.login };
}

module.exports = {
  findActiveUser,
  verifyCredentials
};
