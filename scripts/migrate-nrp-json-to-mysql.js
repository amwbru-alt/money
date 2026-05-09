async function run() {
  process.env.ALLOW_JSON_FALLBACK = process.env.ALLOW_JSON_FALLBACK || 'true';
  process.env.NODE_ENV = process.env.NODE_ENV || 'development';

  const isDryRun = process.argv.includes('--dry-run');
  const { readNrpRecords, saveNrpRecords } = require('../services/nrpService');

  const records = await readNrpRecords({ includeDeleted: true });
  if (!records.length) {
    console.log('No JSON NRP records found to migrate.');
    return;
  }

  if (isDryRun) {
    console.log(`[dry-run] Found ${records.length} NRP records ready for migration.`);
    return;
  }

  await saveNrpRecords(records);
  console.log(`Migrated ${records.length} NRP records to MySQL.`);
}

run().catch((error) => {
  console.error('Migration failed:', error.message);
  process.exit(1);
});
