(function () {
  async function uploadSalaryFile({ file, interval, fileType }) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('interval', interval);
    formData.append('fileType', fileType);
    const response = await fetch('/api/salary/upload', { method: 'POST', body: formData });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
      const error = new Error(data.error || `Ошибка загрузки: HTTP ${response.status}`);
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  }

  function downloadSalaryReport(reportData) {
    if (!reportData) return false;
    if (reportData.csvData) {
      const blob = new Blob([reportData.csvData], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `salary_report_${Date.now()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      return true;
    }
    if (reportData.filename) {
      window.location.href = `/api/salary/download/${encodeURIComponent(reportData.filename)}`;
      return true;
    }
    return false;
  }

  window.SalaryApi = { uploadSalaryFile, downloadSalaryReport };
})();
