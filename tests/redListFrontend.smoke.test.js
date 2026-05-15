const assert = require('assert');
const fs = require('fs');

const html = fs.readFileSync('public/red-list.html', 'utf8');
const css = fs.readFileSync('public/style.css', 'utf8');

assert.ok(html.includes('/apiClient.js'));
assert.ok(html.includes('/ui-utils.js'));
assert.ok(html.includes('/url-state.js'));
assert.ok(html.includes('/frontend-api.js'));
assert.ok(html.includes('data-retry'));
assert.ok(html.includes('role="status" aria-live="polite"'));
assert.ok(html.includes('role="dialog" aria-modal="true"'));
assert.ok(html.includes('class="red-modal-footer"'));
assert.ok(html.includes('data-go="/compensations"'));
assert.ok(html.includes('const apiJson = (url, options = {}) => AppRuntime.apiJson(url, options);'));
assert.ok(html.includes('const withApiAction = (action, options = {}) => AppRuntime.withApiAction(action, options);'));
assert.ok(html.includes("ctx.els.table.addEventListener('change'"));
assert.ok(html.includes("ctx.els.table.addEventListener('click'"));
assert.ok(html.includes("event.target.closest('[data-live-indicator]')"));
assert.ok(html.includes("event.target.closest('[data-delete]')"));
assert.ok(html.includes("loadingText: 'Удаляем...'"));
assert.ok(html.includes("window.UrlState?.read(['rq','rs','ri'])"));
assert.ok(html.includes('writeRedListState(ctx)'));
assert.ok(html.includes('button: select'));
assert.ok(html.includes("event.key === 'Escape'"));
assert.ok(!html.includes('<style'));
assert.ok(!html.includes('style='));
assert.ok(!html.includes('.onclick'));
assert.ok(!html.includes('.onchange'));
assert.ok(!html.includes('fetch('));
assert.ok(!html.includes('AppApi.getJson'));
assert.ok(!html.includes('AppApi.request'));
assert.ok(!html.includes("querySelectorAll('[data-live-indicator]')"));
assert.ok(css.includes('.red-modal-footer'));
assert.ok(css.includes('.red-status.is-error'));

console.log('redListFrontend.smoke.test.js passed');
