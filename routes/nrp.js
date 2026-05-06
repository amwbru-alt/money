const express = require('express');
const multer = require('multer');
const { getPool } = require('../services/db');
const { 
    readNrpRecords, 
    saveNrpRecords, 
    parseFlexibleBuffer, 
    normalizeRecord, 
    toCsv, 
    readBaseRecords, 
    saveBaseRecords, 
    replaceWithIncomingByDisplayNumber, 
    sortNrpRecords, 
    syncNrpFromMasterJson 
} = require('../services/nrpService');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

function currentLogin(req) {
    return req.authUser?.login || 'unknown';
}

function hasTracker(record) {
    return Boolean((record.tracker || '').trim());
}

function isTrackerGroup(record) {
    return hasTracker(record) || Boolean(record.isTrackerTask);
}

function isAnyNrpGroup(record) {
    return isTrackerGroup(record) || Boolean(record.isObserved) || Boolean(record.isImportant);
}

function matchesNrpSearch(record, query) {
    if (!query) return true;
    const normalizedQuery = query.toLowerCase();
    const haystack = [
        record.displayNumber,
        record.placeName,
        record.address,
        record.reason,
        record.tracker,
        record.status,
        record.franchiseeName,
        record.b2b,
        record.createdBy
    ].map((value) => String(value || '').toLowerCase()).join(' ');
    return haystack.includes(normalizedQuery);
}

function getFirstQueryValue(value) {
    return Array.isArray(value) ? value[0] : value;
}

function filterNrpRecords(records, { tab = 'tracker', query = '' } = {}) {
    const requestTab = String(getFirstQueryValue(tab) || 'tracker');
    const normalizedTab = ['tracker', 'observed', 'important'].includes(requestTab) ? requestTab : 'tracker';
    const normalizedQuery = String(getFirstQueryValue(query) || '').trim();
    const source = normalizedQuery ? records.filter(isAnyNrpGroup) : records.filter((record) => {
        if (normalizedTab === 'observed') return Boolean(record.isObserved);
        if (normalizedTab === 'important') return Boolean(record.isImportant);
        return isTrackerGroup(record);
    });
    return source.filter((record) => matchesNrpSearch(record, normalizedQuery));
}

router.get('/', async (req, res) => {
    try {
        const records = sortNrpRecords(await readNrpRecords());
        console.log(`📤 GET /api/nrp: returning ${records.length} records`);
        res.json(records);
    } catch (error) {
        console.error('❌ Error in GET /:', error.message);
        res.status(500).json({ error: error.message });
    }
});

router.post('/', async (req, res) => {
    try {
        const records = await readNrpRecords();
        const record = normalizeRecord({ ...(req.body || {}), createdBy: currentLogin(req) });
        if (!record.placeName || !record.displayNumber) {
            return res.status(400).json({ error: 'PlaceName и DisplayNumber обязательны' });
        }
        records.unshift(record);
        await saveNrpRecords(records);
        res.json({ success: true });
    } catch (error) {
        console.error('❌ Error in POST /:', error.message);
        res.status(500).json({ error: error.message });
    }
});

router.put('/:displayNumber', async (req, res) => {
    try {
        const displayNumber = (req.params.displayNumber || '').trim();
        const records = await readNrpRecords();
        const idx = records.findIndex(r => (r.displayNumber || '').trim() === displayNumber);
        if (idx === -1) {
            return res.status(404).json({ error: 'Запись не найдена' });
        }

        const current = records[idx];
        const updated = normalizeRecord({
            ...current,
            ...req.body,
            displayNumber: current.displayNumber
        });
        records[idx] = updated;
        await saveNrpRecords(records);
        res.json({ success: true });
    } catch (error) {
        console.error('❌ Error in PUT /:', error.message);
        res.status(500).json({ error: error.message });
    }
});

router.delete('/:displayNumber', async (req, res) => {
    try {
        const displayNumber = (req.params.displayNumber || '').trim();
        const records = await readNrpRecords();
        const next = records.filter(r => (r.displayNumber || '').trim() !== displayNumber);
        if (next.length === records.length) {
            return res.status(404).json({ error: 'Запись не найдена' });
        }
        await saveNrpRecords(next);
        res.json({ success: true });
    } catch (error) {
        console.error('❌ Error in DELETE /:', error.message);
        res.status(500).json({ error: error.message });
    }
});

router.post('/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Файл не загружен' });
        }
        
        const parsed = parseFlexibleBuffer(req.file.buffer).map((item) => ({ ...item, createdBy: currentLogin(req) }));
        console.log(`📁 Parsed ${parsed.length} records from file`);
        
        const existing = await readNrpRecords();

        if (existing.length === 0) {
            const baseRecords = parsed.map(item => ({ ...item, isNew: false, createdBy: currentLogin(req) }));
            saveBaseRecords(baseRecords);
            await saveNrpRecords(baseRecords);
            return res.json({ success: true, uploaded: parsed.length, added: 0, total: baseRecords.length, baselineCreated: true });
        }

        const { records, addedCount } = replaceWithIncomingByDisplayNumber(existing, parsed);
        await saveNrpRecords(records);
        
        if (readBaseRecords().length === 0) {
            saveBaseRecords(existing);
        }
        
        res.json({ success: true, uploaded: parsed.length, added: addedCount, total: records.length, removed: Math.max(existing.length - (records.length - addedCount), 0) });
    } catch (error) {
        console.error('❌ Error in POST /upload:', error.message);
        res.status(500).json({ error: error.message });
    }
});

router.get('/download', async (req, res) => {
    try {
        const records = sortNrpRecords(await readNrpRecords());
        const filtered = filterNrpRecords(records, {
            tab: req.query.tab,
            query: req.query.q || req.query.search
        });
        const csv = toCsv(filtered);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="nrp_export.csv"');
        res.send(csv);
    } catch (error) {
        console.error('❌ Error in GET /download:', error.message);
        res.status(500).json({ error: error.message });
    }
});

router.post('/sync-master', async (req, res) => {
    try {
        const result = await syncNrpFromMasterJson();
        res.json({ success: true, ...result });
    } catch (error) {
        console.error('❌ Error in POST /sync-master:', error.message);
        res.status(500).json({ error: error.message });
    }
});

router.get('/check-db', async (req, res) => {
    try {
        const pool = await getPool();
        if (!pool) {
            return res.json({ connected: false, error: 'DB not connected' });
        }
        const [rows] = await pool.query('SELECT COUNT(*) as count FROM nrp_records');
        const [sample] = await pool.query('SELECT * FROM nrp_records LIMIT 5');
        res.json({ 
            connected: true, 
            count: rows[0].count,
            sample: sample 
        });
    } catch (error) {
        console.error('❌ Error in GET /check-db:', error.message);
        res.json({ connected: false, error: error.message });
    }
});

module.exports = router;