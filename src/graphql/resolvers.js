const { GraphQLError } = require('graphql');
const conn = require('../../db/database');

const resolvers = {
  Query: {
    authors: (_, { limit, offset }) => {
      let sql = 'SELECT * FROM authors';
      const sqlParams = [];
      if (limit !== undefined) {
        sql += ' LIMIT ?';
        sqlParams.push(limit);
      }
      if (offset !== undefined) {
        sql += ' OFFSET ?';
        sqlParams.push(offset);
      }
      return conn.prepare(sql).all(...sqlParams);
    },
    author: (_, { id }) => {
      return conn.prepare('SELECT * FROM authors WHERE id = ?').get(id) || null;
    },
    books: (_, { authorId, limit, offset }) => {
      let sql = 'SELECT * FROM books';
      const sqlParams = [];
      if (authorId) {
        sql += ' WHERE author_id = ?';
        sqlParams.push(authorId);
      }
      if (limit !== undefined) {
        sql += ' LIMIT ?';
        sqlParams.push(limit);
      }
      if (offset !== undefined) {
        sql += ' OFFSET ?';
        sqlParams.push(offset);
      }
      return conn.prepare(sql).all(...sqlParams);
    },
    book: (_, { id }) => {
      return conn.prepare('SELECT * FROM books WHERE id = ?').get(id) || null;
    },
    loans: (_, { returned }) => {
      if (returned === true) {
        return conn.prepare('SELECT * FROM loans WHERE returned_at IS NOT NULL').all();
      } else if (returned === false) {
        return conn.prepare('SELECT * FROM loans WHERE returned_at IS NULL').all();
      }
      return conn.prepare('SELECT * FROM loans').all();
    },
    loan: (_, { id }) => {
      return conn.prepare('SELECT * FROM loans WHERE id = ?').get(id) || null;
    }
  },
  Mutation: {
    createAuthor: (_, { name, bio }) => {
      const stmt = conn.prepare('INSERT INTO authors (name, bio) VALUES (?, ?)');
      const result = stmt.run(name, bio || null);
      return conn.prepare('SELECT * FROM authors WHERE id = ?').get(result.lastInsertRowid);
    },
    updateAuthor: (_, { id, name, bio }) => {
      const existing = conn.prepare('SELECT * FROM authors WHERE id = ?').get(id);
      if (!existing) return null;

      const newName = name !== undefined ? name : existing.name;
      const newBio = bio !== undefined ? bio : existing.bio;

      conn.prepare('UPDATE authors SET name = ?, bio = ? WHERE id = ?').run(newName, newBio, id);
      return conn.prepare('SELECT * FROM authors WHERE id = ?').get(id);
    },
    deleteAuthor: (_, { id }) => {
      const existing = conn.prepare('SELECT * FROM authors WHERE id = ?').get(id);
      if (!existing) return false;
      conn.prepare('DELETE FROM authors WHERE id = ?').run(id);
      return true;
    },
    createBook: (_, { title, year, authorId }) => {
      const writer = conn.prepare('SELECT * FROM authors WHERE id = ?').get(authorId);
      if (!writer) {
        throw new GraphQLError(`Author with id ${authorId} does not exist`);
      }
      const stmt = conn.prepare('INSERT INTO books (title, year, author_id) VALUES (?, ?, ?)');
      const result = stmt.run(title, year || null, authorId);
      return conn.prepare('SELECT * FROM books WHERE id = ?').get(result.lastInsertRowid);
    },
    updateBook: (_, { id, title, year, authorId }) => {
      const existing = conn.prepare('SELECT * FROM books WHERE id = ?').get(id);
      if (!existing) return null;

      const newTitle = title !== undefined ? title : existing.title;
      const newYear = year !== undefined ? year : existing.year;
      const newWriterId = authorId !== undefined ? authorId : existing.author_id;

      if (authorId !== undefined) {
        const writer = conn.prepare('SELECT * FROM authors WHERE id = ?').get(authorId);
        if (!writer) {
          throw new GraphQLError(`Author with id ${authorId} does not exist`);
        }
      }

      conn.prepare('UPDATE books SET title = ?, year = ?, author_id = ? WHERE id = ?').run(newTitle, newYear, newWriterId, id);
      return conn.prepare('SELECT * FROM books WHERE id = ?').get(id);
    },
    deleteBook: (_, { id }) => {
      const existing = conn.prepare('SELECT * FROM books WHERE id = ?').get(id);
      if (!existing) return false;
      conn.prepare('DELETE FROM books WHERE id = ?').run(id);
      return true;
    },
    checkoutBook: (_, { bookId, borrowerName }) => {
      const volume = conn.prepare('SELECT * FROM books WHERE id = ?').get(bookId);
      if (!volume) {
        throw new GraphQLError(`Book with id ${bookId} does not exist`);
      }
      const currentBorrowing = conn.prepare('SELECT * FROM loans WHERE book_id = ? AND returned_at IS NULL').get(bookId);
      if (currentBorrowing) {
        throw new GraphQLError(`Book with id ${bookId} is already on active loan`);
      }
      const loanTimestamp = new Date().toISOString();
      const stmt = conn.prepare('INSERT INTO loans (book_id, borrower_name, loaned_at) VALUES (?, ?, ?)');
      const result = stmt.run(bookId, borrowerName, loanTimestamp);
      return conn.prepare('SELECT * FROM loans WHERE id = ?').get(result.lastInsertRowid);
    },
    returnBook: (_, { loanId }) => {
      const borrowing = conn.prepare('SELECT * FROM loans WHERE id = ?').get(loanId);
      if (!borrowing) {
        throw new GraphQLError(`Loan with id ${loanId} does not exist`);
      }
      if (borrowing.returned_at) {
        throw new GraphQLError(`Loan with id ${loanId} is already returned`);
      }
      const returnTimestamp = new Date().toISOString();
      conn.prepare('UPDATE loans SET returned_at = ? WHERE id = ?').run(returnTimestamp, loanId);
      return conn.prepare('SELECT * FROM loans WHERE id = ?').get(loanId);
    }
  },
  Author: {
    books: (parent) => {
      return conn.prepare('SELECT * FROM books WHERE author_id = ?').all(parent.id);
    }
  },
  Book: {
    author: (parent) => {
      return conn.prepare('SELECT * FROM authors WHERE id = ?').get(parent.author_id);
    },
    activeLoans: (parent) => {
      return conn.prepare('SELECT * FROM loans WHERE book_id = ? AND returned_at IS NULL').all(parent.id);
    }
  },
  Loan: {
    book: (parent) => {
      return conn.prepare('SELECT * FROM books WHERE id = ?').get(parent.book_id);
    },
    borrowerName: (parent) => parent.borrower_name,
    loanedAt: (parent) => parent.loaned_at,
    returnedAt: (parent) => parent.returned_at
  }
};

module.exports = resolvers;
