(function registerPaymentsPage(globalScope) {
    function formatCurrency(amount) {
        return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0 }).format(amount || 0);
    }

    function notify(message, type = 'info') {
        globalScope.AppCore?.notifications?.notify(message, type);
    }

    async function loadPayments() {
        const upcomingNode = document.getElementById('upcomingPayments');
        const allNode = document.getElementById('allPayments');

        try {
            const [upcoming, all] = await Promise.all([
                globalScope.ApiClient.get('/api/payments/upcoming'),
                globalScope.ApiClient.get('/api/payments')
            ]);

            upcomingNode.innerHTML = (upcoming.data || []).slice(0, 5).map((p) => `
                <li class="list-group-item bg-transparent text-light d-flex justify-content-between">
                    <span>${p.name} <small class="text-muted">(через ${p.days_left} дн.)</small></span>
                    <strong>${formatCurrency(p.amount)}</strong>
                </li>
            `).join('') || '<li class="list-group-item bg-transparent text-muted">Нет ближайших платежей</li>';

            allNode.innerHTML = (all.data || []).map((p) => `
                <tr>
                    <td>${p.name}</td>
                    <td>${formatCurrency(p.amount)}</td>
                    <td>${p.payment_day}</td>
                    <td>${p.is_active ? '<span class="badge bg-success">Активен</span>' : '<span class="badge bg-secondary">Пауза</span>'}</td>
                    <td class="text-end">
                        <button class="btn btn-sm btn-outline-warning me-2" onclick="togglePayment(${p.id})">Переключить</button>
                        <button class="btn btn-sm btn-outline-danger" onclick="removePayment(${p.id})">Удалить</button>
                    </td>
                </tr>
            `).join('');
        } catch (error) {
            notify(`Ошибка загрузки платежей: ${error.message}`, 'error');
        }
    }

    async function addPayment(event) {
        event.preventDefault();
        const form = event.target;

        try {
            await globalScope.ApiClient.post('/api/payments', {
                name: form.name.value,
                amount: Number(form.amount.value),
                payment_day: Number(form.payment_day.value)
            });

            notify('Платеж добавлен', 'success');
            form.reset();
            await loadPayments();
        } catch (error) {
            notify(`Ошибка добавления платежа: ${error.message}`, 'error');
        }
    }

    async function removePayment(id) {
        if (!confirm('Удалить платеж?')) return;

        try {
            await globalScope.ApiClient.delete(`/api/payments/${id}`);
            notify('Платеж удален', 'success');
            await loadPayments();
        } catch (error) {
            notify(`Ошибка удаления платежа: ${error.message}`, 'error');
        }
    }

    async function togglePayment(id) {
        try {
            await globalScope.ApiClient.post(`/api/payments/${id}/toggle`, {});
            notify('Статус платежа обновлен', 'success');
            await loadPayments();
        } catch (error) {
            notify(`Ошибка обновления: ${error.message}`, 'error');
        }
    }

    function init() {
        const form = document.getElementById('paymentForm');
        if (form) form.addEventListener('submit', addPayment);
        loadPayments();
        globalScope.togglePayment = togglePayment;
        globalScope.removePayment = removePayment;
    }

    globalScope.AppCore?.registerPageModule?.('payments', init);
})(window);
