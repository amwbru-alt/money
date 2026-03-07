export const CONFIG = {
    BOT_TOKEN: process.env.BOT_TOKEN || '',
    PORT: Number(process.env.PORT || 3000),

    DATABASE: {
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'family_finance',
        port: Number(process.env.DB_PORT || 3306),
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
    },

    EXPENSE_CATEGORIES: [
        '🍔 Еда',
        '🚗 Транспорт',
        '🏠 Квартира',
        '⚡ Коммуналка',
        '👕 Одежда',
        '💊 Здоровье',
        '🎁 Развлечения',
        '✈️ Путешествия',
        '🎓 Образование',
        '📱 Связь',
        '💻 Техника',
        '🐶 Домашние',
        '💍 Личное',
        '🏛️ Кредиты',
        '📦 Прочее'
    ],

    DEFAULT_LIMITS: {
        daily: Number(process.env.DEFAULT_DAILY_LIMIT || 5000),
        monthly: Number(process.env.DEFAULT_MONTHLY_LIMIT || 50000)
    }
};

if (!CONFIG.BOT_TOKEN) {
    console.error('❌ Укажите BOT_TOKEN в переменных окружения для Telegram Mini App авторизации');
    process.exit(1);
}
