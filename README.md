# RED: Book Reviews API

An Express API for storing book reviews, with Google Sheets as the database.
Books and users live in spreadsheet tabs; reviews are a JSON object keyed by
username inside the book row. Authentication uses short-lived JWTs.

The React client in `client/` is still the Create React App starter screen: it
fetches `/api` and renders a list of usernames. There is no `GET /api` route on
the server, so that request 404s and the page stays on "Loading...". **The client
does not implement the review flow.** The API is the finished part of this
project.

## API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/books` | none | All books with their reviews |
| `GET` | `/api/books/isbn/:isbn` | none | One book by ISBN |
| `GET` | `/api/books/author/:author` | none | Books by author |
| `GET` | `/api/books/title/:title` | none | Books by title |
| `GET` | `/api/books/review/:isbn` | none | Reviews for one book |
| `POST` | `/api/register` | none | Same handler as `/auth/register` |
| `POST` | `/auth/register` | none | Create a user |
| `POST` | `/auth/login` | none | Returns `{ token }` |
| `PUT` | `/auth/review/:isbn` | Bearer | Add or replace your review |
| `DELETE` | `/auth/review/:isbn` | Bearer | Remove your review |

Authenticated calls send `Authorization: Bearer <token>`. Tokens are HS256,
expire after one hour, and carry only the username. The original raw-token
header without the `Bearer ` prefix is still accepted.

Validation, as enforced in `server/router/auth_users.js`:

- Usernames: 1–64 characters from `A-Z a-z 0-9 _ -`.
- Passwords: 8–72 UTF-8 bytes (the bcrypt input limit).
- Reviews: non-empty text, at most 10 000 characters.
- Request bodies: capped at 32 KB by `express.json`.

## Data model

Google Sheets is the store; there is no Mongo, Postgres or ORM.

| Tab | Range | Columns |
| --- | --- | --- |
| `booksdb` | `A2:F` | ISBN, title, author, genre, year, reviews JSON |
| `usersdb` | `A2:D` | username, bcrypt hash, email, full name |

Reviews are written back to the whole `booksdb!F<row>` cell, so a review update
is a read-modify-write of that single cell.

## Run locally

Node.js 20 or newer.

```bash
git clone https://github.com/imanewkm/RED_BookReviews.git
cd RED_BookReviews/server
npm ci
cp .env.example .env
```

Fill `.env`:

```bash
JWT_SECRET=<64 hex chars>
PORT=5000
BOOKS_SHEET_ID=<spreadsheet id>
USERS_SHEET_ID=<spreadsheet id>
GOOGLE_SHEET_CREDENTIALS=<absolute path to service-account JSON>
```

Generate the secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`JWT_SECRET` must be exactly 64 hexadecimal characters, and startup refuses a
missing or weak value. Share only the required spreadsheets with the service
account; never make the users tab public. Both tabs may live in one spreadsheet
by setting both IDs to the same value.

```bash
npm start    # http://localhost:5000
npm test     # 19 tests, isolated in-memory Sheets responses
```

The client, when you want the starter screen:

```bash
cd ../client
npm install
npm start    # http://localhost:3000, proxies /api to :5000
```

## Security notes

- The previously tracked `.env` and the predictable JWT fallback secret are
  removed. Deleting them from the latest commit does not erase Git history;
  treat any published value as exposed. If a deployment used them, replace the
  JWT secret and restart so old tokens stop authenticating.
- `SESSION_SECRET` is unused; the session middleware was removed, so legacy
  cookies are ignored.
- No Google private key was found in the reviewed environment file. If a
  credential JSON was ever published elsewhere, revoke that key in Google Cloud.
  Sheet IDs alone are not authentication, but sharing permissions still matter.
- Use HTTPS in any deployment. Tokens are bearer credentials and travel in a
  header.

## Limitations

This is a learning project, not a production authentication service:

- No login rate limiting or account lockout.
- No refresh tokens or revocation list; a token stays valid until it expires.
- Concurrent writes to the same review cell can overwrite each other.
- The React client is a scaffold that cannot talk to this API yet, so the review
  UI must be built before this is usable by anyone but an API client.
- No pagination on book listings; every request reads the full sheet.

## Credits

`googleapis` for Sheets access, `bcrypt` for password hashing, `jsonwebtoken`
for tokens.
