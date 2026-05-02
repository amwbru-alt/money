const express = require('express');
const multer = require('multer');
const { readNrpRecords, saveNrpRecords, parseNrpBuffer, normalizeRecord } = require('../services/nrpService');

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
    const parsed = parseNrpBuffer(req.file.buffer);
    saveNrpRecords(parsed);
    res.json({ success: true, count: parsed.length });
});

module.exports = router;
