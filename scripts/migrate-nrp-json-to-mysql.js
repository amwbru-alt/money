const { readNrpRecords, saveNrpRecords } = require('../services/nrpService');

async function run() {
  process.env.ALLOW_JSON_FALLBACK = 'true';
  const records = await readNrpRecords({ includeDeleted: true });
  if (!records.length) {
    console.log('No JSON NRP records found to migrate.');
    return;
  }
  await saveNrpRecords(records);
  console.log(`Migrated ${records.length} NRP records to MySQL.`);
}

run().catch((error) => {
  console.error('Migration failed:', error.message);
  process.exit(1);
});
