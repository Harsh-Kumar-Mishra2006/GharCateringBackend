const { Sequelize } = require('sequelize');
const mysql2 = require('mysql2');
require('dotenv').config();

const useSSL = process.env.DB_SSL !== 'false';

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER || 'root',
  process.env.DB_PASSWORD || '',
  {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),  
    dialect: 'mysql',
    dialectModule: mysql2, 
    logging: false,
    pool: {
      max: 1,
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