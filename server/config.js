const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const jwtSecret = process.env.JWT_SECRET || '';
if (!/^[a-f0-9]{64}$/i.test(jwtSecret) || new Set(jwtSecret.toLowerCase()).size < 8) {
    throw new Error('JWT_SECRET must be 64 hexadecimal characters generated from 32 random bytes');
}

for (const name of ['BOOKS_SHEET_ID', 'USERS_SHEET_ID', 'GOOGLE_SHEET_CREDENTIALS']) {
    if (!process.env[name]?.trim()) throw new Error(`${name} is required`);
}

module.exports = {
    jwtSecret,
    booksSheetId: process.env.BOOKS_SHEET_ID.trim(),
    usersSheetId: process.env.USERS_SHEET_ID.trim(),
    credentialsFile: path.resolve(__dirname, process.env.GOOGLE_SHEET_CREDENTIALS.trim()),
};
