let availabilityMap = null;
let lastAvailabilityData = null;

function availabilityApiJson(url, options = {}) {
  if (window.AppRuntime?.apiJson) return window.AppRuntime.apiJson(url, options);
  return window.apiClient.json(url, options);
}

function setAvailabilityStatus(text, type = '') {
  const el = document.getElementById('availabilityStatus');
  if (!el) return;
  el.textContent = text || '';
  el.classList.remove('is-error', 'is-loading', 'is-success');
  if (type) el.classList.add(`is-${type}`);
}

function escapeAvailabilityHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
}

function statusRadius(point) {
  if (point.status === 'blue') return 520;
  if (point.status === 'red') return 460;
  if (point.status === 'yellow') return 380;
  return 320;
}

function statusOpacity(point) {
  if (point.status === 'blue') return 0.36;
  if (point.status === 'red') return 0.34;
  if (point.status === 'yellow') return 0.30;
  return 0.26;
}

function rgba(hex, opacity) {
  const value = String(hex || '#64748b').replace('#', '');
  const r = parseInt(value.slice(0, 2), 16) || 100;
  const g = parseInt(value.slice(2, 4), 16) || 116;
  const b = parseInt(value.slice(4, 6), 16) || 139;
  return `rgba(${r},${g},${b},${opacity})`;
}

function pointBalloon(point) {
  return `<strong>${escapeAvailabilityHtml(point.label)}</strong><br>` +
    `Всего ячеек: ${point.totalCells}<br>` +
    `Пустых: ${point.emptyCells}<br>` +
    `Занятых: ${point.occupiedCells}<br>` +
    `Фактический SLA: ${point.actualSla}%<br>` +
    `Округлённый SLA: ${point.roundedSla}<br>` +
    `${escapeAvailabilityHtml(point.reason)}`;
}

function formatStats(data) {
  const stats = data.stats || {};
  const cityScope = Array.isArray(data.cityScope) && data.cityScope.length ? data.cityScope.join(', ') : 'Все города';
  const cityStats = data.cityStats || {};
  return `Файл: ${data.fileName || 'загруженный файл'}. Объектов на карте: ${data.parsedPoints}. ` +
    `Ячеек: ${stats.totalCells || 0}; пустых: ${stats.emptyCells || 0}; занятых: ${stats.occupiedCells || 0}. ` +
    `SLA: ${stats.actualSla || 0}% / ${stats.roundedSla || 0}. ` +
    `Зелёных: ${stats.green || 0}, жёлтых: ${stats.yellow || 0}, синих: ${stats.blue || 0}, красных: ${stats.red || 0}. ` +
    `Города: ${cityScope}${Number(cityStats.filteredByCity || 0) ? `; пропущено по другим городам: ${cityStats.filteredByCity}` : ''}.`;
}

function renderAvailabilityLegend(data) {
  const stats = data?.stats || {};
  const legend = document.getElementById('availabilityLegend');
  if (!legend) return;
  legend.innerHTML = `
    <span><span class="availability-dot availability-dot-green">●</span> полный: ${stats.green || 0}</span>
    <span><span class="availability-dot availability-dot-yellow">●</span> норма: ${stats.yellow || 0}</span>
    <span><span class="availability-dot availability-dot-blue">●</span> требуется пополнение: ${stats.blue || 0}</span>
    <span><span class="availability-dot availability-dot-red">●</span> нет правила / критично: ${stats.red || 0}</span>
    <span><b>Фактический SLA:</b> ${stats.actualSla || 0}%</span>
    <span><b>Округлённый SLA:</b> ${stats.roundedSla || 0}</span>`;
}

function drawAvailabilityMap(data) {
  lastAvailabilityData = data;
  ymaps.ready(() => {
    if (!availabilityMap) {
      availabilityMap = new ymaps.Map('availabilityMap', { center: [55.751244, 37.618423], zoom: 10, controls: ['zoomControl', 'fullscreenControl'] });
    }
    availabilityMap.geoObjects.removeAll();
    const coords = [];
    (data.points || []).forEach((point) => {
      coords.push([point.lat, point.lon]);
      const circle = new ymaps.Circle(
        [[point.lat, point.lon], statusRadius(point)],
        { hintContent: point.label, balloonContent: pointBalloon(point) },
        { fillColor: rgba(point.color, statusOpacity(point)), strokeColor: rgba(point.color, 0.55), strokeWidth: 1, interactivityModel: 'default#transparent' }
      );
      availabilityMap.geoObjects.add(circle);
    });
    if (coords.length) {
      availabilityMap.setBounds(ymaps.util.bounds.fromPoints(coords), { checkZoomRange: true, zoomMargin: 36 });
    }
  });
  renderAvailabilityLegend(data);
  setAvailabilityStatus(formatStats(data), 'success');
}

async function buildAvailabilityMap() {
  const input = document.getElementById('availabilityFile');
  const file = input?.files?.[0];
  if (!file) {
    setAvailabilityStatus('Сначала прикрепите файл.', 'error');
    return;
  }
  const form = new FormData();
  form.append('file', file);
  const button = document.getElementById('buildAvailabilityBtn');
  if (button) button.disabled = true;
  setAvailabilityStatus('Разбираем файл и строим цветовую карту...', 'loading');
  try {
    const data = await availabilityApiJson('/api/availability-map/preview', { method: 'POST', body: form });
    drawAvailabilityMap(data);
  } catch (error) {
    setAvailabilityStatus(error.message || 'Не удалось построить карту', 'error');
  } finally {
    if (button) button.disabled = false;
  }
}

function resetAvailabilityMap() {
  document.getElementById('availabilityFile').value = '';
  if (availabilityMap) availabilityMap.geoObjects.removeAll();
  lastAvailabilityData = null;
  renderAvailabilityLegend({ stats: {} });
  setAvailabilityStatus('Прикрепите файл с координатами, количеством всех ячеек и пустых ячеек.');
}

function initAvailabilityMap() {
  document.getElementById('buildAvailabilityBtn')?.addEventListener('click', buildAvailabilityMap);
  document.getElementById('availabilityFile')?.addEventListener('change', buildAvailabilityMap);
  document.getElementById('resetAvailabilityBtn')?.addEventListener('click', resetAvailabilityMap);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAvailabilityMap); else initAvailabilityMap();
