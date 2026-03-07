import crypto from 'crypto';
import { CONFIG } from '../../config.js';

function parseInitData(initData = '') {
    return new URLSearchParams(initData);
}

function verifyTelegramInitData(initData) {
    if (!initData) return null;

    const params = parseInitData(initData);
    const hash = params.get('hash');
    if (!hash) return null;

    params.delete('hash');

    const dataCheckString = [...params.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => `${key}=${value}`)
        .join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData')
        .update(CONFIG.BOT_TOKEN)
        .digest();

    const expectedHash = crypto.createHmac('sha256', secretKey)
        .update(dataCheckString)
        .digest('hex');

    if (expectedHash !== hash) return null;

    const authDate = Number(params.get('auth_date') || 0);
    const maxAgeSeconds = 60 * 60 * 24;
    if (authDate && Math.floor(Date.now() / 1000) - authDate > maxAgeSeconds) {
        return null;
    }

    const userRaw = params.get('user');
    if (!userRaw) return null;

    const user = JSON.parse(userRaw);
    return user?.id ? Number(user.id) : null;
}

export async function telegramAuthMiddleware(req, res, next) {
    try {
        const initData = req.get('x-telegram-init-data');
        let telegramUserId = verifyTelegramInitData(initData);

        if (!telegramUserId) {
            const fallbackUserId = Number(req.get('x-telegram-user-id'));
            if (!Number.isNaN(fallbackUserId) && fallbackUserId > 0) {
                telegramUserId = fallbackUserId;
            }
        }

        if (!telegramUserId) {
            return res.status(401).json({
                success: false,
                error: 'Не пройдена авторизация Telegram Mini App'
            });
        }

        req.userId = telegramUserId;
        next();
    } catch (error) {
        res.status(401).json({ success: false, error: 'Ошибка авторизации', details: error.message });
    }
}
