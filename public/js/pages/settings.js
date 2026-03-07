(function registerSettingsPage(globalScope) {
    function notify(message, type = 'info') {
        globalScope.AppCore?.notifications?.notify(message, type);
    }

    function init() {
        const refreshInput = document.getElementById('autoRefreshSec');
        const saveButton = document.getElementById('saveSettings');

        const current = localStorage.getItem('autoRefreshSec') || '120';
        refreshInput.value = current;

        saveButton.addEventListener('click', () => {
            const value = Number(refreshInput.value);
            if (!value || value < 10) {
                notify('Минимальный интервал 10 секунд', 'warning');
                return;
            }

            localStorage.setItem('autoRefreshSec', String(value));
            notify('Настройки сохранены', 'success');
        });
    }

    globalScope.AppCore?.registerPageModule?.('settings', init);
})(window);
