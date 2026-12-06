//server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { testConnection, sequelize } = require('./config/db');
require('./models');

const app = express();
app.use(express.json());

// CORS Configuration 
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,https://b07763f2.gharcatering.pages.dev,https://gharcatering.pages.dev').split(',').map(origin => origin.trim());

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    return cb(new Error(`CORS blocked: ${origin}`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// Routes
app.use('/api/auth',       require('./routes/authRoutes'));
app.use('/api/food-items', require('./routes/foodItemRoutes'));
app.use('/api/menus',      require('./routes/menuRoutes'));
app.use('/api/orders',     require('./routes/orderRoutes'));
app.use('/api/payments',   require('./routes/paymentRoutes'));
app.use('/api/admin',      require('./routes/adminOrderRoutes'));
app.use('/api/chef',       require('./routes/chefOrderRoutes'));

app.get('/', (req, res) => res.json({ status: 'ok' }));

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

app.use((err, req, res, next) => {
  console.error('[unhandled]', err);
  res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;

// Export the app for Netlify
module.exports = app;

// Only run the local server if we are NOT on Netlify
if (process.env.NODE_ENV !== 'production' && !process.env.NETLIFY) {
  const start = async () => {
    const ok = await testConnection();
    if (!ok) {
      console.error('Aborting startup — database is unreachable.');
      process.exit(1);
    }
    await sequelize.sync();
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  };
  start();
}