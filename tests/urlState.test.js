const assert = require('assert');
const fs = require('fs');

const code = fs.readFileSync('public/url-state.js','utf8');
const context = { window: { location: { search: '?a=1' }, history: { replaceState: (_a,_b,url)=>{ context._url = url; } } }, URLSearchParams };
const { runInVm } = require('./vmTestHelper');
runInVm(code, context);

const read = context.window.UrlState.read(['a','b']);
assert.strictEqual(read.a, '1');
assert.strictEqual(read.b, undefined);

context.window.UrlState.write({ a: '', b: '2' });
assert.strictEqual(context._url, '?b=2');
console.log('urlState tests passed');
