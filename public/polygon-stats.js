(function(){
  const apiJson = (url, options = {}) => window.apiClient.json(url, options);
  const byId = (id) => document.getElementById(id);
  const fmt = (value) => Number(value || 0).toLocaleString('ru-RU');
  const pct = (value) => `${Number(value || 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 })}%`;
  const escapeHtml = (value) => String(value || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));

  function setStatus(text, type = '') {
    const el = byId('polygonStatsStatus');
    if (!el) return;
    el.textContent = text;
    el.className = `nrp-table-status ${type ? `is-${type}` : ''}`.trim();
  }

  function statCard(label, value, hint) {
    return `<article class="polygon-stat-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><small>${escapeHtml(hint || '')}</small></article>`;
  }

  function renderSummary(data) {
    const stats = data.stats || {};
    const excluded = stats.excluded || {};
    const cards = byId('polygonStatsCards');
    if (cards) {
      cards.innerHTML = [
        statCard('Всего аппаратов', fmt(stats.total), data.selectedPolygon || 'Все полигоны'),
        statCard('Доступность', pct(stats.availabilityPercent), `${fmt(stats.online)} ok / ${fmt(stats.total)} всего`),
        statCard('Пустые', pct(stats.emptyPercent), `${fmt(stats.empty)} с запыленностью 0%`),
        statCard('Полные', pct(stats.fullPercent), `${fmt(stats.full)} с запыленностью 100%`),
        statCard('Исключено', fmt((excluded.machinePrefix || 0) + (excluded.hiddenLocation || 0)), `ldx/nas_rus: ${fmt(excluded.machinePrefix)}, @: ${fmt(excluded.hiddenLocation)}`),
        statCard('Вне полигона', fmt(excluded.outsidePolygon || 0), `Файл: ${data.vendingsFile || '—'}`)
      ].join('');
    }
    renderTable(data.machines || []);
    setStatus(`Готово: ${fmt(stats.total)} аппаратов, файл ${data.vendingsFile || '—'}`, 'success');
  }

  function renderTable(machines) {
    const table = byId('polygonStatsTable');
    if (!table) return;
    if (!machines.length) {
      table.innerHTML = '<tbody><tr><td>По выбранному полигону аппараты не найдены</td></tr></tbody>';
      return;
    }
    table.innerHTML = `<thead><tr><th>Аппарат</th><th>Локация</th><th>Статус</th><th>Ячейки</th><th>Запыленность</th><th>Состояние</th></tr></thead><tbody>${machines.map((item) => {
      const state = item.isEmpty ? 'Пустой' : item.isFull ? 'Полный' : 'Частично заполнен';
      return `<tr><td>${escapeHtml(item.displayNumber)}</td><td>${escapeHtml(item.placeName || '—')}</td><td>${escapeHtml(item.status || '—')}</td><td>${fmt(item.freeCells)}/${fmt(item.totalCells)}</td><td>${item.dustPercent === null ? '—' : pct(item.dustPercent)}</td><td>${state}</td></tr>`;
    }).join('')}</tbody>`;
  }

  async function loadPolygons() {
    const select = byId('polygonStatsSelect');
    if (!select) return;
    const data = await apiJson('/api/polygon-stats/polygons');
    const current = select.value;
    select.innerHTML = '<option value="">Все полигоны</option>' + (data.polygons || []).map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
    if (current) select.value = current;
  }

  async function loadSummary() {
    try {
      setStatus('Считаем статистику по vendings.csv...', 'loading');
      const polygon = byId('polygonStatsSelect')?.value || '';
      const params = new URLSearchParams();
      if (polygon) params.set('polygon', polygon);
      const data = await apiJson(`/api/polygon-stats/summary${params.toString() ? `?${params.toString()}` : ''}`);
      renderSummary(data);
    } catch (error) {
      setStatus(error.message || 'Не удалось загрузить статистику', 'error');
      renderTable([]);
    }
  }

  async function initPolygonStats() {
    try {
      await loadPolygons();
      await loadSummary();
    } catch (error) {
      setStatus(error.message || 'Не удалось загрузить список полигонов', 'error');
    }
    byId('polygonStatsSelect')?.addEventListener('change', loadSummary);
    byId('polygonStatsRefreshBtn')?.addEventListener('click', loadSummary);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPolygonStats); else initPolygonStats();
})();
