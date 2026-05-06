const mysql = require('mysql2/promise');

// Временно отключаем проверки для теста
const DB_ENABLED = true; // Принудительно включаем

let pool = null;

function hasConfig() {
  // Временно всегда возвращаем true для теста
  return true;
}

async function getPool() {
  if (!DB_ENABLED) {
    console.log('❌ DB_ENABLED = false');
    return null;
  }
  
  if (!hasConfig()) {
    console.log('❌ hasConfig() = false');
    console.log('Check env:', {
      host: process.env.MYSQL_HOST,
      user: process.env.MYSQL_USER,
      database: process.env.MYSQL_DATABASE
    });
    return null;
  }
  
  if (!pool) {
    try {
      console.log('🔌 Creating MySQL pool...');
      pool = mysql.createPool({
        host: process.env.MYSQL_HOST || 'shuloquaticu.beget.app',
        port: Number(process.env.MYSQL_PORT || 3306),
        user: process.env.MYSQL_USER || 'bz',
        password: process.env.MYSQL_PASSWORD || '0666101600zxC/',
        database: process.env.MYSQL_DATABASE || 'bz',
        waitForConnections: true,
        connectionLimit: Number(process.env.MYSQL_CONNECTION_LIMIT || 10),
        charset: 'utf8mb4'
      });
      
      // Тестируем подключение
      const testConn = await pool.getConnection();
      await testConn.ping();
      testConn.release();
      console.log('✅ MySQL pool created and tested successfully');
    } catch (error) {
      console.error('❌ Failed to create MySQL pool:', error.message);
      console.error('Error details:', error);
      return null;
    }
  }
  return pool;
}

async function initDb() {
  try {
    const pool = await getPool();
    if (!pool) {
      console.log('⚠️ Cannot initialize DB: pool not available');
      return false;
    }
    
    console.log('📋 Creating table if not exists...');

    await pool.query(`CREATE TABLE IF NOT EXISTS app_users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      login VARCHAR(128) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      password_salt VARCHAR(64) NOT NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'viewer',
      permissions_json JSON NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_app_users_login_active (login, is_active),
      INDEX idx_app_users_role (role)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);

    await pool.query(`CREATE TABLE IF NOT EXISTS nrp_records (
      display_number VARCHAR(128) PRIMARY KEY,
      place_name TEXT,
      address TEXT,
      vending_type TEXT,
      cells_total VARCHAR(64),
      last_disconnection VARCHAR(128),
      days_offline VARCHAR(64),
      franchisee_name TEXT,
      b2b VARCHAR(255),
      reason TEXT,
      tracker TEXT,
      status VARCHAR(128),
      processing_status VARCHAR(32) NOT NULL DEFAULT 'new',
      report_date VARCHAR(128),
      is_new TINYINT(1) NOT NULL DEFAULT 0,
      is_important TINYINT(1) NOT NULL DEFAULT 0,
      is_tracker_task TINYINT(1) NOT NULL DEFAULT 0,
      is_observed TINYINT(1) NOT NULL DEFAULT 0,
      created_by VARCHAR(128),
      deleted_at VARCHAR(128),
      deleted_by VARCHAR(128),
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);

    const [appUserRoleColumns] = await pool.query("SHOW COLUMNS FROM app_users LIKE 'role'");
    if (!appUserRoleColumns.length) {
      await pool.query("ALTER TABLE app_users ADD COLUMN role VARCHAR(32) NOT NULL DEFAULT 'viewer' AFTER password_salt");
    }

    const [appUserPermissionColumns] = await pool.query("SHOW COLUMNS FROM app_users LIKE 'permissions_json'");
    if (!appUserPermissionColumns.length) {
      await pool.query("ALTER TABLE app_users ADD COLUMN permissions_json JSON NULL AFTER role");
    }

    const [nrpProcessingStatusColumns] = await pool.query("SHOW COLUMNS FROM nrp_records LIKE 'processing_status'");
    if (!nrpProcessingStatusColumns.length) {
      await pool.query("ALTER TABLE nrp_records ADD COLUMN processing_status VARCHAR(32) NOT NULL DEFAULT 'new' AFTER status");
    }

    const [nrpDeletedAtColumns] = await pool.query("SHOW COLUMNS FROM nrp_records LIKE 'deleted_at'");
    if (!nrpDeletedAtColumns.length) {
      await pool.query("ALTER TABLE nrp_records ADD COLUMN deleted_at VARCHAR(128) NULL AFTER created_by");
    }

    const [nrpDeletedByColumns] = await pool.query("SHOW COLUMNS FROM nrp_records LIKE 'deleted_by'");
    if (!nrpDeletedByColumns.length) {
      await pool.query("ALTER TABLE nrp_records ADD COLUMN deleted_by VARCHAR(128) NULL AFTER deleted_at");
    }

    const [nrpCreatedByColumns] = await pool.query("SHOW COLUMNS FROM nrp_records LIKE 'created_by'");
    if (!nrpCreatedByColumns.length) {
      await pool.query('ALTER TABLE nrp_records ADD COLUMN created_by VARCHAR(128) NULL AFTER is_observed');
    }
    

    await pool.query(`CREATE TABLE IF NOT EXISTS compensations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      compensation_date DATE NOT NULL,
      fio VARCHAR(255) NOT NULL,
      reason VARCHAR(128) NOT NULL,
      specialization VARCHAR(128) NOT NULL,
      amount DECIMAL(12,2) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_compensations_date (compensation_date),
      INDEX idx_compensations_fio (fio),
      INDEX idx_compensations_date_fio_reason (compensation_date, fio, reason)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);


    await pool.query(`CREATE TABLE IF NOT EXISTS red_list_performers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      fio VARCHAR(255) NOT NULL,
      reason TEXT NOT NULL,
      specialization VARCHAR(128) NOT NULL,
      indicator VARCHAR(32) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_red_list_indicator (indicator),
      INDEX idx_red_list_specialization (specialization),
      INDEX idx_red_list_fio (fio)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);


    await pool.query(`CREATE TABLE IF NOT EXISTS consumables_records (
      id INT AUTO_INCREMENT PRIMARY KEY,
      fio VARCHAR(255) NOT NULL,
      item_name VARCHAR(255) NOT NULL,
      quantity DECIMAL(12,2) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'issued',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_consumables_status (status),
      INDEX idx_consumables_fio (fio),
      INDEX idx_consumables_item_name (item_name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);


    await pool.query(`CREATE TABLE IF NOT EXISTS audit_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      entity_type VARCHAR(64) NOT NULL,
      entity_id VARCHAR(128),
      action VARCHAR(64) NOT NULL,
      created_by VARCHAR(128),
      before_json JSON NULL,
      after_json JSON NULL,
      changes_json JSON NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_audit_entity (entity_type, entity_id),
      INDEX idx_audit_created_at (created_at),
      INDEX idx_audit_created_by (created_by)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);

    await pool.query(`CREATE TABLE IF NOT EXISTS salary_settings (
      id TINYINT PRIMARY KEY DEFAULT 1,
      engineering_rate DECIMAL(12,2) NOT NULL DEFAULT 600,
      iot_rate DECIMAL(12,2) NOT NULL DEFAULT 1000,
      mover_rate DECIMAL(12,2) NOT NULL DEFAULT 200,
      courier_rate DECIMAL(12,2) NOT NULL DEFAULT 85,
      mover_fixed_pay DECIMAL(12,2) NOT NULL DEFAULT 3000,
      mover_fixed_min INT NOT NULL DEFAULT 11,
      mover_fixed_max INT NOT NULL DEFAULT 15,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);

    const [auditChangesColumns] = await pool.query("SHOW COLUMNS FROM audit_logs LIKE 'changes_json'");
    if (!auditChangesColumns.length) {
      await pool.query("ALTER TABLE audit_logs ADD COLUMN changes_json JSON NULL AFTER after_json");
    }

    await pool.query(`INSERT INTO salary_settings (id) VALUES (1) ON DUPLICATE KEY UPDATE id = id`);
    console.log('✅ Database initialized successfully');
    return true;
  } catch (error) {
    console.error('❌ Error initializing database:', error.message);
    return false;
  }
}

module.exports = { getPool, initDb, hasConfig };