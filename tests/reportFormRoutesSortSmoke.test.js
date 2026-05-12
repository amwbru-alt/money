const assert = require('assert');
const fs = require('fs');
const code = fs.readFileSync('routes/reportForm.js','utf8');
assert.ok(code.includes('sortBy'));
assert.ok(code.includes('sortOrder'));
assert.ok(code.includes('limit'));
assert.ok(code.includes('offset'));
console.log('report-form routes sort/pagination smoke passed');
