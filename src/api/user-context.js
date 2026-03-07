export async function ensureUserContext(pool, userId) {
    await pool.execute(
        `INSERT INTO family_budget (telegram_id, total_income, current_balance)
         SELECT ?, 0, 0 FROM DUAL
         WHERE NOT EXISTS (
             SELECT 1 FROM family_budget WHERE telegram_id = ?
         )`,
        [userId, userId]
    );
}
