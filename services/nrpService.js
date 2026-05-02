const fs = require('fs');
const path = require('path');

const NRP_FILE = path.join(__dirname, '../data/nrp.json');

function ensureNrpFile() {
    if (!fs.existsSync(NRP_FILE)) {
        fs.writeFileSync(NRP_FILE, JSON.stringify([], null, 2), 'utf8');
    }
}

function readNrpRecords() {
    ensureNrpFile();
    const raw = fs.readFileSync(NRP_FILE, 'utf8');
    return JSON.parse(raw);
}

function saveNrpRecords(records) {
    fs.writeFileSync(NRP_FILE, JSON.stringify(records, null, 2), 'utf8');
}

function normalizeRecord(record) {
    return {
        placeName: (record.placeName || '').trim(),
        displayNumber: (record.displayNumber || '').trim(),
        vendingType: (record.vendingType || '').trim(),
        cellsTotal: (record.cellsTotal || '').toString().trim(),
        lastDisconnection: (record.lastDisconnection || '').trim(),
        daysOffline: (record.daysOffline || '').toString().trim(),
        franchiseeName: (record.franchiseeName || '').trim(),
        b2b: (record.b2b || '').trim(),
        reason: (record.reason || '').trim(),
        tracker: (record.tracker || '').trim(),
        status: (record.status || '').trim().toLowerCase(),
        reportDate: (record.reportDate || '').trim()
    };
}

function parseNrpBuffer(buffer) {
    const raw = buffer.toString('utf8').replace(/^\uFEFF/, '');
    const lines = raw.split(/\r?\n/).filter(line => line.trim());
    if (lines.length < 2) return [];

    const rows = lines.map(line => line.split('\t'));
    return rows.slice(1).map((cols) => normalizeRecord({
        placeName: cols[0],
        displayNumber: cols[1],
        vendingType: cols[2],
        cellsTotal: cols[3],
        lastDisconnection: cols[4],
        daysOffline: cols[5],
        franchiseeName: cols[6],
        b2b: cols[7],
        reason: cols[8],
        tracker: cols[9],
        status: cols[10],
        reportDate: cols[11]
    })).filter(item => item.placeName || item.displayNumber);
}

module.exports = {
    readNrpRecords,
    saveNrpRecords,
    parseNrpBuffer,
    normalizeRecord
};
