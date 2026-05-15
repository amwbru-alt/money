const assert = require('assert');
const fs = require('fs');
const html = fs.readFileSync('public/report-form-admin.html', 'utf8');
const js = fs.readFileSync('public/report-form-admin.js', 'utf8');
const urlState = fs.readFileSync('public/admin-url-state.js', 'utf8');

assert.ok(html.includes('id="cfgError"'));
assert.ok(html.includes('id="retryCfg"'));
assert.ok(html.includes('id="status"'));
assert.ok(html.includes('value="in_progress"'));
assert.ok(html.includes('/admin-url-state.js'));
assert.ok(urlState.includes("'status'"));
assert.ok(js.includes('SUBMISSION_STATUSES'));
assert.ok(js.includes('data-status-id'));
assert.ok(js.includes('updateSubmissionStatus'));
assert.ok(js.includes("/api/report-form/submissions/${id}/status"));
assert.ok(js.includes('status:statusFilter'));
assert.ok(js.includes('&status=${encodeURIComponent(statusFilter)}'));
console.log('reportFormAdmin.smoke.test.js passed');
