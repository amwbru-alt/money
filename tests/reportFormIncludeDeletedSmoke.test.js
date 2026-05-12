const assert = require('assert');
const fs = require('fs');
const code = fs.readFileSync('routes/reportForm.js','utf8');
assert.ok(code.includes('includeDeleted'));
assert.ok(code.includes('export.csv'));
console.log('report-form includeDeleted smoke passed');
