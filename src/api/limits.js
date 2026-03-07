import { formatCurrency, getLimitStatus } from '../utils/index.js';
import { CONFIG } from '../../config.js';

export async function setLimit(req, res, pool) {
    try {
        const userId = req.userId;
        const { type, amount } = req.body;

        if (!type || !amount) {
            return res.status(400).json({ error: 'Укажите тип и сумму лимита' });
        }

        if (type !== 'daily' && type !== 'monthly') {
            return res.status(400).json({ error: 'Тип лимита должен быть daily или monthly' });
        }

        const amountNum = parseFloat(amount);
        if (isNaN(amountNum) || amountNum <= 0) {
            return res.status(400).json({ error: 'Введите корректную сумму' });
        }

        await pool.execute(
            'UPDATE spending_limits SET is_active = FALSE WHERE telegram_id = ? AND limit_type = ? AND is_active = TRUE',
            [userId, type]
        );

        const startDate = type === 'daily'
            ? new Date().toISOString().split('T')[0]
            : `${new Date().toISOString().split('T')[0].slice(0, 7)}-01`;

        await pool.execute(
            'INSERT INTO spending_limits (telegram_id, limit_type, amount, start_date) VALUES (?, ?, ?, ?)',
            [userId, type, amountNum, startDate]
        );

        await pool.execute(
            'INSERT INTO operations_log (telegram_id, action, details, amount) VALUES (?, ?, ?, ?)',
            [userId, 'limit_set', `Установлен ${type === 'daily' ? 'дневной' : 'месячный'} лимит: ${formatCurrency(amountNum)}`, amountNum]
        );

        res.json({ success: true, message: 'Лимит установлен' });
    } catch (error) {
        console.error('Set Limit API Error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function getLimits(req, res, pool) {
    try {
        const userId = req.userId;
        const [limits] = await pool.execute(
            `SELECT * FROM spending_limits
             WHERE telegram_id = ? AND is_active = TRUE
             ORDER BY limit_type, start_date DESC`,
            [userId]
        );

        const [todayExpenses] = await pool.execute(
            'SELECT SUM(amount) as total FROM expenses WHERE telegram_id = ? AND DATE(expense_date) = CURDATE()',
            [userId]
        );

        const [monthExpenses] = await pool.execute(
            `SELECT SUM(amount) as total
             FROM expenses
             WHERE telegram_id = ? AND MONTH(expense_date) = MONTH(CURDATE())
             AND YEAR(expense_date) = YEAR(CURDATE())`,
            [userId]
        );

        const response = {
            daily: {
                limit: CONFIG.DEFAULT_LIMITS.daily,
                used: todayExpenses[0]?.total || 0,
                remaining: CONFIG.DEFAULT_LIMITS.daily - (todayExpenses[0]?.total || 0),
                usage: 0,
                status: 'normal'
            },
            monthly: {
                limit: CONFIG.DEFAULT_LIMITS.monthly,
                used: monthExpenses[0]?.total || 0,
                remaining: CONFIG.DEFAULT_LIMITS.monthly - (monthExpenses[0]?.total || 0),
                usage: 0,
                status: 'normal'
            }
        };

        limits.forEach(limit => {
            if (limit.limit_type === 'daily') {
                response.daily.limit = limit.amount;
                response.daily.remaining = limit.amount - response.daily.used;
            } else if (limit.limit_type === 'monthly') {
                response.monthly.limit = limit.amount;
                response.monthly.remaining = limit.amount - response.monthly.used;
            }
        });

        response.daily.usage = response.daily.limit > 0 ? (response.daily.used / response.daily.limit * 100) : 0;
        response.monthly.usage = response.monthly.limit > 0 ? (response.monthly.used / response.monthly.limit * 100) : 0;

        response.daily.status = getLimitStatus(response.daily.usage);
        response.monthly.status = getLimitStatus(response.monthly.usage);

        res.json({ success: true, data: response });
    } catch (error) {
        console.error('Limits API Error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
}


export async function getLimitsHistory(req, res, pool) {
    try {
        const userId = req.userId;
        const [rows] = await pool.execute(
            'SELECT * FROM spending_limits WHERE telegram_id = ? ORDER BY created_at DESC LIMIT 100',
            [userId]
        );
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function deleteLimit(req, res, pool) {
    try {
        const userId = req.userId;
        const limitId = Number(req.params.id);

        if (!limitId) {
            return res.status(400).json({ success: false, error: 'Некорректный id лимита' });
        }

        const [rows] = await pool.execute(
            'SELECT id, limit_type, amount FROM spending_limits WHERE id = ? AND telegram_id = ?',
            [limitId, userId]
        );

        if (rows.length === 0) {
            return res.status(404).json({ success: false, error: 'Лимит не найден' });
        }

        const limit = rows[0];

        await pool.execute('DELETE FROM spending_limits WHERE id = ? AND telegram_id = ?', [limitId, userId]);
        await pool.execute(
            'INSERT INTO operations_log (telegram_id, action, details, amount) VALUES (?, ?, ?, ?)',
            [
                userId,
                'limit_deleted',
                `Удален ${limit.limit_type === 'daily' ? 'дневной' : 'месячный'} лимит: ${formatCurrency(limit.amount)}`,
                limit.amount
            ]
        );

        res.json({ success: true, message: 'Лимит удален' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
}

export default { setLimit, getLimits, getLimitsHistory, deleteLimit };
