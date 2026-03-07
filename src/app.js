import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { setupApiRoutes } from './api/index.js';
import { setupWebRoutes } from './routes/web.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function renderEjsLikeTemplate(filePath, options, callback) {
    fs.readFile(filePath, 'utf8', (readError, content) => {
        if (readError) {
            callback(readError);
            return;
        }

        const html = content.replace(/<%=\s*([a-zA-Z0-9_]+)\s*%>/g, (_, key) => {
            const value = options[key];
            return value === undefined || value === null ? '' : String(value);
        });

        callback(null, html);
    });
}

export function createApp(pool) {
    const app = express();

    app.engine('ejs', renderEjsLikeTemplate);
    app.set('view engine', 'ejs');
    app.set('views', path.join(__dirname, '../views'));

    app.use(cors());
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));
    app.use(express.static(path.join(__dirname, '../public')));

    setupApiRoutes(app, pool);
    setupWebRoutes(app);

    return app;
}
