const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Payment = sequelize.define('Payment', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  paymentId: {
    type: DataTypes.STRING,
    unique: true,
    allowNull: false
  },
  orderId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,               // one payment per order
    references: { model: 'orders', key: 'id' }
  },
  customerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: 'users', key: 'id' }
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  paymentStatus: {
    type: DataTypes.ENUM('pending', 'paid', 'rejected'),
    defaultValue: 'pending'
  },
  // Screenshot (Cloudinary)
  screenshotUrl:      { type: DataTypes.STRING, allowNull: false },
  screenshotPublicId: { type: DataTypes.STRING, allowNull: false },
  screenshotFileName: { type: DataTypes.STRING, allowNull: true },

  // Admin verification
  verifiedBy:        { type: DataTypes.INTEGER, allowNull: true, references: { model: 'users', key: 'id' } },
  verifiedAt:        { type: DataTypes.DATE,    allowNull: true },
  verificationNotes: { type: DataTypes.TEXT,    allowNull: true }
}, {
  tableName: 'payments',
  timestamps: true,
  hooks: {
    beforeValidate: (payment) => {
      if (!payment.paymentId) {
        const d = new Date();
        const y = d.getFullYear().toString().slice(-2);
        const m = (d.getMonth() + 1).toString().padStart(2, '0');
        const day = d.getDate().toString().padStart(2, '0');
        const rand = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        payment.paymentId = `PAY${y}${m}${day}${rand}`;
      }
    }
  }
});

module.exports = Payment;