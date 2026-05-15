const assert = require('assert');
const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const bookingsRouter = require('../routes/bookings');

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function request(baseUrl, route) {
  const response = await fetch(`${baseUrl}${route}`);
  return { status: response.status, data: await response.json() };
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bookings-source-'));
  const csv = path.join(dir, 'workshifts_2026_05_15.csv');
  fs.writeFileSync(csv, 'date;name\n');
  const app = express();
  app.locals.workshiftsDir = dir;
  app.use('/api/bookings', bookingsRouter);
  const server = await listen(app);
  try {
    const res = await request(`http://127.0.0.1:${server.address().port}`, '/api/bookings/source');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.source, 'local');
    assert.strictEqual(res.data.file.name, 'workshifts_2026_05_15.csv');
    assert.strictEqual(res.data.file.exists, true);
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log('bookingsSource.contract.test.js passed');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
