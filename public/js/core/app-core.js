(function initAppCore(globalScope) {
    const modules = new Map();

    function registerPageModule(pageId, moduleInitFn) {
        modules.set(pageId, moduleInitFn);
    }

    function runCurrentPageModule() {
        const pageId = document.body?.dataset?.page;
        if (!pageId) return;

        const initFn = modules.get(pageId);
        if (!initFn) {
            console.warn(`No page module registered for '${pageId}'`);
            return;
        }

        initFn();
    }

    const notifications = new globalScope.NotificationCenter({
        containerSelector: '#notificationArea',
        defaultDurationMs: 5000
    });

    globalScope.AppCore = {
        registerPageModule,
        runCurrentPageModule,
        notifications
    };
})(window);
