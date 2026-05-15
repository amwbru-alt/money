const assert = require('assert');
const path = require('path');
const express = require('express');

const reportFormDbPath = path.resolve(__dirname, '../services/reportFormDb.js');
const submissions = [{
  createdAt: '2026-05-15T10:00:00.000Z',
  city: '',
  fio: 'Иван Иванов',
  machineNumber: 'A-001',
  category: 'NRP',
  online: 'Да',
  description: 'Проверка',
  photos: ['/uploads/report-form/a.png'],
  formListsSnapshot: { fioOptions: ['Иван Иванов'], categoryOptions: ['NRP'] },
}];
const config = { fioOptions: ['Иван Иванов'], categoryOptions: ['NRP', 'Другое'] };

require.cache[reportFormDbPath] = {
  id: reportFormDbPath,
  filename: reportFormDbPath,
  loaded: true,
  exports: {
    isReady: async () => true,
    getConfig: async () => config,
    saveConfig: async () => true,
    insertSubmission: async (payload) => { submissions.push(payload); return submissions.length; },
    listSubmissions: async () => submissions,
    deleteSubmission: async () => true,
  }
};

const reportFormRouter = require('../routes/reportForm');
const app = express();
app.use(express.json());
app.use('/api', reportFormRouter);

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, () => resolve(server));
  });
}

async function request(baseUrl, route, options = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    ...options,
    headers: options.body instanceof FormData ? (options.headers || {}) : { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: options.body && !(options.body instanceof FormData) && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body,
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, ok: response.ok, data, headers: response.headers };
}


async function requestText(baseUrl, route, options = {}) {
  const response = await fetch(`${baseUrl}${route}`, options);
  return { status: response.status, ok: response.ok, text: await response.text(), headers: response.headers };
}

(async () => {
  const server = await listen(app);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    let res = await request(baseUrl, '/api/public/report-form/config');
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.data, config);

    let csv = await requestText(baseUrl, '/api/report-form/export.csv');
    assert.strictEqual(csv.status, 200);
    assert.match(csv.text, /date;city;fio;machine_number;category/);
    assert.match(csv.text, /Иван Иванов/);

    const invalidFileForm = new FormData();
    invalidFileForm.append('fio', 'Иван Иванов');
    invalidFileForm.append('machineNumber', 'A-001');
    invalidFileForm.append('category', 'NRP');
    invalidFileForm.append('online', 'Да');
    invalidFileForm.append('photos', new Blob(['not image'], { type: 'text/plain' }), 'note.txt');
    res = await request(baseUrl, '/api/public/report-form/submit', { method: 'POST', body: invalidFileForm, headers: { 'x-forwarded-for': '198.51.100.1' } });
    assert.strictEqual(res.status, 400);
    assert.match(res.data.error, /только изображения/i);

    for (let i = 0; i < 10; i += 1) {
      res = await request(baseUrl, '/api/public/report-form/submit', { method: 'POST', body: {}, headers: { 'x-forwarded-for': '203.0.113.10' } });
      assert.strictEqual(res.status, 400);
    }
    res = await request(baseUrl, '/api/public/report-form/submit', { method: 'POST', body: {}, headers: { 'x-forwarded-for': '203.0.113.10' } });
    assert.strictEqual(res.status, 429);
    assert.match(res.data.error, /Слишком много попыток/);
    assert.ok(Number(res.headers.get('retry-after')) > 0);
  } finally {
    server.close();
  }
})().then(() => {
  console.log('reportFormApi.contract.test.js passed');
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
