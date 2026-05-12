const assert = require('assert');
const fs = require('fs');
const { runInVm } = require('./vmTestHelper');

const code = fs.readFileSync('public/admin-state.js','utf8');
let payload = null;
const context = { window: { UrlState: { read: ()=>({}), write: (p)=>{ payload = p; } } } };
runInVm(code, context);
context.window.AdminState.write(['q','cat'], { q:'', page:'' }, 'page');
assert.strictEqual(JSON.stringify(payload), JSON.stringify({ q:'', cat:'', page:'' }));
console.log('adminState edge tests passed');
