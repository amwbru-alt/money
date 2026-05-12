const assert = require('assert');
const fs = require('fs');
const { runInVm } = require('./vmTestHelper');

const listeners = {};
const documentStub = {
  addEventListener: (name, fn) => { listeners[name] = fn; },
  getElementById: () => null,
  head: { appendChild: ()=>{} },
  body: { appendChild: ()=>{} },
  createElement: () => ({ style:{}, setAttribute:()=>{}, appendChild:()=>{}, addEventListener:()=>{}, querySelector:()=>null, remove:()=>{} })
};

const code = fs.readFileSync('public/ui-utils.js', 'utf8');
const context = { window: {}, document: documentStub, setTimeout: ()=>0, clearTimeout: ()=>{} };
runInVm(code, context);

let closed = 0;
context.window.AppUI.bindEscClose(() => true, () => { closed += 1; });
listeners.keydown({ key: 'Enter' });
listeners.keydown({ key: 'Escape' });
assert.strictEqual(closed, 1);
console.log('ui-utils bindEscClose test passed');
