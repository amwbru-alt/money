const express = require('express');
const { buildOperationsHeatmap, listOperationsFiles, parseOperationsFileMeta, listPolygonFiles } = require('../services/heatmapService');
const router = express.Router();
router.get('/files', (req, res) => { const files = listOperationsFiles(); res.json({ files, meta: files.map(parseOperationsFileMeta) }); });
router.get('/polygons', (req, res) => {
  try { res.json({ polygons: listPolygonFiles() }); }
  catch (error) { res.status(500).json({ error: error.message }); }
});
router.get('/operations', (req, res) => {
  try { res.json(buildOperationsHeatmap(String(req.query.file || ''), { polygon: String(req.query.polygon || '') })); }
  catch (error) { res.status(500).json({ error: error.message }); }
});
module.exports = router;
