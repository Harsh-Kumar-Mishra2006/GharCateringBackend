const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Menu = sequelize.define('Menu', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  // Optional: time-bound menu, e.g. breakfast/lunch/dinner
  menuType: {
    type: DataTypes.ENUM('breakfast', 'lunch', 'dinner', 'all-day', 'special'),
    defaultValue: 'all-day'
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  startTime: {
    type: DataTypes.TIME,
    allowNull: true
  },
  endTime: {
    type: DataTypes.TIME,
    allowNull: true
  }
}, {
  tableName: 'menus',
  timestamps: true
});

module.exports = Menu;