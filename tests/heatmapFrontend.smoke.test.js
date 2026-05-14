const assert = require('assert');
const fs = require('fs');

const html = fs.readFileSync('public/heatmap.html', 'utf8');
const js = fs.readFileSync('public/heatmap.js', 'utf8');
const css = fs.readFileSync('public/style.css', 'utf8');

assert.ok(html.includes('class="heatmap-title"'));
assert.ok(html.includes('class="heatmap-toolbar"'));
assert.ok(html.includes('id="retryHeatmapBtn"'));
assert.ok(html.includes('id="downloadGeoJsonBtn"'));
assert.ok(html.includes('role="status" aria-live="polite"'));
assert.ok(html.includes('class="heatmap-legend"'));
assert.ok(!html.includes('style='));
assert.ok(js.includes("fileSel.addEventListener('change', render)"));
assert.ok(js.includes("saveBtn.addEventListener('click', saveMapSnapshot)"));
assert.ok(js.includes("geoJsonBtn.addEventListener('click', downloadGeoJson)"));
assert.ok(js.includes('FeatureCollection'));
assert.ok(js.includes('metadata'));
assert.ok(js.includes('iconCaption'));
assert.ok(js.includes("'marker-color'"));
assert.ok(js.includes('Yandex Map Constructor'));
assert.ok(js.includes('iconContent:String(p.displayNumber)'));
assert.ok(js.includes('Перезарядок'));
assert.ok(js.includes('buildGeoJsonDescription'));
assert.ok(js.includes('buildBalloonContent'));
assert.ok(js.includes('balloonContent'));
assert.ok(js.includes('hintContent'));
assert.ok(js.includes("retryBtn.addEventListener('click', loadFiles)"));
assert.ok(js.includes('setStatus(meta'));
assert.ok(js.includes('setControlsDisabled'));
assert.ok(!js.includes('.onclick'));
assert.ok(!js.includes('.onchange'));
assert.ok(css.includes('.heatmap-toolbar'));
assert.ok(css.includes('.heatmap-status.is-error'));

console.log('heatmapFrontend.smoke.test.js passed');
