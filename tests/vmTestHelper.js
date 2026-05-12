const vm = require('vm');

function runInVm(code, context = {}) {
  const sandbox = { ...context };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return sandbox;
}

module.exports = { runInVm };
