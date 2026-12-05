const { Sequelize } = require('sequelize');
require('dotenv').config();

// TiDB Cloud REQUIRES TLS. Default to ON unless explicitly disabled,
// so a missing env var can't silently produce an insecure connection.
const useSSL = process.env.DB_SSL !== 'false';

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER || 'root',
  process.env.DB_PASSWORD || '',
  {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),   // TiDB Cloud uses 4000
    dialect: 'mysql',
    logging: false,
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
    dialectOptions: useSSL
      ? {
          ssl: {
            rejectUnauthorized: true,
          },
        }
      : {},
  }
);

const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log(' Database connection established successfully.');
    return true;
  } catch (error) {
    // Log the useful part only (Sequelize errors are huge)
    console.error(' DB connection failed:', error.message);
    if (error.original) {
      console.error('   ↳ cause:', error.original.message);
      console.error('   ↳ code:', error.original.code);
    }
    return false;
  }
};

module.exports = { sequelize, testConnection };