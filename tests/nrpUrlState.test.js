const assert = require('assert');
const vm = require('vm');
const fs = require('fs');

const code = fs.readFileSync('public/url-state.js','utf8');
const context = { window: { location: { search: '?nq=abc&nt=tracker&np=3' }, history: { replaceState: (_a,_b,url)=>{ context._url = url; } } }, URLSearchParams };
vm.createContext(context);
vm.runInContext(code, context);
const state = context.window.UrlState.read(['nq','nt','np']);
assert.strictEqual(state.nq, 'abc');
assert.strictEqual(state.nt, 'tracker');
assert.strictEqual(state.np, '3');
context.window.UrlState.write({ nq:'', nt:'important', np:'2' });
assert.strictEqual(context._url, '?nt=important&np=2');
console.log('nrp UrlState tests passed');
