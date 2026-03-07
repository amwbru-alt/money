import { initDatabase, pool } from './src/database.js';
import { createApp } from './src/app.js';
import { CONFIG } from './config.js';
import winston from 'winston';

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
    ),
    transports: [
        new winston.transports.File({ filename: 'error.log', level: 'error' }),
        new winston.transports.File({ filename: 'combined.log' }),
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.simple()
            )
        })
    ]
});

async function start() {
    try {
        await initDatabase();
        logger.info('База данных инициализирована');

        const app = createApp(pool);
        const PORT = CONFIG.PORT || 3000;

        app.listen(PORT, () => {
            logger.info(`🚀 Mini App сервер запущен на порту ${PORT}`);
            logger.info(`🌐 UI: http://localhost:${PORT}`);
        });
    } catch (error) {
        logger.error('Ошибка запуска приложения:', error);
        process.exit(1);
    }
}

start();
