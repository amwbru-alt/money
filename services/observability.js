const crypto = require('crypto');

const counters = {
  failedLogins: 0,
  loginRateLimited: 0,
  auditWriteFailures: 0,
};

function nowIso() {
  return new Date().toISOString();
}

function createRequestId() {
  return crypto.randomBytes(12).toString('hex');
}

function logStructured(level, message, fields = {}) {
  const payload = {
    ts: nowIso(),
    level,
    message,
    ...fields,
  };
  const line = JSON.stringify(payload);
  if (level === 'error') return console.error(line);
  if (level === 'warn') return console.warn(line);
  return console.log(line);
}

function requestIdMiddleware(req, res, next) {
  const incoming = String(req.headers['x-request-id'] || '').trim();
  req.requestId = incoming || createRequestId();
  res.setHeader('X-Request-Id', req.requestId);
  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    logStructured(res.statusCode >= 500 ? 'error' : 'info', 'http_request', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl || req.url,
      status: res.statusCode,
      durationMs: Math.round(durationMs),
      user: req.authUser?.login || '',
    });
  });
  next();
}

function incrementCounter(name) {
  if (!Object.prototype.hasOwnProperty.call(counters, name)) counters[name] = 0;
  counters[name] += 1;
  return counters[name];
}

function recordLoginFailure() {
  return incrementCounter('failedLogins');
}

function recordLoginRateLimited() {
  return incrementCounter('loginRateLimited');
}

function recordAuditWriteFailure() {
  return incrementCounter('auditWriteFailures');
}

function getObservabilitySnapshot() {
  return { ...counters };
}

function recordOperationDuration(name, startedAt, fields = {}) {
  const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
  logStructured('info', 'operation_duration', {
    operation: name,
    durationMs: Math.round(durationMs),
    ...fields,
  });
  return durationMs;
}

async function timeAsyncOperation(name, fn, fields = {}) {
  const startedAt = process.hrtime.bigint();
  try {
    return await fn();
  } finally {
    recordOperationDuration(name, startedAt, fields);
  }
}

module.exports = {
  createRequestId,
  logStructured,
  requestIdMiddleware,
  recordLoginFailure,
  recordLoginRateLimited,
  recordAuditWriteFailure,
  getObservabilitySnapshot,
  recordOperationDuration,
  timeAsyncOperation,
};
