const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Order = sequelize.define('Order', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  orderNumber: {
    type: DataTypes.STRING,
    unique: true,
    allowNull: false
  },
  customerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: 'users', key: 'id' }
  },
  chefId: {
    type: DataTypes.INTEGER,
    allowNull: true,          // null if all items are admin-owned
    references: { model: 'users', key: 'id' }
  },
  // models/Order.js — add to existing schema
chefAssignedAt: {
  type: DataTypes.DATE,
  allowNull: true
},
chefAssignedBy: {
  type: DataTypes.INTEGER,
  allowNull: true,
  references: { model: 'Users', key: 'id' }  // admin who assigned
},
chefAcceptedAt: {
  type: DataTypes.DATE,
  allowNull: true
},
chefRejectionReason: {
  type: DataTypes.TEXT,
  allowNull: true
},
  // Snapshot of customer details (so order remains valid even if user changes profile)
  customerSnapshot: {
    type: DataTypes.JSON,
    allowNull: false
  },
  deliveryAddress: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  contactPhone: {
    type: DataTypes.STRING,
    allowNull: false
  },
  subtotal: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  deliveryFee: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0
  },
  convenienceFee: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0
  },
  totalAmount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM(
      'pending_payment',
      'payment_under_review',
      'awaiting_chef_assignment',
      'confirmed',
      'preparing',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'payment_rejected'
    ),
    defaultValue: 'pending_payment'
  },
  paymentStatus: {
    type: DataTypes.ENUM('unpaid', 'pending', 'paid', 'failed', 'rejected'),
    defaultValue: 'unpaid'
  },
  customerNotes: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  // models/Order.js — add
deliveryDisputedAt: {
  type: DataTypes.DATE,
  allowNull: true
},
deliveryDisputeReason: {
  type: DataTypes.TEXT,
  allowNull: true
}
}, {
  tableName: 'orders',
  timestamps: true
});

module.exports = Order;