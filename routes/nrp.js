const express = require('express');
const multer = require('multer');
const { readNrpRecords, saveNrpRecords, parseFlexibleBuffer, normalizeRecord, toCsv } = require('../services/nrpService');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.get('/', (req, res) => {
    const records = readNrpRecords();
    res.json(records);
});

router.post('/', (req, res) => {
    const records = readNrpRecords();
    const record = normalizeRecord(req.body || {});
    if (!record.placeName || !record.displayNumber) {
        return res.status(400).json({ error: 'PlaceName и DisplayNumber обязательны' });
    }
    records.unshift(record);
    saveNrpRecords(records);
    res.json({ success: true });
});

router.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'Файл не загружен' });
    }
    const parsed = parseFlexibleBuffer(req.file.buffer);
    saveNrpRecords(parsed);
    res.json({ success: true, count: parsed.length });
});

router.get('/download', (req, res) => {
    const records = readNrpRecords();
    const csv = toCsv(records);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="nrp_export.csv"');
    res.send(csv);
});

module.exports = router;
