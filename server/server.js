require('./config');
const express = require('express');
const authRoutes = require('./router/auth_users');
const generalRouter = require('./router/general');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use('/auth', authRoutes);
app.use('/api', generalRouter);
app.use((err, req, res, next) => {
    const status = err.status === 400 || err.status === 413 ? err.status : 500;
    res.status(status).json({ message: status === 500 ? 'Request failed' : 'Invalid request body' });
});

if (require.main === module) {
    const port = process.env.PORT || 5000;
    app.listen(port, () => console.log(`Server is running on port ${port}`));
}
module.exports = app;
