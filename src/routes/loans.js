const express = require('express');
const conn = require('../../db/database');

const apiRouter = express.Router();

// GET /loans
// Return all loans. Optional query param: ?returned=true|false
// (filter by whether returned_at is set)
apiRouter.get('/', (req, res) => {
  const { returned } = req.query;
  let borrowingsList;
  if (returned === 'true') {
    borrowingsList = conn.prepare('SELECT * FROM loans WHERE returned_at IS NOT NULL').all();
  } else if (returned === 'false') {
    borrowingsList = conn.prepare('SELECT * FROM loans WHERE returned_at IS NULL').all();
  } else {
    borrowingsList = conn.prepare('SELECT * FROM loans').all();
  }
  res.json(borrowingsList);
});

// GET /loans/:id
// Return a single loan including book info. 404 if not found.
apiRouter.get('/:id', (req, res) => {
  const borrowing = conn.prepare('SELECT * FROM loans WHERE id = ?').get(req.params.id);
  if (!borrowing) {
    return res.status(404).json({ error: 'Loan not found' });
  }
  const volume = conn.prepare('SELECT * FROM books WHERE id = ?').get(borrowing.book_id);
  res.json({ ...borrowing, book: volume });
});

// POST /loans
// Check out a book. Body: { book_id, borrower_name }
// 404 if book not found.
// 409 if the book is already on active loan (returned_at IS NULL).
// Respond 201 with the created loan.
apiRouter.post('/', (req, res) => {
  const { book_id, borrower_name } = req.body;
  if (!book_id || !borrower_name) {
    return res.status(400).json({ error: 'book_id and borrower_name are required' });
  }

  const volume = conn.prepare('SELECT * FROM books WHERE id = ?').get(book_id);
  if (!volume) {
    return res.status(404).json({ error: 'Book not found' });
  }

  const currentBorrowing = conn.prepare('SELECT * FROM loans WHERE book_id = ? AND returned_at IS NULL').get(book_id);
  if (currentBorrowing) {
    return res.status(409).json({ error: 'Book is already on active loan' });
  }

  const currentDate = new Date().toISOString().split('T')[0];
  const info = conn.prepare('INSERT INTO loans (book_id, borrower_name, loaned_at) VALUES (?, ?, ?)').run(book_id, borrower_name, currentDate);
  const createdBorrowing = conn.prepare('SELECT * FROM loans WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(createdBorrowing);
});

// PATCH /loans/:id/return
// Mark a loan as returned (set returned_at = today).
// 404 if loan not found. 409 if already returned.
// Respond 200 with the updated loan.
apiRouter.patch('/:id/return', (req, res) => {
  const borrowing = conn.prepare('SELECT * FROM loans WHERE id = ?').get(req.params.id);
  if (!borrowing) {
    return res.status(404).json({ error: 'Loan not found' });
  }
  if (borrowing.returned_at !== null) {
    return res.status(409).json({ error: 'Loan already returned' });
  }

  const currentDate = new Date().toISOString().split('T')[0];
  conn.prepare('UPDATE loans SET returned_at = ? WHERE id = ?').run(currentDate, req.params.id);
  const updatedBorrowing = conn.prepare('SELECT * FROM loans WHERE id = ?').get(req.params.id);
  res.json(updatedBorrowing);
});

module.exports = apiRouter;
