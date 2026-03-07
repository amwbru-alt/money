(function initTelegramAuthCore(globalScope) {
    const telegramWebApp = globalScope.Telegram?.WebApp;

    function ensureReady() {
        if (!telegramWebApp) return;
        telegramWebApp.ready();
    }

    function getHeaders() {
        const headers = {};
        if (!telegramWebApp) return headers;

        const initData = telegramWebApp.initData || '';
        if (initData) {
            headers['x-telegram-init-data'] = initData;
        }

        return headers;
    }

    const nativeFetch = globalScope.fetch.bind(globalScope);
    globalScope.fetch = (input, init = {}) => {
        const headers = new Headers(init.headers || {});
        const tgHeaders = getHeaders();
        Object.entries(tgHeaders).forEach(([k, v]) => headers.set(k, v));
        return nativeFetch(input, { ...init, headers });
    };

    ensureReady();

    globalScope.TelegramAuth = {
        getHeaders,
        ensureReady
    };
})(window);
