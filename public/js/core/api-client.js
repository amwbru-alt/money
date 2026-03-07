(function initApiClient(globalScope) {
    async function request(url, options = {}) {
        const response = await fetch(url, options);
        const data = await response.json().catch(() => ({}));

        if (!response.ok || data.success === false) {
            const message = data.error || data.message || `HTTP ${response.status}`;
            throw new Error(message);
        }

        return data;
    }

    globalScope.ApiClient = {
        get: (url) => request(url),
        post: (url, body) => request(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        }),
        put: (url, body) => request(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        }),
        delete: (url) => request(url, { method: 'DELETE' }),
        request
    };
})(window);
