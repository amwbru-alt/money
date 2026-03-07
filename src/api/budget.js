import { formatCurrency } from '../utils/index.js';
import { ensureUserContext } from './user-context.js';

export async function getBudget(req, res, pool) {
    try {
        const userId = req.userId;
        await ensureUserContext(pool, userId);

        const [budget] = await pool.execute(
            'SELECT * FROM family_budget WHERE telegram_id = ? LIMIT 1',
            [userId]
        );

        res.json({ success: true, data: budget[0] });
    } catch (error) {
        console.error('Get budget error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function addIncome(req, res, pool) {
    try {
        const userId = req.userId;
        const { amount, description } = req.body;

        if (!amount) return res.status(400).json({ error: 'Укажите сумму' });

        const amountNum = parseFloat(amount);
        if (isNaN(amountNum) || amountNum <= 0) {
            return res.status(400).json({ error: 'Введите корректную сумму' });
        }

        await ensureUserContext(pool, userId);

        await pool.execute(
            'UPDATE family_budget SET total_income = total_income + ?, current_balance = current_balance + ? WHERE telegram_id = ?',
            [amountNum, amountNum, userId]
        );

        await pool.execute(
            'INSERT INTO operations_log (telegram_id, action, details, amount) VALUES (?, ?, ?, ?)',
            [userId, 'income_added', description || 'Доход через API', amountNum]
        );

        res.json({ success: true, message: `Доход добавлен: ${formatCurrency(amountNum)}` });
    } catch (error) {
        console.error('Add income error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function withdrawCash(req, res, pool) {
    try {
        const userId = req.userId;
        const { amount, description } = req.body;

        if (!amount) return res.status(400).json({ error: 'Укажите сумму' });

        const amountNum = parseFloat(amount);
        if (isNaN(amountNum) || amountNum <= 0) {
            return res.status(400).json({ error: 'Введите корректную сумму' });
        }

        await ensureUserContext(pool, userId);

        const [budget] = await pool.execute(
            'SELECT current_balance FROM family_budget WHERE telegram_id = ? LIMIT 1',
            [userId]
        );

        if (budget[0].current_balance < amountNum) {
            return res.status(400).json({ error: 'Недостаточно средств на счету' });
        }

        await pool.execute(
            'UPDATE family_budget SET current_balance = current_balance - ? WHERE telegram_id = ?',
            [amountNum, userId]
        );

        await pool.execute(
            'INSERT INTO operations_log (telegram_id, action, details, amount) VALUES (?, ?, ?, ?)',
            [userId, 'cash_withdrawn', description || 'Снятие наличных через API', amountNum]
        );

        res.json({ success: true, message: `Снято наличных: ${formatCurrency(amountNum)}` });
    } catch (error) {
        console.error('Withdraw cash error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function getOperations(req, res, pool) {
    try {
        const userId = req.userId;
        const { limit = 50, offset = 0 } = req.query;

        const [operations] = await pool.execute(
            'SELECT * FROM operations_log WHERE telegram_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
            [userId, parseInt(limit), parseInt(offset)]
        );

        res.json({ success: true, data: operations });
    } catch (error) {
        console.error('Get operations error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function getRecentOperations(req, res, pool) {
    try {
        const userId = req.userId;
        const [operations] = await pool.execute(
            'SELECT * FROM operations_log WHERE telegram_id = ? ORDER BY created_at DESC LIMIT 10',
            [userId]
        );

        res.json({ success: true, data: operations });
    } catch (error) {
        console.error('Get recent operations error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
}

export default { getBudget, addIncome, withdrawCash, getOperations, getRecentOperations };
