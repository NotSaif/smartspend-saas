require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const rateLimit  = require('express-rate-limit');
const multer     = require('multer');

const authRoutes         = require('./routes/auth');
const transactionRoutes  = require('./routes/transactions');
const budgetRoutes       = require('./routes/budgets');
const categoryRoutes     = require('./routes/categories');
const userRoutes         = require('./routes/users');
const reportRoutes       = require('./routes/reports');
const companyRoutes      = require('./routes/companies');
const anomalyRoutes      = require('./routes/anomalies');
const receiptRoutes      = require('./routes/receipts');

const app = express();

// ── Middleware ────────────────────────────────────────────────
app.use(cors({
  origin: (origin, callback) => {
    // Allow any localhost origin in dev, or the configured CLIENT_URL in prod
    const allowed = [process.env.CLIENT_URL];
    if (!origin || allowed.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin)) {
      callback(null, true);
    } else {
      // Unknown website: send no CORS headers, so the browser blocks the response.
      // (Passing an Error here would turn every such request into a 500 server error.)
      callback(null, false);
    }
  },
  credentials: true,
}));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

// ── Rate limiting ────────────────────────────────────────────
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: { success: false, error: 'Too many login attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 200,
  message: { success: false, error: 'Too many requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// ── Routes ────────────────────────────────────────────────────
app.use('/api/auth/login',    loginLimiter);
app.use('/api/auth/register', loginLimiter);
app.use('/api',              apiLimiter);
app.use('/api/auth',         authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/budgets',      budgetRoutes);
app.use('/api/categories',   categoryRoutes);
app.use('/api/users',        userRoutes);
app.use('/api/reports',      reportRoutes);
app.use('/api/companies',    companyRoutes);
app.use('/api/anomalies',    anomalyRoutes);
app.use('/api/receipts',     receiptRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'SmartSpend API', version: '1.0.0', time: new Date().toISOString() });
});

// ── 404 handler ───────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// ── Global error handler ──────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Image is larger than 5 MB.' : err.message;
    return res.status(400).json({ success: false, error: msg });
  }
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err.stack);
  res.status(status).json({
    success: false,
    error: status < 500 || process.env.NODE_ENV !== 'production' ? err.message : 'Internal server error',
  });
});

// ── Start server ──────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ SmartSpend API running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
});

module.exports = app;
