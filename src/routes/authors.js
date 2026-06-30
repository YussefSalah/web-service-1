const express = require('express');
const conn = require('../../db/database');

const apiRouter = express.Router();

// GET /authors
// Return all authors.
apiRouter.get('/', (req, res) => {
  const writersList = conn.prepare('SELECT * FROM authors').all();
  res.json(writersList);
});

// GET /authors/:id
// Return a single author. 404 if not found.
apiRouter.get('/:id', (req, res) => {
  const writer = conn.prepare('SELECT * FROM authors WHERE id = ?').get(req.params.id);
  if (!writer) {
    return res.status(404).json({ error: 'Author not found' });
  }
  res.json(writer);
});

// POST /authors
// Create a new author. Body: { name, bio? }
// Respond 201 with the created author.
apiRouter.post('/', (req, res) => {
  const { name, bio } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Name is required' });
  }
  const info = conn.prepare('INSERT INTO authors (name, bio) VALUES (?, ?)').run(name, bio || null);
  const createdWriter = conn.prepare('SELECT * FROM authors WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(createdWriter);
});

// PATCH /authors/:id
// Update name and/or bio. Body: { name?, bio? }
// Respond 200 with the updated author. 404 if not found.
apiRouter.patch('/:id', (req, res) => {
  const { name, bio } = req.body;
  const writer = conn.prepare('SELECT * FROM authors WHERE id = ?').get(req.params.id);
  if (!writer) {
    return res.status(404).json({ error: 'Author not found' });
  }

  const newNameVal = name !== undefined ? name : writer.name;
  const newBioVal = bio !== undefined ? bio : writer.bio;

  conn.prepare('UPDATE authors SET name = ?, bio = ? WHERE id = ?').run(newNameVal, newBioVal, req.params.id);
  const updatedWriter = conn.prepare('SELECT * FROM authors WHERE id = ?').get(req.params.id);
  res.json(updatedWriter);
});

// DELETE /authors/:id
// Delete an author and their books (cascade). 204 on success. 404 if not found.
apiRouter.delete('/:id', (req, res) => {
  const writer = conn.prepare('SELECT * FROM authors WHERE id = ?').get(req.params.id);
  if (!writer) {
    return res.status(404).json({ error: 'Author not found' });
  }
  conn.prepare('DELETE FROM authors WHERE id = ?').run(req.params.id);
  res.status(204).send();
});

// GET /authors/:id/books
// Return all books by this author. 404 if author not found.
apiRouter.get('/:id/books', (req, res) => {
  const writer = conn.prepare('SELECT * FROM authors WHERE id = ?').get(req.params.id);
  if (!writer) {
    return res.status(404).json({ error: 'Author not found' });
  }
  const volumes = conn.prepare('SELECT * FROM books WHERE author_id = ?').all(req.params.id);
  res.json(volumes);
});

module.exports = apiRouter;
