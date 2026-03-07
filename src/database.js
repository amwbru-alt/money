import mysql from 'mysql2/promise';
import { CONFIG } from '../config.js';

export const pool = mysql.createPool(CONFIG.DATABASE);

export async function initDatabase() {
    try {
        // Таблица семейного бюджета
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS family_budget (
                id INT PRIMARY KEY AUTO_INCREMENT,
                telegram_id BIGINT NOT NULL UNIQUE,
                total_income DECIMAL(10,2) DEFAULT 0,
                current_balance DECIMAL(10,2) DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_budget_telegram (telegram_id)
            )
        `);

        await pool.execute('ALTER TABLE family_budget ADD COLUMN IF NOT EXISTS telegram_id BIGINT NULL');
        await pool.execute('ALTER TABLE family_budget ADD UNIQUE INDEX IF NOT EXISTS uniq_budget_telegram_id (telegram_id)');

        const [legacyBudgetRows] = await pool.execute('SELECT id FROM family_budget WHERE telegram_id IS NULL ORDER BY id ASC LIMIT 1');
        if (legacyBudgetRows.length > 0) {
            await pool.execute('UPDATE family_budget SET telegram_id = 0 WHERE id = ?', [legacyBudgetRows[0].id]);
            await pool.execute('DELETE FROM family_budget WHERE telegram_id IS NULL');
        }

        const [budgetRows] = await pool.execute('SELECT COUNT(*) as count FROM family_budget WHERE telegram_id = 0');
        if (budgetRows[0].count === 0) {
            await pool.execute('INSERT INTO family_budget (telegram_id, total_income, current_balance) VALUES (0, 0, 0)');
        }

        // Таблица расходов
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS expenses (
                id INT PRIMARY KEY AUTO_INCREMENT,
                amount DECIMAL(10,2) NOT NULL,
                category VARCHAR(100) NOT NULL,
                description TEXT,
                expense_date DATE DEFAULT CURRENT_DATE,
                added_by_telegram_id BIGINT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_date (expense_date),
                INDEX idx_category (category)
            )
        `);


        await pool.execute("ALTER TABLE expenses ADD COLUMN IF NOT EXISTS telegram_id BIGINT NULL");
        await pool.execute("UPDATE expenses SET telegram_id = COALESCE(telegram_id, added_by_telegram_id) WHERE telegram_id IS NULL");
        await pool.execute("CREATE INDEX IF NOT EXISTS idx_expenses_telegram ON expenses(telegram_id)");

        // Таблица операций
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS operations_log (
                id INT PRIMARY KEY AUTO_INCREMENT,
                telegram_id BIGINT,
                action VARCHAR(100) NOT NULL,
                details TEXT,
                amount DECIMAL(10,2),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_action (action),
                INDEX idx_created (created_at)
            )
        `);


        await pool.execute("ALTER TABLE operations_log ADD COLUMN IF NOT EXISTS telegram_id BIGINT NULL");
        await pool.execute("UPDATE operations_log SET telegram_id = COALESCE(telegram_id, 0) WHERE telegram_id IS NULL");
        await pool.execute("CREATE INDEX IF NOT EXISTS idx_operations_telegram ON operations_log(telegram_id)");

        // Таблица целей
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS savings_goals (
                id INT PRIMARY KEY AUTO_INCREMENT,
                name VARCHAR(100) NOT NULL,
                target_amount DECIMAL(10,2) NOT NULL,
                current_amount DECIMAL(10,2) DEFAULT 0,
                deadline DATE NOT NULL,
                is_completed BOOLEAN DEFAULT FALSE,
                created_by_telegram_id BIGINT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_deadline (deadline),
                INDEX idx_completed (is_completed)
            )
        `);


        await pool.execute("ALTER TABLE savings_goals ADD COLUMN IF NOT EXISTS telegram_id BIGINT NULL");
        await pool.execute("UPDATE savings_goals SET telegram_id = COALESCE(telegram_id, created_by_telegram_id) WHERE telegram_id IS NULL");
        await pool.execute("CREATE INDEX IF NOT EXISTS idx_goals_telegram ON savings_goals(telegram_id)");

        // Таблица платежей
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS payment_schedule (
                id INT PRIMARY KEY AUTO_INCREMENT,
                name VARCHAR(100) NOT NULL,
                amount DECIMAL(10,2) NOT NULL,
                payment_day TINYINT NOT NULL,
                is_active BOOLEAN DEFAULT TRUE,
                created_by_telegram_id BIGINT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_active (is_active),
                INDEX idx_payment_day (payment_day)
            )
        `);


        await pool.execute("ALTER TABLE payment_schedule ADD COLUMN IF NOT EXISTS telegram_id BIGINT NULL");
        await pool.execute("UPDATE payment_schedule SET telegram_id = COALESCE(telegram_id, created_by_telegram_id) WHERE telegram_id IS NULL");
        await pool.execute("CREATE INDEX IF NOT EXISTS idx_payments_telegram ON payment_schedule(telegram_id)");

        // Таблица лимитов
        await pool.execute(`
            CREATE TABLE IF NOT EXISTS spending_limits (
                id INT PRIMARY KEY AUTO_INCREMENT,
                limit_type ENUM('daily', 'monthly') NOT NULL,
                amount DECIMAL(10,2) NOT NULL,
                start_date DATE NOT NULL,
                end_date DATE NULL,
                is_active BOOLEAN DEFAULT TRUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_type_active (limit_type, is_active),
                INDEX idx_start_date (start_date)
            )
        `);


        await pool.execute("ALTER TABLE spending_limits ADD COLUMN IF NOT EXISTS telegram_id BIGINT NULL");
        await pool.execute("UPDATE spending_limits SET telegram_id = COALESCE(telegram_id, 0) WHERE telegram_id IS NULL");
        await pool.execute("CREATE INDEX IF NOT EXISTS idx_limits_telegram ON spending_limits(telegram_id)");

        return true;
    } catch (error) {
        throw error;
    }
}