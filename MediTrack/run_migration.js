const {Client} = require('pg');
const fs = require('fs');
const path = require('path');

const host = process.env.SUPABASE_DB_HOST;
const password = process.env.SUPABASE_DB_PASSWORD;
const user = process.env.SUPABASE_DB_USER || 'postgres';
const database = process.env.SUPABASE_DB_NAME || 'postgres';
const migrationFile =
  process.argv[2] || '20260917000000_init.sql';

if (!host || !password) {
  console.error(
    'Missing SUPABASE_DB_HOST or SUPABASE_DB_PASSWORD environment variables.',
  );
  process.exit(1);
}

const client = new Client({
  host,
  port: 5432,
  user,
  password,
  database,
  ssl: {rejectUnauthorized: false},
});

async function run() {
  try {
    console.log('Connecting to Supabase...');
    await client.connect();
    console.log(`Connected. Executing ${migrationFile}...`);
    const sql = fs.readFileSync(
      path.join(__dirname, '..', 'supabase', 'migrations', migrationFile),
      'utf8',
    );
    await client.query(sql);
    console.log('Migration executed successfully!');
  } catch (e) {
    console.error('Migration Failed:', e.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

run();
