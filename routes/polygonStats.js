const express = require('express');
const {
  buildPolygonStats,
  buildPolygonStatsHistoryView,
  listPolygonFiles,
  recordPolygonStatsSnapshot
} = require('../services/polygonStatsService');

const router = express.Router();

function polygonStatsOptions(req) {
  return {
    dataDir: req.app.locals.polygonStatsDataDir,
    polygonsDir: req.app.locals.polygonStatsPolygonsDir,
    historyPath: req.app.locals.polygonStatsHistoryPath
  };
}

router.get('/polygons', (req, res) => {
  try {
    res.json({ polygons: listPolygonFiles(req.app.locals.polygonStatsPolygonsDir) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/summary', (req, res) => {
  try {
    res.json(buildPolygonStats({
      polygon: String(req.query.polygon || ''),
      dataDir: req.app.locals.polygonStatsDataDir,
      polygonsDir: req.app.locals.polygonStatsPolygonsDir,
      includeMachines: false
    }));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/history', (req, res) => {
  try {
    res.json(buildPolygonStatsHistoryView({
      polygon: String(req.query.polygon || ''),
      historyPath: req.app.locals.polygonStatsHistoryPath,
      limit: req.query.limit
    }));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/snapshot', (req, res) => {
  try {
    const result = recordPolygonStatsSnapshot(polygonStatsOptions(req));
    res.json({ success: true, snapshot: result.snapshot });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
