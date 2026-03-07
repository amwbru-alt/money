(function registerHistoryPage(globalScope) {
    function formatCurrency(amount) {
        return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0 }).format(amount || 0);
    }

    function formatDate(value) {
        return new Date(value).toLocaleString('ru-RU');
    }

    function notify(message, type = 'info') {
        globalScope.AppCore?.notifications?.notify(message, type);
    }

    async function loadHistory() {
        const limit = document.getElementById('historyLimit')?.value || 50;
        try {
            const data = await globalScope.ApiClient.get(`/api/budget/operations?limit=${limit}&offset=0`);
            const rows = data.data || [];

            document.getElementById('historyTable').innerHTML = rows.map((op) => `
                <tr>
                    <td>${formatDate(op.created_at)}</td>
                    <td>${op.action}</td>
                    <td>${op.details || '-'}</td>
                    <td>${formatCurrency(op.amount)}</td>
                </tr>
            `).join('') || '<tr><td colspan="4" class="text-muted">История пуста</td></tr>';
        } catch (error) {
            notify(`Ошибка загрузки истории: ${error.message}`, 'error');
        }
    }

    function init() {
        document.getElementById('reloadHistory')?.addEventListener('click', loadHistory);
        document.getElementById('historyLimit')?.addEventListener('change', loadHistory);
        loadHistory();
    }

    globalScope.AppCore?.registerPageModule?.('history', init);
})(window);
