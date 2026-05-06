const express = require('express');
const multer = require('multer');
const { getPool } = require('../services/db');
const { logAudit } = require('../services/auditService');
const { 
    readNrpRecords, 
    saveNrpRecords, 
    parseFlexibleBuffer, 
    validateNrpCsvHeaders,
    findRecordsMissingRequiredFields,
    normalizeRecord, 
    toCsv, 
    readBaseRecords, 
    saveBaseRecords, 
    appendNewByDisplayNumber,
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

function activeNrpFilterCount(record) {
    return [isTrackerGroup(record), Boolean(record.isObserved), Boolean(record.isImportant)]
        .filter(Boolean).length;
}

function isUnprocessed(record) {
    return Boolean(record.isNew) || activeNrpFilterCount(record) !== 1;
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
    const normalizedTab = ['tracker', 'observed', 'important', 'unprocessed'].includes(requestTab) ? requestTab : 'tracker';
    const normalizedQuery = String(getFirstQueryValue(query) || '').trim();
    const source = normalizedQuery ? records : records.filter((record) => {
        if (normalizedTab === 'observed') return Boolean(record.isObserved);
        if (normalizedTab === 'important') return Boolean(record.isImportant);
        if (normalizedTab === 'unprocessed') return isUnprocessed(record);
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
        if (records.some((item) => (item.displayNumber || '').trim() === record.displayNumber)) {
            return res.status(409).json({ error: `Аппарат ${record.displayNumber} уже есть в базе` });
        }
        records.unshift(record);
        await saveNrpRecords(records);
        await logAudit({ entityType: 'nrp', entityId: record.displayNumber, action: 'create', createdBy: currentLogin(req), after: record });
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
        await logAudit({ entityType: 'nrp', entityId: updated.displayNumber, action: 'update', createdBy: currentLogin(req), before: current, after: updated });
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
        const deleted = records.find(r => (r.displayNumber || '').trim() === displayNumber);
        await saveNrpRecords(next);
        await logAudit({ entityType: 'nrp', entityId: displayNumber, action: 'delete', createdBy: currentLogin(req), before: deleted });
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
        
        const headerCheck = validateNrpCsvHeaders(req.file.buffer);
        if (!headerCheck.valid) {
            return res.status(400).json({
                error: `Файл должен содержать обязательные поля: display_number, place_name, address. Не хватает: ${headerCheck.missing.map((item) => item.title).join(', ')}`
            });
        }

        const login = currentLogin(req);
        const parsed = parseFlexibleBuffer(req.file.buffer);
        if (!parsed.length) {
            return res.status(400).json({ error: 'В файле нет записей для загрузки' });
        }
        const rowsWithMissingFields = findRecordsMissingRequiredFields(parsed);
        if (rowsWithMissingFields.length) {
            return res.status(400).json({
                error: `В файле есть строки без обязательных полей: ${rowsWithMissingFields.slice(0, 5).map((item) => `строка ${item.row}: ${item.missingFields.join(', ')}`).join('; ')}`
            });
        }
        console.log(`📁 Parsed ${parsed.length} records from file`);
        
        const existing = await readNrpRecords();
        const { records, addedCount, duplicateCount } = appendNewByDisplayNumber(existing, parsed, login);
        await saveNrpRecords(records);
        await logAudit({ entityType: 'nrp', entityId: 'bulk_upload', action: 'upload', createdBy: login, after: { uploaded: parsed.length, added: addedCount, skippedDuplicates: duplicateCount } });
        
        if (readBaseRecords().length === 0) {
            saveBaseRecords(existing);
        }
        
        res.json({ success: true, uploaded: parsed.length, added: addedCount, skippedDuplicates: duplicateCount, total: records.length });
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