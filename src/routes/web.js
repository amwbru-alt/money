export function setupWebRoutes(app) {
    app.get('/', (req, res) => {
        res.render('pages/dashboard', {
            pageTitle: '💰 Семейные Финансы | Telegram Mini App'
        });
    });
}
