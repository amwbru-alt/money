ALTER TABLE report_form_submissions
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP NULL DEFAULT NULL;

CREATE INDEX idx_rf_active_created_category ON report_form_submissions (deleted_at, created_at, category);
CREATE INDEX idx_rf_active_fio_created ON report_form_submissions (deleted_at, fio, created_at);
