const assert = require('assert');
const fs = require('fs');

const html = fs.readFileSync('public/tasks.html', 'utf8');

assert.ok(html.includes('/apiClient.js'));
assert.ok(html.includes('/ui-utils.js'));
assert.ok(html.includes('/frontend-api.js'));
assert.ok(html.includes('/url-state.js'));
assert.ok(html.includes('function escapeHtml(value)'));
assert.ok(html.includes('async function requestJson(url, options = {})'));
assert.ok(html.includes('window.AppRuntime?.apiJson'));
assert.ok(html.includes('window.AppRuntime?.withApiAction'));
assert.ok(html.includes('el.table.addEventListener(\'click\''));
assert.ok(html.includes("event.target.closest('[data-edit-id]')"));
assert.ok(html.includes("event.target.closest('[data-delete-id]')"));
assert.ok(html.includes("AppUI.setLoading(el.importTasksBtn, 'Загрузка...')"));
assert.ok(html.includes("withTaskAction(async()=>{if(!el.newCategory.value.trim())return;"));
assert.ok(html.includes("withTaskAction(async()=>{const payload="));
assert.ok(html.includes('role="dialog"') || html.includes('task-modal-overlay'));
assert.ok(html.includes("event.key==='Escape'"));
assert.ok(!html.includes('onclick='));
assert.ok(!html.includes('fetch('));
assert.ok(!html.includes('document.querySelectorAll(\'[data-edit-id]\')'));
assert.ok(!html.includes('document.querySelectorAll(\'[data-delete-id]\')'));

console.log('tasksFrontend.smoke.test.js passed');
