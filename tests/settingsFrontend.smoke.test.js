const assert = require('assert');
const fs = require('fs');

const html = fs.readFileSync('public/settings.html', 'utf8');
const js = fs.readFileSync('public/settings.js', 'utf8');

assert.ok(html.includes('/ui-utils.js'));
assert.ok(html.includes('id="usersBody"'));
assert.ok(html.includes('id="zonesBody"'));
assert.ok(js.includes("AppUI.setLoading(event.submitter, 'Добавляем...')"));
assert.ok(js.includes("AppUI.setLoading(event.submitter, 'Меняем...')"));
assert.ok(js.includes("AppUI.setLoading(event.submitter, 'Сохраняем...')"));
assert.ok(js.includes("document.getElementById('usersBody').addEventListener('click'"));
assert.ok(js.includes("document.getElementById('zonesBody').addEventListener('click'"));
assert.ok(js.includes("document.getElementById('zoneForm').addEventListener('submit'"));
assert.ok(js.includes("AppUI.setLoading(event.submitter, 'Добавляем...')"));
assert.ok(js.includes("AppUI.setLoading(event.currentTarget, 'Удаляем...')"));
assert.ok(js.includes("event.target.closest('[data-delete-zone]')"));
assert.ok(js.includes('saveUser({ currentTarget: button })'));
assert.ok(js.includes('deleteZone({ currentTarget: button })'));
assert.ok(!js.includes("document.querySelectorAll('[data-save]')"));
assert.ok(!js.includes("document.querySelectorAll('[data-delete-zone]')"));
assert.ok(!js.includes('.onclick'));
assert.ok(!html.includes('onclick='));

console.log('settingsFrontend.smoke.test.js passed');
