const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
});

pool.on('error', (err) => {
  console.error('[db] unexpected pg client error', err);
});

module.exports = { pool };
