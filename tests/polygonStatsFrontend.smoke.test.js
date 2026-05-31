const assert = require('assert');
const fs = require('fs');

const html = fs.readFileSync('public/polygon-stats.html', 'utf8');
const js = fs.readFileSync('public/polygon-stats.js', 'utf8');
const css = fs.readFileSync('public/style.css', 'utf8');
const menu = fs.readFileSync('public/shared-menu.js', 'utf8');
const server = fs.readFileSync('server.js', 'utf8');
const routes = fs.readFileSync('routes/index.js', 'utf8');

assert.ok(html.includes('data-page="polygon-stats"'));
assert.ok(html.includes('id="polygonStatsSelect"'));
assert.ok(html.includes('id="polygonStatsCards"'));
assert.ok(html.includes('id="polygonStatsTable"'));
assert.ok(html.includes('/polygon-stats.js'));
assert.ok(js.includes('/api/polygon-stats/polygons'));
assert.ok(js.includes('/api/polygon-stats/summary'));
assert.ok(js.includes('ldx'));
assert.ok(js.includes('nas_rus'));
assert.ok(js.includes('Доступность'));
assert.ok(html.includes('запыленность 0%'));
assert.ok(html.includes('запыленность 100%'));
assert.ok(js.includes('Запыленность'));
assert.ok(js.includes('dustPercent'));
assert.ok(!js.includes('.onclick'));
assert.ok(css.includes('.polygon-stats-wrap'));
assert.ok(/\.polygon-stats-wrap\{[^}]*width:100%/.test(css));
assert.ok(!/\.polygon-stats-wrap\{[^}]*max-width:1280px/.test(css));
assert.ok(css.includes('.desktop-main > .polygon-stats-wrap'));
assert.ok(/\.desktop-main > \.polygon-stats-wrap \{\s*max-width: none;/.test(css));
assert.ok(css.includes('.polygon-stat-card'));
assert.ok(menu.includes('navPolygonStatsDesktop'));
assert.ok(menu.includes("go('/polygon-stats')"));
assert.ok(server.includes("pathname.startsWith('/api/polygon-stats')"));
assert.ok(routes.includes("router.use('/api/polygon-stats'"));

console.log('polygonStatsFrontend.smoke.test.js passed');
