import { WEB_PAGES } from './pages.config.js';

export function setupWebRoutes(app) {
    WEB_PAGES.forEach((page) => {
        app.get(page.path, (req, res) => {
            res.render(page.view, {
                pageTitle: page.title,
                pageId: page.id
            });
        });
    });
}
