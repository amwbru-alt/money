const assert = require('assert');
const fs = require('fs');

const html = fs.readFileSync('public/schedule.html', 'utf8');
const js = fs.readFileSync('public/schedule.js', 'utf8');

assert.ok(html.includes('/apiClient.js'));
assert.ok(html.includes('/schedule-utils.js'));
assert.ok(html.includes('/schedule.js'));
assert.ok(js.includes('id="scheduleTable"'));
assert.ok(js.includes('id="zonesPanel"'));
assert.ok(js.includes('id="workerModalOverlay"'));
assert.ok(js.includes('id="statusModalOverlay"'));
assert.ok(js.includes('function renderShell()'));
assert.ok(js.includes('function readScheduleStateFromUrl()'));
assert.ok(js.includes('function writeScheduleStateToUrl(role, start)'));
assert.ok(js.includes('id="scheduleSourceStatus"'));
assert.ok(js.includes('id="scheduleSourceRefresh"'));
assert.ok(js.includes('function updateSourceStatus(source)'));
assert.ok(js.includes('function renderScheduleTable(data, performers, overlaps)'));
assert.ok(js.includes('function buildScheduleTableHtml(data, performers, overlaps)'));
assert.ok(js.includes("document.getElementById('scheduleRefresh').addEventListener('click', loadSchedule)"));
assert.ok(js.includes("document.getElementById('scheduleSourceRefresh').addEventListener('click', loadSchedule)"));
assert.ok(js.includes("document.getElementById('scheduleSearch').addEventListener('input', renderData)"));
assert.ok(js.includes("document.getElementById('workerModalOverlay').addEventListener('click'"));
assert.ok(js.includes("document.getElementById('statusModalOverlay').addEventListener('click'"));
assert.ok(js.includes("document.querySelectorAll('[data-status-worker]')"));
assert.ok(js.includes("apiJson('/api/bookings/schedule/workers'"));
assert.ok(js.includes("apiJson('/api/bookings/schedule/day-status'"));
assert.ok(js.includes('data.csvSource'));
assert.ok(js.includes('replaceState'));
assert.ok(js.includes('slot-overlap-badge'));
assert.ok(html.includes('.schedule-source'));
assert.ok(!html.includes('onclick='));
assert.ok(!js.includes('.onclick'));

console.log('scheduleFrontend.smoke.test.js passed');
