const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { buildOperationsHeatmap, listOperationsFiles, parseOperationsFileMeta, listPolygonFiles, readPolygon } = require('../services/heatmapService');
const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 120 * 1024 * 1024 } });
const DATA_DIR = path.join(process.cwd(), 'data');
router.get('/files', (req, res) => { const files = listOperationsFiles(); res.json({ files, meta: files.map(parseOperationsFileMeta) }); });
router.get('/polygon', (req, res) => {
  try {
    const polygon = readPolygon(String(req.query.name || ''));
    if (!polygon) return res.status(404).json({ error: 'Полигон не найден' });
    res.json({ polygon: { name: polygon.name, type: 'Feature', geometry: polygon.geometry, properties: {} } });
  } catch (error) { res.status(500).json({ error: error.message }); }
});
router.get('/polygons', (req, res) => {
  try { res.json({ polygons: listPolygonFiles() }); }
  catch (error) { res.status(500).json({ error: error.message }); }
});
router.get('/operations', (req, res) => {
  try { res.json(buildOperationsHeatmap(String(req.query.file || ''), { polygon: String(req.query.polygon || '') })); }
  catch (error) { res.status(500).json({ error: error.message }); }
});
router.post('/upload', upload.fields([{ name: 'operations', maxCount: 1 }, { name: 'vendings', maxCount: 1 }]), (req, res) => {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const operationsFile = req.files?.operations?.[0];
    const vendingsFile = req.files?.vendings?.[0];
    if (!operationsFile && !vendingsFile) return res.status(400).json({ error: 'Нужно приложить operations и/или vendings файл' });
    const ts = new Date().toISOString().replace(/[-:]/g, '_').replace(/\..+/, '').replace('T', 'T');
    if (operationsFile) {
      const newName = `operations_export_${ts}.csv`;
      fs.readdirSync(DATA_DIR).filter((name) => /^operations_export_.*\.csv$/i.test(name)).forEach((name) => fs.unlinkSync(path.join(DATA_DIR, name)));
      fs.writeFileSync(path.join(DATA_DIR, newName), operationsFile.buffer);
    }
    if (vendingsFile) {
      const newName = `vendings_${ts}.csv`;
      fs.readdirSync(DATA_DIR).filter((name) => /^vendings(_.*)?\.csv$/i.test(name)).forEach((name) => fs.unlinkSync(path.join(DATA_DIR, name)));
      fs.writeFileSync(path.join(DATA_DIR, newName), vendingsFile.buffer);
    }
    return res.json({ success: true, files: listOperationsFiles() });
  } catch (error) { return res.status(500).json({ error: error.message }); }
});
module.exports = router;
