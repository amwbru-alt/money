const express = require('express');
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const router = express.Router();
const { readBookings } = require('../services/csvParser');
const { getAllowedZonesByRole, getShortZoneName, normalizeZone } = require('../config/zones');

const WORKSHIFTS_PREFIX = 'workshifts_';
const WORKSHIFTS_EXTENSIONS = ['.csv', '.cvs'];
const REMOTE_CACHE_DIR = path.join(__dirname, '../uploads/remote_workshifts');

function isWorkshiftsFile(name = '') {
    const lower = String(name || '').toLowerCase();
    return lower.startsWith(WORKSHIFTS_PREFIX) && WORKSHIFTS_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function getLocalCandidateDirs(app) {
    return [
        app.locals.workshiftsDir,
        process.env.WORKSHIFTS_DIR,
        process.env.USERPROFILE ? path.join(process.env.USERPROFILE, 'Downloads') : null,
        'C:\\Users\\Администратор\\Downloads',
        'C:\\Users\\Administrator\\Downloads'
    ].filter(Boolean);
}

function findNewestLocalWorkshiftsFile(app) {
    const candidateDirs = getLocalCandidateDirs(app);

    for (const dir of candidateDirs) {
        if (!fs.existsSync(dir)) continue;
        const candidates = fs.readdirSync(dir)
            .filter(isWorkshiftsFile)
            .map((name) => {
                const fullPath = path.join(dir, name);
                const stat = fs.statSync(fullPath);
                return { fullPath, mtimeMs: stat.mtimeMs };
            })
            .sort((a, b) => b.mtimeMs - a.mtimeMs);

        if (candidates.length > 0) return candidates[0].fullPath;
    }

    return '';
}

function getRemoteWorkshiftsUrl() {
    return process.env.WORKSHIFTS_REMOTE_URL || process.env.REMOTE_WORKSHIFTS_URL || process.env.WORKSHIFTS_REMOTE_BASE_URL || '';
}

function fetchRemote(url, { method = 'GET', timeoutMs = 8000 } = {}) {
    return new Promise((resolve, reject) => {
        const client = url.startsWith('https:') ? https : http;
        const req = client.request(url, { method, timeout: timeoutMs }, (res) => {
            const chunks = [];
            res.on('data', (chunk) => chunks.push(chunk));
            res.on('end', () => resolve({
                statusCode: res.statusCode || 0,
                headers: res.headers || {},
                body: Buffer.concat(chunks)
            }));
        });
        req.on('timeout', () => req.destroy(new Error(`Timeout loading ${url}`)));
        req.on('error', reject);
        req.end();
    });
}

function parseHrefCandidates(html) {
    return Array.from(String(html || '').matchAll(/href=["']?([^"'\s>]+)["']?/gi))
        .map((match) => decodeURIComponent(match[1].split('?')[0].split('#')[0]).split('/').pop())
        .filter(isWorkshiftsFile);
}

function inferRemoteTime(name, headers = {}) {
    const headerTime = Date.parse(headers['last-modified'] || '');
    if (Number.isFinite(headerTime)) return headerTime;

    const digits = String(name || '').match(/(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})(?:[-_.]?(\d{2})[-_.]?(\d{2})[-_.]?(\d{2}))?/);
    if (!digits) return 0;
    const [, year, month, day, hour = '00', minute = '00', second = '00'] = digits;
    const time = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
    return Number.isFinite(time) ? time : 0;
}

async function findNewestRemoteWorkshiftsFile(remoteUrl) {
    if (!remoteUrl || !/^https?:\/\//i.test(remoteUrl)) return '';

    const base = remoteUrl.endsWith('/') ? remoteUrl : `${remoteUrl}/`;
    const directName = decodeURIComponent(new URL(remoteUrl).pathname.split('/').pop() || '');
    if (isWorkshiftsFile(directName)) return remoteUrl;

    const listing = await fetchRemote(base);
    if (listing.statusCode < 200 || listing.statusCode >= 300) {
        throw new Error(`Remote workshifts listing unavailable: HTTP ${listing.statusCode}`);
    }

    const names = Array.from(new Set(parseHrefCandidates(listing.body.toString('utf8'))));
    if (!names.length) return '';

    const candidates = [];
    for (const name of names) {
        const fileUrl = new URL(name, base).toString();
        let headers = {};
        try {
            const head = await fetchRemote(fileUrl, { method: 'HEAD', timeoutMs: 5000 });
            headers = head.headers || {};
        } catch (error) {
            headers = {};
        }
        candidates.push({ name, url: fileUrl, mtimeMs: inferRemoteTime(name, headers) });
    }

    candidates.sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));
    return candidates[0]?.url || '';
}

async function downloadRemoteWorkshiftsFile(fileUrl, app) {
    const response = await fetchRemote(fileUrl);
    if (response.statusCode < 200 || response.statusCode >= 300) {
        throw new Error(`Remote workshifts file unavailable: HTTP ${response.statusCode}`);
    }

    fs.mkdirSync(REMOTE_CACHE_DIR, { recursive: true });
    const fileName = decodeURIComponent(new URL(fileUrl).pathname.split('/').pop() || `workshifts_remote_${Date.now()}.csv`);
    const safeName = isWorkshiftsFile(fileName) ? fileName : `workshifts_remote_${Date.now()}.csv`;
    const outputPath = path.join(REMOTE_CACHE_DIR, safeName);
    fs.writeFileSync(outputPath, response.body);
    app.locals.lastRemoteWorkshiftsPath = outputPath;
    app.locals.lastRemoteWorkshiftsUrl = fileUrl;
    return outputPath;
}


function toDate(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const [, year, month, day] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    return Number.isNaN(date.getTime()) ? null : date;
}

function formatIsoDate(date) {
    return date.toISOString().slice(0, 10);
}

function addDays(date, days) {
    const next = new Date(date.getTime());
    next.setUTCDate(next.getUTCDate() + days);
    return next;
}

function normalizeRoleType(roleType) {
    return roleType === 'engineer' ? 'engineer' : 'courier';
}

function timeRange(booking) {
    const start = String(booking.startTime || '').slice(0, 5);
    const end = String(booking.endTime || '').slice(0, 5);
    if (start && end) return `${start}–${end}`;
    return start || end || '';
}

function roleLabel(roleType) {
    return roleType === 'engineer' ? 'Муверы/инженеры' : 'Курьеры';
}

async function resolveBookingsCsvPath(app) {
    const fallback = app.locals.csvPath || path.join(__dirname, '../data/bookings.csv');

    try {
        const localPath = findNewestLocalWorkshiftsFile(app);
        if (localPath) {
            app.locals.lastResolvedCsvPath = localPath;
            app.locals.lastResolvedCsvSource = 'local';
            return localPath;
        }

        const remoteUrl = getRemoteWorkshiftsUrl();
        if (remoteUrl) {
            const newestRemoteUrl = await findNewestRemoteWorkshiftsFile(remoteUrl);
            if (newestRemoteUrl) {
                const remotePath = await downloadRemoteWorkshiftsFile(newestRemoteUrl, app);
                app.locals.lastResolvedCsvPath = remotePath;
                app.locals.lastResolvedCsvSource = 'remote';
                return remotePath;
            }
        }
    } catch (e) {
        console.error('Ошибка поиска workshifts файла:', e.message);
    }

    if (app.locals.lastResolvedCsvPath && fs.existsSync(app.locals.lastResolvedCsvPath)) {
        return app.locals.lastResolvedCsvPath;
    }

    return fallback;
}


router.get('/schedule/range', async (req, res) => {
    try {
        const start = toDate(req.query.start) || toDate(new Date().toISOString().slice(0, 10));
        const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 31);
        const roleType = normalizeRoleType(req.query.roleType);
        const allowedZones = getAllowedZonesByRole(roleType).map(normalizeZone);
        const dates = Array.from({ length: days }, (_, index) => formatIsoDate(addDays(start, index)));
        const dateSet = new Set(dates);

        const csvPath = await resolveBookingsCsvPath(req.app);
        const bookings = await readBookings(csvPath);
        const rangeBookings = bookings
            .filter((booking) => dateSet.has(booking.date) && allowedZones.includes(booking.zoneFull))
            .map((booking) => ({
                fullname: booking.fullname,
                zone: booking.zone,
                zoneFull: booking.zoneFull,
                date: booking.date,
                startTime: booking.startTime,
                endTime: booking.endTime,
                timeRange: timeRange(booking),
                role: booking.role,
                status: booking.status || 'Запланирован'
            }));

        const performersMap = new Map();
        rangeBookings.forEach((booking) => {
            const key = booking.fullname.trim().toLowerCase();
            if (!performersMap.has(key)) {
                performersMap.set(key, {
                    fullname: booking.fullname,
                    role: booking.role || roleLabel(roleType),
                    days: Object.fromEntries(dates.map((date) => [date, []])),
                    totalSlots: 0,
                    workingDays: 0
                });
            }
            performersMap.get(key).days[booking.date].push(booking);
            performersMap.get(key).totalSlots += 1;
        });

        const performers = [...performersMap.values()]
            .map((performer) => {
                performer.workingDays = dates.filter((date) => performer.days[date].length > 0).length;
                return performer;
            })
            .sort((a, b) => a.fullname.localeCompare(b.fullname, 'ru'));

        const zoneStats = dates.map((date) => {
            const bookedZones = new Set(rangeBookings.filter((booking) => booking.date === date).map((booking) => booking.zoneFull));
            return {
                date,
                busy: bookedZones.size,
                free: allowedZones.filter((zone) => !bookedZones.has(zone)).map(getShortZoneName),
                total: allowedZones.length
            };
        });

        res.json({
            roleType,
            start: formatIsoDate(start),
            days,
            dates,
            performers,
            stats: {
                performers: performers.length,
                totalSlots: rangeBookings.length,
                workingToday: performers.filter((performer) => performer.days[dates[0]]?.length).length,
                withoutSlotToday: performers.filter((performer) => !performer.days[dates[0]]?.length).length,
                zones: zoneStats
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/:date', async (req, res) => {
    try {
        const csvPath = await resolveBookingsCsvPath(req.app);
        const bookings = await readBookings(csvPath);
        const roleType = req.query.roleType === 'engineer' ? 'engineer' : 'courier';
        const allowedZones = getAllowedZonesByRole(roleType).map(normalizeZone);
        const dateBookings = bookings.filter(b => b.date === req.params.date && allowedZones.includes(b.zoneFull));
        const result = dateBookings.map(b => ({
            fullname: b.fullname,
            zone: b.zone,
            zoneFull: b.zoneFull,
            date: b.date,
            startTime: b.startTime,
            endTime: b.endTime,
            timeRange: timeRange(b),
            role: b.role,
            status: b.status
        }));
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/free-zones/:date', async (req, res) => {
    try {
        const csvPath = await resolveBookingsCsvPath(req.app);
        const bookings = await readBookings(csvPath);

        const roleType = req.query.roleType === 'engineer' ? 'engineer' : 'courier';
        const allowedZones = getAllowedZonesByRole(roleType);

        const bookedZones = bookings
            .filter(b => b.date === req.params.date)
            .map(b => b.zoneFull);

        const freeZones = [];
        for (let i = 0; i < allowedZones.length; i++) {
            const normalizedZone = normalizeZone(allowedZones[i]);
            if (!bookedZones.includes(normalizedZone)) {
                freeZones.push(getShortZoneName(allowedZones[i]));
            }
        }

        res.json(freeZones);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/zones/all', (req, res) => {
    const roleType = req.query.roleType === 'engineer' ? 'engineer' : 'courier';
    const shortZones = getAllowedZonesByRole(roleType).map(zone => getShortZoneName(zone));
    res.json(shortZones);
});

module.exports = router;
