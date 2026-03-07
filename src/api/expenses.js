import { ensureUserContext } from './user-context.js';

export async function addExpense(req, res, pool) {
    let connection;
    try {
        const userId = req.userId;
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const { amount, category, description } = req.body;
        if (!amount || !category) return res.status(400).json({ error: 'Укажите сумму и категорию' });

        const amountNum = parseFloat(amount);
        if (isNaN(amountNum) || amountNum <= 0) return res.status(400).json({ error: 'Введите корректную сумму' });

        await ensureUserContext(connection, userId);

        const [budget] = await connection.execute(
            'SELECT current_balance FROM family_budget WHERE telegram_id = ? FOR UPDATE',
            [userId]
        );

        if (!budget.length || budget[0].current_balance < amountNum) {
            await connection.rollback();
            return res.status(400).json({ error: 'Недостаточно средств на счету' });
        }

        await connection.execute('UPDATE family_budget SET current_balance = current_balance - ? WHERE telegram_id = ?', [amountNum, userId]);
        await connection.execute(
            'INSERT INTO expenses (amount, category, description, added_by_telegram_id, telegram_id, expense_date) VALUES (?, ?, ?, ?, ?, CURDATE())',
            [amountNum, category, description || '', userId, userId]
        );

        const cleanCategory = category.replace(/[\u{1F300}-\u{1F9FF}]/gu, '').trim();
        await connection.execute(
            'INSERT INTO operations_log (telegram_id, action, details, amount) VALUES (?, ?, ?, ?)',
            [userId, 'expense_web', `Расход через веб: ${cleanCategory}${description ? ' - ' + description : ''}`, amountNum]
        );

        await connection.commit();
        res.json({ success: true, message: '✅ Расход успешно добавлен' });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Add Expense API Error:', error);
        res.status(500).json({ success: false, error: error.message });
    } finally {
        if (connection) connection.release();
    }
}

export async function getExpenses(req, res, pool) {
    try {
        const userId = req.userId;
        const [rows] = await pool.execute('SELECT * FROM expenses WHERE telegram_id = ? ORDER BY created_at DESC LIMIT 200', [userId]);
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function getTodayExpenses(req, res, pool) {
    try {
        const userId = req.userId;
        const [rows] = await pool.execute('SELECT * FROM expenses WHERE telegram_id = ? AND DATE(expense_date) = CURDATE() ORDER BY created_at DESC', [userId]);
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function getMonthExpenses(req, res, pool) {
    try {
        const userId = req.userId;
        const [rows] = await pool.execute(
            `SELECT * FROM expenses WHERE telegram_id = ? AND MONTH(expense_date) = MONTH(CURDATE())
             AND YEAR(expense_date) = YEAR(CURDATE()) ORDER BY created_at DESC`,
            [userId]
        );
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function getExpensesByCategory(req, res, pool) {
    try {
        const userId = req.userId;
        const [rows] = await pool.execute(
            `SELECT category, SUM(amount) as total FROM expenses WHERE telegram_id = ?
             GROUP BY category ORDER BY total DESC`,
            [userId]
        );
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function getExpenseById(req, res, pool) {
    try {
        const userId = req.userId;
        const [rows] = await pool.execute('SELECT * FROM expenses WHERE id = ? AND telegram_id = ?', [req.params.id, userId]);
        if (!rows.length) return res.status(404).json({ success: false, error: 'Расход не найден' });
        res.json({ success: true, data: rows[0] });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function deleteExpense(req, res, pool) {
    try {
        const userId = req.userId;
        const [rows] = await pool.execute('SELECT amount FROM expenses WHERE id = ? AND telegram_id = ?', [req.params.id, userId]);
        if (!rows.length) return res.status(404).json({ success: false, error: 'Расход не найден' });

        await pool.execute('DELETE FROM expenses WHERE id = ? AND telegram_id = ?', [req.params.id, userId]);
        await pool.execute('UPDATE family_budget SET current_balance = current_balance + ? WHERE telegram_id = ?', [rows[0].amount, userId]);
        await pool.execute('INSERT INTO operations_log (telegram_id, action, details, amount) VALUES (?, ?, ?, ?)', [userId, 'expense_deleted', 'Удаление расхода', rows[0].amount]);
        res.json({ success: true, message: 'Расход удален' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function updateExpense(req, res, pool) {
    try {
        const userId = req.userId;
        const { amount, category, description } = req.body;
        await pool.execute(
            'UPDATE expenses SET amount = ?, category = ?, description = ? WHERE id = ? AND telegram_id = ?',
            [amount, category, description || '', req.params.id, userId]
        );
        res.json({ success: true, message: 'Расход обновлен' });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
}

export async function exportExpenses(req, res, pool) {
    try {
        const userId = req.userId;
        const [rows] = await pool.execute('SELECT expense_date, category, amount, description FROM expenses WHERE telegram_id = ? ORDER BY expense_date DESC', [userId]);
        const csv = ['date,category,amount,description', ...rows.map(r => `${r.expense_date},"${r.category}",${r.amount},"${(r.description || '').replace(/"/g, '""')}"`)].join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.send(csv);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
}

export default {
    addExpense,
    getExpenses,
    getTodayExpenses,
    getMonthExpenses,
    getExpensesByCategory,
    getExpenseById,
    deleteExpense,
    updateExpense,
    exportExpenses
};
