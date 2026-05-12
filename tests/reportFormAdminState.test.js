const assert = require('assert');
const vm = require('vm');
const fs = require('fs');

const code = fs.readFileSync('public/admin-state.js','utf8');
let payload = null;
const context = { window: { UrlState: { read: ()=>({q:'abc',page:'2'}), write: (p)=>{ payload = p; } } } };
vm.createContext(context);
vm.runInContext(code, context);

const state = context.window.AdminState.read(['q','cat'],'page');
assert.strictEqual(state.q, 'abc');
assert.strictEqual(state.page, '2');
context.window.AdminState.write(['q','cat'], { q:'x', cat:'', page:'3' }, 'page');
assert.strictEqual(JSON.stringify(payload), JSON.stringify({ q:'x', cat:'', page:'3' }));
console.log('adminState tests passed');
