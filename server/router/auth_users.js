const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { jwtSecret } = require('../config');
const { getUsers, addUser, getBooks, updateBookReviews } = require('../services/googleSheetService');
const regd_users = express.Router();

const validUsername = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
const validPassword = value => typeof value === 'string' && Buffer.byteLength(value, 'utf8') >= 8 && Buffer.byteLength(value, 'utf8') <= 72;

regd_users.post('/login', async (req, res, next) => {
    const { username, password } = req.body || {};
    if (!validUsername(username) || !validPassword(password)) {
        return res.status(400).json({ message: 'Valid username and password are required' });
    }
    try {
        const users = await getUsers();
        const user = users.find(user => user.username === username);
        if (!user || !await bcrypt.compare(password, user.password)) {
            return res.status(401).json({ message: 'Invalid username or password' });
        }
        const token = jwt.sign({ username }, jwtSecret, { algorithm: 'HS256', expiresIn: '1h' });
        return res.json({ message: 'Login successful', token });
    } catch (error) {
        next(error);
    }
});

regd_users.post('/register', async (req, res, next) => {
    const { username, password, email, fullName } = req.body || {};
    if (!validUsername(username) || !validPassword(password) ||
        typeof email !== 'string' || !email.trim() || email.length > 254 ||
        typeof fullName !== 'string' || !fullName.trim() || fullName.length > 200) {
        return res.status(400).json({ message: 'Valid username, password, email and full name are required' });
    }
    try {
        const users = await getUsers();
        if (users.some(user => user.username === username || user.email === email)) {
            return res.status(400).json({ message: 'Username or email already exists' });
        }
        const hashedPassword = await bcrypt.hash(password, 10);
        await addUser({ username, password: hashedPassword, email, fullName });
        return res.status(201).json({ message: 'User registered successfully' });
    } catch (error) {
        next(error);
    }
});

regd_users.use('/review/:isbn', (req, res, next) => {
    const header = req.get('authorization');
    if (!header) return res.status(401).json({ message: 'Token is required' });
    const token = header.startsWith('Bearer ') ? header.slice(7) : header;
    try {
        const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
        if (!validUsername(payload.username) || !Number.isFinite(payload.exp)) {
            return res.status(401).json({ message: 'Invalid token' });
        }
        req.username = payload.username;
        next();
    } catch {
        return res.status(401).json({ message: 'Invalid token' });
    }
});

regd_users.put('/review/:isbn', async (req, res, next) => {
    const { review } = req.body || {};
    if (typeof review !== 'string' || !review.trim() || review.length > 10000) {
        return res.status(400).json({ message: 'Review must be non-empty text up to 10000 characters' });
    }
    try {
        const books = await getBooks();
        const book = books.find(book => book.isbn === req.params.isbn);
        if (!book) return res.status(404).json({ message: 'Book not found' });
        const reviews = { ...book.reviews, [req.username]: review };
        await updateBookReviews(req.params.isbn, reviews);
        return res.json({ message: 'Review added/modified successfully' });
    } catch (error) {
        next(error);
    }
});

regd_users.delete('/review/:isbn', async (req, res, next) => {
    try {
        const books = await getBooks();
        const book = books.find(book => book.isbn === req.params.isbn);
        if (!book || !book.reviews || !Object.hasOwn(book.reviews, req.username)) {
            return res.status(404).json({ message: 'Review not found' });
        }
        const reviews = { ...book.reviews };
        delete reviews[req.username];
        await updateBookReviews(req.params.isbn, reviews);
        return res.json({ message: 'Review deleted successfully' });
    } catch (error) {
        next(error);
    }
});

module.exports = regd_users;
