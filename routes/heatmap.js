const express = require('express');
const { buildOperationsHeatmap } = require('../services/heatmapService');

const router = express.Router();

router.get('/operations', (req, res) => {
  try {
    res.json(buildOperationsHeatmap());
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
