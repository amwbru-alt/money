(function initNotificationCenter(globalScope) {
    class NotificationCenter {
        constructor(options = {}) {
            this.containerSelector = options.containerSelector || '#notificationArea';
            this.defaultDurationMs = options.defaultDurationMs || 5000;
            this.typeMap = {
                success: 'alert-success',
                error: 'alert-danger',
                warning: 'alert-warning',
                info: 'alert-info'
            };
        }

        getContainer() {
            return document.querySelector(this.containerSelector);
        }

        notify(message, type = 'info', durationMs = this.defaultDurationMs) {
            const container = this.getContainer();
            if (!container) {
                console.warn('Notification container not found:', this.containerSelector);
                return;
            }

            const alertClass = this.typeMap[type] || this.typeMap.info;
            const notification = document.createElement('div');
            notification.className = `alert ${alertClass} alert-dismissible fade show`;
            notification.innerHTML = `
                <div class="d-flex align-items-center justify-content-between">
                    <div>${message}</div>
                    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                </div>
            `;

            container.insertBefore(notification, container.firstChild);

            setTimeout(() => {
                if (notification.parentNode !== container) return;

                if (globalScope.bootstrap && globalScope.bootstrap.Alert) {
                    const bsAlert = new globalScope.bootstrap.Alert(notification);
                    bsAlert.close();
                } else {
                    notification.remove();
                }
            }, durationMs);
        }
    }

    globalScope.NotificationCenter = NotificationCenter;
})(window);
