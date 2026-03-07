(function registerIncomePage(globalScope) {
    function formatCurrency(amount) {
        return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0 }).format(amount || 0);
    }

    function notify(message, type = 'info') {
        globalScope.AppCore?.notifications?.notify(message, type);
    }

    async function loadBudget() {
        try {
            const budget = await globalScope.ApiClient.get('/api/budget');
            const ops = await globalScope.ApiClient.get('/api/budget/operations/recent');

            document.getElementById('totalIncome').textContent = formatCurrency(budget.data.total_income);
            document.getElementById('currentBalance').textContent = formatCurrency(budget.data.current_balance);

            document.getElementById('incomeOps').innerHTML = (ops.data || []).map((op) => `
                <li class="list-group-item bg-transparent text-light d-flex justify-content-between">
                    <span>${op.details || op.action}</span>
                    <strong>${formatCurrency(op.amount)}</strong>
                </li>
            `).join('') || '<li class="list-group-item bg-transparent text-muted">Операций нет</li>';
        } catch (error) {
            notify(`Ошибка загрузки доходов: ${error.message}`, 'error');
        }
    }

    async function submitIncome(event) {
        event.preventDefault();
        const form = event.target;

        try {
            await globalScope.ApiClient.post('/api/budget/income', {
                amount: Number(form.amount.value),
                description: form.description.value
            });
            notify('Доход добавлен', 'success');
            form.reset();
            await loadBudget();
        } catch (error) {
            notify(`Ошибка добавления дохода: ${error.message}`, 'error');
        }
    }

    async function submitWithdraw(event) {
        event.preventDefault();
        const form = event.target;

        try {
            await globalScope.ApiClient.post('/api/budget/withdraw', {
                amount: Number(form.amount.value),
                description: form.description.value
            });
            notify('Операция выполнена', 'success');
            form.reset();
            await loadBudget();
        } catch (error) {
            notify(`Ошибка снятия: ${error.message}`, 'error');
        }
    }

    function init() {
        document.getElementById('incomeForm')?.addEventListener('submit', submitIncome);
        document.getElementById('withdrawForm')?.addEventListener('submit', submitWithdraw);
        loadBudget();
    }

    globalScope.AppCore?.registerPageModule?.('income', init);
})(window);
