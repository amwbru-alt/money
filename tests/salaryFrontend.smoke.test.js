const assert = require('assert');
const fs = require('fs');

const html = fs.readFileSync('public/salary.html', 'utf8');
const js = fs.readFileSync('public/salary.js', 'utf8');
const css = fs.readFileSync('public/salary.css', 'utf8');

assert.ok(html.includes('/salary.css'));
assert.ok(html.includes('/salary.js'));
assert.ok(html.includes('id="uploadAreaDesktop"'));
assert.ok(html.includes('id="uploadAreaMobile"'));
assert.ok(html.includes('id="statsContainerDesktop"'));
assert.ok(html.includes('id="resultsContainerDesktop"'));
assert.ok(js.includes('function handleFile(file'));
assert.ok(js.includes('async function calculateSalary'));
assert.ok(js.includes("fetch('/api/salary/upload'"));
assert.ok(js.includes('function downloadReport()'));
assert.ok(js.includes('data-salary-download'));
assert.ok(js.includes("document.addEventListener('click'"));
assert.ok(js.includes("event.target.closest('.employee-row[data-fio]')"));
assert.ok(js.includes("AppUI.notify('Пожалуйста, загрузите CSV файл','warning')"));
assert.ok(js.includes("document.addEventListener('keydown'"));
assert.ok(!html.includes('onclick='));
assert.ok(!html.includes('onchange='));
assert.ok(!js.includes('.onclick'));
assert.ok(css.includes('.upload-area'));
assert.ok(css.includes('.employee-row'));

console.log('salaryFrontend.smoke.test.js passed');
