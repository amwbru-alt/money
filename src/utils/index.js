export function formatCurrency(amount) {
    return new Intl.NumberFormat('ru-RU', {
        style: 'currency',
        currency: 'RUB',
        minimumFractionDigits: 0
    }).format(amount || 0);
}

export function getLimitStatus(usagePercent) {
    if (usagePercent >= 100) {
        return { status: 'danger', icon: '🚨', color: '#ef4444' };
    }

    if (usagePercent >= 80) {
        return { status: 'warning', icon: '⚠️', color: '#f59e0b' };
    }

    if (usagePercent >= 60) {
        return { status: 'info', icon: 'ℹ️', color: '#3b82f6' };
    }

    return { status: 'normal', icon: '✅', color: '#10b981' };
}
