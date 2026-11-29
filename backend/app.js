const express = require('express');
const cors = require('cors');
const AppError = require('./utils/AppError');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

// In development, Vite can be opened as localhost or 127.0.0.1 - allow both.
if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.push('http://localhost:5173', 'http://127.0.0.1:5173');
}

app.use(
  cors({
    origin: (origin, cb) => {
      // no origin = Postman / curl / server-to-server
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(new AppError(`Origin ${origin} is not allowed by CORS`, 403));
    },
  })
);
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok', time: new Date().toISOString() }));

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/subjects', require('./routes/subjectRoutes'));
app.use('/api/topics', require('./routes/topicRoutes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
