const assert = require('assert');
const fs = require('fs');
const code = fs.readFileSync('public/report-form-admin.js','utf8');
assert.ok(code.includes('AdminState?.read'));
assert.ok(code.includes('AdminState?.write'));
assert.ok(code.includes('retryCfg'));
console.log('report-form-admin url-state smoke passed');
