const assert = require('assert');
const fs = require('fs');
const code = fs.readFileSync('server.js','utf8');
assert.ok(code.includes("app.use('/uploads'"));
console.log('uploads static config test passed');
