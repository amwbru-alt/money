const assert = require('assert');
const fs = require('fs');

const roadmapPath = 'docs/mobile-design-roadmap-2026-05.md';
const roadmap = fs.readFileSync(roadmapPath, 'utf8');
const closedRoadmap = fs.readFileSync('docs/project-roadmap-2026-05-no-heatmap.md', 'utf8');

assert.ok(roadmap.includes('# Дорожная карта мобильного дизайна проекта'));
assert.ok(roadmap.includes('Этап 1 — Расписание mobile redesign'));
assert.ok(roadmap.includes('Ближайшие 10 задач'));
assert.ok(roadmap.includes('Не входит'));
assert.ok(roadmap.includes('Тепловая карта'));
assert.ok(roadmap.includes('public/heatmap.html'));
assert.ok(roadmap.includes('sticky week rail'));
assert.ok(roadmap.includes('360×800'));
assert.ok(roadmap.includes('npm test'));
assert.ok(roadmap.includes('Heatmap-файлы не изменены'));
assert.ok(closedRoadmap.includes('docs/mobile-design-roadmap-2026-05.md'));

const nearestTasks = roadmap.slice(roadmap.indexOf('## Ближайшие 10 задач'));
const openTasks = nearestTasks.split('\n').filter((line) => /^\d+\. \[ \]/.test(line.trim()));
assert.strictEqual(openTasks.length, 10);

console.log('mobileDesignRoadmap.test.js passed');
