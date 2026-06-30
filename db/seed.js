const conn = require('./database');

conn.exec(`
  DROP TABLE IF EXISTS loans;
  DROP TABLE IF EXISTS books;
  DROP TABLE IF EXISTS authors;

  CREATE TABLE authors (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    name    TEXT NOT NULL,
    bio     TEXT
  );

  CREATE TABLE books (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    title     TEXT NOT NULL,
    year      INTEGER,
    author_id INTEGER NOT NULL,
    FOREIGN KEY (author_id) REFERENCES authors(id) ON DELETE CASCADE
  );

  CREATE TABLE loans (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id        INTEGER NOT NULL,
    borrower_name  TEXT NOT NULL,
    loaned_at      TEXT NOT NULL DEFAULT (date('now')),
    returned_at    TEXT,
    FOREIGN KEY (book_id) REFERENCES books(id)
  );
`);

const insertWriter = conn.prepare('INSERT INTO authors (name, bio) VALUES (?, ?)');
const insertVolume = conn.prepare('INSERT INTO books (title, year, author_id) VALUES (?, ?, ?)');
const insertBorrow = conn.prepare('INSERT INTO loans (book_id, borrower_name, loaned_at) VALUES (?, ?, ?)');

const writer1 = insertWriter.run('George Orwell',  'English novelist best known for dystopian fiction.');
const writer2 = insertWriter.run('J.K. Rowling',   'British author of the Harry Potter series.');
const writer3 = insertWriter.run('Frank Herbert',  'American science fiction author.');

const vol1984     = insertVolume.run('1984',                                        1949, writer1.lastInsertRowid);
const volFarm     = insertVolume.run('Animal Farm',                                 1945, writer1.lastInsertRowid);
const volHPStone  = insertVolume.run("Harry Potter and the Philosopher's Stone",    1997, writer2.lastInsertRowid);
const volHPSecret = insertVolume.run('Harry Potter and the Chamber of Secrets',     1998, writer2.lastInsertRowid);
const volDune     = insertVolume.run('Dune',                                        1965, writer3.lastInsertRowid);

insertBorrow.run(vol1984.lastInsertRowid, 'Alice Johnson', '2024-01-10');
insertBorrow.run(volHPStone.lastInsertRowid,  'Bob Smith',     '2024-01-15');

console.log('Database seeded successfully.');
