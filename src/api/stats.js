import { getLimitStatus } from '../utils/index.js';
import { CONFIG } from '../../config.js';
import { ensureUserContext } from './user-context.js';

export async function getStats(req, res, pool) {
    try {
        const userId = req.userId;
        await ensureUserContext(pool, userId);

        const [budget] = await pool.execute('SELECT * FROM family_budget WHERE telegram_id = ? LIMIT 1', [userId]);

        const [monthExpenses] = await pool.execute(
            `SELECT SUM(amount) as total FROM expenses
             WHERE telegram_id = ? AND MONTH(expense_date) = MONTH(CURDATE()) AND YEAR(expense_date) = YEAR(CURDATE())`,
            [userId]
        );

        const [todayExpenses] = await pool.execute(
            'SELECT SUM(amount) as total FROM expenses WHERE telegram_id = ? AND DATE(expense_date) = CURDATE()',
            [userId]
        );

        const [categories] = await pool.execute(
            `SELECT category, SUM(amount) as total FROM expenses
             WHERE telegram_id = ? AND MONTH(expense_date) = MONTH(CURDATE()) AND YEAR(expense_date) = YEAR(CURDATE())
             GROUP BY category ORDER BY total DESC`,
            [userId]
        );

        const [dailyExpenses] = await pool.execute(
            `SELECT DATE(expense_date) as date, SUM(amount) as total FROM expenses
             WHERE telegram_id = ? AND expense_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
             GROUP BY DATE(expense_date) ORDER BY date`,
            [userId]
        );

        const [recentOperations] = await pool.execute(
            `SELECT id, telegram_id, action, details, amount,
                DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s') as created_at,
                CASE
                    WHEN action = 'income_added' THEN 'income'
                    WHEN action IN ('expense_added', 'expense_web', 'cash_withdrawn') THEN 'expense'
                    WHEN action LIKE 'goal%' THEN 'goal'
                    WHEN action LIKE 'payment%' THEN 'payment'
                    WHEN action LIKE 'limit%' THEN 'limit'
                    ELSE 'other'
                END as operation_type
             FROM operations_log
             WHERE telegram_id = ?
             ORDER BY created_at DESC
             LIMIT 20`,
            [userId]
        );

        const [activeGoals] = await pool.execute(
            `SELECT *, (current_amount / target_amount * 100) as progress
             FROM savings_goals
             WHERE telegram_id = ? AND is_completed = FALSE
             ORDER BY deadline`,
            [userId]
        );

        const [activePayments] = await pool.execute(
            'SELECT * FROM payment_schedule WHERE telegram_id = ? AND is_active = TRUE ORDER BY payment_day',
            [userId]
        );

        const [lastMonthExpenses] = await pool.execute(
            `SELECT SUM(amount) as total FROM expenses
             WHERE telegram_id = ? AND MONTH(expense_date) = MONTH(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))
             AND YEAR(expense_date) = YEAR(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))`,
            [userId]
        );

        const [avgDaily] = await pool.execute(
            `SELECT AVG(daily_total) as avg FROM (
                 SELECT DATE(expense_date) as date, SUM(amount) as daily_total
                 FROM expenses
                 WHERE telegram_id = ? AND expense_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
                 GROUP BY DATE(expense_date)
             ) as daily_stats`,
            [userId]
        );

        const [limits] = await pool.execute(
            `SELECT * FROM spending_limits
             WHERE telegram_id = ? AND is_active = TRUE
             AND (end_date IS NULL OR end_date >= CURDATE())
             ORDER BY limit_type, start_date DESC`,
            [userId]
        );

        let dailyLimit = CONFIG.DEFAULT_LIMITS.daily;
        let monthlyLimit = CONFIG.DEFAULT_LIMITS.monthly;

        limits.forEach(limit => {
            if (limit.limit_type === 'daily') dailyLimit = limit.amount;
            if (limit.limit_type === 'monthly') monthlyLimit = limit.amount;
        });

        const dailyUsed = todayExpenses[0]?.total || 0;
        const monthUsed = monthExpenses[0]?.total || 0;
        const dailyUsage = dailyLimit > 0 ? (dailyUsed / dailyLimit) * 100 : 0;
        const monthlyUsage = monthlyLimit > 0 ? (monthUsed / monthlyLimit) * 100 : 0;

        res.json({
            success: true,
            data: {
                budget: budget[0] || { total_income: 0, current_balance: 0 },
                expenses: {
                    today: dailyUsed,
                    month: monthUsed,
                    last_month: lastMonthExpenses[0]?.total || 0,
                    avg_daily: avgDaily[0]?.avg || 0,
                    categories: categories || [],
                    daily: dailyExpenses || []
                },
                limits: {
                    daily: {
                        limit: dailyLimit,
                        used: dailyUsed,
                        remaining: Math.max(0, dailyLimit - dailyUsed),
                        usage: Math.min(100, dailyUsage),
                        status: getLimitStatus(dailyUsage)
                    },
                    monthly: {
                        limit: monthlyLimit,
                        used: monthUsed,
                        remaining: Math.max(0, monthlyLimit - monthUsed),
                        usage: Math.min(100, monthlyUsage),
                        status: getLimitStatus(monthlyUsage)
                    }
                },
                goals: activeGoals || [],
                payments: activePayments || [],
                recent: { operations: recentOperations || [] }
            }
        });
    } catch (error) {
        console.error('API Stats Error:', error);
        res.status(500).json({ success: false, error: error.message, stack: error.stack });
    }
}

export async function getPeriodStats(req, res, pool) {
    try {
        const userId = req.userId;
        const { start, end } = req.query;

        if (!start || !end) {
            return res.status(400).json({ error: 'Укажите start и end даты (YYYY-MM-DD)' });
        }

        const [periodExpenses] = await pool.execute(
            `SELECT category, SUM(amount) as total FROM expenses
             WHERE telegram_id = ? AND expense_date BETWEEN ? AND ?
             GROUP BY category ORDER BY total DESC`,
            [userId, start, end]
        );

        const [dailyExpenses] = await pool.execute(
            `SELECT DATE(expense_date) as date, SUM(amount) as total FROM expenses
             WHERE telegram_id = ? AND expense_date BETWEEN ? AND ?
             GROUP BY DATE(expense_date) ORDER BY date`,
            [userId, start, end]
        );

        const total = periodExpenses.reduce((sum, item) => sum + (item.total || 0), 0);

        res.json({ success: true, data: { period: { start, end }, total, categories: periodExpenses, daily: dailyExpenses } });
    } catch (error) {
        console.error('Period API Error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
}

export default { getStats, getPeriodStats };
