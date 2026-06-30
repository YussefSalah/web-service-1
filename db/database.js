const SqliteDriver = require('better-sqlite3');
const pathResolver = require('path');

const conn = new SqliteDriver(pathResolver.join(__dirname, 'library.db'));

conn.pragma('journal_mode = WAL');
conn.pragma('foreign_keys = ON');

module.exports = conn;
