const express = require('express');
const conn = require('../../db/database');

const apiRouter = express.Router();

// GET /books
// Return all books. Optional query param: ?author_id=<id>
apiRouter.get('/', (req, res) => {
  const { author_id } = req.query;
  let volumes;
  if (author_id) {
    volumes = conn.prepare('SELECT * FROM books WHERE author_id = ?').all(author_id);
  } else {
    volumes = conn.prepare('SELECT * FROM books').all();
  }

  volumes = volumes.map(volume => {
    const writer = conn.prepare('SELECT * FROM authors WHERE id = ?').get(volume.author_id);
    return { ...volume, author: writer };
  });

  res.json(volumes);
});

// GET /books/:id
// Return a single book including its author info. 404 if not found.
apiRouter.get('/:id', (req, res) => {
  const volume = conn.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
  if (!volume) {
    return res.status(404).json({ error: 'Book not found' });
  }
  const writer = conn.prepare('SELECT * FROM authors WHERE id = ?').get(volume.author_id);
  res.json({ ...volume, author: writer });
});

// POST /books
// Create a new book. Body: { title, year?, author_id }
// Respond 201 with the created book. 404 if author_id does not exist.
apiRouter.post('/', (req, res) => {
  const { title, year, author_id } = req.body;
  if (!title || !author_id) {
    return res.status(400).json({ error: 'Title and author_id are required' });
  }
  const writer = conn.prepare('SELECT * FROM authors WHERE id = ?').get(author_id);
  if (!writer) {
    return res.status(404).json({ error: 'Author not found' });
  }

  const info = conn.prepare('INSERT INTO books (title, year, author_id) VALUES (?, ?, ?)').run(title, year || null, author_id);
  const createdVolume = conn.prepare('SELECT * FROM books WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(createdVolume);
});

// PATCH /books/:id
// Update title, year, or author_id. Body: { title?, year?, author_id? }
// Respond 200 with the updated book. 404 if not found.
apiRouter.patch('/:id', (req, res) => {
  const { title, year, author_id } = req.body;
  const volume = conn.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
  if (!volume) {
    return res.status(404).json({ error: 'Book not found' });
  }

  const newTitleVal = title !== undefined ? title : volume.title;
  const newYearVal = year !== undefined ? year : volume.year;
  const newWriterId = author_id !== undefined ? author_id : volume.author_id;

  if (author_id !== undefined) {
    const writer = conn.prepare('SELECT * FROM authors WHERE id = ?').get(newWriterId);
    if (!writer) {
      return res.status(404).json({ error: 'Author not found' });
    }
  }

  conn.prepare('UPDATE books SET title = ?, year = ?, author_id = ? WHERE id = ?').run(newTitleVal, newYearVal, newWriterId, req.params.id);
  const updatedVolume = conn.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
  res.json(updatedVolume);
});

// DELETE /books/:id
// Delete a book. 204 on success. 404 if not found.
apiRouter.delete('/:id', (req, res) => {
  const volume = conn.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
  if (!volume) {
    return res.status(404).json({ error: 'Book not found' });
  }
  conn.prepare('DELETE FROM books WHERE id = ?').run(req.params.id);
  res.status(204).send();
});

module.exports = apiRouter;
