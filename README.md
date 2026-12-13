# **Book Review Fullstack Application**

## **Project Overview**

This is a full-stack web application designed for users to submit and browse book reviews. Users can provide detailed feedback on various aspects of a book, including setting, plot, characters, style, and engagement. The app also allows users to rate books, upload book cover images, and share their favorite quotes or memorable moments.

The frontend is built using **React.js** for a dynamic user interface, while the backend uses **Node.js** with **Express.js** for handling server-side logic and API requests.

## **Features**

- **User Book Review Submission:**
  - Users can submit book reviews by entering the book title, rating different aspects, adding text-based thoughts, and uploading a book cover image.
  
- **Star Ratings:**
  - 5-star rating system for different book aspects such as plot, setting, and characters.
  
- **Review Display:**
  - Each review page displays the book cover, user ratings, and their detailed thoughts.

- **Mobile-Responsive Design:**
  - The UI is responsive and adjusts for mobile, tablet, and desktop viewports.

## **Technologies Used**

### **Frontend (React.js)**
- **React.js**: A JavaScript library for building user interfaces.
- **CSS**: Styling for components and pages.
- **Axios**: For making HTTP requests from the frontend to the backend API.

### **Backend (Node.js/Express.js)**
- **Node.js**: Server-side JavaScript runtime.
- **Express.js**: A web framework for building API routes.


### **Third-Party Services**
- **Google Books API**: (Optional) for fetching book metadata.
- **Cloudinary**: (Optional) for storing book cover images.

## **Installation and Setup**

### **Backend Setup**
1. Clone the repository:
   ```bash
   git clone https://github.com/imanewkm/RED_BookReviews.git
   cd RED_BookReviews/server
   ```

2. Install backend dependencies:
   ```bash
   npm ci
   ```

3. Copy `.env.example` to `.env` in `server/` and fill in the required values. Generate a fresh JWT signing secret with:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   `JWT_SECRET` must be 64 hexadecimal characters (32 random bytes). Set `BOOKS_SHEET_ID`, `USERS_SHEET_ID`, and `GOOGLE_SHEET_CREDENTIALS` to a private service-account JSON file outside the checkout. Share only the required spreadsheets with that service account; never make the users sheet public. The books range is `booksdb!A2:F` (ISBN, title, author, genre, year, reviews JSON); users are `usersdb!A2:D` (username, bcrypt hash, email, full name). Both tabs may live in one spreadsheet by setting both IDs to the same value.

4. Run the backend server:
   ```bash
   npm start
   ```

Run backend regression checks with `npm test` (Node.js 20 or newer). Tests use isolated in-memory Sheets responses and never access your spreadsheets.

### Authentication and exposed configuration

The backend uses one-hour HS256 JWTs, not cookie sessions. `/auth/login` returns a token; send it as `Authorization: Bearer <token>` to `PUT` or `DELETE /auth/review/:isbn`. The original raw-token header remains accepted. Registration is available at `/auth/register` and `/api/register`; both require username, password, email, and full name. Usernames are 1–64 letters, numbers, underscores, or hyphens; passwords must be 8–72 UTF-8 bytes. Use HTTPS when deployed.

The previously tracked `.env` and predictable signing-secret fallbacks are removed. Startup refuses missing/invalid signing configuration. If any deployment used the exposed values, replace its JWT secret and restart it: old JWTs must no longer authenticate. `SESSION_SECRET` is no longer used; removing the unused session middleware means legacy cookies are ignored.

Deleting `.env` from the latest source does not erase Git history. Treat previously published credentials as exposed. No Google private key was found in the reviewed environment file; if a credential JSON was ever published elsewhere, revoke that service-account key in Google Cloud. Sheet IDs alone are not authentication, but spreadsheet sharing permissions still need review.

This remains a learning project, not a production-ready public authentication service: login rate limiting, deployment configuration, and concurrent Google Sheets writes need additional work before public use. The current React client is a scaffold and does not implement the authentication flow.

### **Frontend Setup**
1. Navigate to the frontend directory:
   ```bash
   cd ../client
   ```

2. Install frontend dependencies:
   ```bash
   npm install
   ```

3. Run the React development server:
   ```bash
   npm start
   ```

The React app should now be running at `http://localhost:3000`, while the backend runs on `http://localhost:5000` 

## **Learning Objectives**
- Building a full-stack application using **React.js** and **Node.js/Express.js**.
- Handling form submissions and managing state with **React**.
- Creating RESTful APIs with **Express.js** and connecting to a database with **MongoDB**.
- Implementing user authentication (optional) and integrating third-party APIs.

## **Challenges Identified**
- Handling large image uploads and managing storage (optional Cloudinary integration).
- Implementing a flexible and reusable form for different book attributes.
- Efficiently querying and displaying book reviews.

## **Future Improvements**
- **User Authentication**: Add login functionality to allow users to create accounts and track their reviews.
- **Search and Filter**: Implement features to search books and filter reviews by genre, rating, etc.
- **Admin Dashboard**: Add an admin panel for managing reviews and users.
