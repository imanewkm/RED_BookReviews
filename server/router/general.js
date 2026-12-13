const express = require('express');
const { getBooks } = require('../services/googleSheetService');
const authRoutes = require('./auth_users');
const generalRouter = express.Router();


// Get all books
generalRouter.get('/books', async (req, res) => {
    try {
        const books = await getBooks(); // Fetch books from Google Sheets
        res.status(200).json(books);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching books' });
    }
});

// Keep the existing registration URL on the shared validation and hashing path.
generalRouter.post('/register', authRoutes);

// Get book details by ISBN
generalRouter.get('/books/isbn/:isbn', async (req, res) => {
    const { isbn } = req.params;
    const books = await getBooks(); // Fetch books from Google Sheets
    const book = books.find(b => b.isbn === isbn);

    if (book) {
        res.status(200).json(book);
    } else {
        res.status(404).json({ message: "Book not found" });
    }
});

// Get book details by author
generalRouter.get('/books/author/:author', async (req, res) => {
    const { author } = req.params;
    const books = await getBooks(); // Fetch books from Google Sheets
    const booksByAuthor = books.filter(book => book.author === author);

    if (booksByAuthor.length > 0) {
        res.status(200).json(booksByAuthor);
    } else {
        res.status(404).json({ message: "No books found by this author" });
    }
});

// Get book details by title
generalRouter.get('/books/title/:title', async (req, res) => {
    const { title } = req.params;
    const books = await getBooks(); // Fetch books from Google Sheets
    const booksByTitle = books.filter(book => book.title === title);

    if (booksByTitle.length > 0) {
        res.status(200).json(booksByTitle);
    } else {
        res.status(404).json({ message: "No books found with this title" });
    }
});

// Get reviews for a book by ISBN
generalRouter.get('/books/review/:isbn', async (req, res) => {
    const { isbn } = req.params;
    const books = await getBooks(); // Fetch books from Google Sheets
    const book = books.find(b => b.isbn === isbn);

    if (book && book.reviews) {
        res.status(200).json(book.reviews);
    } else {
        res.status(404).json({ message: "No reviews found for this book" });
    }
});

// Export router
module.exports = generalRouter;
